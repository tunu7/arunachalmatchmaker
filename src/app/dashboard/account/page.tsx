import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { getOrCreateProfile } from "@/lib/profiles";
import { Alert, PageHeader, formatDate } from "@/components/ui";
import { DeleteAccountForm, IdUploadForm, PauseToggle } from "./forms";
import { logoutAction } from "@/app/login/actions";

export const metadata: Metadata = { title: "Account & privacy" };

export default async function AccountPage() {
  const user = await requireUser();
  const profile = await getOrCreateProfile(user.id);
  const d = await db();
  const [doc] = await d.select().from(schema.idDocuments).where(eq(schema.idDocuments.profileId, profile.id)).orderBy(desc(schema.idDocuments.createdAt)).limit(1);
  const contact = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="Account & privacy"
        description={`Signed in as ${user.phone}`}
        actions={
          <form action={logoutAction}>
            <button className="btn btn-secondary">Log out</button>
          </form>
        }
      />

      <section className="card space-y-3">
        <h2 className="font-semibold text-brand-900">ID verification</h2>
        {profile.idVerifiedAt ? (
          <Alert tone="success">✓ Your ID was verified on {formatDate(profile.idVerifiedAt)}. People we introduce you to see a “verified” badge.</Alert>
        ) : doc?.status === "pending" ? (
          <Alert tone="info">We received your document on {formatDate(doc.createdAt)} and will check it within 1–2 days.</Alert>
        ) : (
          <>
            <p className="text-sm text-stone-600">
              Optional, but it builds trust: verified members get a badge on the introduction their matches see. We check that your name and date of birth match
              your profile, then delete the file.
            </p>
            {doc?.status === "rejected" && <Alert tone="warning">We couldn’t verify the last document you sent. {doc.note}</Alert>}
            <IdUploadForm />
          </>
        )}
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold text-brand-900">Pause matchmaking</h2>
        <p className="text-sm text-stone-600">
          {profile.isPaused
            ? "Matchmaking is paused. We won’t introduce you to anyone new, and your package validity keeps running."
            : "Taking a break? While paused, we won’t introduce you to anyone new. Introductions already in progress continue."}
        </p>
        <PauseToggle paused={profile.isPaused} />
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold text-brand-900">Your data</h2>
        <p className="text-sm text-stone-600">
          Download a copy of everything we hold about you. You can correct your details any time in <Link href="/dashboard/profile/basics" className="underline">My profile</Link>
          {contact ? (
            <>
              , or write to <a href={`mailto:${contact}`} className="underline">{contact}</a>
            </>
          ) : null}
          .
        </p>
        <a href="/api/account/export" className="btn btn-secondary">
          Download my data
        </a>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold text-brand-900">Delete account</h2>
        <DeleteAccountForm />
      </section>
    </div>
  );
}
