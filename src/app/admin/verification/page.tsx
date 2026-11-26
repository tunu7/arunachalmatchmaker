import type { Metadata } from "next";
import { asc, desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { displayName } from "@/lib/profiles";
import { PageHeader, StatusBadge, formatDate } from "@/components/ui";
import { IdReviewForm } from "../safety-forms";
import Link from "next/link";

export const metadata: Metadata = { title: "ID verification" };

const DOC_LABEL: Record<string, string> = {
  aadhaar_masked: "Masked Aadhaar",
  voter_id: "Voter ID",
  passport: "Passport",
  driving_licence: "Driving licence",
  pan: "PAN card",
};

export default async function VerificationPage() {
  await requireAdmin();
  const d = await db();
  const pending = await d
    .select({ doc: schema.idDocuments, profile: schema.profiles })
    .from(schema.idDocuments)
    .innerJoin(schema.profiles, eq(schema.idDocuments.profileId, schema.profiles.id))
    .where(eq(schema.idDocuments.status, "pending"))
    .orderBy(asc(schema.idDocuments.createdAt));
  const recent = await d
    .select({ doc: schema.idDocuments, profile: schema.profiles })
    .from(schema.idDocuments)
    .innerJoin(schema.profiles, eq(schema.idDocuments.profileId, schema.profiles.id))
    .where(inArray(schema.idDocuments.status, ["verified", "rejected"]))
    .orderBy(desc(schema.idDocuments.reviewedAt))
    .limit(20);

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title="ID verification" description="Compare the document with the profile. Every view is logged, and the file is deleted as soon as you decide." />
      {pending.length === 0 && <div className="card text-sm text-stone-600">No documents waiting.</div>}
      {pending.map(({ doc, profile }) => (
        <section key={doc.id} className="card grid gap-5 md:grid-cols-[1fr_300px]">
          <div className="overflow-hidden rounded-xl border border-stone-200 bg-stone-50">
            {doc.contentType === "application/pdf" ? (
              <div className="grid h-60 place-items-center text-sm">
                <a href={`/api/id-documents/${doc.id}`} target="_blank" rel="noopener" className="btn btn-secondary">
                  Open PDF in a new tab
                </a>
              </div>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- private, admin-only, audited route
              <img src={`/api/id-documents/${doc.id}`} alt="ID document" className="max-h-[480px] w-full object-contain" />
            )}
          </div>
          <div className="space-y-4 text-sm">
            <div>
              <Link href={`/admin/members/${profile.id}`} className="font-semibold text-brand-700 underline">
                {displayName(profile)}
              </Link>
              <dl className="mt-2 space-y-1">
                <div>
                  <dt className="inline text-stone-500">Date of birth: </dt>
                  <dd className="inline font-semibold">{profile.dateOfBirth ? formatDate(profile.dateOfBirth) : "—"}</dd>
                </div>
                <div>
                  <dt className="inline text-stone-500">Document: </dt>
                  <dd className="inline">{DOC_LABEL[doc.docType]}</dd>
                </div>
                <div>
                  <dt className="inline text-stone-500">Sent: </dt>
                  <dd className="inline">{formatDate(doc.createdAt, true)}</dd>
                </div>
              </dl>
            </div>
            {doc.docType === "aadhaar_masked" && <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900">Reject if more than the last 4 Aadhaar digits are visible.</p>}
            <IdReviewForm docId={doc.id} />
          </div>
        </section>
      ))}

      {recent.length > 0 && (
        <section className="card text-sm">
          <h2 className="mb-3 font-semibold text-brand-900">Recently reviewed</h2>
          <ul className="divide-y divide-stone-100">
            {recent.map(({ doc, profile }) => (
              <li key={doc.id} className="flex items-center justify-between gap-2 py-2">
                <span>
                  {displayName(profile)} · {DOC_LABEL[doc.docType]} · {formatDate(doc.reviewedAt, true)}
                  {doc.note && <span className="text-stone-500"> · {doc.note}</span>}
                </span>
                <StatusBadge status={doc.status === "verified" ? "approved" : "rejected"} label={doc.status} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
