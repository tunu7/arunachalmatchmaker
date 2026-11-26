import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { matchesForUser } from "@/lib/matching/views";
import { Alert, formatDate } from "@/components/ui";
import { IntroCard } from "../intro-card";
import { AnswerForm } from "../answer-form";
import { FeedbackForm } from "../feedback-form";
import { ReportForm } from "../report-form";

export const metadata: Metadata = { title: "Your introduction" };

const MODE_TEXT = { in_person: "In person", phone: "Phone call", video: "Video call" } as const;

export default async function MatchPage({ params }: PageProps<"/dashboard/matches/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [view] = await matchesForUser(user.id, id);
  if (!view) notFound();
  const { match, other, meeting, myAnswer } = view;
  const name = other.firstName;
  const answering = match.status === "awaiting_response" && myAnswer === "pending";
  const mutual = ["both_yes", "date_scheduled", "completed"].includes(match.status);

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <Link href="/dashboard/matches" className="text-sm text-brand-700 underline">
        ← All introductions
      </Link>

      {match.status === "both_yes" && (
        <Alert tone="success">
          🎉 You and {name} both said Yes! Our team will be in touch shortly to arrange your first meeting.
        </Alert>
      )}
      {match.status === "awaiting_response" && myAnswer === "yes" && (
        <Alert tone="info">You said Yes. We’re waiting for {name}’s answer — we’ll let you know.</Alert>
      )}
      {match.status === "awaiting_response" && myAnswer === "no" && <Alert tone="info">You said no to this introduction.</Alert>}
      {(match.status === "declined" || match.status === "expired" || match.status === "cancelled") && (
        <Alert tone="info">This introduction has closed. No date was used — our team is looking for your next match.</Alert>
      )}

      <IntroCard person={other} whyMatched={match.whyMatched} />

      {answering && (
        <section className="card">
          <AnswerForm matchId={match.id} firstName={name} />
          {match.respondBy && <p className="mt-3 text-center text-xs text-stone-500">Please answer by {formatDate(match.respondBy, true)}.</p>}
        </section>
      )}

      {mutual && meeting && (
        <section className="card space-y-2 text-sm">
          <h2 className="font-semibold text-brand-900">{meeting.status === "completed" ? "Your meeting" : "Your meeting is set"}</h2>
          <p>
            <strong>{formatDate(meeting.scheduledAt, true)}</strong> · {MODE_TEXT[meeting.mode]}
          </p>
          {meeting.venue && <p>📍 {meeting.venue}</p>}
          {meeting.notes && <p className="text-stone-600">{meeting.notes}</p>}
          {other.phone && (
            <p>
              {name}’s number:{" "}
              <a href={`tel:${other.phone}`} className="font-semibold text-brand-700 underline">
                {other.phone}
              </a>
            </p>
          )}
          {meeting.status === "scheduled" && (
            <p className="rounded-lg bg-stone-50 p-3 text-xs text-stone-600">
              Stay safe: meet in a public place, tell someone you trust where you’ll be, and contact us at any time if something feels wrong.{" "}
              <Link href="/safety" className="underline">
                Safety tips
              </Link>
            </p>
          )}
        </section>
      )}

      {meeting?.status === "completed" &&
        (view.feedbackGiven ? (
          <Alert tone="success">Thank you for your feedback about meeting {name}.</Alert>
        ) : (
          <section className="card">
            <FeedbackForm matchId={match.id} firstName={name} />
          </section>
        ))}
      {match.status !== "cancelled" && (
        <section className="pt-2 text-center">
          <ReportForm matchId={match.id} firstName={name} />
        </section>
      )}
    </div>
  );
}
