"use server";

import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Profile } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { getOrCreateProfile, getPhotos, REQUIRED_STEPS } from "@/lib/profiles";
import { STEPS, CONSENT_VERSION } from "@/lib/options";
import { formToObject, stepSchemas, zodErrors, type FormState, type FormStepSlug } from "@/lib/validation";
import { putPrivate, deletePrivate } from "@/lib/storage";
import { notify } from "@/lib/notify";
import { requestMeta } from "@/lib/audit";
import { getProfileReviewSetting, runAutomatedReview } from "@/lib/automated-review";

const MAX_PHOTOS = 6;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

function nextStep(step: string) {
  const i = STEPS.findIndex((s) => s.slug === step);
  return STEPS[Math.min(i + 1, STEPS.length - 1)].slug;
}

/** Editing a submitted profile sends it back for review: nothing unreviewed is ever shown to matches. */
function statusAfterEdit(p: Profile): Partial<Profile> {
  if (p.reviewStatus === "draft") return {};
  return { reviewStatus: "draft", version: p.version + 1 };
}

export async function saveStepAction(step: FormStepSlug, _prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const profile = await getOrCreateProfile(user.id);
  const raw = formToObject(fd);
  const parsed = stepSchemas[step].safeParse(raw);
  if (!parsed.success) return { errors: zodErrors(parsed.error), values: raw };
  const data = parsed.data as Record<string, unknown>;
  const d = await db();

  if (step === "basics") {
    const email = data.email as string | null;
    if (email) {
      const [taken] = await d
        .select({ id: schema.users.id })
        .from(schema.users)
        .where(and(eq(schema.users.email, email), sql`${schema.users.id} <> ${user.id}`));
      if (taken) return { errors: { email: "This email is already used by another account" }, values: raw };
    }
    await d.update(schema.users).set({ email }).where(eq(schema.users.id, user.id));
    delete data.email;
  }

  if (step === "background") {
    const [tribe] = await d.select().from(schema.tribes).where(eq(schema.tribes.id, data.tribeId as string));
    if (!tribe) return { errors: { tribeId: "Please choose your tribe / community" }, values: raw };
    if (data.clanId) {
      const [clan] = await d.select().from(schema.clans).where(eq(schema.clans.id, data.clanId as string));
      if (!clan || clan.tribeId !== tribe.id) return { errors: { clanId: "Please choose a clan of your tribe" }, values: raw };
      data.clanOther = null;
    }
    if (tribe.enforceClanExogamy && !data.clanId && !data.clanOther) {
      return { errors: { clanId: `Please choose or type your clan — ${tribe.name} matches avoid the same clan` }, values: raw };
    }
  }

  if (step === "preferences") {
    await d
      .insert(schema.partnerPreferences)
      .values({ profileId: profile.id, ...(data as object) })
      .onConflictDoUpdate({ target: schema.partnerPreferences.profileId, set: data });
  }

  if (step === "family" && data.guardianContactConsent) {
    const meta = await requestMeta();
    await d.insert(schema.consents).values({ userId: user.id, purpose: "guardian_contact", version: CONSENT_VERSION, ...meta });
  }

  const completed = Array.from(new Set([...profile.completedSteps, step]));
  const profileData = step === "preferences" ? {} : data;
  await d
    .update(schema.profiles)
    .set({ ...profileData, completedSteps: completed, ...statusAfterEdit(profile) })
    .where(eq(schema.profiles.id, profile.id));

  revalidatePath("/dashboard", "layout");
  redirect(`/dashboard/profile/${nextStep(step)}`);
}

// ---------- Photos ----------

function sniffImage(b: Buffer): { type: string; ext: string } | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { type: "image/jpeg", ext: "jpg" };
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { type: "image/png", ext: "png" };
  if (b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP") return { type: "image/webp", ext: "webp" };
  return null;
}

async function markPhotosStep(profile: Profile) {
  const { config } = await getProfileReviewSetting();
  const count = (await getPhotos(profile.id)).length;
  const has = profile.completedSteps.includes("photos");
  const completed = count >= config.minPhotos
    ? Array.from(new Set([...profile.completedSteps, "photos"]))
    : profile.completedSteps.filter((s) => s !== "photos");
  if (has !== completed.includes("photos") || profile.reviewStatus !== "draft") {
    const d = await db();
    await d.update(schema.profiles).set({ completedSteps: completed, ...statusAfterEdit(profile) }).where(eq(schema.profiles.id, profile.id));
  }
}

