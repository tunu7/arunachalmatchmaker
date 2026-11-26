"use client";

import Link from "next/link";
import { useActionState } from "react";
import { submitProfileAction } from "../actions";
import { Alert } from "@/components/ui";

export function SubmitForm({ missing, status, backHref }: { missing: { slug: string; title: string }[]; status: string; backHref: string }) {
  const [state, action, pending] = useActionState(submitProfileAction, {});

  if (status === "pending" || status === "approved") {
    return (
      <div className="space-y-4">
        <Alert tone="success">
          {status === "pending" ? "Your profile has been submitted and is being reviewed." : "Your profile is approved."}
        </Alert>
        <Link href="/dashboard" className="btn btn-primary">
          Go to my dashboard
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-5">
      {state.message && <Alert tone="error">{state.message}</Alert>}

      {missing.length > 0 ? (
        <div>
          <p className="mb-2 text-stone-700">Almost there! Please complete these sections first:</p>
          <ul className="space-y-1">
            {missing.map((m) => (
              <li key={m.slug}>
                <Link href={`/dashboard/profile/${m.slug}`} className="text-brand-700 underline">
                  {m.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <>
          <p className="text-stone-700">
            When you submit, our team will review your profile and photos — usually within 1–2 days. We’ll notify you as soon as it’s done.
          </p>
          <div className="space-y-3 rounded-xl bg-stone-50 p-4">
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="truthful" defaultChecked={state.values?.truthful === true} className="mt-0.5 h-4 w-4 accent-brand-700" />
              <span>The information and photos in my profile are true and are of me.</span>
            </label>
            {state.errors?.truthful && <p className="ml-6 text-sm text-red-600">{state.errors.truthful}</p>}
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="shareConsent" defaultChecked={state.values?.shareConsent === true} className="mt-0.5 h-4 w-4 accent-brand-700" />
              <span>
                I agree that Arunachal Matchmaker may show a short introduction (first name, age, community, occupation, main photo and a few lines about
                me), with a line on what we have in common (for example faith, community or where we live), to people the team proposes as my
                match. My contact details are shared only if we both say Yes.
              </span>
            </label>
            {state.errors?.shareConsent && <p className="ml-6 text-sm text-red-600">{state.errors.shareConsent}</p>}
          </div>
        </>
      )}

      <div className="flex items-center justify-between gap-3 border-t border-stone-100 pt-5">
        <Link href={backHref} className="btn btn-secondary">
          ← Back
        </Link>
        <button className="btn btn-primary" disabled={pending || missing.length > 0}>
          {pending ? "Submitting…" : "Submit for review"}
        </button>
      </div>
    </form>
  );
}
