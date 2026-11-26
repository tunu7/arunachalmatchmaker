import Link from "next/link";
import type { ReactNode } from "react";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function Logo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  return (
    <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="Arunachal Matchmaker home">
      <span
        aria-hidden
        className={cx(
          "grid h-8 w-8 place-items-center rounded-full border font-serif text-base italic",
          light ? "border-white/40 text-white" : "border-brand-900/70 text-brand-900",
        )}
      >
        A
      </span>
      <span className={cx("font-serif text-[1.15rem] leading-tight tracking-tight", light ? "text-white" : "text-brand-900", compact && "hidden sm:inline")}>
        Arunachal <span className={cx("italic", light ? "text-gold-300" : "text-gold-700")}>Matchmaker</span>
      </span>
    </Link>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-serif text-2xl text-brand-900 sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-stone-600">{description}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  );
}

const STATUS_STYLES: Record<string, string> = {
  draft: "bg-stone-100 text-stone-700",
  pending: "bg-amber-100 text-amber-800",
  changes_requested: "bg-orange-100 text-orange-800",
  approved: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-800",
  pass: "bg-emerald-100 text-emerald-800",
  flag: "bg-amber-100 text-amber-800",
  flagged: "bg-amber-100 text-amber-800",
  fail: "bg-red-100 text-red-800",
  failed: "bg-red-100 text-red-800",
  skipped: "bg-stone-100 text-stone-600",
  suggested: "bg-sky-100 text-sky-800",
  awaiting_response: "bg-amber-100 text-amber-800",
  both_yes: "bg-emerald-100 text-emerald-800",
  date_scheduled: "bg-violet-100 text-violet-800",
  completed: "bg-emerald-50 text-emerald-700",
  declined: "bg-stone-100 text-stone-600",
  expired: "bg-stone-100 text-stone-600",
  cancelled: "bg-red-50 text-red-700",
  off: "bg-stone-100 text-stone-700",
  suggest: "bg-sky-100 text-sky-800",
  auto: "bg-violet-100 text-violet-800",
};

const STATUS_LABELS: Record<string, string> = {
  draft: "Not submitted",
  pending: "Pending review",
  changes_requested: "Changes requested",
  approved: "Approved",
  rejected: "Rejected",
  pass: "Passed",
  flag: "Check",
  flagged: "Flagged",
  fail: "Failed",
  failed: "Failed",
  skipped: "Skipped",
  suggested: "To approve",
  awaiting_response: "Waiting for Yes/No",
  both_yes: "Both said Yes",
  date_scheduled: "Date scheduled",
  completed: "Met",
  declined: "Declined",
  expired: "Expired",
  cancelled: "Closed by team",
  off: "Off",
  suggest: "Suggest",
  auto: "Auto",
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return (
    <span className={cx("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold", STATUS_STYLES[status] ?? "bg-stone-100 text-stone-700")}>
      {label ?? STATUS_LABELS[status] ?? status}
    </span>
  );
}

export function Alert({ tone = "info", children }: { tone?: "info" | "success" | "warning" | "error"; children: ReactNode }) {
  const styles = {
    info: "border-sky-200 bg-sky-50 text-sky-900",
    success: "border-emerald-200 bg-emerald-50 text-emerald-900",
    warning: "border-amber-200 bg-amber-50 text-amber-900",
    error: "border-red-200 bg-red-50 text-red-900",
  }[tone];
  return <div className={cx("rounded-xl border px-4 py-3 text-sm", styles)}>{children}</div>;
}

export function Stat({ label, value, href, hint }: { label: string; value: ReactNode; href?: string; hint?: string }) {
  const inner = (
    <div className="card h-full !p-4 sm:!p-5">
      <div className="text-xs text-stone-500 sm:text-sm">{label}</div>
      <div className="mt-1 font-serif text-2xl text-brand-900 tabular-nums sm:text-3xl">{value}</div>
      {hint && <div className="mt-1 text-xs leading-snug text-stone-500">{hint}</div>}
    </div>
  );
  return href ? (
    <Link href={href} className="block rounded-xl transition hover:ring-1 hover:ring-stone-300">
      {inner}
    </Link>
  ) : (
    inner
  );
}

export function DefinitionList({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt className="text-xs font-medium tracking-wide text-stone-500 uppercase">{k}</dt>
          <dd className="mt-0.5 text-[15px] text-ink">{v || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function formatDate(d: Date | string | null | undefined, withTime = false) {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
    timeZone: "Asia/Kolkata",
  });
}