export async function uploadPhotoAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const profile = await getOrCreateProfile(user.id);
  const file = fd.get("photo");
  if (!(file instanceof File) || file.size === 0) return { errors: { photo: "Choose a photo to upload" } };
  if (file.size > MAX_PHOTO_BYTES) return { errors: { photo: "Photo is larger than 5 MB. Please choose a smaller one." } };

  const existing = await getPhotos(profile.id);
  if (existing.length >= MAX_PHOTOS) return { errors: { photo: `You can upload up to ${MAX_PHOTOS} photos` } };

  const bytes = Buffer.from(await file.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) return { errors: { photo: "Please upload a JPG, PNG or WebP image" } };

  const blobPath = await putPrivate(`photos/${profile.id}/${randomUUID()}.${kind.ext}`, bytes, kind.type);
  const d = await db();
  await d.insert(schema.photos).values({
    profileId: profile.id,
    blobPath,
    contentType: kind.type,
    isPrimary: existing.length === 0,
    sortOrder: existing.length,
  });
  await markPhotosStep(profile);
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "Photo uploaded." };
}

async function ownPhoto(photoId: string) {
  const user = await requireUser();
  const profile = await getOrCreateProfile(user.id);
  const d = await db();
  const [photo] = await d
    .select()
    .from(schema.photos)
    .where(and(eq(schema.photos.id, photoId), eq(schema.photos.profileId, profile.id)));
  if (!photo) throw new Error("Photo not found");
  return { profile, photo, d };
}

export async function deletePhotoAction(photoId: string) {
  const { profile, photo, d } = await ownPhoto(photoId);
  await d.delete(schema.photos).where(eq(schema.photos.id, photo.id));
  await deletePrivate(photo.blobPath);
  if (photo.isPrimary) {
    const [first] = await getPhotos(profile.id);
    if (first) await d.update(schema.photos).set({ isPrimary: true }).where(eq(schema.photos.id, first.id));
  }
  await markPhotosStep(profile);
  revalidatePath("/dashboard", "layout");
}

export async function setPrimaryPhotoAction(photoId: string) {
  const { profile, photo, d } = await ownPhoto(photoId);
  await d.update(schema.photos).set({ isPrimary: false }).where(eq(schema.photos.profileId, profile.id));
  await d.update(schema.photos).set({ isPrimary: true }).where(eq(schema.photos.id, photo.id));
  revalidatePath("/dashboard", "layout");
}

// ---------- Submit ----------

export async function submitProfileAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const profile = await getOrCreateProfile(user.id);
  if (profile.reviewStatus === "pending" || profile.reviewStatus === "approved") {
    return { message: "Your profile has already been submitted." };
  }

  const missing = REQUIRED_STEPS.filter((s) => !profile.completedSteps.includes(s));
  if (missing.length) {
    const titles = STEPS.filter((s) => (missing as string[]).includes(s.slug)).map((s) => s.title);
    return { message: `Please complete: ${titles.join(", ")}` };
  }
  const values = { truthful: fd.get("truthful") === "on", shareConsent: fd.get("shareConsent") === "on" };
  if (!values.truthful) {
    return { errors: { truthful: "Please confirm that your details are true" }, values };
  }
  if (!values.shareConsent) {
    return { errors: { shareConsent: "Please agree so that we can introduce you to your matches" }, values };
  }

  const d = await db();
  const meta = await requestMeta();
  await d.insert(schema.consents).values({ userId: user.id, purpose: "share_with_matches", version: CONSENT_VERSION, ...meta });
  await d
    .update(schema.profiles)
    .set({ reviewStatus: "pending", submittedAt: new Date(), reviewNote: null })
    .where(eq(schema.profiles.id, profile.id));

  await notify(user.id, "profile_submitted", {
    title: "Profile submitted for review",
    body: "Thank you! Our team is reviewing your profile. We’ll let you know as soon as it’s done — usually within 1–2 days.",
    link: "/dashboard",
  });

  // Automated review runs after the response is sent, so the member isn't kept waiting.
  after(() => runAutomatedReview(profile.id).catch((e) => console.error("[automated-review]", e)));

  revalidatePath("/dashboard", "layout");
  redirect("/dashboard?submitted=1");
}
