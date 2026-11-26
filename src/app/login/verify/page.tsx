import { demoShortcutsAllowed } from "@/lib/env";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { maskPhone } from "@/lib/auth";
import { VerifyForm } from "./verify-form";

export const metadata: Metadata = { title: "Enter your code" };

export default async function VerifyPage() {
  const jar = await cookies();
  const phone = jar.get("am_login_phone")?.value;
  if (!phone) redirect("/login");
  const devCode = demoShortcutsAllowed() ? jar.get("am_dev_otp")?.value : undefined;

  const d = await db();
  const [existing] = await d.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.phone, phone));

  return (
    <>
      <h1 className="font-serif text-2xl font-semibold text-brand-900">Enter your code</h1>
      <p className="mt-1 text-sm text-stone-600">
        We sent a 6-digit code to <strong>{maskPhone(phone)}</strong>.{" "}
        <Link href="/login" className="text-brand-700 underline">
          Change number
        </Link>
      </p>
      {devCode && (
        <p className="mt-4 rounded-lg border border-dashed border-sky-300 bg-sky-50 px-3 py-2 text-sm text-sky-900">
          Development mode (no SMS provider yet): your code is <strong className="font-mono tracking-widest">{devCode}</strong>
        </p>
      )}
      <VerifyForm isNewUser={!existing} />
    </>
  );
}
