import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, eq, gte, or, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { ORDER_STATUSES } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { displayName } from "@/lib/profiles";
import { formatINR } from "@/lib/billing";
import { demoShortcutsAllowed } from "@/lib/env";
import { isRazorpayConfigured } from "@/lib/razorpay";
import { Alert, PageHeader, Stat, StatusBadge, cx, formatDate } from "@/components/ui";
import { RefundForm } from "./refund-form";

export const metadata: Metadata = { title: "Payments" };

const STATUS_BADGE: Record<string, string> = { paid: "approved", created: "draft", failed: "rejected", refunded: "changes_requested" };

function monthStart() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

export default async function PaymentsPage({ searchParams }: PageProps<"/admin/payments">) {
  const admin = await requireAdmin();
  const { status = "paid", refunded } = await searchParams;
  const d = await db();

  const since = monthStart();
  const [stats] = await d
    .select({
      revenue: sql<number>`coalesce(sum(${schema.orders.amountPaise}) filter (where ${schema.orders.status} = 'paid' and ${schema.orders.paidAt} >= ${since.toISOString()}), 0)::int`,
      paidCount: sql<number>`count(*) filter (where ${schema.orders.status} = 'paid' and ${schema.orders.paidAt} >= ${since.toISOString()})::int`,
      refunded: sql<number>`coalesce(sum(${schema.orders.amountPaise}) filter (where ${schema.orders.status} = 'refunded' and ${schema.orders.refundedAt} >= ${since.toISOString()}), 0)::int`,
    })
    .from(schema.orders)
    .where(or(gte(schema.orders.paidAt, since), gte(schema.orders.refundedAt, since)));
  const [{ activeMembers }] = await d
    .select({ activeMembers: sql<number>`count(distinct ${schema.memberships.userId})::int` })
    .from(schema.memberships)
    .where(and(eq(schema.memberships.status, "active"), gte(schema.memberships.expiresAt, new Date())));

  const where: SQL[] = [];
  if ((ORDER_STATUSES as readonly string[]).includes(String(status))) where.push(eq(schema.orders.status, status as (typeof ORDER_STATUSES)[number]));

  const rows = await d
    .select({ order: schema.orders, profile: schema.profiles })
    .from(schema.orders)
    .leftJoin(schema.profiles, eq(schema.profiles.userId, schema.orders.userId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(schema.orders.createdAt))
    .limit(200);

  const tabs = [
    { key: "paid", label: "Paid" },
    { key: "failed", label: "Failed" },
    { key: "created", label: "Not completed" },
    { key: "refunded", label: "Refunded" },
    { key: "all", label: "All" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Payments" description="All package purchases. Razorpay is the source of truth; refunds are made in the Razorpay dashboard and recorded here." />

      {refunded && <Alert tone="success">Marked as refunded. The member’s remaining dates were cancelled and they have been notified.</Alert>}
      {!isRazorpayConfigured() && (
        <Alert tone="info">
          Razorpay keys are not set. Members can’t pay yet{demoShortcutsAllowed() ? " (this development/staging site uses simulated payments)" : ""}.
        </Alert>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Revenue this month" value={formatINR(stats.revenue)} />
        <Stat label="Packages sold this month" value={stats.paidCount} />
        <Stat label="Refunded this month" value={formatINR(stats.refunded)} />
        <Stat label="Members with an active package" value={activeMembers} />
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={`/admin/payments?status=${t.key}`}
            className={cx("rounded-full px-4 py-1.5 text-sm font-semibold", status === t.key ? "bg-brand-700 text-white" : "bg-white text-stone-700 ring-1 ring-stone-200")}
          >
            {t.label}
          </Link>
        ))}
      </div>

      <div className="card overflow-x-auto !p-0">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="bg-stone-50 text-left text-xs text-stone-500 uppercase">
            <tr>
              <th className="px-4 py-2">Date</th>
              <th className="px-4 py-2">Member</th>
              <th className="px-4 py-2">Package</th>
              <th className="px-4 py-2">Amount</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2">Method / payment id</th>
              <th className="px-4 py-2">Invoice</th>
              <th className="px-4 py-2"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-stone-500">
                  No payments here.
                </td>
              </tr>
            )}
            {rows.map(({ order: o, profile }) => (
              <tr key={o.id} className="align-top">
                <td className="px-4 py-2 whitespace-nowrap">{formatDate(o.paidAt ?? o.createdAt, true)}</td>
                <td className="px-4 py-2">
                  {profile ? (
                    <Link href={`/admin/members/${profile.id}`} className="text-brand-700 underline">
                      {displayName(profile)}
                    </Link>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-4 py-2">{o.packageSnapshot.name}</td>
                <td className="px-4 py-2">{formatINR(o.amountPaise)}</td>
                <td className="px-4 py-2">
                  <StatusBadge status={STATUS_BADGE[o.status]} label={o.status} />
                  {o.failureReason && <div className="mt-1 max-w-48 text-xs text-stone-500">{o.failureReason}</div>}
                  {o.refundNote && <div className="mt-1 max-w-48 text-xs text-stone-500">{o.refundNote}</div>}
                </td>
                <td className="px-4 py-2 text-xs text-stone-600">
                  {o.method ?? "—"}
                  {o.razorpayPaymentId && <div className="font-mono">{o.razorpayPaymentId}</div>}
                  {o.provider === "dev" && <div className="text-sky-700">simulated (dev)</div>}
                </td>
                <td className="px-4 py-2">
                  {o.invoiceNumber ? (
                    <Link href={`/invoice/${o.id}`} target="_blank" className="text-brand-700 underline">
                      {o.invoiceNumber}
                    </Link>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-4 py-2">{o.status === "paid" && admin.role === "super_admin" && <RefundForm orderId={o.id} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
