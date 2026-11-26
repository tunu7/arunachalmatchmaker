"use client";

import { startTransition, useActionState } from "react";
import { savePackageAction } from "../billing-actions";
import { Alert } from "@/components/ui";

type Pkg = {
  id: string;
  name: string;
  slug: string;
  pricePaise: number;
  credits: number;
  validityDays: number;
  features: string[];
  sortOrder: number;
  isActive: boolean;
};

export function PackageForm({ pkg, canEdit }: { pkg: Pkg | null; canEdit: boolean }) {
  const [state, action, pending] = useActionState(savePackageAction.bind(null, pkg?.id ?? null), {});
  const v = (k: string, fallback: string | number) => (state.values?.[k] as string) ?? String(fallback);
  const err = (k: string) => state.errors?.[k] && <p className="mt-1 text-xs text-red-600">{state.errors[k]}</p>;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="space-y-3"
    >
      {state.message && <Alert tone={state.ok ? "success" : "error"}>{state.message}</Alert>}
      <fieldset disabled={!canEdit} className="grid grid-cols-2 gap-3 sm:grid-cols-6">
        <div className="col-span-2">
          <label className="mb-1 block text-xs font-medium">Name</label>
          <input name="name" defaultValue={v("name", pkg?.name ?? "")} className="input" />
          {err("name")}
        </div>
        <div className="col-span-2">
          <label className="mb-1 block text-xs font-medium">Short name (URL)</label>
          <input name="slug" defaultValue={v("slug", pkg?.slug ?? "")} className="input" />
          {err("slug")}
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium">Price ₹ (incl. GST)</label>
          <input name="priceRupees" type="number" min={0} step="1" defaultValue={v("priceRupees", pkg ? pkg.pricePaise / 100 : 0)} className="input" />
          {err("priceRupees")}
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium">Order</label>
          <input name="sortOrder" type="number" defaultValue={v("sortOrder", pkg?.sortOrder ?? 10)} className="input" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium">Dates</label>
          <input name="credits" type="number" min={1} defaultValue={v("credits", pkg?.credits ?? 3)} className="input" />
          {err("credits")}
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium">Valid (days)</label>
          <input name="validityDays" type="number" min={1} defaultValue={v("validityDays", pkg?.validityDays ?? 90)} className="input" />
          {err("validityDays")}
        </div>
        <div className="col-span-2 sm:col-span-4">
          <label className="mb-1 block text-xs font-medium">Features (one per line)</label>
          <textarea name="features" rows={4} defaultValue={v("features", pkg?.features.join("\n") ?? "")} className="input" />
        </div>
        <label className="col-span-2 flex items-center gap-2 text-sm sm:col-span-6">
          <input type="checkbox" name="isActive" defaultChecked={state.values ? state.values.isActive === "on" : (pkg?.isActive ?? true)} className="h-4 w-4 accent-brand-700" />
          Show on website and allow purchase
        </label>
      </fieldset>
      {canEdit && (
        <button className="btn btn-primary" disabled={pending}>
          {pending ? "Saving…" : pkg ? "Save package" : "Create package"}
        </button>
      )}
    </form>
  );
}
