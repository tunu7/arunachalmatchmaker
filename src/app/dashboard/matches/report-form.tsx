"use client";

import { useActionState, useState } from "react";
import { blockReportAction } from "./actions";
import { Alert } from "@/components/ui";

const CATEGORIES = [
  { value: "inappropriate_behaviour", label: "Rude or inappropriate behaviour" },
  { value: "harassment", label: "Harassment or unwanted contact" },
  { value: "asked_for_money", label: "Asked for money" },
  { value: "fake_profile", label: "Profile seems fake or details are wrong" },
  { value: "safety_concern", label: "I felt unsafe" },
  { value: "other", label: "Something else" },
];

export function ReportForm({ matchId, firstName }: { matchId: string; firstName: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(blockReportAction.bind(null, matchId), {});
  if (state.ok) return <Alert tone="success">{state.message}</Alert>;
  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="text-sm text-stone-500 underline">
        Report or block {firstName}
      </button>
    );
  return (
    <form action={action} className="space-y-3">
      <h2 className="font-semibold text-brand-900">Report or block {firstName}</h2>
      {state.message && <Alert tone="error">{state.message}</Alert>}
      <select name="category" defaultValue="" className="input">
        <option value="">Don’t report — just block</option>
        {CATEGORIES.map((c) => (
          <option key={c.value} value={c.value}>
            {c.label}
          </option>
        ))}
      </select>
      <textarea name="details" rows={3} maxLength={1000} placeholder="What happened? (only our team sees this)" className="input" />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="block" defaultChecked className="h-4 w-4 accent-brand-700" />
        Block {firstName} — we’ll never introduce you again, and this introduction closes
      </label>
      <p className="text-xs text-stone-500">{firstName} is never told who reported or blocked them. If you are in danger, call 112.</p>
      <div className="flex gap-2">
        <button className="btn btn-danger" disabled={pending}>
          {pending ? "Sending…" : "Send"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn btn-secondary">
          Cancel
        </button>
      </div>
    </form>
  );
}
