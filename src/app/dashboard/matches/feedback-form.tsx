"use client";

import { useActionState } from "react";
import { feedbackAction } from "./actions";
import { Alert } from "@/components/ui";

const OUTCOMES = [
  { value: "want_to_meet_again", label: "It went well — I’d like to meet again" },
  { value: "not_a_fit", label: "We weren’t a good fit" },
  { value: "no_show", label: "They didn’t come" },
  { value: "other", label: "Something else" },
];

export function FeedbackForm({ matchId, firstName }: { matchId: string; firstName: string }) {
  const [state, action, pending] = useActionState(feedbackAction.bind(null, matchId), {});
  if (state.ok) return <Alert tone="success">{state.message}</Alert>;
  const v = state.values ?? {};

  return (
    <form action={action} className="space-y-4">
      <h2 className="font-semibold text-brand-900">How did it go with {firstName}?</h2>
      {state.message && <Alert tone="error">{state.message}</Alert>}
      <div className="space-y-2">
        {OUTCOMES.map((o) => (
          <label key={o.value} className="flex cursor-pointer items-center gap-3 rounded-xl border border-stone-200 p-3 text-sm has-checked:border-brand-600 has-checked:bg-brand-50">
            <input type="radio" name="outcome" value={o.value} defaultChecked={v.outcome === o.value} className="accent-brand-700" />
            {o.label}
          </label>
        ))}
        {state.errors?.outcome && <p className="text-xs text-red-600">{state.errors.outcome}</p>}
      </div>
      <div>
        <label htmlFor="rating" className="mb-1 block text-sm font-medium">
          How was the meeting arranged by our team? (optional)
        </label>
        <select id="rating" name="rating" defaultValue={(v.rating as string) ?? ""} className="input">
          <option value="">—</option>
          <option value="5">Excellent</option>
          <option value="4">Good</option>
          <option value="3">OK</option>
          <option value="2">Not great</option>
          <option value="1">Poor</option>
        </select>
      </div>
      <div>
        <label htmlFor="comment" className="mb-1 block text-sm font-medium">
          Anything you’d like our team to know? (private, optional)
        </label>
        <textarea id="comment" name="comment" rows={3} defaultValue={(v.comment as string) ?? ""} className="input" />
      </div>
      <button className="btn btn-primary" disabled={pending}>
        {pending ? "Sending…" : "Send feedback"}
      </button>
    </form>
  );
}
