import { notFound } from "next/navigation";
import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { getOrCreateProfile, getPhotos, getPreferences } from "@/lib/profiles";
import { getProfileReviewSetting } from "@/lib/automated-review";
import {
  STEPS, GENDERS, MARITAL_STATUSES, RELIGIONS, ARUNACHAL_DISTRICTS, EDUCATION_LEVELS, EMPLOYER_TYPES,
  INCOME_BANDS, DIETS, YES_NO_OCCASIONALLY, FAMILY_TYPES, LANGUAGES, type StepSlug,
} from "@/lib/options";
import { StepForm, type Field } from "@/components/step-form";
import { Alert, cx } from "@/components/ui";
import { saveStepAction } from "../actions";
import { PhotoManager } from "./photo-manager";
import { SubmitForm } from "./submit-form";
import type { FormStepSlug } from "@/lib/validation";

async function tribesWithClans() {
  const d = await db();
  const tribes = await d.select().from(schema.tribes).where(eq(schema.tribes.active, true)).orderBy(asc(schema.tribes.sortOrder), asc(schema.tribes.name));
  const clans = await d.select().from(schema.clans).where(eq(schema.clans.active, true)).orderBy(asc(schema.clans.name));
  return tribes.map((t) => ({
    id: t.id,
    name: t.name,
    enforceClanExogamy: t.enforceClanExogamy,
    clans: clans.filter((c) => c.tribeId === t.id).map((c) => ({ id: c.id, name: c.name })),
  }));
}

async function fieldsFor(step: FormStepSlug): Promise<Field[]> {
  switch (step) {
    case "basics":
      return [
        { type: "text", name: "firstName", label: "First name", required: true, half: true },
        { type: "text", name: "lastName", label: "Last name / surname", required: true, half: true, help: "Never shown to matches until you both say Yes." },
        { type: "select", name: "gender", label: "Gender", options: GENDERS, required: true, half: true },
        { type: "date", name: "dateOfBirth", label: "Date of birth", required: true, half: true },
        { type: "number", name: "heightCm", label: "Height (cm)", required: true, half: true, min: 120, max: 230, help: "e.g. 165 cm = 5 ft 5 in" },
        { type: "select", name: "maritalStatus", label: "Marital status", options: MARITAL_STATUSES, required: true, half: true },
        { type: "yesno", name: "hasChildren", label: "Do you have children?", required: true, half: true },
        { type: "email", name: "email", label: "Email (optional)", half: true, help: "For receipts and updates." },
      ];
    case "background":
      return [
        { type: "heading", label: "Where you live" },
        { type: "text", name: "currentCity", label: "Current city / town", required: true, half: true, placeholder: "e.g. Itanagar" },
        { type: "text", name: "currentState", label: "Current state", required: true, half: true, placeholder: "e.g. Arunachal Pradesh" },
        { type: "select", name: "homeDistrict", label: "Home district", options: ARUNACHAL_DISTRICTS, required: true, half: true },
        { type: "yesno", name: "willingToRelocate", label: "Willing to relocate after marriage?", required: true, half: true },
        { type: "heading", label: "Community & faith", help: "Used only by our team to find suitable matches. Your clan is never shown to anyone." },
        { type: "tribe-clan", tribes: await tribesWithClans() },
        { type: "select", name: "religion", label: "Religion / faith", options: RELIGIONS, required: true, half: true },
        { type: "checkboxes", name: "languages", label: "Languages you speak", options: LANGUAGES },
      ];
    case "career":
      return [
        { type: "select", name: "educationLevel", label: "Highest education", options: EDUCATION_LEVELS, required: true, half: true },
        { type: "text", name: "educationField", label: "Field of study", half: true, placeholder: "e.g. Commerce, Nursing" },
        { type: "text", name: "occupation", label: "Occupation", required: true, half: true, placeholder: "e.g. Teacher, Engineer, Business" },
        { type: "select", name: "employerType", label: "Works in", options: EMPLOYER_TYPES, required: true, half: true },
        { type: "select", name: "incomeBand", label: "Annual income", options: INCOME_BANDS, required: true, half: true, help: "Only our team sees this." },
      ];
    case "family":
      return [
        { type: "heading", label: "Lifestyle" },
        { type: "select", name: "diet", label: "Diet", options: DIETS, required: true, half: true },
        { type: "select", name: "drinks", label: "Drinks alcohol", options: YES_NO_OCCASIONALLY, required: true, half: true },
        { type: "select", name: "smokes", label: "Smokes", options: YES_NO_OCCASIONALLY, required: true, half: true },
        { type: "text", name: "hobbies", label: "Hobbies & interests", half: true, placeholder: "e.g. football, cooking, music, trekking" },
        { type: "heading", label: "Family" },
        { type: "text", name: "fatherOccupation", label: "Father’s occupation", half: true },
        { type: "text", name: "motherOccupation", label: "Mother’s occupation", half: true },
        { type: "text", name: "siblings", label: "Brothers & sisters", half: true, placeholder: "e.g. 1 elder brother (married), 1 younger sister" },
        { type: "select", name: "familyType", label: "Family type", options: FAMILY_TYPES, half: true },
        { type: "heading", label: "Parent / guardian (optional)", help: "Many families like to be part of the process. Add a contact only if you want our team to be able to speak with them." },
        { type: "text", name: "guardianName", label: "Name & relation", half: true, placeholder: "e.g. Tage Ramesh (father)" },
        { type: "tel", name: "guardianPhone", label: "Phone", half: true },
        { type: "checkbox", name: "guardianContactConsent", label: "Arunachal Matchmaker may contact this person about my matches." },
      ];
    case "about":
      return [
        {
          type: "textarea",
          name: "aboutMe",
          label: "About me",
          required: true,
          rows: 7,
          minLength: 80,
          placeholder: "Who you are, what you do, what you enjoy, your values and what family means to you…",
          help: "Please don’t include phone numbers, social media or other contact details — all introductions go through our team.",
        },
        {
          type: "textarea",
          name: "lookingFor",
          label: "What I’m looking for in a partner",
          required: true,
          rows: 5,
          minLength: 30,
          placeholder: "The kind of person you hope to meet and the life you’d like to build together…",
        },
      ];
    case "preferences": {
      const tribes = await tribesWithClans();
      return [
        { type: "number", name: "ageMin", label: "Partner’s age — from", required: true, half: true, min: 18, max: 80 },
        { type: "number", name: "ageMax", label: "Partner’s age — to", required: true, half: true, min: 18, max: 80 },
        { type: "number", name: "heightMinCm", label: "Height from (cm)", half: true, min: 120, max: 230 },
        { type: "number", name: "heightMaxCm", label: "Height to (cm)", half: true, min: 120, max: 230 },
        { type: "checkboxes", name: "tribeIds", label: "Tribes / communities you are open to", options: tribes.map((t) => ({ value: t.id, label: t.name })), help: "Leave all unticked if you are open to any community." },
        { type: "checkboxes", name: "religions", label: "Religions / faiths you are open to", options: RELIGIONS.filter((r) => r.value !== "prefer_not_to_say"), help: "Leave unticked for any." },
        { type: "select", name: "educationMin", label: "Minimum education", options: EDUCATION_LEVELS, half: true },
        { type: "checkboxes", name: "maritalStatuses", label: "Marital status you are open to", options: MARITAL_STATUSES, help: "Leave unticked for any." },
        { type: "text", name: "locations", label: "Preferred locations", placeholder: "e.g. Itanagar, Pasighat, anywhere in Arunachal" },
        { type: "textarea", name: "notes", label: "Anything else our matchmakers should know?", rows: 3 },
      ];
    }
  }
}

