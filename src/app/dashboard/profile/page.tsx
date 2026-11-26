import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getOrCreateProfile } from "@/lib/profiles";
import { STEPS } from "@/lib/options";

/** "Profile" in the nav: continue where the member left off, or start at the beginning once complete. */
export default async function ProfileIndex() {
  const user = await requireUser();
  const profile = await getOrCreateProfile(user.id);
  const next = profile.reviewStatus === "draft" ? STEPS.find((s) => s.slug !== "submit" && !profile.completedSteps.includes(s.slug)) : undefined;
  redirect(`/dashboard/profile/${next?.slug ?? "basics"}`);
}
