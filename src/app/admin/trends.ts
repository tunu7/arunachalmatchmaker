import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";

type Row = { bucket: string; n: number };

/** Weekly / monthly series for the overview charts (India time), with empty buckets filled in. */
export async function getTrends() {
  const d = await db();
  const weekly = async (query: ReturnType<typeof sql>) => {
    const res = await d.execute(query);
    const rows = (res as unknown as { rows: Row[] }).rows ?? (res as unknown as Row[]);
    return fillWeeks(rows);
  };
  const [signups, intros, revRes] = await Promise.all([
    weekly(sql`
    select to_char(date_trunc('week', p.created_at at time zone 'Asia/Kolkata'), 'YYYY-MM-DD') as bucket, count(*)::int as n
    from profiles p join users u on u.id = p.user_id
    where u.role = 'member' and p.created_at > now() - interval '12 weeks'
    group by 1`),
    weekly(sql`
    select to_char(date_trunc('week', sent_at at time zone 'Asia/Kolkata'), 'YYYY-MM-DD') as bucket, count(*)::int as n
    from matches where sent_at > now() - interval '12 weeks' group by 1`),
    d.execute(sql`
    select to_char(date_trunc('month', paid_at at time zone 'Asia/Kolkata'), 'YYYY-MM') as bucket, coalesce(sum(amount_paise), 0)::bigint as n
    from orders where status = 'paid' and paid_at > now() - interval '6 months' group by 1`),
  ]);
  const revRows = ((revRes as unknown as { rows: Row[] }).rows ?? (revRes as unknown as Row[])).map((r) => ({ bucket: r.bucket, n: Number(r.n) }));
  return { signups, intros, revenue: fillMonths(revRows) };
}

function istNow() {
  return new Date(Date.now() + 330 * 60_000);
}

function fillWeeks(rows: Row[]) {
  const map = new Map(rows.map((r) => [r.bucket, Number(r.n)]));
  const now = istNow();
  const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - ((now.getUTCDay() + 6) % 7)));
  const out = [];
  for (let i = 11; i >= 0; i--) {
    const w = new Date(monday.getTime() - i * 7 * 86_400_000);
    const key = w.toISOString().slice(0, 10);
    out.push({ label: w.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }), value: map.get(key) ?? 0 });
  }
  return out;
}

function fillMonths(rows: Row[]) {
  const map = new Map(rows.map((r) => [r.bucket, Number(r.n)]));
  const now = istNow();
  const out = [];
  for (let i = 5; i >= 0; i--) {
    const m = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = m.toISOString().slice(0, 7);
    out.push({ label: m.toLocaleDateString("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" }), value: map.get(key) ?? 0 });
  }
  return out;
}
