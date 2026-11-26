"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { createSession, destroySession, isAdminRole, normalizePhone, requestOtp, verifyOtp } from "@/lib/auth";
import { requestMeta, audit } from "@/lib/audit";
import { notify, notifyAdmins } from "@/lib/notify";
import { CONSENT_VERSION } from "@/lib/options";
import type { FormState } from "@/lib/validation";

const PHONE_COOKIE = "am_login_phone";
const DEV_OTP_COOKIE = "am_dev_otp";
const shortCookie = { httpOnly: true, sameSite: "lax" as const, path: "/", maxAge: 600, secure: process.env.NODE_ENV === "production" };

export async function requestOtpAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const phone = normalizePhone(String(fd.get("phone") ?? ""));
  if (!phone) return { errors: { phone: "Enter a valid 10-digit mobile number" }, values: { phone: fd.get("phone") } };

  const res = await requestOtp(phone);
  if (!res.ok) return { message: res.error, values: { phone: fd.get("phone") } };

  const jar = await cookies();
  jar.set(PHONE_COOKIE, phone, shortCookie);
  if (res.devCode) jar.set(DEV_OTP_COOKIE, res.devCode, shortCookie);
  redirect("/login/verify");
}

export async function resendOtpAction(): Promise<FormState> {
  const jar = await cookies();
  const phone = jar.get(PHONE_COOKIE)?.value;
  if (!phone) redirect("/login");
  const res = await requestOtp(phone);
  if (!res.ok) return { message: res.error };
  if (res.devCode) jar.set(DEV_OTP_COOKIE, res.devCode, shortCookie);
  return { ok: true, message: "A new code has been sent." };
}

export async function verifyOtpAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const jar = await cookies();
  const phone = jar.get(PHONE_COOKIE)?.value;
  if (!phone) redirect("/login");

  const code = String(fd.get("code") ?? "").replace(/\D/g, "");
  const agreed = fd.get("agree") === "on";
  const values = { code, agree: agreed }; // React resets the form after an action: send values back so nothing is lost
  if (code.length !== 6) return { errors: { code: "Enter the 6-digit code" }, values };

  const d = await db();
  const [existing] = await d.select().from(schema.users).where(eq(schema.users.phone, phone));
  if (!existing && !agreed) {
    return { errors: { agree: "Please confirm you are 18+ and accept the terms and privacy policy" }, values };
  }

  if (!(await verifyOtp(phone, code))) {
    return { errors: { code: "That code is incorrect or has expired" }, values: { ...values, code: "" } };
  }

  let user = existing;
  if (!user) {
    [user] = await d.insert(schema.users).values({ phone, phoneVerifiedAt: new Date() }).returning();
    const meta = await requestMeta();
    await d.insert(schema.consents).values({ userId: user.id, purpose: "terms_privacy", version: CONSENT_VERSION, ...meta });
    await notify(user.id, "registration_received", {
      title: "Welcome to Arunachal Matchmaker",
      body: "Thank you for registering. Complete your profile and submit it for review — it takes about 10 minutes.",
      link: "/dashboard/profile/basics",
    });
    await notifyAdmins("registration_received", { title: "New registration", body: `A new member registered (${phone.slice(0, 5)}…).`, link: "/admin/members" });
  } else if (!user.phoneVerifiedAt) {
    await d.update(schema.users).set({ phoneVerifiedAt: new Date() }).where(eq(schema.users.id, user.id));
  }

  if (user.status !== "active") return { message: "This account is not active. Please contact us." };

  await createSession(user.id);
  await audit(user.id, "auth.login");
  jar.delete(PHONE_COOKIE);
  jar.delete(DEV_OTP_COOKIE);
  redirect(isAdminRole(user.role) ? "/admin" : "/dashboard");
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}
