"use client";

import { startTransition, useActionState } from "react";
import { saveBusinessSettingsAction } from "../billing-actions";
import { Alert } from "@/components/ui";
import type { BusinessSettings } from "@/lib/billing";

export function BusinessForm({ initial, canEdit }: { initial: BusinessSettings; canEdit: boolean }) {
  const [state, action, pending] = useActionState(saveBusinessSettingsAction, {});
  const v = (k: keyof BusinessSettings) => (state.values?.[k] as string) ?? String(initial[k] ?? "");
  const err = (k: string) => state.errors?.[k] && <p className="mt-1 text-xs text-red-600">{state.errors[k]}</p>;
  const field = (k: keyof BusinessSettings, label: string, help?: string) => (
    <div>
      <label htmlFor={k} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      <input id={k} name={k} defaultValue={v(k)} className="input" />
      {help && !state.errors?.[k] && <p className="mt-1 text-xs text-stone-500">{help}</p>}
      {err(k)}
    </div>
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="space-y-4"
    >
      {state.message && <Alert tone={state.ok ? "success" : "error"}>{state.message}</Alert>}
      {!canEdit && <Alert tone="info">Only the super admin can change these details.</Alert>}
      <fieldset disabled={!canEdit} className="grid gap-4 sm:grid-cols-2">
        {field("legalName", "Business / legal name")}
        {field("state", "State", "Used to choose CGST+SGST (same state) or IGST")}
        <div className="sm:col-span-2">
          <label htmlFor="address" className="mb-1 block text-sm font-medium">
            Address
          </label>
          <textarea id="address" name="address" rows={3} defaultValue={v("address")} className="input" />
        </div>
        {field("supportEmail", "Support email on invoices")}
        {field("invoicePrefix", "Invoice number prefix", "Invoices look like AM/2026-27/00001")}
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input
            type="checkbox"
            name="gstEnabled"
            defaultChecked={state.values ? state.values.gstEnabled === "on" : initial.gstEnabled}
            className="h-4 w-4 accent-brand-700"
          />
          The business is GST-registered — show GST on invoices (prices stay GST-inclusive)
        </label>
        {field("gstin", "GSTIN")}
        {field("gstRatePercent", "GST rate %")}
        {field("sacCode", "SAC code", "Ask your CA for the right code for matchmaking services")}
        <h3 className="pt-2 font-semibold text-brand-900 sm:col-span-2">Grievance officer (shown on the privacy page — required by the DPDP Act)</h3>
        {field("grievanceName", "Name")}
        {field("grievanceEmail", "Email")}
        {field("grievancePhone", "Phone")}
      </fieldset>
      {canEdit && (
        <button className="btn btn-primary" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </button>
      )}
    </form>
  );
}
