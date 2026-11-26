import "server-only";
import { and, desc, eq, ilike, ne } from "drizzle-orm";
import { generateText, Output } from "ai";
import { z } from "zod";
import { db, schema } from "@/db";
import type { AutomationMode, CheckResult, Profile } from "@/db/schema";
import { DEFAULT_AUTOMATION } from "@/db/seed";
import { AI_MODEL, aiProviderOptions, isAiConfigured } from "./ai";
import { ageFrom } from "./validation";
import { applyReviewDecision, displayName, getPhotos, REQUIRED_STEPS } from "./profiles";
import { notifyAdmins } from "./notify";
import { getPrivateBytes } from "./storage";
import { labelOf, EDUCATION_LEVELS, GENDERS } from "./options";

export type ProfileReviewConfig = typeof DEFAULT_AUTOMATION.profile_review.config;

export async function getProfileReviewSetting(): Promise<{ mode: AutomationMode; config: ProfileReviewConfig }> {
  const d = await db();
  const [row] = await d.select().from(schema.automationSettings).where(eq(schema.automationSettings.key, "profile_review"));
  const def = DEFAULT_AUTOMATION.profile_review;
  return { mode: row?.mode ?? def.mode, config: { ...def.config, ...(row?.config as Partial<ProfileReviewConfig>) } };
}

// Phone numbers, emails, links and social handles must not appear in free text (contact goes through the team).
const CONTACT_PATTERNS: [RegExp, string][] = [
  [/(?:\+?91[\s-]?)?[6-9](?:[\s-]?\d){9}/, "a phone number"],
  [/[\w.+-]+@[\w-]+\.[\w.]+/, "an email address"],
  [/\b(?:https?:\/\/|www\.)\S+/i, "a web link"],
  [/(?:^|\s)@[a-z0-9_.]{3,}/i, "a social media handle"],
  [/\b(?:whats\s?app|insta(?:gram)?|facebook|fb\.com|snapchat|telegram)\b/i, "a social media / messaging reference"],
];

const textReviewSchema = z.object({
  appropriate: z.boolean().describe("false if the text has sexual content, hate, harassment, or offensive language"),
  genuine: z.boolean().describe("false if it looks like spam, a scam, copied filler text, an advertisement, or not written by a real person about themselves"),
  containsContactInfo: z.boolean().describe("true if it includes or hints at phone numbers, emails, social handles, or asks to be contacted off-platform"),
  issues: z.array(z.string()).describe("Short, specific problems for the matchmaking team. Empty if none."),
  suggestedFixes: z.array(z.string()).describe("Friendly, short suggestions the member could use to improve the profile. Max 3."),
  summary: z.string().describe("One or two sentence neutral summary of the person for the matchmaker."),
});

const photoReviewSchema = z.object({
  photos: z.array(
    z.object({
      index: z.number().int(),
      singleClearFace: z.boolean().describe("exactly one person, face clearly visible (not hidden by sunglasses/mask, not too far, not blurry)"),
      appropriate: z.boolean().describe("no nudity, sexual content, violence, weapons, or offensive gestures"),
      looksLikeRealPersonalPhoto: z.boolean().describe("false for celebrity photos, stock images, cartoons, screenshots, heavy filters, or AI-generated looking images"),
      notes: z.string().describe("short reason if any check fails, else empty"),
    }),
  ),
});

type Built = { checks: CheckResult[]; aiSummary: string | null; aiSuggestedFixes: string[]; aiRan: boolean };

