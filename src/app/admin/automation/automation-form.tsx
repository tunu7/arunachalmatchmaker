"use client";

import { useActionState } from "react";
import { saveProfileReviewSettingsAction } from "../actions";
import { Alert, cx } from "@/components/ui";

type Setting = {
  mode: "off" | "suggest" | "auto";
  config: { minAge: number; minAgeMale: number; minAgeFemale: number; minPhotos: number; minAboutLength: number; useAi: boolean };
};

const MODES = [
  { value: "off", title: "Off", text: "No automatic checks. Admins review every profile by hand." },
  { value: "suggest", title: "Suggest", text: "Checks run and prepare a recommendation. An admin approves with one click." },
  { value: "auto", title: "Auto", text: "Clean profiles are approved automatically; under-age profiles are rejected; anything unusual goes to an admin." },
] as const;

export function AutomationForm({ initial, canEdit }: { initial: Setting; canEdit: boolean }) {
  const [state, action, pending] = useActionState(saveProfileReviewSettingsAction, {});
  const c = initial.config;

  return (
    <form action={action} className="space-y-5">
      {state.message && <Alert tone={state.ok ? "success" : "error"}>{state.message}</Alert>}
      {!canEdit && <Alert tone="info">Only the super admin can change these settings.</Alert>}

      <fieldset disabled={!canEdit} className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-3">
          {MODES.map((m) => (
            <label
              key={m.value}
              className={cx("cursor-pointer rounded-xl border border-stone-300 bg-white p-4 has-checked:border-brand-600 has-checked:bg-brand-50 has-checked:ring-2 has-checked:ring-brand-100")}
            >
              <input type="radio" name="mode" value={m.value} defaultChecked={initial.mode === m.value} className="sr-only" />
              <div className="font-semibold text-brand-900">{m.title}</div>
              <div className="mt-1 text-xs text-stone-600">{m.text}</div>
            </label>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <Num name="minAge" label="Minimum age (everyone)" value={c.minAge} />
          <Num name="minAgeMale" label="Minimum age — men" value={c.minAgeMale} help="Legal marriage age: 21" />
          <Num name="minAgeFemale" label="Minimum age — women" value={c.minAgeFemale} help="Legal marriage age: 18" />
          <Num name="minPhotos" label="Photos required" value={c.minPhotos} />
          <Num name="minAboutLength" label="“About me” min. characters" value={c.minAboutLength} />
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="useAi" defaultChecked={c.useAi} className="h-4 w-4 accent-brand-700" />
          Use AI photo and text checks (only the needed details are sent; no names, phone numbers or IDs)
        </label>

        {canEdit && (
          <button className="btn btn-primary" disabled={pending}>
            {pending ? "Saving…" : "Save settings"}
          </button>
        )}
      </fieldset>
    </form>
  );
}

function Num({ name, label, value, help }: { name: string; label: string; value: number; help?: string }) {
  return (
    <div>
      <label htmlFor={name} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      <input id={name} name={name} type="number" defaultValue={value} className="input" />
      {help && <p className="mt-1 text-xs text-stone-500">{help}</p>}
    </div>
  );
}
