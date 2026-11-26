"use client";

import { useActionState } from "react";
import { requestOtpAction } from "./actions";
import { Alert } from "@/components/ui";

export function PhoneForm() {
  const [state, action, pending] = useActionState(requestOtpAction, {});
  return (
    <form action={action} className="mt-6 space-y-4">
      {state.message && <Alert tone="error">{state.message}</Alert>}
      <div>
        <label htmlFor="phone" className="mb-1 block text-sm font-medium">
          Mobile number
        </label>
        <div className="flex">
          <span className="inline-flex items-center rounded-l-lg border border-r-0 border-stone-300 bg-stone-50 px-3 text-sm text-stone-600">+91</span>
          <input
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="98765 43210"
            defaultValue={(state.values?.phone as string) ?? ""}
            aria-invalid={!!state.errors?.phone}
            aria-describedby="phone-error"
            className="input !rounded-l-none"
            required
          />
        </div>
        {state.errors?.phone && (
          <p id="phone-error" className="mt-1 text-sm text-red-600">
            {state.errors.phone}
          </p>
        )}
        <p className="mt-1 text-xs text-stone-500">Outside India? Enter your number with the country code, e.g. +44…</p>
      </div>
      <button className="btn btn-primary w-full" disabled={pending}>
        {pending ? "Sending code…" : "Send code"}
      </button>
    </form>
  );
}
