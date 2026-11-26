import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { displayName } from "@/lib/profiles";
import { getProfileReviewSetting } from "@/lib/automated-review";
import { isAiConfigured } from "@/lib/ai";
import { formatINR } from "@/lib/billing";
import { ColumnChart } from "@/components/column-chart";
import { getTrends } from "./trends";
import { Alert, PageHeader, Stat, StatusBadge, formatDate } from "@/components/ui";

export const metadata: Metadata = { title: "Admin overview" };

function daysAgo(days: number) {
  return new Date(Date.now() - days * 86_400_000);
}

export default async function AdminOverview() {
  await requireAdmin();
  const d = await db();
  const weekAgo = daysAgo(7);

  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const P = schema.profiles, A = schema.automatedReviews, O = schema.orders, M = schema.matches;

  // Independent reads: run them together instead of one after another.
  const [[counts], [auto], recent, { mode }, [money], [{ withPackage }], [mx], [{ datesThisWeek }], trends] = await Promise.all([
    d
      .select({
        total: sql<number>`count(*)::int`,
        draft: sql<number>`count(*) filter (where ${P.reviewStatus} = 'draft')::int`,
        pending: sql<number>`count(*) filter (where ${P.reviewStatus} = 'pending')::int`,
        approved: sql<number>`count(*) filter (where ${P.reviewStatus} = 'approved')::int`,
        newThisWeek: sql<number>`count(*) filter (where ${P.createdAt} >= ${weekAgo.toISOString()})::int`,
      })
      .from(P)
      .innerJoin(schema.users, eq(P.userId, schema.users.id))
      .where(eq(schema.users.role, "member")),
    d
      .select({
        total: sql<number>`count(*)::int`,
        autoApproved: sql<number>`count(*) filter (where ${A.actionTaken} = 'auto_approved')::int`,
        flagged: sql<number>`count(*) filter (where ${A.outcome} <> 'pass')::int`,
      })
      .from(A)
      .where(gte(A.createdAt, weekAgo)),
    d.select({ review: A, profile: P }).from(A).innerJoin(P, eq(A.profileId, P.id)).orderBy(desc(A.createdAt)).limit(6),
    getProfileReviewSetting(),
    d
      .select({
        revenue: sql<number>`coalesce(sum(${O.amountPaise}) filter (where ${O.status} = 'paid'), 0)::int`,
        sold: sql<number>`count(*) filter (where ${O.status} = 'paid')::int`,
      })
      .from(O)
      .where(gte(O.paidAt, monthStart)),
    d
      .select({ withPackage: sql<number>`count(distinct ${schema.memberships.userId})::int` })
      .from(schema.memberships)
      .where(and(eq(schema.memberships.status, "active"), gte(schema.memberships.expiresAt, new Date()))),
    d
      .select({
        toApprove: sql<number>`count(*) filter (where ${M.status} = 'suggested')::int`,
        waiting: sql<number>`count(*) filter (where ${M.status} = 'awaiting_response')::int`,
        bothYes: sql<number>`count(*) filter (where ${M.status} = 'both_yes')::int`,
        sentThisMonth: sql<number>`count(*) filter (where ${M.sentAt} >= ${monthStart.toISOString()})::int`,
      })
      .from(M),
    d
      .select({ datesThisWeek: sql<number>`count(*)::int` })
      .from(schema.meetings)
      .where(and(eq(schema.meetings.status, "scheduled"), gte(schema.meetings.scheduledAt, new Date()), sql`${schema.meetings.scheduledAt} < ${daysAgo(-7).toISOString()}`)),
    getTrends(),
  ]);

  return (
    <div className="space-y-8">
      <PageHeader title="Overview" description="What needs your attention today." />

      {!isAiConfigured() && (
        <Alert tone="info">
          AI checks are not connected yet, so automated review runs only the rule checks (age, completeness, photos, contact details, duplicates).
          Connect Vercel AI Gateway to turn on photo and text checks.
        </Alert>
      )}

      <section>
        <h2 className="eyebrow mb-3">To do</h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <Stat label="Profiles to review" value={counts.pending} href="/admin/review" />
          <Stat label="Matches to approve" value={mx.toApprove} href="/admin/matches" />
          <Stat label="Both said Yes" value={mx.bothYes} hint="Arrange the date" href="/admin/matches?view=board" />
          <Stat label="Dates next 7 days" value={datesThisWeek} href="/admin/matches?view=board" />
        </div>
      </section>

      <section>
        <h2 className="eyebrow mb-3">At a glance</h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <Stat label="Approved members" value={counts.approved} hint={`${counts.draft} still filling in · ${counts.newThisWeek} new this week`} href="/admin/members?status=approved" />
          <Stat label="Waiting for Yes/No" value={mx.waiting} hint={`${mx.sentThisMonth} sent this month`} href="/admin/matches?view=board" />
          <Stat label="With a package" value={withPackage} href="/admin/payments" />
          <Stat label="Revenue this month" value={formatINR(money.revenue)} hint={`${money.sold} packages sold`} href="/admin/payments" />
        </div>
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-xl text-brand-900">Automated review</h2>
          <Link href="/admin/automation" className="text-sm text-brand-700 underline">
            Mode: <StatusBadge status={mode} />
          </Link>
        </div>
        <div className="mb-4 grid gap-3 sm:grid-cols-3 sm:gap-4">
          <Stat label="Reviews this week" value={auto.total} />
          <Stat label="Auto-approved" value={auto.autoApproved} />
          <Stat label="Flagged for a person" value={auto.flagged} />
        </div>
        <div className="card overflow-x-auto !p-0">
          <table className="w-full text-sm">
            <thead className="bg-stone-50 text-left text-xs text-stone-500 uppercase">
              <tr>
                <th className="px-4 py-2">Member</th>
                <th className="px-4 py-2">Result</th>
                <th className="px-4 py-2">Action</th>
                <th className="px-4 py-2">When</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {recent.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-stone-500">
                    No automated reviews yet.
                  </td>
                </tr>
              )}
              {recent.map(({ review, profile }) => (
                <tr key={review.id}>
                  <td className="px-4 py-2">
                    <Link href={`/admin/members/${profile.id}`} className="font-medium text-brand-700 underline">
                      {displayName(profile)}
                    </Link>
                  </td>
                  <td className="px-4 py-2">
                    <StatusBadge status={review.outcome} />
                  </td>
                  <td className="px-4 py-2 text-stone-600">
                    {review.actionTaken.replace("_", " ")}
                    {review.overriddenAt && " · overridden"}
                  </td>
                  <td className="px-4 py-2 text-stone-500">{formatDate(review.createdAt, true)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-3 font-serif text-xl text-brand-900">Trends</h2>
        <div className="grid gap-4 lg:grid-cols-3">
          <ColumnChart title="New members per week" points={trends.signups} />
          <ColumnChart title="Introductions sent per week" points={trends.intros} />
          <ColumnChart title="Revenue per month" points={trends.revenue} format={(p) => formatINR(p)} />
        </div>
      </section>
    </div>
  );
}