async function runChecks(profile: Profile, config: ProfileReviewConfig): Promise<Built> {
  const d = await db();
  const checks: CheckResult[] = [];
  const add = (c: CheckResult) => checks.push(c);

  // 1. Completeness
  const missing = REQUIRED_STEPS.filter((s) => !profile.completedSteps.includes(s));
  add(
    missing.length
      ? { key: "complete", label: "Profile complete", result: "flag", reason: `Missing sections: ${missing.join(", ")}` }
      : { key: "complete", label: "Profile complete", result: "pass" },
  );

  // 2. Age — platform minimum and legal marriage age per gender (configurable)
  if (profile.dateOfBirth) {
    const age = ageFrom(profile.dateOfBirth);
    const genderMin = profile.gender === "male" ? config.minAgeMale : profile.gender === "female" ? config.minAgeFemale : config.minAge;
    const min = Math.max(config.minAge, genderMin ?? 0);
    add(
      age < min
        ? { key: "age", label: "Minimum age", result: "fail", reason: `Age ${age} is below the minimum of ${min}` }
        : { key: "age", label: "Minimum age", result: "pass", reason: `Age ${age}` },
    );
  } else {
    add({ key: "age", label: "Minimum age", result: "flag", reason: "No date of birth" });
  }

  // 3. Phone verified
  const [user] = await d.select().from(schema.users).where(eq(schema.users.id, profile.userId));
  add(
    user?.phoneVerifiedAt
      ? { key: "phone", label: "Phone verified", result: "pass" }
      : { key: "phone", label: "Phone verified", result: "flag", reason: "Phone number not verified" },
  );

  // 4. Photos
  const photos = await getPhotos(profile.id);
  add(
    photos.length >= config.minPhotos
      ? { key: "photos", label: "Enough photos", result: "pass", reason: `${photos.length} photos` }
      : { key: "photos", label: "Enough photos", result: "flag", reason: `${photos.length} of ${config.minPhotos} required photos` },
  );

  // 5. About-me length
  const aboutLen = profile.aboutMe?.trim().length ?? 0;
  add(
    aboutLen >= config.minAboutLength
      ? { key: "about", label: "About me written", result: "pass" }
      : { key: "about", label: "About me written", result: "flag", reason: `Only ${aboutLen} characters` },
  );

  // 6. No contact details in free text
  const freeText = [profile.aboutMe, profile.lookingFor, profile.hobbies].filter(Boolean).join("\n");
  const found = CONTACT_PATTERNS.filter(([re]) => re.test(freeText)).map(([, label]) => label);
  add(
    found.length
      ? { key: "contact_info", label: "No contact details in text", result: "flag", reason: `Text seems to contain ${found.join(", ")}` }
      : { key: "contact_info", label: "No contact details in text", result: "pass" },
  );

  // 7. Possible duplicate account (same name + date of birth)
  if (profile.firstName && profile.lastName && profile.dateOfBirth) {
    const dupes = await d
      .select({ id: schema.profiles.id })
      .from(schema.profiles)
      .where(
        and(
          ne(schema.profiles.id, profile.id),
          ilike(schema.profiles.firstName, profile.firstName),
          ilike(schema.profiles.lastName, profile.lastName),
          eq(schema.profiles.dateOfBirth, profile.dateOfBirth),
        ),
      )
      .limit(3);
    add(
      dupes.length
        ? { key: "duplicate", label: "Not a duplicate", result: "flag", reason: `Same name and date of birth as ${dupes.length} other profile(s)` }
        : { key: "duplicate", label: "Not a duplicate", result: "pass" },
    );
  }

  // 8. Clan given where the tribe follows clan exogamy (needed for matching later)
  if (profile.tribeId) {
    const [tribe] = await d.select().from(schema.tribes).where(eq(schema.tribes.id, profile.tribeId));
    if (tribe?.enforceClanExogamy) {
      add(
        profile.clanId || profile.clanOther
          ? { key: "clan", label: "Clan provided", result: "pass" }
          : { key: "clan", label: "Clan provided", result: "flag", reason: `${tribe.name} follows clan rules, but no clan was given` },
      );
      if (!profile.clanId && profile.clanOther) {
        checks[checks.length - 1] = {
          key: "clan",
          label: "Clan provided",
          result: "flag",
          reason: `New clan "${profile.clanOther}" — add it to the ${tribe.name} clan list`,
        };
      }
    }
  }

  // 9–10. AI checks (text + photos)
  let aiSummary: string | null = null;
  let aiSuggestedFixes: string[] = [];
  let aiRan = false;

  if (!config.useAi) {
    add({ key: "ai_text", label: "AI text check", result: "skipped", reason: "Turned off in settings" });
    add({ key: "ai_photos", label: "AI photo check", result: "skipped", reason: "Turned off in settings" });
  } else if (!isAiConfigured()) {
    add({ key: "ai_text", label: "AI text check", result: "skipped", reason: "AI Gateway not connected" });
    add({ key: "ai_photos", label: "AI photo check", result: "skipped", reason: "AI Gateway not connected" });
  } else {
    aiRan = true;
    // Only what the check needs: no names, phone, email, IDs.
    const age = profile.dateOfBirth ? ageFrom(profile.dateOfBirth) : "unknown";
    try {
      const { output } = await generateText({
        model: AI_MODEL,
        providerOptions: aiProviderOptions,
        output: Output.object({ schema: textReviewSchema }),
        system:
          "You review member profiles for a respectful, curated matchmaking service in Arunachal Pradesh, India. " +
          "Members describe themselves for a marriage-minded match. Be fair and culturally aware: simple English, " +
          "local terms, tribal names and short sentences are normal and fine. Flag only real problems.",
        prompt: [
          `Gender: ${labelOf(GENDERS, profile.gender)}, age: ${age}`,
          `Occupation: ${profile.occupation ?? "-"}; education: ${labelOf(EDUCATION_LEVELS, profile.educationLevel)}`,
          `Hobbies: ${profile.hobbies ?? "-"}`,
          `About me:\n${profile.aboutMe ?? "-"}`,
          `Looking for:\n${profile.lookingFor ?? "-"}`,
        ].join("\n\n"),
      });
      const problems = [
        !output.appropriate && "inappropriate content",
        !output.genuine && "may not be genuine",
        output.containsContactInfo && "contact details / off-platform request",
      ].filter(Boolean);
      add(
        problems.length || output.issues.length
          ? { key: "ai_text", label: "AI text check", result: "flag", reason: [...problems, ...output.issues].join("; ") }
          : { key: "ai_text", label: "AI text check", result: "pass" },
      );
      aiSummary = output.summary;
      aiSuggestedFixes = output.suggestedFixes.slice(0, 3);
    } catch (e) {
      add({ key: "ai_text", label: "AI text check", result: "flag", reason: `AI check failed: ${errMsg(e)}` });
    }

    try {
      const toCheck = photos.slice(0, 4);
      const files = (
        await Promise.all(
          toCheck.map(async (p) => {
            const bytes = await getPrivateBytes(p.blobPath);
            return bytes ? { type: "file" as const, data: new Uint8Array(bytes), mediaType: p.contentType } : null;
          }),
        )
      ).filter((x) => x !== null);
      if (files.length === 0) {
        add({ key: "ai_photos", label: "AI photo check", result: "flag", reason: "No photos to check" });
      } else {
        const { output } = await generateText({
          model: AI_MODEL,
          providerOptions: aiProviderOptions,
          output: Output.object({ schema: photoReviewSchema }),
          system:
            "You check profile photos for a matchmaking service. Photo index 0 is the primary photo and must show the member's face clearly. " +
            "Other photos may be full-body or group-free lifestyle photos; for them, singleClearFace may be relaxed but they must still be appropriate and real.",
          messages: [
            {
              role: "user",
              content: [{ type: "text", text: `Check these ${files.length} photos, in order (index 0..${files.length - 1}).` }, ...files],
            },
          ],
        });
        const problems = output.photos
          .filter((p) => !p.appropriate || !p.looksLikeRealPersonalPhoto || (p.index === 0 && !p.singleClearFace))
          .map((p) => `Photo ${p.index + 1}: ${p.notes || "did not pass"}`);
        add(
          problems.length
            ? { key: "ai_photos", label: "AI photo check", result: "flag", reason: problems.join("; ") }
            : { key: "ai_photos", label: "AI photo check", result: "pass" },
        );
      }
    } catch (e) {
      add({ key: "ai_photos", label: "AI photo check", result: "flag", reason: `AI check failed: ${errMsg(e)}` });
    }
  }

  return { checks, aiSummary, aiSuggestedFixes, aiRan };
}

