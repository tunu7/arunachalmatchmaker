import Link from "next/link";
import type { Person } from "./data";

export function PersonChip({ p, big = false }: { p: Person | undefined; big?: boolean }) {
  if (!p) return <span>—</span>;
  const size = big ? "h-16 w-16" : "h-9 w-9";
  return (
    <Link href={`/admin/members/${p.id}`} className="flex min-w-0 items-center gap-3 hover:underline">
      <span className={`${size} shrink-0 overflow-hidden rounded-full bg-brand-50`}>
        {p.photoId ? (
          // eslint-disable-next-line @next/next/no-img-element -- private, authorised photo route
          <img src={`/api/photos/${p.photoId}`} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="grid h-full place-items-center font-serif text-brand-300">{p.firstName.charAt(0)}</span>
        )}
      </span>
      <span className="min-w-0">
        <span className="block truncate font-semibold text-brand-900">
          {p.name}
          {p.age ? `, ${p.age}` : ""}
        </span>
        <span className="block truncate text-xs text-stone-500">{[p.community, p.clan, p.city].filter(Boolean).join(" · ")}</span>
      </span>
    </Link>
  );
}
