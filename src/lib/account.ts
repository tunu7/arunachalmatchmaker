import "server-only";
import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { OPEN_MATCH_STATUSES } from "@/db/schema";
import { notify } from "./notify";
import { audit } from "./audit";
import { deletePrivate } from "./storage";
import { billingDetailsFor } from "./billing";

/** Everything we hold about a member, for "Download my data" (DPDP right of access). */
export async function exportMyData(userId: string) {
  const d = await db();
  const [user] = await d.select().from(schema.users).where(eq(schema.users.id, userId));
  const [profile] = await d.select().from(schema.profiles).where(eq(schema.profiles.userId, userId));
  const pid = profile?.id ?? "00000000-0000-0000-0000-000000000000";
  const [prefs] = await d.select().from(schema.partnerPreferences).where(eq(schema.partnerPreferences.profileId, pid));
  const photos = await d.select({ id: schema.photos.id, isPrimary: schema.photos.isPrimary, status: schema.photos.status, uploadedAt: schema.photos.createdAt }).from(schema.photos).where(eq(schema.photos.profileId, pid));
  const idDocs = await d
    .select({ type: schema.idDocuments.docType, status: schema.idDocuments.status, submittedAt: schema.idDocuments.createdAt, reviewedAt: schema.idDocuments.reviewedAt, fileDeletedAt: schema.idDocuments.fileDeletedAt })
    .from(schema.idDocuments)
    .where(eq(schema.idDocuments.profileId, pid));
  const consents = await d.select().from(schema.consents).where(eq(schema.consents.userId, userId));
  const orders = await d.select().from(schema.orders).where(eq(schema.orders.userId, userId));
  const memberships = await d.select().from(schema.memberships).where(eq(schema.memberships.userId, userId));
  const matches = await d.select().from(schema.matches).where(or(eq(schema.matches.profileAId, pid), eq(schema.matches.profileBId, pid)));
  const feedback = await d.select().from(schema.feedback).where(eq(schema.feedback.fromProfileId, pid));
  const notifications = await d.select().from(schema.notifications).where(eq(schema.notifications.userId, userId));

  return {
    exportedAt: new Date().toISOString(),
    account: { phone: user.phone, email: user.email, joined: user.createdAt, lastLogin: user.lastLoginAt },
    profile: profile ? { ...profile, id: undefined, userId: undefined } : null,
    partnerPreferences: prefs ? { ...prefs, id: undefined, profileId: undefined } : null,
    photos,
    idDocuments: idDocs,
    consents: consents.map((c) => ({ purpose: c.purpose, version: c.version, grantedAt: c.grantedAt, withdrawnAt: c.withdrawnAt })),
    payments: orders.map((o) => ({ package: o.packageSnapshot.name, amountPaise: o.amountPaise, status: o.status, invoice: o.invoiceNumber, paidAt: o.paidAt })),
    packages: memberships.map((m) => ({ dates: m.creditsTotal, used: m.creditsUsed, from: m.startsAt, until: m.expiresAt, status: m.status })),
    // Introductions: only your own side — nothing about the other person beyond what you were shown.
    introductions: matches
      .filter((m) => m.sentAt)
      .map((m) => ({ sentAt: m.sentAt, status: m.status, yourAnswer: m.profileAId === pid ? m.aResponse : m.bResponse, whyMatched: m.whyMatched })),
    feedbackYouGave: feedback.map((f) => ({ outcome: f.outcome, rating: f.rating, comment: f.comment, at: f.createdAt })),
    notifications: notifications.map((n) => ({ title: n.title, body: n.body, at: n.createdAt })),
  };
}

/**
 * Deletes a member's account: profile, preferences, photos, ID files, introductions, notifications and sessions.
 * Payment and invoice records are kept (tax law) with the billing details frozen on each order.
 */
