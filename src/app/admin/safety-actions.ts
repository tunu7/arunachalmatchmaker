"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { normalizePhone, requireAdmin, requireSuperAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { reviewIdDocument } from "@/lib/safety";
import { deleteAccount, setMemberSuspended } from "@/lib/account";
import type { FormState } from "@/lib/validation";

export async function reviewIdAction(docId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const decision = fd.get("decision");
  if (decision !== "verified" && decision !== "rejected") return { message: "Choose Verify or Reject." };
  const dobMatches = fd.get("dobMatches") === "on";
  const note = String(fd.get("note") ?? "").trim().slice(0, 300) || null;
  if (decision === "verified" && !dobMatches) return { message: "Tick that the name and date of birth match before verifying." };
  if (decision === "rejected" && !note) return { errors: { note: "Tell the member why (they will see this)" } };
  const ok = await reviewIdDocument(docId, admin.id, decision, dobMatches, note);
  revalidatePath("/admin", "layout");
  return ok ? { ok: true, message: decision === "verified" ? "Verified. The file has been deleted." : "Rejected. The file has been deleted." } : { message: "Already reviewed." };
}

export async function resolveReportAction(reportId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const resolution = String(fd.get("resolution") ?? "").trim();
  if (resolution.length < 3) return { errors: { resolution: "Write what was done (team only)" } };
  const d = await db();
  const [r] = await d
    .update(schema.reports)
    .set({ status: "resolved", resolution: resolution.slice(0, 1000), resolvedBy: admin.id, resolvedAt: new Date() })
    .where(and(eq(schema.reports.id, reportId), eq(schema.reports.status, "open")))
    .returning();
  if (!r) return { message: "Already resolved." };
  await audit(admin.id, "report.resolved", { type: "report", id: reportId });
  if (fd.get("suspend") === "on") {
    const [p] = await d.select({ userId: schema.profiles.userId }).from(schema.profiles).where(eq(schema.profiles.id, r.reportedProfileId));
    if (p) await setMemberSuspended(p.userId, admin.id, true, `Report ${reportId.slice(0, 8)}: ${resolution}`);
  }
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Resolved." };
}

export async function setSuspendedAction(userId: string, suspend: boolean, _prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const reason = String(fd.get("reason") ?? "").trim();
  if (suspend && reason.length < 3) return { errors: { reason: "Give a reason (team only)" } };
  const ok = await setMemberSuspended(userId, admin.id, suspend, reason || "reactivated");
  revalidatePath("/admin", "layout");
  return ok ? { ok: true, message: suspend ? "Suspended. They are logged out and their open introductions are closed." : "Reactivated." } : { message: "No change." };
}

export async function adminDeleteMemberAction(userId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireSuperAdmin();
  if (String(fd.get("confirm") ?? "").trim().toUpperCase() !== "DELETE") return { errors: { confirm: "That doesn’t say DELETE — please type the word DELETE" } };
  const reason = String(fd.get("reason") ?? "").trim();
  if (reason.length < 3) return { errors: { reason: "Give a reason (e.g. member’s written request)" } };
  const ok = await deleteAccount(userId, admin.id, reason.slice(0, 500));
  if (!ok) return { message: "Could not delete this account." };
  revalidatePath("/admin", "layout");
  redirect("/admin/members?deleted=1");
}

// ---------- Team ----------

export async function addTeamMemberAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireSuperAdmin();
  const phone = normalizePhone(String(fd.get("phone") ?? ""));
  const role = fd.get("role") === "super_admin" ? "super_admin" : "admin";
  if (!phone) return { errors: { phone: "Enter a valid Indian mobile number" }, values: { phone: String(fd.get("phone") ?? ""), role } };
  const d = await db();
  const [existing] = await d.select().from(schema.users).where(eq(schema.users.phone, phone));
  if (existing && existing.role === "member") {
    const [hasProfile] = await d.select({ id: schema.profiles.id }).from(schema.profiles).where(eq(schema.profiles.userId, existing.id));
    if (hasProfile) return { errors: { phone: "This number belongs to a member with a profile. Team members need their own number." }, values: { phone, role } };
  }
  if (existing) await d.update(schema.users).set({ role, status: "active" }).where(eq(schema.users.id, existing.id));
  else await d.insert(schema.users).values({ phone, role });
  await audit(admin.id, "team.added", { type: "user", id: phone }, { role });
  revalidatePath("/admin/team");
  return { ok: true, message: `${phone} can now log in to the admin dashboard.` };
}

export async function changeTeamRoleAction(userId: string, role: "admin" | "super_admin" | "remove") {
  const admin = await requireSuperAdmin();
  if (userId === admin.id) return; // never lock yourself out
  const d = await db();
  if (role === "remove") {
    await d.update(schema.users).set({ role: "member", status: "suspended" }).where(eq(schema.users.id, userId));
    await d.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
  } else {
    await d.update(schema.users).set({ role }).where(eq(schema.users.id, userId));
  }
  await audit(admin.id, role === "remove" ? "team.removed" : "team.role_changed", { type: "user", id: userId }, { role });
  revalidatePath("/admin/team");
}
