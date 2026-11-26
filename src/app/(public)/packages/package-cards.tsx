import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { cx } from "@/components/ui";
import { formatINR } from "@/lib/billing";


export async function PackageCards() {
  const d = await db();
  const list = await d.select().from(schema.packages).where(eq(schema.packages.isActive, true)).orderBy(asc(schema.packages.sortOrder));

  return (
    <div className="grid gap-px overflow-hidden rounded-xl border border-stone-200 bg-stone-200 md:grid-cols-3">
      {list.map((p, i) => {
        const featured = i === 1;
        return (
          <div key={p.id} className={cx("relative flex flex-col p-8 sm:p-10", featured ? "bg-brand-900 text-white" : "bg-white")}>
            <div className="flex items-baseline justify-between gap-3">
              <h3 className={cx("font-serif text-2xl", featured ? "text-white" : "text-brand-900")}>{p.name}</h3>
              {featured && <span className="eyebrow !text-gold-300">Most chosen</span>}
            </div>
            <div className={cx("mt-8 flex items-baseline gap-2", featured ? "text-brand-100" : "text-stone-500")}>
              <span className={cx("font-serif text-5xl", featured ? "text-white" : "text-brand-900")}>{p.credits}</span>
              <span className="text-sm">curated dates</span>
            </div>
            <div className={cx("mt-2 text-sm tracking-wide", featured ? "text-gold-300" : "text-gold-700")}>
              {p.pricePaise > 0 ? formatINR(p.pricePaise) : "Price on request"}
            </div>
            <ul className={cx("mt-8 flex-1 space-y-3 border-t pt-8 text-sm", featured ? "border-white/15 text-brand-100" : "border-stone-200 text-stone-600")}>
              {p.features.map((f) => (
                <li key={f} className="flex gap-3">
                  <span aria-hidden className={cx("mt-2 h-px w-3 shrink-0", featured ? "bg-gold-300" : "bg-gold-500")} />
                  {f}
                </li>
              ))}
            </ul>
            <Link href="/login?register=1" className={cx("btn mt-10", featured ? "btn-gold" : "btn-secondary")}>
              Get started
            </Link>
          </div>
        );
      })}
    </div>
  );
}
