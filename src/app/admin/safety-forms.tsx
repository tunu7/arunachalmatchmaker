"use client";

import { useActionState, useState, useTransition } from "react";
import {
  addTeamMemberAction,
  adminDeleteMemberAction,
  changeTeamRoleAction,
  resolveReportAction,
  reviewIdAction,
  setSuspendedAction,
} from "./safety-actions";
import { Alert } from "@/components/ui";

export function IdReviewForm({ docId }: { docId: string }) {
  const [state, action, pending] = useActionState(reviewIdAction.bind(null, docId), {});
  if (state.ok) return <Alert tone="success">{state.message}</Alert>;
  return (
    <form action={action} className="space-y-3">
      {state.message && <Alert tone="error">{state.message}</Alert>}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="dobMatches" className="h-4 w-4 accent-brand-700" />
        Name and date of birth on the document match the profile
      </label>
      <input name="note" placeholder="Reason if rejecting (member sees this)" className="input text-sm" />
      {state.errors?.note && <p className="text-xs text-red-600">{state.errors.note}</p>}
      <div className="flex gap-2">
        <button name="decision" value="verified" className="btn btn-primary" disabled={pending}>
          Verify
        </button>
        <button name="decision" value="rejected" className="btn btn-danger" disabled={pending}>
          Reject
        </button>
      </div>
      <p className="text-xs text-stone-500">Either way, the file is deleted straight away — only the result is kept.</p>
    </form>
  );
}

export function ResolveReportForm({ reportId, reportedName }: { reportId: string; reportedName: string }) {
  const [state, action, pending] = useActionState(resolveReportAction.bind(null, reportId), {});
  if (state.ok) return <Alert tone="success">{state.message}</Alert>;
  return (
    <form action={action} className="space-y-2">
      {state.message && <Alert tone="error">{state.message}</Alert>}
      <textarea name="resolution" rows={2} placeholder="What did the team do? (e.g. called both members, warned…)" className="input text-sm" />
      {state.errors?.resolution && <p className="text-xs text-red-600">{state.errors.resolution}</p>}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="suspend" className="h-4 w-4 accent-brand-700" />
        Also suspend {reportedName}
      </label>
      <button className="btn btn-primary" disabled={pending}>
        {pending ? "Saving…" : "Mark resolved"}
      </button>
    </form>
  );
}

export function SuspendForm({ userId, suspended }: { userId: string; suspended: boolean }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(setSuspendedAction.bind(null, userId, !suspended), {});
  if (state.ok) return <Alert tone="success">{state.message}</Alert>;
  if (suspended)
    return (
      <form action={action}>
        <button className="btn btn-secondary" disabled={pending}>
          Reactivate account
        </button>
      </form>
    );
  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="btn btn-secondary">
        Suspend…
      </button>
    );
  return (
    <form action={action} className="space-y-2">
      {state.message && <Alert tone="error">{state.message}</Alert>}
      <input name="reason" placeholder="Reason (team only)" className="input text-sm" />
      {state.errors?.reason && <p className="text-xs text-red-600">{state.errors.reason}</p>}
      <button className="btn btn-danger" disabled={pending}>
        {pending ? "Suspending…" : "Suspend account"}
      </button>
    </form>
  );
}

export function AdminDeleteForm({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(adminDeleteMemberAction.bind(null, userId), {});
  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="text-sm text-red-700 underline">
        Delete account permanently…
      </button>
    );
  return (
    <form action={action} className="space-y-2 rounded-xl border border-red-200 bg-red-50 p-3">
      {state.message && <Alert tone="error">{state.message}</Alert>}
      <p className="text-xs text-red-900">Deletes the profile, photos, ID files and introductions. Payment records and invoices are kept.</p>
      <input name="reason" placeholder="Reason (e.g. member’s written request)" className="input text-sm" />
      {state.errors?.reason && <p className="text-xs text-red-600">{state.errors.reason}</p>}
      <input name="confirm" placeholder="Type DELETE" className="input text-sm" autoComplete="off" />
      {state.errors?.confirm && <p className="text-xs text-red-600">{state.errors.confirm}</p>}
      <button className="btn btn-danger" disabled={pending}>
        {pending ? "Deleting…" : "Delete permanently"}
      </button>
    </form>
  );
}

export function AddTeamForm() {
  const [state, action, pending] = useActionState(addTeamMemberAction, {});
  return (
    <form action={action} className="space-y-3">
      {state.message && <Alert tone={state.ok ? "success" : "error"}>{state.message}</Alert>}
      <div className="grid gap-3 sm:grid-cols-[1fr_200px_auto]">
        <div>
          <input name="phone" placeholder="Mobile number" defaultValue={(state.values?.phone as string) ?? ""} className="input" />
          {state.errors?.phone && <p className="mt-1 text-xs text-red-600">{state.errors.phone}</p>}
        </div>
        <select name="role" defaultValue={(state.values?.role as string) ?? "admin"} className="input">
          <option value="admin">Matchmaker (admin)</option>
          <option value="super_admin">Super admin</option>
        </select>
        <button className="btn btn-primary" disabled={pending}>
          Add
        </button>
      </div>
    </form>
  );
}

export function TeamRoleButtons({ userId, role }: { userId: string; role: string }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex gap-3 text-sm">
      <button
        disabled={pending}
        onClick={() => start(() => changeTeamRoleAction(userId, role === "admin" ? "super_admin" : "admin"))}
        className="text-brand-700 underline"
      >
        Make {role === "admin" ? "super admin" : "admin"}
      </button>
      <button
        disabled={pending}
        onClick={() => confirm("Remove this person's access to the admin dashboard?") && start(() => changeTeamRoleAction(userId, "remove"))}
        className="text-red-700 underline"
      >
        Remove access
      </button>
    </div>
  );
}
