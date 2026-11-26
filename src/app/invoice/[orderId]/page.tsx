import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { isAdminRole, requireUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { displayName } from "@/lib/profiles";
import { formatINR, getBusinessSettings, taxBreakdown } from "@/lib/billing";
import { formatDate } from "@/components/ui";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Invoice" };

export default async function InvoicePage({ params }: PageProps<"/invoice/[orderId]">) {
  const user = await requireUser();
  const { orderId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) notFound();

  const d = await db();
  const [row] = await d
    .select({ order: schema.orders, buyer: schema.users, profile: schema.profiles })
    .from(schema.orders)
    .innerJoin(schema.users, eq(schema.orders.userId, schema.users.id))
    .leftJoin(schema.profiles, eq(schema.profiles.userId, schema.users.id))
    .where(eq(schema.orders.id, orderId));
  // Owner or admin only; anyone else gets a 404 so invoice ids can't be probed.
  if (!row || !row.order.invoiceNumber || (row.order.userId !== user.id && !isAdminRole(user.role))) notFound();
  if (row.order.userId !== user.id) await audit(user.id, "invoice.view", { type: "order", id: orderId });

  const { order, buyer, profile } = row;
  const business = await getBusinessSettings();
  const bill = order.billingDetails ?? {
    name: profile ? displayName(profile) : "Member",
    phone: buyer.phone,
    email: buyer.email,
    state: profile?.currentState ?? null,
  };
  const tax = taxBreakdown(order.amountPaise, business, bill.state);

  return (
    <div className="min-h-screen bg-stone-100 py-8 print:bg-white print:py-0">
      <div className="mx-auto max-w-3xl bg-white p-8 shadow-sm print:shadow-none sm:p-12">
        <div className="flex items-start justify-between gap-6">
          <div>
            <div className="font-serif text-2xl font-semibold text-brand-800">{business.legalName}</div>
            {business.address && <p className="mt-1 text-sm whitespace-pre-line text-stone-600">{business.address}</p>}
            <p className="text-sm text-stone-600">{business.state}</p>
            {business.gstin && <p className="text-sm text-stone-600">GSTIN: {business.gstin}</p>}
          </div>
          <div className="text-right">
            <div className="text-xl font-semibold tracking-wide text-stone-800">{business.gstEnabled ? "TAX INVOICE" : "INVOICE"}</div>
            <p className="mt-1 text-sm text-stone-600">No. {order.invoiceNumber}</p>
            <p className="text-sm text-stone-600">Date: {formatDate(order.paidAt)}</p>
            {order.status === "refunded" && <p className="mt-1 text-sm font-semibold text-red-700">REFUNDED {formatDate(order.refundedAt)}</p>}
          </div>
        </div>

        <div className="mt-8 rounded-lg bg-stone-50 p-4 text-sm">
          <div className="text-xs font-semibold tracking-wide text-stone-500 uppercase">Billed to</div>
          <div className="mt-1 font-medium">{bill.name}</div>
          <div className="text-stone-600">{bill.phone}</div>
          {bill.email && <div className="text-stone-600">{bill.email}</div>}
          {bill.state && <div className="text-stone-600">State: {bill.state}</div>}
        </div>

        <table className="mt-8 w-full text-sm">
          <thead>
            <tr className="border-b border-stone-300 text-left">
              <th className="py-2">Description</th>
              {business.sacCode && <th className="py-2">SAC</th>}
              <th className="py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-stone-200">
              <td className="py-3">
                {order.packageSnapshot.name} matchmaking package — {order.packageSnapshot.credits} curated dates, valid {order.packageSnapshot.validityDays} days
              </td>
              {business.sacCode && <td className="py-3">{business.sacCode}</td>}
              <td className="py-3 text-right">{formatINR(tax.taxable, true)}</td>
            </tr>
          </tbody>
          <tfoot>
            {tax.lines.map((l) => (
              <tr key={l.label}>
                <td className="pt-2 text-right text-stone-600" colSpan={business.sacCode ? 2 : 1}>
                  {l.label}
                </td>
                <td className="pt-2 text-right">{formatINR(l.paise, true)}</td>
              </tr>
            ))}
            <tr className="font-semibold">
              <td className="pt-3 text-right" colSpan={business.sacCode ? 2 : 1}>
                Total paid
              </td>
              <td className="pt-3 text-right text-lg">{formatINR(order.amountPaise, true)}</td>
            </tr>
          </tfoot>
        </table>

        <div className="mt-8 text-sm text-stone-600">
          <p>
            Paid via {order.method ?? "online payment"}
            {order.razorpayPaymentId && ` · Payment ID ${order.razorpayPaymentId}`}
          </p>
          {!business.gstEnabled && <p className="mt-1">GST not applicable.</p>}
          {business.supportEmail && <p className="mt-1">Questions? {business.supportEmail}</p>}
        </div>

        <div className="mt-10 print:hidden">
          <PrintButton />
        </div>
      </div>
    </div>
  );
}
