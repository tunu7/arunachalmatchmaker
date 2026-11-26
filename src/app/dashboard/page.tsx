import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getOrCreateProfile, REQUIRED_STEPS } from "@/lib/profiles";
import { getCreditSummary } from "@/lib/billing";
import { matchesForUser } from "@/lib/matching/views";
import { STEPS } from "@/lib/options";
import { Alert, StatusBadge, formatDate } from "@/components/ui";

export const metadata: Metadata = { title: "My dashboard" };

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const user = await requireUser();
  const profile = await getOrCreateProfile(user.id);
  const { submitted } = await searchParams;
  const credits = await getCreditSummary(user.id);
  const open = (await matchesForUser(user.id)).find((m) => ["awaiting_response", "both_yes", "date_scheduled"].includes(m.match.status) || (m.meeting?.status === "completed" && !m.feedbackGiven));

  const done = REQUIRED_STEPS.filter((s) => profile.completedSteps.includes(s)).length;
  const pct = Math.round((done / REQUIRED_STEPS.length) * 100);
  const nextStep = STEPS.find((s) => s.slug !== "submit" && !profile.completedSteps.includes(s.slug));
  const status = profile.reviewStatus;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold text-brand-900">Hello{profile.firstName ? `, ${profile.firstName}` : ""} 👋</h1>
        <p className="mt-1 text-stone-600">Here’s where things stand with your matchmaking.</p>
      </div>

      {submitted && <Alert tone="success">Thank you! Your profile has been submitted for review.</Alert>}

      {open && (
        <Link href={`/dashboard/matches/${open.match.id}`} className="card block border-gold-300 bg-gold-50 transition hover:-translate-y-0.5">
          <div className="text-sm font-semibold text-brand-700">
            {open.match.status === "awaiting_response" && open.myAnswer === "pending"
              ? "💛 New introduction — please answer"
              : open.match.status === "awaiting_response"
                ? "Waiting for the other person’s answer"
                : open.match.status === "both_yes"
                  ? "🎉 You both said Yes — we’re arranging your meeting"
                  : open.meeting?.status === "completed"
                    ? "How did your meeting go?"
                    : "Your meeting is set"}
          </div>
          <div className="mt-1 font-serif text-xl text-brand-900">
            {open.match.status === "awaiting_response" && open.myAnswer === "pending" ? `Would you like to meet ${open.other.firstName}?` : open.other.firstName}
          </div>
        </Link>
      )}

      <section className="card">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold text-brand-900">Your profile</h2>
          <StatusBadge status={status} />
        </div>

        {status === "draft" && (
          <>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-stone-100">
              <div className="h-full rounded-full bg-gold-500 transition-all" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-2 text-sm text-stone-600">{pct}% complete</p>
            <Link href={`/dashboard/profile/${nextStep?.slug ?? "submit"}`} className="btn btn-primary mt-4">
              {done === 0 ? "Start my profile" : nextStep ? `Continue: ${nextStep.title}` : "Review & submit"}
            </Link>
          </>
        )}
        {status === "pending" && (
          <p className="mt-3 text-stone-600">Our team is reviewing your profile. This usually takes 1–2 days — we’ll notify you as soon as it’s done.</p>
        )}
        {status === "changes_requested" && (
          <div className="mt-3 space-y-3">
            <Alert tone="warning">
              <strong>Our team asked for a few changes:</strong> {profile.reviewNote}
            </Alert>
            <Link href="/dashboard/profile/basics" className="btn btn-primary">
              Update my profile
            </Link>
          </div>
        )}
        {status === "approved" && (
          <p className="mt-3 text-stone-600">Your profile is approved and ready for matchmaking.</p>
        )}
        {status === "rejected" && (
          <div className="mt-3">
            <Alert tone="error">
              We couldn’t approve your profile. {profile.reviewNote} Please <Link href="/contact" className="underline">contact us</Link> if you have questions.
            </Alert>
          </div>
        )}
      </section>

      <div className="grid gap-6 sm:grid-cols-2">
        <section className="card">
          <h2 className="font-semibold text-brand-900">Your package</h2>
          {credits.active.length > 0 ? (
            <>
              <p className="mt-2 font-serif text-3xl font-semibold text-brand-700">
                {credits.remaining} <span className="text-base font-normal text-stone-600">dates left</span>
              </p>
              <p className="text-sm text-stone-500">Valid until {formatDate(credits.nextExpiry)}</p>
              <Link href="/dashboard/billing" className="mt-3 inline-block text-sm font-semibold text-brand-700 underline">
                Package & payments
              </Link>
            </>
          ) : status === "approved" ? (
            <>
              <p className="mt-2 text-sm text-stone-600">Choose a package so our team can start finding your matches.</p>
              <Link href="/dashboard/packages" className="btn btn-primary mt-3">
                Choose a package
              </Link>
            </>
          ) : (
            <>
              <p className="mt-2 text-sm text-stone-600">Once your profile is approved, you can choose a package here.</p>
              <Link href="/packages" className="mt-3 inline-block text-sm font-semibold text-brand-700 underline">
                See packages
              </Link>
            </>
          )}
        </section>
        <section className="card">
          <h2 className="font-semibold text-brand-900">Your matches</h2>
          <p className="mt-2 text-sm text-stone-600">
            When our team finds someone for you, you’ll get a message asking <em>“Would you like to meet?”</em> — you just answer Yes or No.
          </p>
          <Link href="/dashboard/matches" className="mt-3 inline-block text-sm font-semibold text-brand-700 underline">
            Your introductions
          </Link>
        </section>
      </div>
      <p className="text-center text-sm text-stone-500">
        <Link href="/dashboard/account" className="underline">
          Account & privacy
        </Link>{" "}
        · ID verification, pause, download or delete your data
      </p>
    </div>
  );
}
