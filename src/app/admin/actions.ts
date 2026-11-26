"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { AUTOMATION_MODES } from "@/db/schema";
import { requireAdmin, requireSuperAdmin } from "@/lib/auth";
import { applyReviewDecision, type Decision } from "@/lib/profiles";
import { audit } from "@/lib/audit";
import { runAutomatedReview } from "@/lib/automated-review";
import type { FormState } from "@/lib/validation";

// ---------- Review decisions ----------

export async function reviewDecisionAction(profileId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const decision = String(fd.get("decision")) as Decision;
  if (!["approved", "changes_requested", "rejected"].includes(decision)) return { message: "Choose a decision" };
  const note = String(fd.get("note") ?? "").trim() || null;
  if (decision !== "approved" && !note) {
    return { errors: { note: "Please write a note — the member will see it" } };
  }

  // Mark any automated decision on this profile as overridden by a person.
  const d = await db();
  await d
    .update(schema.automatedReviews)
    .set({ overriddenBy: admin.id, overriddenAt: new Date() })
    .where(eq(schema.automatedReviews.profileId, profileId));

  await applyReviewDecision(profileId, decision, note, admin.id);
  revalidatePath("/admin", "layout");
  return { ok: true, message: decision === "approved" ? "Profile approved." : decision === "rejected" ? "Profile rejected." : "Changes requested." };
}

export async function bulkApproveAction(fd: FormData) {
  const admin = await requireAdmin();
  const ids = fd.getAll("profileId").map(String);
  const d = await db();
  const pending = ids.length
    ? await d
        .select({ id: schema.profiles.id })
        .from(schema.profiles)
        .where(and(inArray(schema.profiles.id, ids), eq(schema.profiles.reviewStatus, "pending")))
    : [];
  for (const p of pending) await applyReviewDecision(p.id, "approved", null, admin.id);
  revalidatePath("/admin", "layout");
}

export async function rerunAutomatedReviewAction(profileId: string) {
  const admin = await requireAdmin();
  await audit(admin.id, "automation.rerun_review", { type: "profile", id: profileId });
  await runAutomatedReview(profileId);
  revalidatePath("/admin", "layout");
}

export async function addAdminNoteAction(profileId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const body = String(fd.get("body") ?? "").trim();
  if (!body) return { errors: { body: "Write a note" } };
  const d = await db();
  await d.insert(schema.adminNotes).values({ profileId, authorId: admin.id, body: body.slice(0, 4000) });
  revalidatePath(`/admin/members/${profileId}`);
  return { ok: true };
}

// ---------- Automation settings ----------

const reviewConfigSchema = z.object({
  mode: z.enum(AUTOMATION_MODES),
  minAge: z.coerce.number().int().min(18).max(40),
  minAgeMale: z.coerce.number().int().min(18).max(40),
  minAgeFemale: z.coerce.number().int().min(18).max(40),
  minPhotos: z.coerce.number().int().min(1).max(6),
  minAboutLength: z.coerce.number().int().min(0).max(1000),
  useAi: z.string().optional().transform((v) => v === "on"),
});

export async function saveProfileReviewSettingsAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireSuperAdmin();
  const parsed = reviewConfigSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { message: parsed.error.issues.map((i) => `${String(i.path[0])}: ${i.message}`).join("; ") };
  const { mode, ...config } = parsed.data;
  const d = await db();
  await d
    .insert(schema.automationSettings)
    .values({ key: "profile_review", mode, config, updatedBy: admin.id })
    .onConflictDoUpdate({ target: schema.automationSettings.key, set: { mode, config, updatedBy: admin.id } });
  await audit(admin.id, "automation.update", { type: "automation", id: "profile_review" }, { mode, config });
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Settings saved." };
}

// ---------- Tribes & clans ----------

export async function addTribeAction(fd: FormData) {
  const admin = await requireAdmin();
  const name = String(fd.get("name") ?? "").trim();
  if (!name) return;
  const d = await db();
  await d.insert(schema.tribes).values({ name, enforceClanExogamy: fd.get("exogamy") === "on", sortOrder: 100 }).onConflictDoNothing();
  await audit(admin.id, "tribe.add", undefined, { name });
  revalidatePath("/admin/tribes");
}

export async function updateTribeAction(tribeId: string, fd: FormData) {
  const admin = await requireAdmin();
  const d = await db();
  await d
    .update(schema.tribes)
    .set({ enforceClanExogamy: fd.get("exogamy") === "on", active: fd.get("active") === "on" })
    .where(eq(schema.tribes.id, tribeId));
  await audit(admin.id, "tribe.update", { type: "tribe", id: tribeId });
  revalidatePath("/admin/tribes");
}

export async function addClansAction(tribeId: string, fd: FormData) {
  const admin = await requireAdmin();
  const names = String(fd.get("names") ?? "")
    .split(/[\n,]/)
    .map((n) => n.trim())
    .filter(Boolean)
    .slice(0, 500);
  if (!names.length) return;
  const d = await db();
  await d
    .insert(schema.clans)
    .values(names.map((name) => ({ tribeId, name })))
    .onConflictDoNothing();
  await audit(admin.id, "clan.add", { type: "tribe", id: tribeId }, { count: names.length });
  revalidatePath("/admin/tribes");
}

export async function removeClanAction(clanId: string) {
  const admin = await requireAdmin();
  const d = await db();
  await d.update(schema.clans).set({ active: false }).where(eq(schema.clans.id, clanId));
  await audit(admin.id, "clan.deactivate", { type: "clan", id: clanId });
  revalidatePath("/admin/tribes");
}

export async function markAdminNotificationsReadAction() {
  const admin = await requireAdmin();
  const d = await db();
  await d.update(schema.notifications).set({ readAt: new Date() }).where(eq(schema.notifications.userId, admin.id));
  revalidatePath("/admin", "layout");
}
