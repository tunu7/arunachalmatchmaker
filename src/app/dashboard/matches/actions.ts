"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { respondToMatch, submitFeedback } from "@/lib/matching/service";
import { FEEDBACK_OUTCOMES, REPORT_CATEGORIES } from "@/db/schema";
import { blockOrReport } from "@/lib/safety";
import type { FormState } from "@/lib/validation";

export async function answerMatchAction(matchId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const answer = fd.get("answer");
  if (answer !== "yes" && answer !== "no") return { message: "Please choose Yes or No." };
  const res = await respondToMatch(matchId, user.id, answer);
  revalidatePath("/dashboard", "layout");
  if (!res.ok) return { message: res.error };
  return { ok: true };
}

const feedbackSchema = z.object({
  outcome: z.enum(FEEDBACK_OUTCOMES, { error: "Please choose one" }),
  rating: z.union([z.literal(""), z.coerce.number().int().min(1).max(5)]).transform((v) => (v === "" ? null : v)),
  comment: z.string().trim().max(1000).transform((v) => v || null),
});

export async function feedbackAction(matchId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const raw = { outcome: fd.get("outcome") ?? "", rating: fd.get("rating") ?? "", comment: fd.get("comment") ?? "" };
  const parsed = feedbackSchema.safeParse(raw);
  if (!parsed.success) return { errors: { outcome: "Please choose one" }, values: raw as Record<string, string> };
  const res = await submitFeedback(matchId, user.id, parsed.data);
  revalidatePath(`/dashboard/matches/${matchId}`);
  if (!res.ok) return { message: res.error, values: raw as Record<string, string> };
  return { ok: true, message: "Thank you — your feedback stays private with our team." };
}

export async function blockReportAction(matchId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const cat = String(fd.get("category") ?? "");
  const category = (REPORT_CATEGORIES as readonly string[]).includes(cat) ? (cat as (typeof REPORT_CATEGORIES)[number]) : null;
  const block = fd.get("block") === "on";
  if (!category && !block) return { message: "Choose a reason to report, or tick Block." };
  const details = String(fd.get("details") ?? "").trim().slice(0, 1000) || null;
  const res = await blockOrReport(user.id, matchId, { block, category, details });
  revalidatePath("/dashboard", "layout");
  if (!res.ok) return { message: res.error };
  return { ok: true, message: category ? "Thank you for telling us. Our team will look into it — we may contact you." : "Done. You won’t be introduced again." };
}
