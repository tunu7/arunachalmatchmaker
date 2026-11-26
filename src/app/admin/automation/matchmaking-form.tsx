"use client";

import { useActionState } from "react";
import { saveMatchmakingSettingsAction } from "../matches/actions";
import { Alert, cx } from "@/components/ui";

type Setting = {
  mode: "off" | "suggest" | "auto";
  config: { respondDays: number; reminderAfterHours: number; cooloffDays: number; minScore: number; useAi: boolean; requireBothPaid: boolean };
};

const MODES = [
  { value: "off", title: "Off", text: "No daily run. The team builds every introduction by hand." },
  { value: "suggest", title: "Suggest", text: "Daily run prepares suggestions. The team approves, swaps or rejects each one." },
  { value: "auto", title: "Auto", text: "Daily run sends the best suggestion to both members straight away. The team sees everything on the board." },
] as const;

export function MatchmakingForm({ initial, canEdit }: { initial: Setting; canEdit: boolean }) {
  const [state, action, pending] = useActionState(saveMatchmakingSettingsAction, {});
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
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Num name="respondDays" label="Days to answer" value={c.respondDays} />
          <Num name="reminderAfterHours" label="Reminder after (hours)" value={c.reminderAfterHours} />
          <Num name="cooloffDays" label="Pause after a No (days)" value={c.cooloffDays} />
          <Num name="minScore" label="Minimum score" value={c.minScore} />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="requireBothPaid" defaultChecked={c.requireBothPaid} className="h-4 w-4 accent-brand-700" />
          Both people need dates left in an active package
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="useAi" defaultChecked={c.useAi} className="h-4 w-4 accent-brand-700" />
          Use AI to pick between the top candidates and write “why we matched you”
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

function Num({ name, label, value }: { name: string; label: string; value: number }) {
  return (
    <div>
      <label htmlFor={name} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      <input id={name} name={name} type="number" defaultValue={value} className="input" />
    </div>
  );
}