/**
 * Runs when a member submits their profile. Behaviour depends on Admin → Automation:
 *  off     → no checks; admins are told a profile is waiting.
 *  suggest → checks run; everything goes to the review queue with a recommendation.
 *  auto    → clean profiles (all checks passed, incl. AI) are approved; hard failures (age) are rejected;
 *            anything flagged goes to the review queue.
 */
export async function runAutomatedReview(profileId: string) {
  const d = await db();
  const [profile] = await d.select().from(schema.profiles).where(eq(schema.profiles.id, profileId));
  if (!profile || profile.reviewStatus !== "pending") return;

  const { mode, config } = await getProfileReviewSetting();
  const name = displayName(profile);
  const link = `/admin/members/${profile.id}`;

  if (mode === "off") {
    await notifyAdmins("admin_profile_ready", { title: `New profile to review: ${name}`, body: "Automated review is off — please review manually.", link });
    return;
  }

  const { checks, aiSummary, aiSuggestedFixes, aiRan } = await runChecks(profile, config);
  const outcome = checks.some((c) => c.result === "fail") ? "failed" : checks.some((c) => c.result === "flag") ? "flagged" : "pass";

  let actionTaken: "auto_approved" | "auto_rejected" | "queued" = "queued";
  if (mode === "auto" && outcome === "pass" && aiRan) actionTaken = "auto_approved";
  if (mode === "auto" && outcome === "failed") actionTaken = "auto_rejected";

  await d.insert(schema.automatedReviews).values({
    profileId,
    profileVersion: profile.version,
    checks,
    aiSummary,
    aiSuggestedFixes,
    outcome,
    actionTaken,
    mode,
    model: aiRan ? AI_MODEL : null,
  });

  if (actionTaken === "auto_approved") {
    await applyReviewDecision(profileId, "approved", null, null);
    await notifyAdmins("admin_profile_ready", { title: `Auto-approved: ${name}`, body: "All automated checks passed. You can undo this from the member page.", link });
  } else if (actionTaken === "auto_rejected") {
    const reason = checks.filter((c) => c.result === "fail").map((c) => c.reason).join("; ");
    await applyReviewDecision(profileId, "rejected", reason, null);
    await notifyAdmins("admin_profile_flagged", { title: `Auto-rejected: ${name}`, body: `${reason}. You can undo this from the member page.`, link });
  } else if (outcome === "pass") {
    await notifyAdmins("admin_profile_ready", { title: `Ready to approve: ${name}`, body: "All automated checks passed. Approve with one click in the review queue.", link });
  } else {
    const reasons = checks.filter((c) => c.result !== "pass" && c.result !== "skipped").map((c) => `${c.label}: ${c.reason}`);
    await notifyAdmins("admin_profile_flagged", { title: `Needs review: ${name}`, body: reasons.join(" · "), link });
  }
}

export async function latestAutomatedReview(profileId: string) {
  const d = await db();
  const [r] = await d
    .select()
    .from(schema.automatedReviews)
    .where(eq(schema.automatedReviews.profileId, profileId))
    .orderBy(desc(schema.automatedReviews.createdAt))
    .limit(1);
  return r ?? null;
}

const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 200);
