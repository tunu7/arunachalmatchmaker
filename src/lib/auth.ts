import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { sendOtp } from "./sms";

const SESSION_COOKIE = "am_session";
const SESSION_DAYS = 30;
const OTP_MINUTES = 10;
const OTP_MAX_ATTEMPTS = 5;
const OTP_MAX_PER_15_MIN = 3;

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s && process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET is not set");
  return s ?? "dev-only-secret-change-me";
}

const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

/** Accepts "98765 43210", "09876543210", "+91 98765 43210", or any +<country> number. Returns E.164 or null. */
export function normalizePhone(input: string): string | null {
  const raw = input.replace(/[\s\-()]/g, "");
  if (/^\+[1-9]\d{7,14}$/.test(raw)) return raw;
  const digits = raw.replace(/^0+/, "").replace(/^91(?=\d{10}$)/, "");
  if (/^[6-9]\d{9}$/.test(digits)) return `+91${digits}`;
  return null;
}

/** "+919876543210" → "+91 98xxxxxx10" */
export function maskPhone(phone: string) {
  if (phone.startsWith("+91") && phone.length === 13) return `+91 ${phone.slice(3, 5)}xxxxxx${phone.slice(-2)}`;
  return phone.slice(0, 4) + "x".repeat(Math.max(0, phone.length - 6)) + phone.slice(-2);
}

// ---------- OTP ----------

export async function requestOtp(phone: string): Promise<{ ok: true; devCode?: string } | { ok: false; error: string }> {
  const d = await db();
  const [{ recent }] = await d
    .select({ recent: sql<number>`count(*)::int` })
    .from(schema.otpCodes)
    .where(and(eq(schema.otpCodes.phone, phone), gt(schema.otpCodes.createdAt, new Date(Date.now() - 15 * 60_000))));
  if (recent >= OTP_MAX_PER_15_MIN) {
    return { ok: false, error: "Too many codes requested. Please wait 15 minutes and try again." };
  }
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await d.insert(schema.otpCodes).values({
    phone,
    codeHash: sha256(`${phone}:${code}:${secret()}`),
    expiresAt: new Date(Date.now() + OTP_MINUTES * 60_000),
  });
  const sent = await sendOtp(phone, code);
  if (!sent.ok) return { ok: false, error: "We couldn't send the code. Please try again in a moment." };
  return { ok: true, devCode: sent.devMode ? code : undefined };
}

export async function verifyOtp(phone: string, code: string): Promise<boolean> {
  const d = await db();
  const [row] = await d
    .select()
    .from(schema.otpCodes)
    .where(and(eq(schema.otpCodes.phone, phone), isNull(schema.otpCodes.consumedAt), gt(schema.otpCodes.expiresAt, new Date())))
    .orderBy(sql`${schema.otpCodes.createdAt} desc`)
    .limit(1);
  if (!row || row.attempts >= OTP_MAX_ATTEMPTS) return false;

  const expected = Buffer.from(row.codeHash);
  const actual = Buffer.from(sha256(`${phone}:${code}:${secret()}`));
  const match = expected.length === actual.length && timingSafeEqual(expected, actual);
  await d
    .update(schema.otpCodes)
    .set(match ? { consumedAt: new Date() } : { attempts: row.attempts + 1 })
    .where(eq(schema.otpCodes.id, row.id));
  return match;
}

// ---------- Sessions ----------

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  const d = await db();
  await d.insert(schema.sessions).values({ userId, tokenHash: sha256(token), expiresAt });
  await d.update(schema.users).set({ lastLoginAt: new Date() }).where(eq(schema.users.id, userId));
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const d = await db();
    await d.delete(schema.sessions).where(eq(schema.sessions.tokenHash, sha256(token)));
  }
  jar.delete(SESSION_COOKIE);
}

export const getCurrentUser = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const d = await db();
  const [row] = await d
    .select({ user: schema.users })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.sessions.userId, schema.users.id))
    .where(and(eq(schema.sessions.tokenHash, sha256(token)), gt(schema.sessions.expiresAt, new Date())))
    .limit(1);
  if (!row || row.user.status !== "active") return null;
  return row.user;
});

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export const isAdminRole = (role: string) => role === "admin" || role === "super_admin";

export async function requireAdmin() {
  const user = await requireUser();
  if (!isAdminRole(user.role)) redirect("/dashboard");
  return user;
}

export async function requireSuperAdmin() {
  const user = await requireUser();
  if (user.role !== "super_admin") redirect("/admin");
  return user;
}

export const SESSION_COOKIE_NAME = SESSION_COOKIE;
