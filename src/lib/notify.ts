import "server-only";
import { eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";

export type NotificationType =
  | "registration_received"
  | "profile_submitted"
  | "profile_approved"
  | "profile_changes_requested"
  | "profile_rejected"
  | "admin_profile_flagged"
  | "admin_profile_ready"
  | "payment_success"
  | "payment_failed"
  | "membership_refunded"
  | "admin_payment_received"
  | "admin_payment_problem"
  | "match_proposed"
  | "match_reminder"
  | "match_closed"
  | "match_both_yes"
  | "meeting_scheduled"
  | "meeting_reminder"
  | "feedback_request"
  | "admin_match_suggestions"
  | "admin_match_digest"
  | "admin_match_problem"
  | "admin_both_yes"
  | "admin_feedback"
  | "id_verified"
  | "id_rejected"
  | "admin_safety_report"
  | "admin_id_submitted";

type Message = { title: string; body: string; link?: string };

const SITE = () => process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

/**
 * The single way features send notifications (see CLAUDE.md).
 * Writes the in-app notification, then delivers by email (WhatsApp/SMS arrive with the provider in Phase 3).
 */
export async function notify(userId: string, type: NotificationType, msg: Message) {
  const d = await db();
  const [n] = await d
    .insert(schema.notifications)
    .values({ userId, type, title: msg.title, body: msg.body, link: msg.link })
    .returning();
  const [user] = await d.select({ email: schema.users.email }).from(schema.users).where(eq(schema.users.id, userId));

  const email = await sendEmail(user?.email ?? null, msg);
  await d.insert(schema.notificationDeliveries).values({ notificationId: n.id, channel: "email", ...email });
  return n;
}

/** Notify every admin and super admin. */
export async function notifyAdmins(type: NotificationType, msg: Message) {
  const d = await db();
  const admins = await d
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(inArray(schema.users.role, ["admin", "super_admin"]));
  await Promise.all(admins.map((a) => notify(a.id, type, msg)));
}

async function sendEmail(
  to: string | null,
  msg: Message,
): Promise<{ status: "sent" | "failed" | "skipped"; providerMessageId?: string; error?: string }> {
  if (!to) return { status: "skipped", error: "no email address" };
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) {
    if (process.env.NODE_ENV !== "production") console.log(`[email:dev] to=${to} — ${msg.title}: ${msg.body}`);
    return { status: "skipped", error: "email provider not configured" };
  }
  const link = msg.link ? `<p><a href="${SITE()}${msg.link}">Open Arunachal Matchmaker</a></p>` : "";
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to,
        subject: msg.title,
        html: `<p>${escapeHtml(msg.body)}</p>${link}<p style="color:#888">Arunachal Matchmaker</p>`,
      }),
    });
    const json = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    return res.ok ? { status: "sent", providerMessageId: json.id } : { status: "failed", error: json.message ?? `HTTP ${res.status}` };
  } catch (e) {
    return { status: "failed", error: e instanceof Error ? e.message : String(e) };
  }
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
