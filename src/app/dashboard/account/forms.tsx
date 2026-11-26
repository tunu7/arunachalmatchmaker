"use client";

import { useActionState, useState, useTransition } from "react";
import { deleteMyAccountAction, setPausedAction, uploadIdAction } from "./actions";
import { Alert } from "@/components/ui";

const DOC_TYPES = [
  { value: "aadhaar_masked", label: "Aadhaar (masked — only last 4 digits visible)" },
  { value: "voter_id", label: "Voter ID" },
  { value: "passport", label: "Passport" },
  { value: "driving_licence", label: "Driving licence" },
  { value: "pan", label: "PAN card" },
];

export function IdUploadForm() {
  const [state, action, pending] = useActionState(uploadIdAction, {});
  if (state.ok) return <Alert tone="success">{state.message}</Alert>;
  return (
    <form action={action} className="space-y-3">
      {state.message && <Alert tone="error">{state.message}</Alert>}
      <div>
        <label htmlFor="docType" className="mb-1 block text-sm font-medium">
          Document
        </label>
        <select id="docType" name="docType" defaultValue={(state.values?.docType as string) ?? ""} className="input">
          <option value="">Choose…</option>
          {DOC_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
        {state.errors?.docType && <p className="mt-1 text-xs text-red-600">{state.errors.docType}</p>}
      </div>
      <div>
        <label htmlFor="file" className="mb-1 block text-sm font-medium">
          Photo or PDF of the document
        </label>
        <input id="file" name="file" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="block w-full text-sm" />
        {state.errors?.file && <p className="mt-1 text-xs text-red-600">{state.errors.file}</p>}
      </div>
      <p className="text-xs text-stone-500">
        For Aadhaar, please use a <strong>masked Aadhaar</strong> (download it from the UIDAI website). Only our team sees the file, and we delete it as soon
        as we have checked it.
      </p>
      <button className="btn btn-primary" disabled={pending}>
        {pending ? "Uploading…" : "Send for verification"}
      </button>
    </form>
  );
}

export function PauseToggle({ paused }: { paused: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button onClick={() => start(() => setPausedAction(!paused))} disabled={pending} className={paused ? "btn btn-primary" : "btn btn-secondary"}>
      {pending ? "Saving…" : paused ? "Resume matchmaking" : "Pause matchmaking"}
    </button>
  );
}

export function DeleteAccountForm() {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(deleteMyAccountAction, {});
  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="btn btn-danger">
        Delete my account…
      </button>
    );
  return (
    <form action={action} className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-4">
      {state.message && <Alert tone="error">{state.message}</Alert>}
      <p className="text-sm text-red-900">
        This permanently deletes your profile, photos, preferences, introductions and notifications, and any dates left in your package. It can’t be undone.
        We keep payment records and invoices because the law requires it.
      </p>
      <div>
        <label htmlFor="reason" className="mb-1 block text-sm font-medium">
          Why are you leaving? (optional)
        </label>
        <input id="reason" name="reason" className="input" placeholder="e.g. I found my partner 💛" />
      </div>
      <div>
        <label htmlFor="confirm" className="mb-1 block text-sm font-medium">
          Type DELETE to confirm
        </label>
        <input id="confirm" name="confirm" className="input" autoComplete="off" />
        {state.errors?.confirm && <p className="mt-1 text-xs text-red-600">{state.errors.confirm}</p>}
      </div>
      <div className="flex gap-2">
        <button className="btn btn-danger" disabled={pending}>
          {pending ? "Deleting…" : "Permanently delete"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn btn-secondary">
          Cancel
        </button>
      </div>
    </form>
  );
}
