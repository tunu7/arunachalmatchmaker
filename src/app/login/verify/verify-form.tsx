"use client";

import Link from "next/link";
import { useActionState } from "react";
import { resendOtpAction, verifyOtpAction } from "../actions";
import { Alert } from "@/components/ui";

export function VerifyForm({ isNewUser }: { isNewUser: boolean }) {
  const [state, action, pending] = useActionState(verifyOtpAction, {});
  const [resend, resendAction, resending] = useActionState(resendOtpAction, {});

  return (
    <div className="mt-6 space-y-4">
      <form action={action} className="space-y-4">
        {state.message && <Alert tone="error">{state.message}</Alert>}
        <div>
          <label htmlFor="code" className="mb-1 block text-sm font-medium">
            6-digit code
          </label>
          <input
            id="code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            pattern="\d{6}"
            defaultValue={(state.values?.code as string) ?? ""}
            className="input text-center font-mono text-2xl tracking-[0.5em]"
            aria-invalid={!!state.errors?.code}
            autoFocus
            required
          />
          {state.errors?.code && <p className="mt-1 text-sm text-red-600">{state.errors.code}</p>}
        </div>

        {isNewUser && (
          <div>
            <label className="flex items-start gap-2 text-sm text-stone-700">
              <input type="checkbox" name="agree" defaultChecked={state.values?.agree === true} className="mt-1 h-4 w-4 accent-brand-700" />
              <span>
                I am 18 or older and I agree to the{" "}
                <Link href="/terms" target="_blank" className="text-brand-700 underline">
                  Terms of service
                </Link>{" "}
                and{" "}
                <Link href="/privacy" target="_blank" className="text-brand-700 underline">
                  Privacy policy
                </Link>
                , including the review of my profile by the Arunachal Matchmaker team with the help of automated tools.
              </span>
            </label>
            {state.errors?.agree && <p className="mt-1 text-sm text-red-600">{state.errors.agree}</p>}
          </div>
        )}

        <button className="btn btn-primary w-full" disabled={pending}>
          {pending ? "Checking…" : isNewUser ? "Create account" : "Log in"}
        </button>
      </form>

      <form action={resendAction} className="text-center text-sm">
        {resend.message && <p className={resend.ok ? "mb-2 text-emerald-700" : "mb-2 text-red-600"}>{resend.message}</p>}
        <button className="text-brand-700 underline disabled:opacity-50" disabled={resending}>
          {resending ? "Sending…" : "Didn’t get it? Send a new code"}
        </button>
      </form>
    </div>
  );
}
