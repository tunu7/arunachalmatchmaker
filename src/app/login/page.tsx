import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser, isAdminRole } from "@/lib/auth";
import { PhoneForm } from "./phone-form";

export const metadata: Metadata = { title: "Log in or register" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const user = await getCurrentUser();
  if (user) redirect(isAdminRole(user.role) ? "/admin" : "/dashboard");
  const { register } = await searchParams;

  return (
    <>
      <h1 className="font-serif text-2xl font-semibold text-brand-900">{register ? "Create your free account" : "Welcome back"}</h1>
      <p className="mt-1 text-sm text-stone-600">Enter your mobile number. We’ll send you a 6-digit code — no password needed.</p>
      <PhoneForm />
    </>
  );
}