export default async function ProfileStepPage({ params }: PageProps<"/dashboard/profile/[step]">) {
  const { step } = await params;
  const idx = STEPS.findIndex((s) => s.slug === step);
  if (idx === -1) notFound();
  const slug = step as StepSlug;

  const user = await requireUser();
  const profile = await getOrCreateProfile(user.id);
  const backHref = idx > 0 ? `/dashboard/profile/${STEPS[idx - 1].slug}` : undefined;

  let body: React.ReactNode;
  if (slug === "photos") {
    const { config } = await getProfileReviewSetting();
    const photos = await getPhotos(profile.id);
    body = <PhotoManager photos={photos.map((p) => ({ id: p.id, isPrimary: p.isPrimary }))} minPhotos={config.minPhotos} backHref={backHref!} />;
  } else if (slug === "submit") {
    const missing = STEPS.filter((s) => s.slug !== "submit" && !profile.completedSteps.includes(s.slug));
    body = <SubmitForm missing={missing.map((m) => ({ slug: m.slug, title: m.title }))} status={profile.reviewStatus} backHref={backHref!} />;
  } else {
    const prefs = slug === "preferences" ? await getPreferences(profile.id) : null;
    const initial: Record<string, unknown> =
      slug === "preferences"
        ? { ageMin: 21, ageMax: 35, ...(prefs ?? {}) }
        : { ...profile, email: user.email ?? "" };
    body = (
      <StepForm action={saveStepAction.bind(null, slug as FormStepSlug)} fields={await fieldsFor(slug as FormStepSlug)} initial={initial} backHref={backHref} />
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <ol className="mb-6 flex gap-1.5 overflow-x-auto pb-1" aria-label="Profile steps">
        {STEPS.map((s) => {
          const done = profile.completedSteps.includes(s.slug);
          return (
            <li key={s.slug} className="flex-1">
              <Link
                href={`/dashboard/profile/${s.slug}`}
                aria-current={s.slug === slug ? "step" : undefined}
                className={cx(
                  "block h-1.5 min-w-8 rounded-full",
                  s.slug === slug ? "bg-brand-700" : done ? "bg-gold-500" : "bg-stone-200",
                )}
                title={s.title}
              >
                <span className="sr-only">
                  {s.title} {done ? "(done)" : ""}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
      <p className="text-sm text-stone-500">
        Step {idx + 1} of {STEPS.length}
      </p>
      <h1 className="mb-5 font-serif text-2xl font-semibold text-brand-900 sm:text-3xl">{STEPS[idx].title}</h1>

      {profile.reviewStatus === "approved" && (
        <div className="mb-5">
          <Alert tone="warning">Your profile is approved. If you save changes, it will need to be submitted and reviewed again.</Alert>
        </div>
      )}
      {profile.reviewStatus === "pending" && (
        <div className="mb-5">
          <Alert tone="warning">Your profile is being reviewed. Saving changes will withdraw it from review until you submit again.</Alert>
        </div>
      )}
      {profile.reviewStatus === "changes_requested" && profile.reviewNote && (
        <div className="mb-5">
          <Alert tone="warning">
            <strong>Changes requested by our team:</strong> {profile.reviewNote}
          </Alert>
        </div>
      )}

      <div className="card">{body}</div>
    </div>
  );
}
