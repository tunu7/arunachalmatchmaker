import type { Metadata } from "next";
import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { displayName } from "@/lib/profiles";
import { ageFrom } from "@/lib/validation";
import { labelOf, GENDERS } from "@/lib/options";
import { PageHeader, StatusBadge, formatDate, cx } from "@/components/ui";
import { latestReviewsFor } from "../data";
import { bulkApproveAction } from "../actions";

export const metadata: Metadata = { title: "Review queue" };

export default async function ReviewQueuePage({ searchParams }: PageProps<"/admin/review">) {
  await requireAdmin();
  const { tab = "attention" } = await searchParams;
  const d = await db();

  const rows = await d
    .select({ profile: schema.profiles, tribe: schema.tribes.name })
    .from(schema.profiles)
    .leftJoin(schema.tribes, eq(schema.profiles.tribeId, schema.tribes.id))
    .where(eq(schema.profiles.reviewStatus, "pending"))
    .orderBy(asc(schema.profiles.submittedAt));
  const reviews = await latestReviewsFor(rows.map((r) => r.profile.id));

  const ready = rows.filter((r) => reviews.get(r.profile.id)?.outcome === "pass");
  const attention = rows.filter((r) => reviews.get(r.profile.id)?.outcome !== "pass");
  const list = tab === "ready" ? ready : attention;

  const tabs = [
    { key: "attention", label: "Needs attention", count: attention.length },
    { key: "ready", label: "Ready to approve", count: ready.length },
  ];

  return (
    <div>
      <PageHeader
        title="Review queue"
        description="Profiles waiting for a decision. Automated checks have already run — clean profiles are under “Ready to approve”."
      />

      <div className="mb-4 flex gap-2">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={`/admin/review?tab=${t.key}`}
            className={cx("rounded-full px-4 py-1.5 text-sm font-semibold", tab === t.key ? "bg-brand-700 text-white" : "bg-white text-stone-700 ring-1 ring-stone-200")}
          >
            {t.label} ({t.count})
          </Link>
        ))}
      </div>

      {list.length === 0 ? (
        <p className="card text-stone-500">Nothing here. 🎉</p>
      ) : (
        <form action={bulkApproveAction}>
          {tab === "ready" && (
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm text-stone-600">Tick the profiles you have looked at, then approve them together.</p>
              <button className="btn btn-primary">Approve selected</button>
            </div>
          )}
          <ul className="space-y-3">
            {list.map(({ profile, tribe }) => {
              const review = reviews.get(profile.id);
              const problems = review?.checks.filter((c) => c.result === "flag" || c.result === "fail") ?? [];
              return (
                <li key={profile.id} className="card flex gap-4 !p-4">
                  {tab === "ready" && (
                    <input type="checkbox" name="profileId" value={profile.id} className="mt-1 h-5 w-5 accent-brand-700" aria-label={`Select ${displayName(profile)}`} />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/admin/members/${profile.id}`} className="font-semibold text-brand-800 underline">
                        {displayName(profile)}
                      </Link>
                      <span className="text-sm text-stone-500">
                        {labelOf(GENDERS, profile.gender)}
                        {profile.dateOfBirth && `, ${ageFrom(profile.dateOfBirth)}`} · {tribe ?? "—"} · {profile.occupation ?? "—"}
                      </span>
                      <span className="ml-auto text-xs text-stone-500">Submitted {formatDate(profile.submittedAt, true)}</span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                      {review ? <StatusBadge status={review.outcome} /> : <StatusBadge status="pending" label="Checks running / not run" />}
                      {problems.map((c) => (
                        <span key={c.key} className="text-stone-700">
                          <strong>{c.label}:</strong> {c.reason}
                        </span>
                      ))}
                    </div>
                    {review?.aiSummary && <p className="mt-2 text-sm text-stone-600 italic">“{review.aiSummary}”</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        </form>
      )}
    </div>
  );
}
