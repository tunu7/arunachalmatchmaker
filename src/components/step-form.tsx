"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import type { FormState } from "@/lib/validation";
import type { Option } from "@/lib/options";
import { Alert, cx } from "./ui";

export type Field =
  | { type: "text" | "email" | "date" | "number" | "tel"; name: string; label: string; required?: boolean; help?: string; placeholder?: string; min?: number; max?: number; half?: boolean }
  | { type: "textarea"; name: string; label: string; required?: boolean; help?: string; placeholder?: string; rows?: number; minLength?: number }
  | { type: "select"; name: string; label: string; options: Option[]; required?: boolean; help?: string; half?: boolean }
  | { type: "yesno"; name: string; label: string; required?: boolean; help?: string; half?: boolean }
  | { type: "checkboxes"; name: string; label: string; options: Option[]; help?: string }
  | { type: "checkbox"; name: string; label: string; help?: string }
  | { type: "tribe-clan"; tribes: { id: string; name: string; enforceClanExogamy: boolean; clans: { id: string; name: string }[] }[] }
  | { type: "heading"; label: string; help?: string };

type Values = Record<string, unknown>;

export function StepForm({
  action,
  fields,
  initial,
  backHref,
  submitLabel = "Save & continue",
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  fields: Field[];
  initial: Values;
  backHref?: string;
  submitLabel?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const values = { ...initial, ...(state.values ?? {}) };
  const errors = state.errors ?? {};

  return (
    <form
      // Submit via a transition instead of `action=` so React does not reset the form:
      // after a validation error, everything the member typed and selected stays in place.
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
      }}
      className="space-y-5"
      noValidate
    >
      {state.message && <Alert tone={state.ok ? "success" : "error"}>{state.message}</Alert>}
      {Object.keys(errors).length > 0 && !state.message && <Alert tone="error">Please fix the highlighted fields.</Alert>}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {fields.map((f, i) => (
          <FieldView key={"name" in f ? f.name : `${f.type}-${i}`} field={f} values={values} errors={errors} />
        ))}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-stone-100 pt-5">
        {backHref ? (
          <Link href={backHref} className="btn btn-secondary">
            ← Back
          </Link>
        ) : (
          <span />
        )}
        <button className="btn btn-primary" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

function FieldView({ field: f, values, errors }: { field: Field; values: Values; errors: Record<string, string> }) {
  if (f.type === "heading") {
    return (
      <div className="pt-2 sm:col-span-2">
        <h3 className="font-serif text-lg font-semibold text-brand-800">{f.label}</h3>
        {f.help && <p className="text-sm text-stone-500">{f.help}</p>}
      </div>
    );
  }
  if (f.type === "tribe-clan") return <TribeClan field={f} values={values} errors={errors} />;

  const err = errors[f.name];
  const id = `f-${f.name}`;
  const v = values[f.name];
  const half = "half" in f && f.half;
  const wrap = (control: React.ReactNode, labelFor = true) => (
    <div className={cx(!half && "sm:col-span-2")}>
      {labelFor ? (
        <label htmlFor={id} className="mb-1 block text-sm font-medium text-ink">
          {f.label}
          {"required" in f && f.required && <span className="text-brand-600"> *</span>}
        </label>
      ) : (
        <div className="mb-1 block text-sm font-medium text-ink">
          {f.label}
          {"required" in f && f.required && <span className="text-brand-600"> *</span>}
        </div>
      )}
      {control}
      {f.help && !err && <p className="mt-1 text-xs text-stone-500">{f.help}</p>}
      {err && <p className="mt-1 text-sm text-red-600">{err}</p>}
    </div>
  );

  switch (f.type) {
    case "textarea":
      return wrap(
        <TextareaWithCount id={id} name={f.name} rows={f.rows ?? 5} defaultValue={(v as string) ?? ""} placeholder={f.placeholder} invalid={!!err} minLength={f.minLength} />,
      );
    case "select":
      return wrap(
        <select id={id} name={f.name} defaultValue={(v as string) ?? ""} className="input" aria-invalid={!!err}>
          <option value="">Select…</option>
          {f.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>,
      );
    case "yesno": {
      const cur = v === true || v === "yes" ? "yes" : v === false || v === "no" ? "no" : "";
      return wrap(
        <div className="flex gap-3">
          {(["yes", "no"] as const).map((o) => (
            <label key={o} className="flex flex-1 cursor-pointer items-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm has-checked:border-brand-500 has-checked:bg-brand-50">
              <input type="radio" name={f.name} value={o} defaultChecked={cur === o} className="accent-brand-700" />
              {o === "yes" ? "Yes" : "No"}
            </label>
          ))}
        </div>,
        false,
      );
    }
    case "checkboxes": {
      const arr = Array.isArray(v) ? (v as string[]) : [];
      return wrap(
        <div className="flex flex-wrap gap-2">
          {f.options.map((o) => (
            <label key={o.value} className="flex cursor-pointer items-center gap-2 rounded-full border border-stone-300 bg-white px-3 py-1.5 text-sm has-checked:border-brand-500 has-checked:bg-brand-50">
              <input type="checkbox" name={f.name} value={o.value} defaultChecked={arr.includes(o.value)} className="accent-brand-700" />
              {o.label}
            </label>
          ))}
        </div>,
        false,
      );
    }
    case "checkbox":
      return (
        <div className="sm:col-span-2">
          <label className="flex items-start gap-2 text-sm text-ink">
            <input type="checkbox" name={f.name} defaultChecked={v === true || v === "on"} className="mt-0.5 h-4 w-4 accent-brand-700" />
            <span>{f.label}</span>
          </label>
          {f.help && <p className="mt-1 ml-6 text-xs text-stone-500">{f.help}</p>}
          {err && <p className="mt-1 text-sm text-red-600">{err}</p>}
        </div>
      );
    default:
      return wrap(
        <input
          id={id}
          name={f.name}
          type={f.type}
          defaultValue={v == null ? "" : String(v)}
          placeholder={f.placeholder}
          min={f.min}
          max={f.max}
          className="input"
          aria-invalid={!!err}
        />,
      );
  }
}

function TextareaWithCount(props: { id: string; name: string; rows: number; defaultValue: string; placeholder?: string; invalid: boolean; minLength?: number }) {
  const [len, setLen] = useState(props.defaultValue.length);
  return (
    <>
      <textarea
        id={props.id}
        name={props.name}
        rows={props.rows}
        defaultValue={props.defaultValue}
        placeholder={props.placeholder}
        className="input"
        aria-invalid={props.invalid}
        onChange={(e) => setLen(e.target.value.trim().length)}
      />
      {props.minLength && (
        <p className={cx("mt-1 text-right text-xs", len < props.minLength ? "text-stone-500" : "text-emerald-700")}>
          {len} / at least {props.minLength} characters
        </p>
      )}
    </>
  );
}

function TribeClan({ field, values, errors }: { field: Extract<Field, { type: "tribe-clan" }>; values: Values; errors: Record<string, string> }) {
  const [tribeId, setTribeId] = useState((values.tribeId as string) ?? "");
  const [clanId, setClanId] = useState((values.clanId as string) ?? "");
  const tribe = field.tribes.find((t) => t.id === tribeId);

  return (
    <>
      <div>
        <label htmlFor="f-tribeId" className="mb-1 block text-sm font-medium">
          Tribe / community<span className="text-brand-600"> *</span>
        </label>
        <select
          id="f-tribeId"
          name="tribeId"
          value={tribeId}
          onChange={(e) => {
            setTribeId(e.target.value);
            setClanId("");
          }}
          className="input"
          aria-invalid={!!errors.tribeId}
        >
          <option value="">Select…</option>
          {field.tribes.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        {errors.tribeId && <p className="mt-1 text-sm text-red-600">{errors.tribeId}</p>}
      </div>
      <div>
        <label htmlFor="f-subTribe" className="mb-1 block text-sm font-medium">
          Sub-tribe / group (optional)
        </label>
        <input id="f-subTribe" name="subTribe" defaultValue={(values.subTribe as string) ?? ""} className="input" />
      </div>
      <div>
        <label htmlFor="f-clanId" className="mb-1 block text-sm font-medium">
          Clan {tribe?.enforceClanExogamy && <span className="text-brand-600">*</span>}
        </label>
        <select id="f-clanId" name="clanId" value={clanId} onChange={(e) => setClanId(e.target.value)} className="input" disabled={!tribe} aria-invalid={!!errors.clanId}>
          <option value="">{tribe?.clans.length ? "Select…" : "Not listed / type below"}</option>
          {tribe?.clans.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        {errors.clanId ? (
          <p className="mt-1 text-sm text-red-600">{errors.clanId}</p>
        ) : (
          tribe?.enforceClanExogamy && <p className="mt-1 text-xs text-stone-500">We use your clan only to avoid same-clan matches. It is never shown to anyone.</p>
        )}
      </div>
      <div>
        <label htmlFor="f-clanOther" className="mb-1 block text-sm font-medium">
          Clan not in the list?
        </label>
        <input id="f-clanOther" name="clanOther" defaultValue={(values.clanOther as string) ?? ""} className="input" placeholder="Type your clan name" disabled={!!clanId} />
      </div>
    </>
  );
}
