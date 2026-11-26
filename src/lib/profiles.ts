import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { STEPS } from "./options";
import { notify } from "./notify";
import { audit } from "./audit";

export async function getOrCreateProfile(userId: string) {
  const d = await db();
  const [existing] = await d.select().from(schema.profiles).where(eq(schema.profiles.userId, userId));
  if (existing) return existing;
  const [created] = await d.insert(schema.profiles).values({ userId }).onConflictDoNothing().returning();
  if (created) return created;
  const [again] = await d.select().from(schema.profiles).where(eq(schema.profiles.userId, userId));
  return again;
}

export async function getPreferences(profileId: string) {
  const d = await db();
  const [p] = await d.select().from(schema.partnerPreferences).where(eq(schema.partnerPreferences.profileId, profileId));
  return p ?? null;
}

export async function getPhotos(profileId: string) {
  const d = await db();
  return d
    .select()
    .from(schema.photos)
    .where(eq(schema.photos.profileId, profileId))
    .orderBy(asc(schema.photos.sortOrder), asc(schema.photos.createdAt));
}

/** Steps that must be completed before submitting (everything except the final "submit" step). */
export const REQUIRED_STEPS = STEPS.filter((s) => s.slug !== "submit").map((s) => s.slug);

export function displayName(p: { firstName: string | null; lastName: string | null }) {
  return [p.firstName, p.lastName].filter(Boolean).join(" ") || "Unnamed member";
}

export type Decision = "approved" | "changes_requested" | "rejected";

/**
 * The one place a review decision is applied — used by admins and by automation (actorId = null).
 */
export async function applyReviewDecision(profileId: string, decision: Decision, note: string | null, actorId: string | null) {
  const d = await db();
  const [profile] = await d.select().from(schema.profiles).where(eq(schema.profiles.id, profileId));
  if (!profile) throw new Error("Profile not found");

  await d
    .update(schema.profiles)
    .set({ reviewStatus: decision, reviewNote: note, reviewedBy: actorId, reviewedAt: new Date() })
    .where(eq(schema.profiles.id, profileId));

  if (decision === "approved") {
    await d
      .update(schema.photos)
      .set({ status: "approved" })
      .where(and(eq(schema.photos.profileId, profileId), eq(schema.photos.status, "pending")));
  }

  await audit(actorId, `profile.${decision}`, { type: "profile", id: profileId }, { note, automated: actorId === null });

  const name = profile.firstName ?? "there";
  if (decision === "approved") {
    await notify(profile.userId, "profile_approved", {
      title: "Your profile is approved 🎉",
      body: `Hi ${name}, your profile has been approved. Choose a package and our team will start finding your matches.`,
      link: "/dashboard",
    });
  } else if (decision === "changes_requested") {
    await notify(profile.userId, "profile_changes_requested", {
      title: "A few changes needed on your profile",
      body: `Hi ${name}, our team needs a few changes before approving your profile: ${note ?? "please check your profile."}`,
      link: "/dashboard/profile/basics",
    });
  } else {
    await notify(profile.userId, "profile_rejected", {
      title: "About your profile",
      body: `Hi ${name}, we are unable to approve your profile. ${note ?? ""} If you think this is a mistake, please contact us.`,
      link: "/dashboard",
    });
  }
}
