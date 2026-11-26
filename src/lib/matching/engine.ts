// Pure matching logic: no database, no network. Easy to test and reason about.
import type { Profile, ScoreReason } from "@/db/schema";
import { EDUCATION_LEVELS, RELIGIONS, labelOf } from "../options";

export type Prefs = {
  ageMin: number | null;
  ageMax: number | null;
  heightMinCm: number | null;
  heightMaxCm: number | null;
  tribeIds: string[];
  religions: string[];
  educationMin: string | null;
  maritalStatuses: string[];
};

export type PoolMember = {
  profile: Profile;
  prefs: Prefs | null;
  tribe: { id: string; name: string; enforceClanExogamy: boolean } | null;
  clanName: string | null; // clan from the list, or the member's own "not in list" text
  age: number;
};

const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();
const eduRank = (v: string | null) => (v ? EDUCATION_LEVELS.findIndex((o) => o.value === v) : -1);

export const pairKey = (a: string, b: string) => [a, b].sort().join(":");

/** Does `who` fit what `seeker` asked for? Returns the first reason it doesn't, or null. */
function failsPreferencesOf(seeker: PoolMember, who: PoolMember): string | null {
  const p = seeker.prefs;
  if (!p) return null;
  const name = seeker.profile.firstName ?? "member";
  if (p.ageMin && who.age < p.ageMin) return `younger than ${name}'s range (${p.ageMin}–${p.ageMax})`;
  if (p.ageMax && who.age > p.ageMax) return `older than ${name}'s range (${p.ageMin}–${p.ageMax})`;
  const h = who.profile.heightCm;
  if (h && p.heightMinCm && h < p.heightMinCm) return `shorter than ${name} prefers`;
  if (h && p.heightMaxCm && h > p.heightMaxCm) return `taller than ${name} prefers`;
  if (p.tribeIds.length && (!who.tribe || !p.tribeIds.includes(who.tribe.id))) return `not in ${name}'s preferred communities`;
  if (p.religions.length && (!who.profile.religion || !p.religions.includes(who.profile.religion))) return `not ${name}'s preferred faith`;
  if (p.maritalStatuses.length && (!who.profile.maritalStatus || !p.maritalStatuses.includes(who.profile.maritalStatus)))
    return `marital status outside ${name}'s preference`;
  return null;
}

/**
 * Rules that are never broken, by automation or by the match builder.
 * Returns null when the pair is allowed, otherwise the reason.
 */
export function hardRuleViolation(a: PoolMember, b: PoolMember, opts: { allowSameGender?: boolean } = {}): string | null {
  if (a.profile.id === b.profile.id) return "same person";
  if (!a.profile.gender || !b.profile.gender) return "gender missing";
  if (!opts.allowSameGender && a.profile.gender === b.profile.gender) return "same gender";

  // Clan exogamy: within a tribe that follows clan rules, never the same clan; if a clan is unknown we can't be sure → skip.
  if (a.tribe && b.tribe && a.tribe.id === b.tribe.id && a.tribe.enforceClanExogamy) {
    if (!a.clanName || !b.clanName) return `${a.tribe.name} clan rules: clan missing`;
    if (norm(a.clanName) === norm(b.clanName)) return `${a.tribe.name} clan rules: same clan (${a.clanName})`;
  }

  return failsPreferencesOf(a, b) ?? failsPreferencesOf(b, a);
}

/** 0–100 compatibility score with human-readable reasons (shown to admins). */
export function scorePair(a: PoolMember, b: PoolMember): { score: number; reasons: ScoreReason[] } {
  const reasons: ScoreReason[] = [];
  let pts = 0;
  // `member` completes the sentence "You both …" and may be shown to the two members.
  const add = (n: number, ok: boolean, text: string, member?: string) => {
    pts += n;
    reasons.push(member ? { ok, text, member } : { ok, text });
  };
  const pa = a.profile;
  const pb = b.profile;

  // Location
  if (pa.currentCity && norm(pa.currentCity) === norm(pb.currentCity)) add(18, true, `Both live in ${pa.currentCity}`, `live in ${pa.currentCity}`);
  else if (pa.homeDistrict && pa.homeDistrict === pb.homeDistrict) add(12, true, `Both from ${pa.homeDistrict}`, `have roots in ${pa.homeDistrict}`);
  else if (pa.willingToRelocate || pb.willingToRelocate) add(6, true, "One is willing to relocate");
  else add(0, false, "Live in different places and neither wants to relocate");

  // Faith
  if (pa.religion && pa.religion === pb.religion && pa.religion !== "prefer_not_to_say") add(16, true, `Same faith (${labelOf(RELIGIONS, pa.religion)})`, `share the ${labelOf(RELIGIONS, pa.religion)} faith`);
  else add(0, false, "Different faiths");

  // Community & language
  if (a.tribe && b.tribe && a.tribe.id === b.tribe.id) add(10, true, `Same community (${a.tribe.name})`, `come from the ${a.tribe.name} community`);
  const shared = (pa.languages ?? []).filter((l) => (pb.languages ?? []).includes(l) && l !== "english" && l !== "hindi");
  if (shared.length) add(Math.min(8, shared.length * 4), true, `Share ${shared.length} local language${shared.length > 1 ? "s" : ""}`, "speak the same mother tongue");

  // Education (each side's minimum)
  const eduOk = (seeker: PoolMember, who: PoolMember) => !seeker.prefs?.educationMin || eduRank(who.profile.educationLevel) >= eduRank(seeker.prefs.educationMin);
  if (eduOk(a, b) && eduOk(b, a)) add(10, true, "Education meets both preferences");
  else add(-10, false, "Education below one person's minimum");
  if (pa.educationLevel && pa.educationLevel === pb.educationLevel) add(4, true, `Same education level (${labelOf(EDUCATION_LEVELS, pa.educationLevel)})`);

  // Lifestyle
  if (pa.diet && pa.diet === pb.diet) add(5, true, "Same diet", "enjoy the same kind of food");
  const habit = (x: string | null, y: string | null) => (x === "no") === (y === "no");
  if (habit(pa.drinks, pb.drinks)) add(5, true, "Similar views on drinking");
  else add(-3, false, "Different drinking habits");
  if (habit(pa.smokes, pb.smokes)) add(5, true, "Similar views on smoking");
  else add(-5, false, "One smokes, the other doesn't");

  // Family
  if (pa.maritalStatus && pa.maritalStatus === pb.maritalStatus) add(6, true, "Same marital status");
  if (pa.familyType && pa.familyType === pb.familyType) add(3, true, "Similar family set-up", "grew up in similar family set-ups");

  // Age gap (within both ranges already) — closer is a little better
  const gap = Math.abs(a.age - b.age);
  if (gap <= 3) add(6, true, `Age gap ${gap} year${gap === 1 ? "" : "s"}`);
  else if (gap > 8) add(-4, false, `Age gap ${gap} years`);

  return { score: Math.max(0, Math.min(100, pts)), reasons };
}

/** Fallback "why we matched you" when AI is not available, e.g. "You both live in Itanagar and share the Donyi-Polo faith." */
export function whyMatchedFromReasons(reasons: ScoreReason[]): string {
  const phrases = reasons.filter((r) => r.ok && r.member).map((r) => r.member!).slice(0, 3);
  if (!phrases.length) return "Our matchmakers think you two would get along well.";
  const list = phrases.length > 1 ? `${phrases.slice(0, -1).join(", ")} and ${phrases[phrases.length - 1]}` : phrases[0];
  return `You both ${list}.`;
}
