import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { OPEN_MATCH_STATUSES } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { Alert, DefinitionList, PageHeader, StatusBadge, cx, formatDate } from "@/components/ui";
import { peopleFor } from "../data";
import { PersonChip } from "../person-chip";
import { CancelForm, MeetingForm } from "../forms";
import { approveSuggestionAction, completeMeetingAction, rejectSuggestionAction } from "../actions";

export const metadata: Metadata = { title: "Match" };

const ANSWER = { pending: "No answer yet", yes: "Yes", no: "No" } as const;
const OUTCOME: Record<string, string> = {
  want_to_meet_again: "Wants to meet again 💛",
  not_a_fit: "Not a fit",
  no_show: "Other person didn’t come",
  other: "Other",
};

function toLocalInput(d: Date) {
  // datetime-local value in India time
  const ist = new Date(d.getTime() + 330 * 60_000);
  return ist.toISOString().slice(0, 16);
}

export default async function AdminMatchPage({ params, searchParams }: PageProps<"/admin/matches/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const { sent } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const d = await db();
  const [m] = await d.select().from(schema.matches).where(eq(schema.matches.id, id));
  if (!m) notFound();
  const [meeting] = await d.select().from(schema.meetings).where(eq(schema.meetings.matchId, id));
  const feedback = meeting ? await d.select().from(schema.feedback).where(eq(schema.feedback.meetingId, meeting.id)) : [];
  const people = await peopleFor([m.profileAId, m.profileBId]);
  const a = people.get(m.profileAId);
  const b = people.get(m.profileBId);

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title={`${a?.name} & ${b?.name}`} description={`${m.source === "auto" ? "Suggested automatically" : "Introduced by the team"} · created ${formatDate(m.createdAt, true)}`} actions={<StatusBadge status={m.status} />} />
      {sent && <Alert tone="success">Sent. Both members were asked “Would you like to meet?”.</Alert>}
      {m.status === "both_yes" && !m.creditsCharged && <Alert tone="warning">Both said Yes, but no dates could be used (one of them had none left). Check their packages before arranging the meeting.</Alert>}

      <div className="grid gap-4 sm:grid-cols-2">
        {[
          { p: a, answer: m.aResponse, at: m.aRespondedAt },
          { p: b, answer: m.bResponse, at: m.bRespondedAt },
        ].map(({ p, answer, at }, i) => (
          <section key={i} className="card space-y-3">
            <PersonChip p={p} big />
            {m.sentAt && (
              <p className="text-sm">
                Answer: <strong className={cx(answer === "yes" && "text-emerald-700", answer === "no" && "text-red-700")}>{ANSWER[answer]}</strong>
                {at && <span className="text-stone-500"> · {formatDate(at, true)}</span>}
              </p>
            )}
          </section>
        ))}
      </div>

      <section className="card space-y-3 text-sm">
        <h2 className="font-semibold text-brand-900">Why they were matched</h2>
        <p className="rounded-xl bg-gold-50 px-4 py-3">
          <span className="font-semibold">Members see: </span>
          {m.whyMatched}
        </p>
        <div>
          Score <strong>{m.score}</strong>
          <ul className="mt-2 flex flex-wrap gap-1.5 text-xs">
            {m.scoreReasons.map((r, i) => (
              <li key={i} className={cx("rounded-full px-2 py-0.5", r.ok ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800")}>
                {r.ok ? "✓" : "!"} {r.text}
              </li>
            ))}
          </ul>
        </div>
        {m.adminNote && <p className="text-stone-600">Team note: {m.adminNote}</p>}
        <DefinitionList
          items={[
            ["Sent", formatDate(m.sentAt, true)],
            ["Answer by", formatDate(m.respondBy, true)],
            ["Reminder sent", formatDate(m.reminderSentAt, true)],
            ["Dates used", m.creditsCharged ? "1 from each member" : "None"],
            ["Contacts shared", m.contactsShared ? "Yes" : "No"],
            ["Closed because", m.closedReason ?? "—"],
          ]}
        />
      </section>

      {m.status === "suggested" && (
        <section className="card space-y-3">
          <h2 className="font-semibold text-brand-900">Approve this suggestion</h2>
          <form action={approveSuggestionAction.bind(null, m.id)} className="space-y-2">
            <textarea name="whyMatched" rows={2} maxLength={300} defaultValue={m.whyMatched ?? ""} className="input text-sm" />
            <button className="btn btn-primary">Approve & send to both</button>
          </form>
          <form action={rejectSuggestionAction.bind(null, m.id)}>
            <button className="text-sm text-red-700 underline">Reject</button>
          </form>
        </section>
      )}

      {(m.status === "both_yes" || m.status === "date_scheduled") && (
        <section className="card">
          <h2 className="mb-3 font-semibold text-brand-900">{meeting ? "Meeting" : "Arrange the first meeting"}</h2>
          <MeetingForm
            matchId={m.id}
            initial={meeting && meeting.status !== "cancelled" ? { scheduledAt: toLocalInput(meeting.scheduledAt), mode: meeting.mode, venue: meeting.venue ?? "", notes: meeting.notes ?? "" } : null}
          />
          {m.status === "date_scheduled" && (
            <form action={completeMeetingAction.bind(null, m.id)} className="mt-4 border-t border-stone-100 pt-4">
              <button className="btn btn-secondary">They have met — ask both for feedback</button>
              <p className="mt-1 text-xs text-stone-500">Otherwise this happens automatically 3 hours after the meeting time.</p>
            </form>
          )}
        </section>
      )}

      {meeting && (m.status === "completed" || feedback.length > 0) && (
        <section className="card text-sm">
          <h2 className="mb-2 font-semibold text-brand-900">Feedback after meeting on {formatDate(meeting.scheduledAt, true)}</h2>
          {feedback.length === 0 && <p className="text-stone-500">No feedback yet. Both were asked after the meeting.</p>}
          <ul className="space-y-2">
            {feedback.map((f) => (
              <li key={f.id} className="rounded-xl bg-stone-50 p-3">
                <strong>{people.get(f.fromProfileId)?.firstName}:</strong> {OUTCOME[f.outcome]}
                {f.rating && <span className="text-stone-500"> · rated the arrangement {f.rating}/5</span>}
                {f.comment && <p className="mt-1 text-stone-600">“{f.comment}”</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {OPEN_MATCH_STATUSES.includes(m.status) && m.status !== "suggested" && (
        <section className="card">
          <CancelForm matchId={m.id} charged={m.creditsCharged} />
        </section>
      )}
    </div>
  );
}
