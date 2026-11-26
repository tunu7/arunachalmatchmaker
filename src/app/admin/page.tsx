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

  const [counts] = await d
    .select({
      total: sql<number>`count(*)::int`,
      draft: sql<number>`count(*) filter (where ${schema.profiles.reviewStatus} = 'draft')::int`,
      pending: sql<number>`count(*) filter (where ${schema.profiles.reviewStatus} = 'pending')::int`,
      approved: sql<number>`count(*) filter (where ${schema.profiles.reviewStatus} = 'approved')::int`,
      changes: sql<number>`count(*) filter (where ${schema.profiles.reviewStatus} = 'changes_requested')::int`,
      newThisWeek: sql<number>`count(*) filter (where ${schema.profiles.createdAt} >= ${weekAgo.toISOString()})::int`,
    })
    .from(schema.profiles)
    .innerJoin(schema.users, eq(schema.profiles.userId, schema.users.id))
    .where(eq(schema.users.role, "member"));

  const [auto] = await d
    .select({
      total: sql<number>`count(*)::int`,
      autoApproved: sql<number>`count(*) filter (where ${schema.automatedReviews.actionTaken} = 'auto_approved')::int`,
      flagged: sql<number>`count(*) filter (where ${schema.automatedReviews.outcome} <> 'pass')::int`,
    })
    .from(schema.automatedReviews)
    .where(gte(schema.automatedReviews.createdAt, weekAgo));

  const recent = await d
    .select({ review: schema.automatedReviews, profile: schema.profiles })
    .from(schema.automatedReviews)
    .innerJoin(schema.profiles, eq(schema.automatedReviews.profileId, schema.profiles.id))
    .orderBy(desc(schema.automatedReviews.createdAt))
    .limit(8);

  const { mode } = await getProfileReviewSetting();
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const [money] = await d
    .select({
      revenue: sql<number>`coalesce(sum(${schema.orders.amountPaise}) filter (where ${schema.orders.status} = 'paid'), 0)::int`,
      sold: sql<number>`count(*) filter (where ${schema.orders.status} = 'paid')::int`,
    })
    .from(schema.orders)
    .where(gte(schema.orders.paidAt, monthStart));
  const [{ withPackage }] = await d
    .select({ withPackage: sql<number>`count(distinct ${schema.memberships.userId})::int` })
    .from(schema.memberships)
    .where(and(eq(schema.memberships.status, "active"), gte(schema.memberships.expiresAt, new Date())));

  const [mx] = await d
    .select({
      toApprove: sql<number>`count(*) filter (where ${schema.matches.status} = 'suggested')::int`,
      waiting: sql<number>`count(*) filter (where ${schema.matches.status} = 'awaiting_response')::int`,
      bothYes: sql<number>`count(*) filter (where ${schema.matches.status} = 'both_yes')::int`,
      sentThisMonth: sql<number>`count(*) filter (where ${schema.matches.sentAt} >= ${monthStart.toISOString()})::int`,
    })
    .from(schema.matches);
  const [{ datesThisWeek }] = await d
    .select({ datesThisWeek: sql<number>`count(*)::int` })
    .from(schema.meetings)
    .where(and(eq(schema.meetings.status, "scheduled"), gte(schema.meetings.scheduledAt, new Date()), sql`${schema.meetings.scheduledAt} < ${daysAgo(-7).toISOString()}`));

  const trends = await getTrends();

  return (
    <div className="space-y-8">
      <PageHeader title="Overview" description="What needs your attention today." />

      {!isAiConfigured() && (
        <Alert tone="info">
          AI checks are not connected yet, so automated review runs only the rule checks (age, completeness, photos, contact details, duplicates).
          Connect Vercel AI Gateway to turn on photo and text checks.
        </Alert>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Matches to approve" value={mx.toApprove} href="/admin/matches" />
        <Stat label="Both said Yes — arrange date" value={mx.bothYes} href="/admin/matches?view=board" />
        <Stat label="Waiting for Yes/No" value={mx.waiting} hint={`${mx.sentThisMonth} introductions this month`} href="/admin/matches?view=board" />
        <Stat label="Dates in the next 7 days" value={datesThisWeek} href="/admin/matches?view=board" />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <Stat label="Waiting for review" value={counts.pending} href="/admin/review" />
        <Stat label="Approved members" value={counts.approved} href="/admin/members?status=approved" />
        <Stat label="Still filling profile" value={counts.draft} href="/admin/members?status=draft" />
        <Stat label="New this week" value={counts.newThisWeek} hint={`${counts.total} members in total`} href="/admin/members" />
        <Stat label="Revenue this month" value={formatINR(money.revenue)} hint={`${money.sold} packages sold`} href="/admin/payments" />
        <Stat label="Members with a package" value={withPackage} href="/admin/payments" />
      </div>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-serif text-xl font-semibold text-brand-900">Automated review</h2>
          <Link href="/admin/automation" className="text-sm text-brand-700 underline">
            Mode: <StatusBadge status={mode} />
          </Link>
        </div>
        <div className="mb-4 grid grid-cols-3 gap-4">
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
        <h2 className="mb-3 font-serif text-xl font-semibold text-brand-900">Trends</h2>
        <div className="grid gap-4 lg:grid-cols-3">
          <ColumnChart title="New members per week" points={trends.signups} />
          <ColumnChart title="Introductions sent per week" points={trends.intros} />
          <ColumnChart title="Revenue per month" points={trends.revenue} format={(p) => formatINR(p)} />
        </div>
      </section>
    </div>
  );
}
