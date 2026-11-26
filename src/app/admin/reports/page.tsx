import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { PageHeader, StatusBadge, cx, formatDate } from "@/components/ui";
import { peopleFor } from "../matches/data";
import { PersonChip } from "../matches/person-chip";
import { ResolveReportForm } from "../safety-forms";

export const metadata: Metadata = { title: "Reports" };

const LABEL: Record<string, string> = {
  inappropriate_behaviour: "Inappropriate behaviour",
  harassment: "Harassment",
  fake_profile: "Fake profile / wrong details",
  safety_concern: "Felt unsafe",
  asked_for_money: "Asked for money",
  other: "Other",
};

export default async function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  await requireAdmin();
  const { status = "open" } = await searchParams;
  const d = await db();
  const reports = await d
    .select()
    .from(schema.reports)
    .where(eq(schema.reports.status, status === "resolved" ? "resolved" : "open"))
    .orderBy(desc(schema.reports.createdAt))
    .limit(100);
  const blocks = await d.select().from(schema.blocks).orderBy(desc(schema.blocks.createdAt)).limit(30);
  const people = await peopleFor([...reports.flatMap((r) => [r.reporterProfileId, r.reportedProfileId]), ...blocks.flatMap((b) => [b.blockerProfileId, b.blockedProfileId])]);
  const reportCounts = new Map<string, number>();
  const all = await d.select({ id: schema.reports.reportedProfileId }).from(schema.reports);
  for (const r of all) reportCounts.set(r.id, (reportCounts.get(r.id) ?? 0) + 1);

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title="Reports & blocks" description="Reports from members about someone they were introduced to. The reported person is never told who reported them." />
      <div className="flex gap-2">
        {["open", "resolved"].map((s) => (
          <Link
            key={s}
            href={`/admin/reports?status=${s}`}
            className={cx("rounded-full px-4 py-1.5 text-sm font-semibold capitalize", status === s ? "bg-brand-700 text-white" : "bg-white text-stone-700 ring-1 ring-stone-200")}
          >
            {s}
          </Link>
        ))}
      </div>
      {reports.length === 0 && <div className="card text-sm text-stone-600">No {status} reports.</div>}
      {reports.map((r) => {
        const reported = people.get(r.reportedProfileId);
        const count = reportCounts.get(r.reportedProfileId) ?? 1;
        return (
          <section key={r.id} className="card space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StatusBadge status={r.category === "safety_concern" || r.category === "harassment" ? "rejected" : "flagged"} label={LABEL[r.category]} />
              <span className="text-xs text-stone-500">{formatDate(r.createdAt, true)}</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1 text-xs text-stone-500 uppercase">Reported</div>
                <PersonChip p={reported} />
                {count > 1 && <p className="mt-1 text-xs font-semibold text-red-700">Reported {count} times in total</p>}
              </div>
              <div>
                <div className="mb-1 text-xs text-stone-500 uppercase">By</div>
                <PersonChip p={people.get(r.reporterProfileId)} />
              </div>
            </div>
            {r.details && <p className="rounded-xl bg-stone-50 p-3 text-sm">“{r.details}”</p>}
            {r.matchId && (
              <Link href={`/admin/matches/${r.matchId}`} className="text-sm text-brand-700 underline">
                Open the introduction
              </Link>
            )}
            {r.status === "open" ? (
              <ResolveReportForm reportId={r.id} reportedName={reported?.firstName ?? "them"} />
            ) : (
              <p className="text-sm text-stone-600">
                Resolved {formatDate(r.resolvedAt, true)}: {r.resolution}
              </p>
            )}
          </section>
        );
      })}
      <section className="card text-sm">
        <h2 className="mb-2 font-semibold text-brand-900">Recent blocks</h2>
        {blocks.length === 0 ? (
          <p className="text-stone-500">None.</p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {blocks.map((b) => (
              <li key={b.id} className="py-2">
                {people.get(b.blockerProfileId)?.name} blocked {people.get(b.blockedProfileId)?.name} · {formatDate(b.createdAt)}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
