import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { REVIEW_STATUSES } from "@/db/schema";
import { requireAdmin, maskPhone } from "@/lib/auth";
import { displayName } from "@/lib/profiles";
import { ageFrom } from "@/lib/validation";
import { ARUNACHAL_DISTRICTS, GENDERS, RELIGIONS, labelOf } from "@/lib/options";
import { PageHeader, StatusBadge, formatDate } from "@/components/ui";
import { memberFilters } from "./filters";

export const metadata: Metadata = { title: "Members" };

const PAGE_SIZE = 50;

export default async function MembersPage({ searchParams }: PageProps<"/admin/members">) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  const { values, where } = memberFilters(sp);
  const { q, status, gender, tribe, district, religion, ageMin, ageMax } = values;
  const page = Math.max(1, Number(typeof sp.page === "string" ? sp.page : "") || 1);

  const d = await db();
  const tribes = await d.select().from(schema.tribes).orderBy(asc(schema.tribes.sortOrder), asc(schema.tribes.name));

  const base = d
    .select({ profile: schema.profiles, user: schema.users, tribe: schema.tribes.name })
    .from(schema.profiles)
    .innerJoin(schema.users, eq(schema.profiles.userId, schema.users.id))
    .leftJoin(schema.tribes, eq(schema.profiles.tribeId, schema.tribes.id))
    .where(and(...where));

  const [{ total }] = await d
    .select({ total: sql<number>`count(*)::int` })
    .from(schema.profiles)
    .innerJoin(schema.users, eq(schema.profiles.userId, schema.users.id))
    .where(and(...where));
  const rows = await base.orderBy(desc(schema.profiles.createdAt)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const qs = (overrides: Record<string, string | number>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, status, gender, tribe, district, religion, ageMin: ageMin || "", ageMax: ageMax || "", page, ...overrides })) {
      if (v !== "" && v !== 0) p.set(k, String(v));
    }
    return `/admin/members?${p}`;
  };

  return (
    <div>
      <PageHeader
        title="Members"
        description={`${total} member${total === 1 ? "" : "s"} match these filters.`}
        actions={
          admin.role === "super_admin" && total > 0 ? (
            <a href={qs({ page: "" }).replace("/admin/members?", "/api/admin/members-export?")} className="btn btn-secondary !px-3 !py-1.5 text-sm">
              Export CSV
            </a>
          ) : null
        }
      />

      {sp.deleted && <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">Account deleted.</div>}

      <form className="card mb-5 grid grid-cols-2 gap-3 !p-4 md:grid-cols-4 lg:grid-cols-8">
        <input name="q" defaultValue={q} placeholder="Search name, phone, job…" className="input col-span-2" />
        <select name="status" defaultValue={status} className="input">
          <option value="">Any status</option>
          {REVIEW_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace("_", " ")}
            </option>
          ))}
        </select>
        <select name="gender" defaultValue={gender} className="input">
          <option value="">Any gender</option>
          {GENDERS.map((g) => (
            <option key={g.value} value={g.value}>
              {g.label}
            </option>
          ))}
        </select>
        <select name="tribe" defaultValue={tribe} className="input">
          <option value="">Any tribe</option>
          {tribes.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <select name="district" defaultValue={district} className="input">
          <option value="">Any district</option>
          {ARUNACHAL_DISTRICTS.map((x) => (
            <option key={x.value} value={x.value}>
              {x.label}
            </option>
          ))}
        </select>
        <select name="religion" defaultValue={religion} className="input">
          <option value="">Any religion</option>
          {RELIGIONS.map((x) => (
            <option key={x.value} value={x.value}>
              {x.label}
            </option>
          ))}
        </select>
        <div className="flex gap-1">
          <input name="ageMin" type="number" min={18} max={80} defaultValue={ageMin || ""} placeholder="Age from" className="input !px-2" />
          <input name="ageMax" type="number" min={18} max={80} defaultValue={ageMax || ""} placeholder="to" className="input !px-2" />
        </div>
        <div className="col-span-2 flex gap-2 md:col-span-4 lg:col-span-8">
          <button className="btn btn-primary">Filter</button>
          <Link href="/admin/members" className="btn btn-secondary">
            Clear
          </Link>
        </div>
      </form>

      <div className="card overflow-x-auto !p-0">
        <table className="w-full min-w-[800px] text-sm">
          <thead className="bg-stone-50 text-left text-xs text-stone-500 uppercase">
            <tr>
              <th className="px-4 py-2">Name</th>
              <th className="px-4 py-2">Age / gender</th>
              <th className="px-4 py-2">Tribe</th>
              <th className="px-4 py-2">Home district</th>
              <th className="px-4 py-2">Occupation</th>
              <th className="px-4 py-2">Phone</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2">Joined</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-stone-500">
                  No members found.
                </td>
              </tr>
            )}
            {rows.map(({ profile, user, tribe }) => (
              <tr key={profile.id} className="hover:bg-stone-50">
                <td className="px-4 py-2">
                  <Link href={`/admin/members/${profile.id}`} className="font-medium text-brand-700 underline">
                    {displayName(profile)}
                  </Link>
                </td>
                <td className="px-4 py-2">
                  {profile.dateOfBirth ? ageFrom(profile.dateOfBirth) : "—"} · {labelOf(GENDERS, profile.gender)}
                </td>
                <td className="px-4 py-2">{tribe ?? "—"}</td>
                <td className="px-4 py-2">{profile.homeDistrict ?? "—"}</td>
                <td className="px-4 py-2">{profile.occupation ?? "—"}</td>
                <td className="px-4 py-2 font-mono text-xs">{maskPhone(user.phone)}</td>
                <td className="px-4 py-2">
                  <StatusBadge status={profile.reviewStatus} />
                </td>
                <td className="px-4 py-2 text-stone-500">{formatDate(profile.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          {page > 1 && (
            <Link href={qs({ page: page - 1 })} className="btn btn-secondary">
              ← Previous
            </Link>
          )}
          <span>
            Page {page} of {pages}
          </span>
          {page < pages && (
            <Link href={qs({ page: page + 1 })} className="btn btn-secondary">
              Next →
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
