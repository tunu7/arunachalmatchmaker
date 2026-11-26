import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { cx } from "@/components/ui";

export function formatINR(paise: number) {
  return (paise / 100).toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
}

export async function PackageCards() {
  const d = await db();
  const list = await d.select().from(schema.packages).where(eq(schema.packages.isActive, true)).orderBy(asc(schema.packages.sortOrder));

  return (
    <div className="grid gap-6 md:grid-cols-3">
      {list.map((p, i) => {
        const featured = i === 1;
        return (
          <div key={p.id} className={cx("card relative flex flex-col", featured && "ring-2 ring-gold-500")}>
            {featured && (
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gold-500 px-3 py-0.5 text-xs font-bold text-brand-900">
                Most chosen
              </span>
            )}
            <h3 className="font-serif text-2xl font-semibold text-brand-900">{p.name}</h3>
            <div className="mt-2 text-stone-600">
              <span className="font-serif text-4xl font-semibold text-brand-700">{p.credits}</span> curated dates
            </div>
            <div className="mt-1 text-lg font-semibold text-ink">{p.pricePaise > 0 ? formatINR(p.pricePaise) : "Price coming soon"}</div>
            <ul className="mt-5 flex-1 space-y-2 text-sm text-stone-700">
              {p.features.map((f) => (
                <li key={f} className="flex gap-2">
                  <span className="text-gold-700">✓</span>
                  {f}
                </li>
              ))}
            </ul>
            <Link href="/login?register=1" className={cx("btn mt-6", featured ? "btn-primary" : "btn-secondary")}>
              Get started
            </Link>
          </div>
        );
      })}
    </div>
  );
}
