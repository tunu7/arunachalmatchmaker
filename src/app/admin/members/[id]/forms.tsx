"use client";

import { useActionState, useState, useTransition } from "react";
import { reviewDecisionAction, addAdminNoteAction, rerunAutomatedReviewAction } from "../../actions";
import { Alert, cx } from "@/components/ui";

export function DecisionForm({ profileId, current, suggestedNote }: { profileId: string; current: string; suggestedNote?: string }) {
  const [state, action, pending] = useActionState(reviewDecisionAction.bind(null, profileId), {});
  const [decision, setDecision] = useState(current === "pending" ? "approved" : "");

  const options = [
    { value: "approved", label: "Approve", tone: "has-checked:bg-emerald-50 has-checked:border-emerald-500" },
    { value: "changes_requested", label: "Ask for changes", tone: "has-checked:bg-orange-50 has-checked:border-orange-500" },
    { value: "rejected", label: "Reject", tone: "has-checked:bg-red-50 has-checked:border-red-500" },
  ];

  return (
    <form action={action} className="space-y-3">
      {state.message && <Alert tone={state.ok ? "success" : "error"}>{state.message}</Alert>}
      <div className="grid grid-cols-3 gap-2">
        {options.map((o) => (
          <label key={o.value} className={cx("cursor-pointer rounded-lg border border-stone-300 bg-white px-2 py-2 text-center text-sm font-semibold", o.tone)}>
            <input type="radio" name="decision" value={o.value} className="sr-only" checked={decision === o.value} onChange={() => setDecision(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
      {decision && decision !== "approved" && (
        <div>
          <label htmlFor="note" className="mb-1 block text-sm font-medium">
            Message to the member
          </label>
          <textarea id="note" name="note" rows={3} className="input" defaultValue={suggestedNote} aria-invalid={!!state.errors?.note} />
          {state.errors?.note && <p className="mt-1 text-sm text-red-600">{state.errors.note}</p>}
        </div>
      )}
      <button className="btn btn-primary w-full" disabled={pending || !decision}>
        {pending ? "Saving…" : "Save decision"}
      </button>
    </form>
  );
}

export function NoteForm({ profileId }: { profileId: string }) {
  const [state, action, pending] = useActionState(addAdminNoteAction.bind(null, profileId), {});
  return (
    <form action={action} className="space-y-2">
      <textarea name="body" rows={2} className="input" placeholder="Private note for the team (never shown to the member)" />
      {state.errors?.body && <p className="text-sm text-red-600">{state.errors.body}</p>}
      <button className="btn btn-secondary" disabled={pending}>
        {pending ? "Adding…" : "Add note"}
      </button>
    </form>
  );
}

export function RerunButton({ profileId }: { profileId: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" className="text-sm text-brand-700 underline disabled:opacity-50" disabled={pending} onClick={() => start(() => rerunAutomatedReviewAction(profileId))}>
      {pending ? "Running checks…" : "Run checks again"}
    </button>
  );
}
