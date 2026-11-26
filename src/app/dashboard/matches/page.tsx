import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { matchesForUser } from "@/lib/matching/views";
import { PageHeader, StatusBadge, formatDate } from "@/components/ui";

export const metadata: Metadata = { title: "Your introductions" };

export default async function MatchesPage() {
  const user = await requireUser();
  const list = await matchesForUser(user.id);

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Your introductions" description="People our team has introduced you to. You only ever see the people we pick for you." />
      {list.length === 0 ? (
        <div className="card text-sm text-stone-600">
          No introductions yet. When our team finds someone for you, you’ll get a message asking <em>“Would you like to meet?”</em>
        </div>
      ) : (
        <ul className="space-y-3">
          {list.map(({ match, other, myAnswer }) => {
            const needsAnswer = match.status === "awaiting_response" && myAnswer === "pending";
            return (
              <li key={match.id}>
                <Link href={`/dashboard/matches/${match.id}`} className="card flex items-center gap-4 !p-4 transition hover:-translate-y-0.5">
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full bg-brand-50">
                    {other.photoId ? (
                      // eslint-disable-next-line @next/next/no-img-element -- private, authorised photo route
                      <img src={`/api/photos/${other.photoId}`} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="grid h-full place-items-center font-serif text-xl text-brand-300">{other.firstName.charAt(0)}</div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-brand-900">
                      {other.firstName}
                      {other.age ? `, ${other.age}` : ""}
                    </div>
                    <div className="text-xs text-stone-500">Introduced {formatDate(match.sentAt)}</div>
                  </div>
                  {needsAnswer ? (
                    <span className="rounded-full bg-brand-700 px-3 py-1 text-xs font-semibold text-white">Answer now</span>
                  ) : (
                    <StatusBadge status={match.status === "awaiting_response" ? "pending" : match.status} label={match.status === "awaiting_response" ? "Waiting" : undefined} />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
