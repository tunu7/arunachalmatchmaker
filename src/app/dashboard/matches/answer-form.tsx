"use client";

import { useActionState, useState } from "react";
import { answerMatchAction } from "./actions";
import { Alert } from "@/components/ui";

export function AnswerForm({ matchId, firstName }: { matchId: string; firstName: string }) {
  const [state, action, pending] = useActionState(answerMatchAction.bind(null, matchId), {});
  const [confirmNo, setConfirmNo] = useState(false);

  return (
    <form action={action} className="space-y-3">
      {state.message && <Alert tone="error">{state.message}</Alert>}
      <p className="text-center font-serif text-xl text-brand-900">Would you like to meet {firstName}?</p>
      {!confirmNo ? (
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => setConfirmNo(true)} className="btn btn-secondary !py-3 text-base" disabled={pending}>
            No, thank you
          </button>
          <button name="answer" value="yes" className="btn btn-primary !py-3 text-base" disabled={pending}>
            {pending ? "Sending…" : "Yes, I’d like to meet"}
          </button>
        </div>
      ) : (
        <div className="space-y-3 rounded-xl bg-stone-50 p-4 text-center text-sm">
          <p>
            Are you sure? {firstName} will only be told that this introduction didn’t work out — never that you said no. No date will be used.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={() => setConfirmNo(false)} className="btn btn-secondary" disabled={pending}>
              Go back
            </button>
            <button name="answer" value="no" className="btn btn-danger" disabled={pending}>
              {pending ? "Sending…" : "Yes, say no"}
            </button>
          </div>
        </div>
      )}
      <p className="text-center text-xs text-stone-500">One date from your package is used only if you both say Yes.</p>
    </form>
  );
}
