import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { getBusinessSettings } from "@/lib/billing";
import { isRazorpayConfigured } from "@/lib/razorpay";
import { PageHeader, StatusBadge } from "@/components/ui";
import { BusinessForm } from "./business-form";

export const metadata: Metadata = { title: "Business & invoices" };

export default async function SettingsPage() {
  const admin = await requireAdmin();
  const business = await getBusinessSettings();

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Business & invoices" description="Details printed on every invoice." />
      <section className="card">
        <BusinessForm initial={business} canEdit={admin.role === "super_admin"} />
      </section>
      <section className="card text-sm">
        <h2 className="mb-2 font-semibold text-brand-900">Payment provider</h2>
        <p className="flex items-center gap-2">
          Razorpay: <StatusBadge status={isRazorpayConfigured() ? "approved" : "draft"} label={isRazorpayConfigured() ? "Connected" : "Not connected"} />
        </p>
        <p className="mt-2 text-stone-600">
          Webhook URL to add in Razorpay Dashboard → Webhooks: <code className="rounded bg-stone-100 px-1">/api/razorpay/webhook</code> on your site,
          with events <em>payment.captured</em>, <em>payment.failed</em> and <em>order.paid</em>.
        </p>
      </section>
    </div>
  );
}
