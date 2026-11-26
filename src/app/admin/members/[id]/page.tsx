import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq, inArray, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { displayName, getPhotos, getPreferences } from "@/lib/profiles";
import { latestAutomatedReview } from "@/lib/automated-review";
import { formatINR, getCreditSummary, ordersForUser } from "@/lib/billing";
import { ageFrom } from "@/lib/validation";
import {
  labelOf, GENDERS, MARITAL_STATUSES, RELIGIONS, EDUCATION_LEVELS, EMPLOYER_TYPES, INCOME_BANDS, DIETS,
  YES_NO_OCCASIONALLY, FAMILY_TYPES, LANGUAGES,
} from "@/lib/options";
import { DefinitionList, PageHeader, StatusBadge, formatDate } from "@/components/ui";
import { DecisionForm, NoteForm, RerunButton } from "./forms";
import { peopleFor } from "../../matches/data";
import { AdminDeleteForm, SuspendForm } from "../../safety-forms";

export const metadata: Metadata = { title: "Member" };

const yn = (v: boolean | null) => (v == null ? "—" : v ? "Yes" : "No");
const many = (list: { value: string; label: string }[], values: string[] | null) =>
  values?.length ? values.map((v) => labelOf(list, v)).join(", ") : "Any";

export default async function MemberPage({ params }: PageProps<"/admin/members/[id]">) {
  const admin = await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const d = await db();
  const [row] = await d
    .select({ profile: schema.profiles, user: schema.users })
    .from(schema.profiles)
    .innerJoin(schema.users, eq(schema.profiles.userId, schema.users.id))
    .where(eq(schema.profiles.id, id));
  if (!row) notFound();
  const { profile: p, user } = row;

  await audit(admin.id, "profile.view", { type: "profile", id: p.id });

  const [tribe] = p.tribeId ? await d.select().from(schema.tribes).where(eq(schema.tribes.id, p.tribeId)) : [];
  const [clan] = p.clanId ? await d.select().from(schema.clans).where(eq(schema.clans.id, p.clanId)) : [];
  const prefs = await getPreferences(p.id);
  const prefTribes = prefs?.tribeIds.length ? await d.select().from(schema.tribes).where(inArray(schema.tribes.id, prefs.tribeIds)) : [];
  const photos = await getPhotos(p.id);
  const review = await latestAutomatedReview(p.id);
  const notes = await d
    .select({ note: schema.adminNotes, author: schema.users.phone })
    .from(schema.adminNotes)
    .innerJoin(schema.users, eq(schema.adminNotes.authorId, schema.users.id))
    .where(eq(schema.adminNotes.profileId, p.id))
    .orderBy(desc(schema.adminNotes.createdAt));
  const credits = await getCreditSummary(user.id);
  const orders = (await ordersForUser(user.id)).filter((o) => o.status !== "created");
  const matchHistory = await d
    .select()
    .from(schema.matches)
    .where(or(eq(schema.matches.profileAId, p.id), eq(schema.matches.profileBId, p.id)))
    .orderBy(desc(schema.matches.createdAt))
    .limit(30);
  const matchPeople = await peopleFor(matchHistory.map((m) => (m.profileAId === p.id ? m.profileBId : m.profileAId)));
  const reportsAbout = await d.select().from(schema.reports).where(eq(schema.reports.reportedProfileId, p.id));
  const blockedBy = await d.select({ id: schema.blocks.id }).from(schema.blocks).where(eq(schema.blocks.blockedProfileId, p.id));
  const [idDoc] = await d.select().from(schema.idDocuments).where(eq(schema.idDocuments.profileId, p.id)).orderBy(desc(schema.idDocuments.createdAt)).limit(1);
  const consents = await d.select().from(schema.consents).where(eq(schema.consents.userId, user.id)).orderBy(desc(schema.consents.grantedAt));

  const flaggedFixes = review?.checks
    .filter((c) => c.result === "flag" || c.result === "fail")
    .map((c) => c.reason)
    .concat(review.aiSuggestedFixes ?? [])
    .filter(Boolean)
    .join(". ");

  return (
    <div>
      <Link href="/admin/members" className="text-sm text-brand-700 underline">
        ← All members
      </Link>
      <div className="mt-2">
        <PageHeader
          title={displayName(p)}
          description={
            <>
              {labelOf(GENDERS, p.gender)}
              {p.dateOfBirth && `, ${ageFrom(p.dateOfBirth)} yrs`} · {tribe?.name ?? "—"} · {p.currentCity ?? "—"} · Joined {formatDate(p.createdAt)}
            </>
          }
          actions={
            <>
              {p.reviewStatus === "approved" && (
                <Link href={`/admin/members/${p.id}/match`} className="btn btn-primary !px-3 !py-1.5 text-sm">
                  Find a match
                </Link>
              )}
              <StatusBadge status={p.reviewStatus} />
            </>
          }
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {photos.length > 0 && (
            <section className="card">
              <h2 className="mb-3 font-semibold text-brand-900">Photos</h2>
              <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                {photos.map((ph) => (
                  <li key={ph.id} className="relative overflow-hidden rounded-lg border border-stone-200">
                    <a href={`/api/photos/${ph.id}`} target="_blank" rel="noopener noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element -- private photo via authorised route */}
                      <img src={`/api/photos/${ph.id}`} alt="Member photo" className="aspect-[4/5] w-full object-cover" />
                    </a>
                    {ph.isPrimary && <span className="absolute top-1 left-1 rounded bg-gold-500 px-1.5 text-[10px] font-bold text-brand-900">MAIN</span>}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="card space-y-5">
            <h2 className="font-semibold text-brand-900">Profile</h2>
            <DefinitionList
              items={[
                ["Full name", displayName(p)],
                ["Phone", user.phone],
                ["Email", user.email],
                ["Date of birth", p.dateOfBirth],
                ["Height", p.heightCm ? `${p.heightCm} cm` : null],
                ["Marital status", labelOf(MARITAL_STATUSES, p.maritalStatus)],
                ["Has children", yn(p.hasChildren)],
                ["Current location", [p.currentCity, p.currentState].filter(Boolean).join(", ")],
                ["Home district", p.homeDistrict],
                ["Willing to relocate", yn(p.willingToRelocate)],
                ["Tribe", tribe ? `${tribe.name}${tribe.enforceClanExogamy ? " (clan rules)" : ""}` : null],
                ["Sub-tribe", p.subTribe],
                ["Clan", clan?.name ?? (p.clanOther ? `${p.clanOther} (not in list)` : null)],
                ["Religion", labelOf(RELIGIONS, p.religion)],
                ["Languages", p.languages?.map((l) => labelOf(LANGUAGES, l)).join(", ")],
                ["Education", `${labelOf(EDUCATION_LEVELS, p.educationLevel)}${p.educationField ? ` — ${p.educationField}` : ""}`],
                ["Occupation", p.occupation],
                ["Works in", labelOf(EMPLOYER_TYPES, p.employerType)],
                ["Income", labelOf(INCOME_BANDS, p.incomeBand)],
                ["Diet", labelOf(DIETS, p.diet)],
                ["Drinks / smokes", `${labelOf(YES_NO_OCCASIONALLY, p.drinks)} / ${labelOf(YES_NO_OCCASIONALLY, p.smokes)}`],
                ["Hobbies", p.hobbies],
                ["Father / mother", [p.fatherOccupation, p.motherOccupation].filter(Boolean).join(" / ")],
                ["Siblings", p.siblings],
                ["Family type", labelOf(FAMILY_TYPES, p.familyType)],
                ["Guardian", p.guardianName ? `${p.guardianName} ${p.guardianPhone ?? ""} ${p.guardianContactConsent ? "(may contact)" : "(do not contact)"}` : null],
              ]}
            />
            <div>
              <h3 className="text-xs font-medium tracking-wide text-stone-500 uppercase">About me</h3>
              <p className="mt-1 whitespace-pre-line">{p.aboutMe ?? "—"}</p>
            </div>
            <div>
              <h3 className="text-xs font-medium tracking-wide text-stone-500 uppercase">Looking for</h3>
              <p className="mt-1 whitespace-pre-line">{p.lookingFor ?? "—"}</p>
            </div>
          </section>

          <section className="card">
            <h2 className="mb-4 font-semibold text-brand-900">Partner preferences</h2>
            {prefs ? (
              <DefinitionList
                items={[
                  ["Age", `${prefs.ageMin ?? "?"}–${prefs.ageMax ?? "?"}`],
                  ["Height", prefs.heightMinCm || prefs.heightMaxCm ? `${prefs.heightMinCm ?? "?"}–${prefs.heightMaxCm ?? "?"} cm` : "Any"],
                  ["Tribes", prefTribes.length ? prefTribes.map((t) => t.name).join(", ") : "Any"],
                  ["Religions", many(RELIGIONS, prefs.religions)],
                  ["Minimum education", labelOf(EDUCATION_LEVELS, prefs.educationMin)],
                  ["Marital status", many(MARITAL_STATUSES, prefs.maritalStatuses)],
                  ["Locations", prefs.locations],
                  ["Notes", prefs.notes],
                ]}
              />
            ) : (
              <p className="text-stone-500">Not filled in yet.</p>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <section className="card">
            <h2 className="mb-3 font-semibold text-brand-900">Decision</h2>
            {p.reviewStatus === "draft" ? (
              <p className="text-sm text-stone-500">The member hasn’t submitted their profile yet.</p>
            ) : (
              <>
                {p.reviewNote && (
                  <p className="mb-3 text-sm text-stone-600">
                    Last note: <em>{p.reviewNote}</em> ({p.reviewedBy ? "by admin" : "automated"}, {formatDate(p.reviewedAt, true)})
                  </p>
                )}
                <DecisionForm profileId={p.id} current={p.reviewStatus} suggestedNote={flaggedFixes || undefined} />
              </>
            )}
          </section>

          <section className="card">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold text-brand-900">Automated checks</h2>
              {p.reviewStatus === "pending" && <RerunButton profileId={p.id} />}
            </div>
            {review ? (
              <>
                <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
                  <StatusBadge status={review.outcome} />
                  <span className="text-stone-500">
                    {review.actionTaken.replace("_", " ")} · {review.mode} mode · {formatDate(review.createdAt, true)}
                  </span>
                  {review.overriddenAt && <span className="text-xs text-stone-500">(overridden by an admin)</span>}
                </div>
                <ul className="space-y-2 text-sm">
                  {review.checks.map((c) => (
                    <li key={c.key} className="flex items-start gap-2">
                      <StatusBadge status={c.result} />
                      <span>
                        <strong>{c.label}</strong>
                        {c.reason && <span className="text-stone-600"> — {c.reason}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
                {review.aiSummary && <p className="mt-3 rounded-lg bg-stone-50 p-3 text-sm text-stone-700 italic">AI summary: {review.aiSummary}</p>}
                {!!review.aiSuggestedFixes?.length && (
                  <div className="mt-3 text-sm">
                    <div className="font-medium">Suggested improvements</div>
                    <ul className="ml-5 list-disc text-stone-600">
                      {review.aiSuggestedFixes.map((f) => (
                        <li key={f}>{f}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-stone-500">No automated review has run for this profile.</p>
            )}
          </section>

          <section className="card space-y-3 text-sm">
            <h2 className="font-semibold text-brand-900">Account & safety</h2>
            <DefinitionList
              items={[
                ["Account", user.status === "active" ? "Active" : user.status === "suspended" ? "Suspended" : "Deleted"],
                ["Matchmaking", p.isPaused ? "Paused by member" : "Active"],
                ["ID", p.idVerifiedAt ? `✓ Verified ${formatDate(p.idVerifiedAt)}` : idDoc?.status === "pending" ? <Link key="id" href="/admin/verification" className="text-brand-700 underline">Waiting for check</Link> : idDoc?.status === "rejected" ? "Rejected" : "Not sent"],
                ["Reports about them", reportsAbout.length ? <Link key="r" href="/admin/reports" className="font-semibold text-red-700 underline">{reportsAbout.length} ({reportsAbout.filter((r) => r.status === "open").length} open)</Link> : "None"],
                ["Blocked by", `${blockedBy.length} member${blockedBy.length === 1 ? "" : "s"}`],
              ]}
            />
            {user.role === "member" && user.status !== "deleted" && (
              <div className="space-y-3 border-t border-stone-100 pt-3">
                <SuspendForm userId={user.id} suspended={user.status === "suspended"} />
                {admin.role === "super_admin" && <AdminDeleteForm userId={user.id} />}
              </div>
            )}
          </section>

          <section className="card text-sm">
            <h2 className="mb-2 font-semibold text-brand-900">Introductions</h2>
            {matchHistory.length === 0 ? (
              <p className="text-stone-500">None yet.</p>
            ) : (
              <ul className="space-y-2">
                {matchHistory.map((m) => {
                  const other = matchPeople.get(m.profileAId === p.id ? m.profileBId : m.profileAId);
                  const mine = m.profileAId === p.id ? m.aResponse : m.bResponse;
                  return (
                    <li key={m.id} className="flex items-center justify-between gap-2">
                      <Link href={`/admin/matches/${m.id}`} className="truncate text-brand-700 underline">
                        {other?.name ?? "—"}
                      </Link>
                      <span className="flex shrink-0 items-center gap-1 text-xs text-stone-500">
                        {m.sentAt && mine !== "pending" && <span>said {mine}</span>}
                        <StatusBadge status={m.status} />
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="card text-sm">
            <h2 className="mb-2 font-semibold text-brand-900">Package & payments</h2>
            <p>
              <strong className="font-serif text-2xl text-brand-700">{credits.remaining}</strong> dates left
              {credits.nextExpiry && <span className="text-stone-500"> · valid until {formatDate(credits.nextExpiry)}</span>}
            </p>
            {orders.length > 0 ? (
              <ul className="mt-3 space-y-1">
                {orders.map((o) => (
                  <li key={o.id} className="flex justify-between gap-2">
                    <span>
                      {o.packageSnapshot.name} · {formatINR(o.amountPaise)} · <em>{o.status}</em>
                    </span>
                    {o.invoiceNumber && (
                      <Link href={`/invoice/${o.id}`} target="_blank" className="text-brand-700 underline">
                        Invoice
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-stone-500">No payments yet.</p>
            )}
          </section>

          <section className="card">
            <h2 className="mb-3 font-semibold text-brand-900">Team notes</h2>
            <NoteForm key={notes.length} profileId={p.id} />
            <ul className="mt-4 space-y-3 text-sm">
              {notes.map(({ note, author }) => (
                <li key={note.id} className="border-l-2 border-gold-500 pl-3">
                  <p className="whitespace-pre-line">{note.body}</p>
                  <p className="mt-0.5 text-xs text-stone-500">
                    {author.slice(0, 6)}… · {formatDate(note.createdAt, true)}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <section className="card text-sm">
            <h2 className="mb-2 font-semibold text-brand-900">Consents</h2>
            {consents.length === 0 ? (
              <p className="text-stone-500">None recorded.</p>
            ) : (
              <ul className="space-y-1">
                {consents.map((c) => (
                  <li key={c.id}>
                    {c.purpose.replaceAll("_", " ")} · v{c.version} · {formatDate(c.grantedAt, true)}
                    {c.withdrawnAt && <span className="text-red-600"> (withdrawn)</span>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