export async function deleteAccount(userId: string, actorId: string, reason: string) {
  const d = await db();
  const [user] = await d.select().from(schema.users).where(eq(schema.users.id, userId));
  if (!user || user.status === "deleted" || user.role !== "member") return false;
  const [profile] = await d.select().from(schema.profiles).where(eq(schema.profiles.userId, userId));

  // 1. Keep invoices readable.
  const bill = await billingDetailsFor(userId);
  await d
    .update(schema.orders)
    .set({ billingDetails: bill })
    .where(and(eq(schema.orders.userId, userId), isNull(schema.orders.billingDetails), inArray(schema.orders.status, ["paid", "refunded"])));

  if (profile) {
    // 2. Close open introductions; the other person is only told it closed.
    await closeOpenIntroductions(profile.id, "Member left");

    // 3. Files.
    const photos = await d.select({ path: schema.photos.blobPath }).from(schema.photos).where(eq(schema.photos.profileId, profile.id));
    const docs = await d.select({ path: schema.idDocuments.blobPath }).from(schema.idDocuments).where(eq(schema.idDocuments.profileId, profile.id));
    for (const f of [...photos, ...docs]) if (f.path) await deletePrivate(f.path);
  }

  // 4. Rows. Deleting the profile cascades to photos, preferences, ID docs, introductions, feedback, blocks and reports.
  await d.transaction(async (tx) => {
    if (profile) await tx.delete(schema.profiles).where(eq(schema.profiles.id, profile.id));
    await tx.delete(schema.notifications).where(eq(schema.notifications.userId, userId));
    await tx.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
    await tx.update(schema.consents).set({ withdrawnAt: new Date() }).where(and(eq(schema.consents.userId, userId), isNull(schema.consents.withdrawnAt)));
    await tx.update(schema.memberships).set({ status: "cancelled" }).where(and(eq(schema.memberships.userId, userId), eq(schema.memberships.status, "active")));
    await tx
      .update(schema.users)
      .set({ status: "deleted", phone: `deleted:${userId}`, email: null })
      .where(eq(schema.users.id, userId));
  });
  await audit(actorId, "account.deleted", { type: "user", id: userId }, { by: actorId === userId ? "member" : "admin", reason });
  return true;
}

/** Suspend or reactivate a member. Suspension logs them out and closes open introductions. */
export async function setMemberSuspended(userId: string, adminId: string, suspended: boolean, reason: string) {
  const d = await db();
  const [user] = await d
    .update(schema.users)
    .set({ status: suspended ? "suspended" : "active" })
    .where(and(eq(schema.users.id, userId), eq(schema.users.role, "member"), inArray(schema.users.status, suspended ? ["active"] : ["suspended"])))
    .returning();
  if (!user) return false;
  if (suspended) {
    await d.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
    const [profile] = await d.select({ id: schema.profiles.id }).from(schema.profiles).where(eq(schema.profiles.userId, userId));
    if (profile) await closeOpenIntroductions(profile.id, "Member suspended");
  }
  await audit(adminId, suspended ? "member.suspended" : "member.reactivated", { type: "user", id: userId }, { reason });
  return true;
}

/** Closes a member's open introductions. The other person is told only that it closed, and gets their date back. */
async function closeOpenIntroductions(profileId: string, reason: string) {
  const d = await db();
  const open = await d
    .update(schema.matches)
    .set({ status: "cancelled", closedReason: reason })
    .where(and(or(eq(schema.matches.profileAId, profileId), eq(schema.matches.profileBId, profileId)), inArray(schema.matches.status, OPEN_MATCH_STATUSES)))
    .returning();
  for (const m of open) {
    await d.update(schema.meetings).set({ status: "cancelled" }).where(eq(schema.meetings.matchId, m.id));
    if (!m.sentAt) continue;
    const otherId = m.profileAId === profileId ? m.profileBId : m.profileAId;
    const otherMem = m.profileAId === profileId ? m.bMembershipId : m.aMembershipId;
    if (m.creditsCharged && otherMem) {
      await d
        .update(schema.memberships)
        .set({ creditsUsed: sql`greatest(${schema.memberships.creditsUsed} - 1, 0)` })
        .where(eq(schema.memberships.id, otherMem));
    }
    const [o] = await d.select({ userId: schema.profiles.userId }).from(schema.profiles).where(eq(schema.profiles.id, otherId));
    if (o)
      await notify(o.userId, "match_closed", {
        title: "An introduction has been closed",
        body: `This introduction has closed.${m.creditsCharged ? " The date used has been returned to your package." : ""} Our team will be in touch with your next match.`,
        link: "/dashboard/matches",
      });
  }
}
