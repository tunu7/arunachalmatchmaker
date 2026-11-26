"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { AUTOMATION_MODES } from "@/db/schema";
import { requireAdmin, requireSuperAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { cancelMatch, completeMeeting, createManualMatch, rejectSuggestion, runMatching, scheduleMeeting, sendProposal } from "@/lib/matching/service";
import type { FormState } from "@/lib/validation";

const isId = (v: string) => /^[0-9a-f-]{36}$/i.test(v);

export async function approveSuggestionAction(matchId: string, fd: FormData) {
  const admin = await requireAdmin();
  const why = String(fd.get("whyMatched") ?? "").trim();
  if (why) {
    const d = await db();
    await d.update(schema.matches).set({ whyMatched: why.slice(0, 300) }).where(eq(schema.matches.id, matchId));
  }
  await sendProposal(matchId, admin.id);
  revalidatePath("/admin", "layout");
}

export async function rejectSuggestionAction(matchId: string, fd: FormData) {
  const admin = await requireAdmin();
  await rejectSuggestion(matchId, admin.id, String(fd.get("reason") ?? "").trim() || null);
  const pickFor = String(fd.get("pickAnotherFor") ?? "");
  revalidatePath("/admin", "layout");
  if (isId(pickFor)) redirect(`/admin/members/${pickFor}/match`);
}

export async function createManualMatchAction(aId: string, bId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const res = await createManualMatch(
    aId,
    bId,
    admin.id,
    String(fd.get("adminNote") ?? "").trim() || null,
    String(fd.get("whyMatched") ?? "").trim().slice(0, 300) || null,
  );
  if (!res.ok) return { message: res.error };
  revalidatePath("/admin", "layout");
  redirect(`/admin/matches/${res.matchId}?sent=1`);
}

const meetingSchema = z.object({
  scheduledAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Choose a date and time"),
  mode: z.enum(["in_person", "phone", "video"]),
  venue: z.string().trim().max(200),
  notes: z.string().trim().max(500),
  shareContacts: z.string().optional(),
});

export async function scheduleMeetingAction(matchId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const raw = Object.fromEntries(fd) as Record<string, string>;
  const parsed = meetingSchema.safeParse(raw);
  if (!parsed.success) return { errors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])), values: raw };
  const v = parsed.data;
  const when = new Date(`${v.scheduledAt}:00+05:30`); // the form is in India time
  if (when.getTime() < Date.now() - 3_600_000) return { errors: { scheduledAt: "That time has already passed" }, values: raw };
  if (v.mode === "in_person" && !v.venue) return { errors: { venue: "Add the venue for an in-person meeting" }, values: raw };
  const ok = await scheduleMeeting(matchId, admin.id, {
    scheduledAt: when,
    mode: v.mode,
    venue: v.venue || null,
    notes: v.notes || null,
    shareContacts: v.shareContacts === "on",
  });
  revalidatePath("/admin", "layout");
  return ok ? { ok: true, message: "Meeting saved and both members notified." } : { message: "A meeting can only be set after both said Yes." };
}

export async function completeMeetingAction(matchId: string) {
  const admin = await requireAdmin();
  await completeMeeting(matchId, admin.id);
  revalidatePath("/admin", "layout");
}

export async function cancelMatchAction(matchId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const reason = String(fd.get("reason") ?? "").trim();
  if (reason.length < 3) return { errors: { reason: "Write a short reason (team only)" } };
  const ok = await cancelMatch(matchId, admin.id, reason.slice(0, 500), fd.get("returnCredits") === "on");
  revalidatePath("/admin", "layout");
  return ok ? { ok: true, message: "Introduction closed." } : { message: "This introduction is already closed." };
}

export async function runMatchingNowAction(): Promise<FormState> {
  const admin = await requireAdmin();
  const res = await runMatching("manual", admin.id);
  revalidatePath("/admin", "layout");
  if (!res) return { message: "Matchmaking is off." };
  return {
    ok: true,
    message: `Looked at ${res.considered} waiting members: ${res.created} suggestion${res.created === 1 ? "" : "s"} made${res.sent ? `, ${res.sent} sent` : ""}.${res.errors.length ? ` ${res.errors.length} AI error(s) — rule-based choice used.` : ""}`,
  };
}

const settingsSchema = z.object({
  mode: z.enum(AUTOMATION_MODES),
  respondDays: z.coerce.number().int().min(1).max(14),
  reminderAfterHours: z.coerce.number().int().min(1).max(24 * 13),
  cooloffDays: z.coerce.number().int().min(0).max(60),
  minScore: z.coerce.number().int().min(0).max(100),
  useAi: z.string().optional().transform((v) => v === "on"),
  requireBothPaid: z.string().optional().transform((v) => v === "on"),
});

export async function saveMatchmakingSettingsAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireSuperAdmin();
  const parsed = settingsSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { message: parsed.error.issues.map((i) => `${String(i.path[0])}: ${i.message}`).join("; ") };
  const { mode, ...config } = parsed.data;
  if (config.reminderAfterHours >= config.respondDays * 24) return { message: "The reminder must come before the time to answer runs out." };
  const d = await db();
  await d
    .insert(schema.automationSettings)
    .values({ key: "matchmaking", mode, config, updatedBy: admin.id })
    .onConflictDoUpdate({ target: schema.automationSettings.key, set: { mode, config, updatedBy: admin.id } });
  await audit(admin.id, "automation.update", { type: "automation", id: "matchmaking" }, { mode, config });
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Settings saved." };
}
