import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { OPEN_MATCH_STATUSES, REPORT_CATEGORIES } from "@/db/schema";
import { notify, notifyAdmins } from "./notify";
import { audit } from "./audit";
import { deletePrivate } from "./storage";

/** A member blocks and/or reports the other person in one of their introductions. */
export async function blockOrReport(
  userId: string,
  matchId: string,
  input: { block: boolean; category: (typeof REPORT_CATEGORIES)[number] | null; details: string | null },
) {
  const d = await db();
  const [me] = await d.select().from(schema.profiles).where(eq(schema.profiles.userId, userId));
  const [m] = await d.select().from(schema.matches).where(eq(schema.matches.id, matchId));
  if (!me || !m || !m.sentAt || (m.profileAId !== me.id && m.profileBId !== me.id)) return { ok: false as const, error: "Not found" };
  const otherId = m.profileAId === me.id ? m.profileBId : m.profileAId;

  if (input.category) {
    await d.insert(schema.reports).values({ reporterProfileId: me.id, reportedProfileId: otherId, matchId, category: input.category, details: input.details });
  }
  if (input.block) {
    await d.insert(schema.blocks).values({ blockerProfileId: me.id, blockedProfileId: otherId }).onConflictDoNothing();
    const [closed] = await d
      .update(schema.matches)
      .set({ status: "cancelled", closedReason: "Closed after a block" })
      .where(and(eq(schema.matches.id, matchId), inArray(schema.matches.status, OPEN_MATCH_STATUSES)))
      .returning();
    await d.update(schema.meetings).set({ status: "cancelled" }).where(eq(schema.meetings.matchId, matchId));
    if (closed) {
      const [other] = await d.select({ userId: schema.profiles.userId }).from(schema.profiles).where(eq(schema.profiles.id, otherId));
      // The other person is never told they were blocked or reported.
      if (other)
        await notify(other.userId, "match_closed", {
          title: "An introduction has been closed",
          body: "This introduction has been closed. Our team will be in touch with your next match.",
          link: "/dashboard/matches",
        });
    }
  }
  await audit(userId, input.block ? (input.category ? "member.block_report" : "member.block") : "member.report", { type: "match", id: matchId }, { category: input.category });
  await notifyAdmins("admin_safety_report", {
    title: input.category ? `New report: ${input.category.replaceAll("_", " ")}` : "A member blocked someone",
    body: `${me.firstName} ${input.category ? "reported" : "blocked"} the person in one of their introductions${input.block && input.category ? " and blocked them" : ""}. Please review.`,
    link: "/admin/reports",
  });
  return { ok: true as const };
}

/** Admin decision on an ID document. The file is deleted straight away; only the result is kept. */
export async function reviewIdDocument(docId: string, adminId: string, decision: "verified" | "rejected", dobMatches: boolean, note: string | null) {
  const d = await db();
  const [doc] = await d.select().from(schema.idDocuments).where(eq(schema.idDocuments.id, docId));
  if (!doc || doc.status !== "pending") return false;
  if (doc.blobPath) await deletePrivate(doc.blobPath);
  const now = new Date();
  await d
    .update(schema.idDocuments)
    .set({ status: decision, dobMatches, note, reviewedBy: adminId, reviewedAt: now, blobPath: null, fileDeletedAt: now })
    .where(eq(schema.idDocuments.id, docId));
  if (decision === "verified") await d.update(schema.profiles).set({ idVerifiedAt: now }).where(eq(schema.profiles.id, doc.profileId));
  await audit(adminId, `id_document.${decision}`, { type: "id_document", id: docId }, { dobMatches, fileDeleted: true });

  const [p] = await d.select({ userId: schema.profiles.userId }).from(schema.profiles).where(eq(schema.profiles.id, doc.profileId));
  if (p)
    await notify(p.userId, decision === "verified" ? "id_verified" : "id_rejected", {
      title: decision === "verified" ? "Your ID is verified ✓" : "We couldn’t verify your ID",
      body:
        decision === "verified"
          ? "Your profile now shows a verified badge. We have deleted the copy of your document."
          : `${note ?? "Please upload a clearer copy."} We have deleted the copy you sent.`,
      link: "/dashboard/account",
    });
  return true;
}
