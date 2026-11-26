import type { Metadata } from "next";
import { connection } from "next/server";
import { PackageCards } from "./package-cards";

export const metadata: Metadata = { title: "Packages" };

export default async function PackagesPage() {
  await connection();
  return (
    <div className="mx-auto max-w-6xl px-4 py-14">
      <h1 className="text-center font-serif text-4xl font-semibold text-brand-900">Packages</h1>
      <p className="mx-auto mt-3 max-w-2xl text-center text-stone-600">
        Registration and profile review are free. Once your profile is approved, choose how many curated dates you’d like. A date is counted
        only when <strong>both of you say Yes</strong> to meeting.
      </p>
      <div className="mt-12">
        <PackageCards />
      </div>
      <p className="mt-8 text-center text-sm text-stone-500">Prices include GST. See our refund & cancellation policy for details.</p>
    </div>
  );
}
