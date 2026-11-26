import type { Metadata } from "next";
import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { getOrCreateProfile } from "@/lib/profiles";
import { formatINR, getCreditSummary } from "@/lib/billing";
import { Alert, PageHeader, cx, formatDate } from "@/components/ui";
import { BuyButton } from "./buy-button";

export const metadata: Metadata = { title: "Choose a package" };

export default async function MemberPackagesPage() {
  const user = await requireUser();
  const profile = await getOrCreateProfile(user.id);
  const d = await db();
  const list = await d.select().from(schema.packages).where(eq(schema.packages.isActive, true)).orderBy(asc(schema.packages.sortOrder));
  const credits = await getCreditSummary(user.id);
  const approved = profile.reviewStatus === "approved";

  return (
    <div>
      <PageHeader
        title="Choose a package"
        description="A date is counted only when both of you say Yes to meeting. Prices include GST. Pay by UPI, card or netbanking."
      />

      {!approved && (
        <div className="mb-6">
          <Alert tone="info">
            You can choose a package once our team has approved your profile. <Link href="/dashboard" className="underline">See your profile status</Link>.
          </Alert>
        </div>
      )}
      {credits.remaining > 0 && (
        <div className="mb-6">
          <Alert tone="success">
            You have <strong>{credits.remaining}</strong> date{credits.remaining === 1 ? "" : "s"} left, valid until {formatDate(credits.nextExpiry)}. Buying another
            package adds to these.
          </Alert>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-3">
        {list.map((p, i) => (
          <div key={p.id} className={cx("card flex flex-col", i === 1 && "ring-2 ring-gold-500")}>
            <h2 className="font-serif text-2xl font-semibold text-brand-900">{p.name}</h2>
            <div className="mt-2 text-stone-600">
              <span className="font-serif text-4xl font-semibold text-brand-700">{p.credits}</span> curated dates
            </div>
            <div className="mt-1 text-lg font-semibold">{p.pricePaise > 0 ? formatINR(p.pricePaise) : "Price coming soon"}</div>
            <ul className="mt-5 flex-1 space-y-2 text-sm text-stone-700">
              {p.features.map((f) => (
                <li key={f} className="flex gap-2">
                  <span className="text-gold-700">✓</span>
                  {f}
                </li>
              ))}
            </ul>
            {approved && p.pricePaise > 0 ? (
              <BuyButton packageId={p.id} label={`Buy ${p.name}`} primary={i === 1} />
            ) : (
              <button className="btn btn-secondary mt-6 w-full" disabled>
                {p.pricePaise > 0 ? "Available after approval" : "Coming soon"}
              </button>
            )}
          </div>
        ))}
      </div>

      <p className="mt-8 text-center text-sm text-stone-500">
        Secure payments by Razorpay. See our <Link href="/refund-policy" className="underline">refund & cancellation policy</Link>.
      </p>
    </div>
  );
}
