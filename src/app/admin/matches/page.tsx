import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, eq, gte, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import type { MatchStatus } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { getMatchmakingSetting } from "@/lib/matching/service";
import { PageHeader, StatusBadge, cx, formatDate } from "@/components/ui";
import { peopleFor } from "./data";
import { PersonChip } from "./person-chip";
import { approveSuggestionAction, rejectSuggestionAction } from "./actions";
import { RunNowButton } from "./forms";

export const metadata: Metadata = { title: "Matches" };

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);

const COLUMNS: { title: string; statuses: MatchStatus[] }[] = [
  { title: "Waiting for Yes/No", statuses: ["awaiting_response"] },
  { title: "Both said Yes — arrange date", statuses: ["both_yes"] },
  { title: "Date scheduled", statuses: ["date_scheduled"] },
  { title: "Met", statuses: ["completed"] },
  { title: "Closed (last 30 days)", statuses: ["declined", "expired", "cancelled"] },
];

export default async function MatchesPage({ searchParams }: PageProps<"/admin/matches">) {
  await requireAdmin();
  const { view = "approve" } = await searchParams;
  const d = await db();
  const { mode } = await getMatchmakingSetting();

  const suggestions = await d.select().from(schema.matches).where(eq(schema.matches.status, "suggested")).orderBy(desc(schema.matches.score));
  const board =
    view === "board"
      ? await d
          .select()
          .from(schema.matches)
          .where(and(inArray(schema.matches.status, COLUMNS.flatMap((c) => c.statuses)), gte(schema.matches.updatedAt, daysAgo(30))))
          .orderBy(desc(schema.matches.updatedAt))
          .limit(300)
      : [];
  const openBoard =
    view === "board"
      ? await d
          .select()
          .from(schema.matches)
          .where(inArray(schema.matches.status, ["awaiting_response", "both_yes", "date_scheduled"]))
      : [];
  const boardAll = [...new Map([...openBoard, ...board].map((m) => [m.id, m])).values()];
  const meetings = boardAll.length ? await d.select().from(schema.meetings).where(inArray(schema.meetings.matchId, boardAll.map((m) => m.id))) : [];
  const people = await peopleFor([...suggestions, ...boardAll].flatMap((m) => [m.profileAId, m.profileBId]));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Matches"
        description={`Matching runs every morning. Mode: ${mode === "auto" ? "Auto — suggestions are sent straight to members" : mode === "suggest" ? "Suggest — the team approves each introduction" : "Off — introductions are made by hand"}.`}
        actions={<RunNowButton />}
      />

      <div className="flex gap-2">
        {[
          { key: "approve", label: `To approve (${suggestions.length})` },
          { key: "board", label: "Board" },
        ].map((t) => (
          <Link
            key={t.key}
            href={`/admin/matches?view=${t.key}`}
            className={cx("rounded-full px-4 py-1.5 text-sm font-semibold", view === t.key ? "bg-brand-700 text-white" : "bg-white text-stone-700 ring-1 ring-stone-200")}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {view !== "board" && (
        <div className="space-y-4">
          {suggestions.length === 0 && (
            <div className="card text-sm text-stone-600">
              No suggestions waiting. You can run matching now, or build a match by hand from a member’s page (“Find a match”).
            </div>
          )}
          {suggestions.map((m) => (
            <section key={m.id} className="card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="grid flex-1 gap-3 sm:grid-cols-2">
                  <PersonChip p={people.get(m.profileAId)} big />
                  <PersonChip p={people.get(m.profileBId)} big />
                </div>
                <div className="text-right">
                  <div className="font-serif text-3xl font-semibold text-brand-700">{m.score}</div>
                  <div className="text-xs text-stone-500">score · {m.source === "auto" ? "automatic" : "manual"}</div>
                </div>
              </div>
              <ul className="flex flex-wrap gap-1.5 text-xs">
                {m.scoreReasons.map((r, i) => (
                  <li key={i} className={cx("rounded-full px-2 py-0.5", r.ok ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800")}>
                    {r.ok ? "✓" : "!"} {r.text}
                  </li>
                ))}
              </ul>
              {m.adminNote && <p className="text-sm text-stone-600">{m.adminNote}</p>}
              <form action={approveSuggestionAction.bind(null, m.id)} className="space-y-2">
                <label className="block text-xs font-medium text-stone-600">“Why we matched you” — both members will see this</label>
                <textarea name="whyMatched" rows={2} maxLength={300} defaultValue={m.whyMatched ?? ""} className="input text-sm" />
                <button className="btn btn-primary">Approve & send to both</button>
              </form>
              <div className="flex flex-wrap gap-4 border-t border-stone-100 pt-3 text-sm">
                <form action={rejectSuggestionAction.bind(null, m.id)}>
                  <button className="text-red-700 underline">Reject</button>
                </form>
                <form action={rejectSuggestionAction.bind(null, m.id)}>
                  <input type="hidden" name="pickAnotherFor" value={m.profileAId} />
                  <button className="text-brand-700 underline">Swap: pick someone else for {people.get(m.profileAId)?.firstName}</button>
                </form>
                <form action={rejectSuggestionAction.bind(null, m.id)}>
                  <input type="hidden" name="pickAnotherFor" value={m.profileBId} />
                  <button className="text-brand-700 underline">Swap: pick someone else for {people.get(m.profileBId)?.firstName}</button>
                </form>
              </div>
            </section>
          ))}
        </div>
      )}

      {view === "board" && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {COLUMNS.map((col) => {
            const items = boardAll.filter((m) => col.statuses.includes(m.status));
            return (
              <section key={col.title} className="rounded-2xl bg-stone-100 p-3">
                <h2 className="mb-3 px-1 text-sm font-semibold text-stone-700">
                  {col.title} <span className="text-stone-400">({items.length})</span>
                </h2>
                <ul className="space-y-2">
                  {items.map((m) => {
                    const meeting = meetings.find((x) => x.matchId === m.id);
                    return (
                      <li key={m.id}>
                        <Link href={`/admin/matches/${m.id}`} className="block space-y-1 rounded-xl bg-white p-3 text-sm shadow-sm hover:ring-2 hover:ring-brand-200">
                          <div className="font-semibold text-brand-900">
                            {people.get(m.profileAId)?.name} & {people.get(m.profileBId)?.name}
                          </div>
                          {m.status === "awaiting_response" && (
                            <div className="text-xs text-stone-500">
                              {m.aResponse === "yes" || m.bResponse === "yes" ? "One said Yes · " : ""}answer by {formatDate(m.respondBy)}
                            </div>
                          )}
                          {meeting && m.status === "date_scheduled" && <div className="text-xs text-stone-500">{formatDate(meeting.scheduledAt, true)}</div>}
                          {col.statuses.length > 1 && <StatusBadge status={m.status} />}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
