import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { candidatesFor, getMatchmakingSetting } from "@/lib/matching/service";
import { whyMatchedFromReasons } from "@/lib/matching/engine";
import { Alert, PageHeader, cx } from "@/components/ui";
import { peopleFor } from "@/app/admin/matches/data";
import { PersonChip } from "@/app/admin/matches/person-chip";
import { IntroduceForm } from "@/app/admin/matches/forms";

export const metadata: Metadata = { title: "Find a match" };

export default async function MatchBuilderPage({ params }: PageProps<"/admin/members/[id]/match">) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { me, candidates, excluded } = await candidatesFor(id);
  const { config } = await getMatchmakingSetting();
  const top = candidates.slice(0, 30);
  const people = await peopleFor([id, ...top.map((c) => c.m.profile.id)]);

  return (
    <div className="max-w-4xl space-y-6">
      <Link href={`/admin/members/${id}`} className="text-sm text-brand-700 underline">
        ← Back to member
      </Link>
      <PageHeader title="Find a match" description="Best fits first. Clan rules, gender, both people’s preferences and past introductions are already applied." />
      {!me ? (
        <Alert tone="warning">This member isn’t in the matching pool (the profile must be approved, active and not paused).</Alert>
      ) : (
        <>
          <section className="card flex flex-wrap items-center justify-between gap-3">
            <PersonChip p={people.get(id)} big />
            <div className="text-sm text-stone-600">
              {me.credits} date{me.credits === 1 ? "" : "s"} left · {me.hasOpen ? "has an open introduction" : "no open introduction"}
            </div>
          </section>
          {me.hasOpen && <Alert tone="info">This member already has an open introduction. Close it first to introduce someone new.</Alert>}
          {config.requireBothPaid && me.credits <= 0 && <Alert tone="info">This member has no dates left, so they can’t be introduced (Automation → Matchmaking → “both need a package”).</Alert>}
          <p className="text-sm text-stone-500">
            {candidates.length} possible match{candidates.length === 1 ? "" : "es"} · {excluded} excluded by the rules
          </p>
          <ul className="space-y-3">
            {top.map((c) => {
              const blocked = c.m.hasOpen ? "Has an open introduction" : config.requireBothPaid && c.m.credits <= 0 ? "No dates left" : null;
              return (
                <li key={c.m.profile.id} className="card space-y-3 !p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <PersonChip p={people.get(c.m.profile.id)} />
                    <div className="flex items-center gap-3">
                      <span className="font-serif text-2xl font-semibold text-brand-700">{c.score}</span>
                      {blocked ? (
                        <span className="text-xs text-stone-500">{blocked}</span>
                      ) : (
                        !me.hasOpen && !(config.requireBothPaid && me.credits <= 0) && <IntroduceForm aId={id} bId={c.m.profile.id} suggestion={whyMatchedFromReasons(c.reasons)} />
                      )}
                    </div>
                  </div>
                  <ul className="flex flex-wrap gap-1.5 text-xs">
                    {c.reasons.map((r, i) => (
                      <li key={i} className={cx("rounded-full px-2 py-0.5", r.ok ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800")}>
                        {r.ok ? "✓" : "!"} {r.text}
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
