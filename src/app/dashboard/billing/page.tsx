import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { formatINR, getCreditSummary, ordersForUser } from "@/lib/billing";
import { Alert, PageHeader, StatusBadge, formatDate } from "@/components/ui";

export const metadata: Metadata = { title: "My package & payments" };

export default async function BillingPage({ searchParams }: PageProps<"/dashboard/billing">) {
  const user = await requireUser();
  const { paid, processing } = await searchParams;
  const credits = await getCreditSummary(user.id);
  const orders = (await ordersForUser(user.id)).filter((o) => o.status !== "created" || o.razorpayOrderId);

  return (
    <div className="space-y-6">
      <PageHeader title="My package & payments" actions={<Link href="/dashboard/packages" className="btn btn-primary">Buy a package</Link>} />

      {paid && <Alert tone="success">Payment successful — your dates have been added. Our team will start looking for your matches.</Alert>}
      {processing && (
        <Alert tone="info">We’re confirming your payment with the bank. This usually takes a minute — you’ll get a notification as soon as it’s done.</Alert>
      )}

      <section className="card">
        <h2 className="font-semibold text-brand-900">Dates remaining</h2>
        {credits.active.length === 0 ? (
          <p className="mt-2 text-stone-600">You don’t have an active package.</p>
        ) : (
          <>
            <p className="mt-2 font-serif text-4xl font-semibold text-brand-700">{credits.remaining}</p>
            <ul className="mt-4 divide-y divide-stone-100 text-sm">
              {credits.active.map((m) => (
                <li key={m.id} className="flex justify-between py-2">
                  <span>
                    {m.creditsTotal - m.creditsUsed} of {m.creditsTotal} dates left
                  </span>
                  <span className="text-stone-500">valid until {formatDate(m.expiresAt)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="card overflow-x-auto !p-0">
        <h2 className="px-5 pt-5 font-semibold text-brand-900 sm:px-6">Payment history</h2>
        {orders.length === 0 ? (
          <p className="px-6 py-5 text-stone-500">No payments yet.</p>
        ) : (
          <table className="mt-3 w-full min-w-[560px] text-sm">
            <thead className="bg-stone-50 text-left text-xs text-stone-500 uppercase">
              <tr>
                <th className="px-6 py-2">Date</th>
                <th className="px-4 py-2">Package</th>
                <th className="px-4 py-2">Amount</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2">Invoice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="px-6 py-2">{formatDate(o.paidAt ?? o.createdAt)}</td>
                  <td className="px-4 py-2">{o.packageSnapshot.name}</td>
                  <td className="px-4 py-2">{formatINR(o.amountPaise)}</td>
                  <td className="px-4 py-2">
                    <StatusBadge status={o.status === "paid" ? "approved" : o.status === "created" ? "pending" : "rejected"} label={o.status === "created" ? "Not completed" : o.status[0].toUpperCase() + o.status.slice(1)} />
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
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
