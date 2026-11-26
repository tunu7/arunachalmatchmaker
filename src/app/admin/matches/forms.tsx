"use client";

import { useActionState, useState } from "react";
import { cancelMatchAction, createManualMatchAction, runMatchingNowAction, scheduleMeetingAction } from "./actions";
import { Alert } from "@/components/ui";

export function MeetingForm({ matchId, initial }: { matchId: string; initial: { scheduledAt: string; mode: string; venue: string; notes: string } | null }) {
  const [state, action, pending] = useActionState(scheduleMeetingAction.bind(null, matchId), {});
  const v = { ...initial, ...(state.values as Record<string, string> | undefined) };
  const err = (k: string) => state.errors?.[k] && <p className="mt-1 text-xs text-red-600">{state.errors[k]}</p>;
  return (
    <form action={action} className="space-y-3">
      {state.message && <Alert tone={state.ok ? "success" : "error"}>{state.message}</Alert>}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="scheduledAt" className="mb-1 block text-sm font-medium">
            Date & time (India)
          </label>
          <input id="scheduledAt" name="scheduledAt" type="datetime-local" defaultValue={v.scheduledAt ?? ""} className="input" />
          {err("scheduledAt")}
        </div>
        <div>
          <label htmlFor="mode" className="mb-1 block text-sm font-medium">
            How
          </label>
          <select id="mode" name="mode" defaultValue={v.mode ?? "in_person"} className="input">
            <option value="in_person">In person</option>
            <option value="phone">Phone call</option>
            <option value="video">Video call</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="venue" className="mb-1 block text-sm font-medium">
            Venue (for in-person)
          </label>
          <input id="venue" name="venue" defaultValue={v.venue ?? ""} placeholder="e.g. Café name, Ganga Market, Itanagar" className="input" />
          {err("venue")}
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="notes" className="mb-1 block text-sm font-medium">
            Note to both members (optional)
          </label>
          <textarea id="notes" name="notes" rows={2} defaultValue={v.notes ?? ""} className="input" />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="shareContacts" defaultChecked className="h-4 w-4 accent-brand-700" />
        Share their phone numbers with each other
      </label>
      <button className="btn btn-primary" disabled={pending}>
        {pending ? "Saving…" : initial ? "Update meeting" : "Set meeting & notify both"}
      </button>
    </form>
  );
}

export function CancelForm({ matchId, charged }: { matchId: string; charged: boolean }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(cancelMatchAction.bind(null, matchId), {});
  if (state.ok) return <Alert tone="success">{state.message}</Alert>;
  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="text-sm text-red-700 underline">
        Close this introduction…
      </button>
    );
  return (
    <form action={action} className="space-y-2">
      {state.message && <Alert tone="error">{state.message}</Alert>}
      <input name="reason" placeholder="Reason (team only)" className="input" />
      {state.errors?.reason && <p className="text-xs text-red-600">{state.errors.reason}</p>}
      {charged && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="returnCredits" defaultChecked className="h-4 w-4 accent-brand-700" />
          Give the used date back to both members
        </label>
      )}
      <div className="flex gap-2">
        <button className="btn btn-danger" disabled={pending}>
          {pending ? "Closing…" : "Close introduction"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn btn-secondary">
          Keep it
        </button>
      </div>
    </form>
  );
}

export function IntroduceForm({ aId, bId, suggestion }: { aId: string; bId: string; suggestion: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(createManualMatchAction.bind(null, aId, bId), {});
  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="btn btn-primary !px-3 !py-1.5 text-sm">
        Introduce…
      </button>
    );
  return (
    <form action={action} className="mt-3 w-full space-y-2">
      {state.message && <Alert tone="error">{state.message}</Alert>}
      <label className="block text-xs font-medium">“Why we matched you” — both will see this</label>
      <textarea name="whyMatched" rows={2} defaultValue={suggestion} maxLength={300} className="input text-sm" />
      <input name="adminNote" placeholder="Note for the team (optional)" className="input text-sm" />
      <div className="flex gap-2">
        <button className="btn btn-primary text-sm" disabled={pending}>
          {pending ? "Sending…" : "Send “Would you like to meet?” to both"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn btn-secondary text-sm">
          Cancel
        </button>
      </div>
    </form>
  );
}

export function RunNowButton() {
  const [state, action, pending] = useActionState(runMatchingNowAction, {});
  return (
    <form action={action} className="space-y-2">
      <button className="btn btn-secondary" disabled={pending}>
        {pending ? "Matching…" : "Run matching now"}
      </button>
      {state.message && <Alert tone={state.ok ? "success" : "info"}>{state.message}</Alert>}
    </form>
  );
}
