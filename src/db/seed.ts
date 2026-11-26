import { sql } from "drizzle-orm";
import type { Db } from "./index";
import { tribes, packages, automationSettings, users } from "./schema";

// Major Arunachal tribes. Admins can rename, add, deactivate, and add clans in Admin → Tribes & clans.
// Clan-exogamy is switched on for Tani-group tribes by default; the client should confirm per tribe.
const TRIBES: { name: string; exogamy: boolean }[] = [
  { name: "Adi", exogamy: true },
  { name: "Apatani", exogamy: true },
  { name: "Galo", exogamy: true },
  { name: "Nyishi", exogamy: true },
  { name: "Tagin", exogamy: true },
  { name: "Mishing", exogamy: true },
  { name: "Aka (Hrusso)", exogamy: false },
  { name: "Bugun", exogamy: false },
  { name: "Deori", exogamy: false },
  { name: "Khamba", exogamy: false },
  { name: "Khamti (Tai Khamti)", exogamy: false },
  { name: "Memba", exogamy: false },
  { name: "Miji (Sajolang)", exogamy: false },
  { name: "Mishmi – Idu", exogamy: false },
  { name: "Mishmi – Digaru (Taraon)", exogamy: false },
  { name: "Mishmi – Miju (Kaman)", exogamy: false },
  { name: "Monpa", exogamy: false },
  { name: "Nocte", exogamy: false },
  { name: "Puroik (Sulung)", exogamy: false },
  { name: "Sherdukpen", exogamy: false },
  { name: "Singpho", exogamy: false },
  { name: "Tangsa", exogamy: false },
  { name: "Tutsa", exogamy: false },
  { name: "Wancho", exogamy: false },
  { name: "Yobin (Lisu)", exogamy: false },
  { name: "Zakhring (Meyor)", exogamy: false },
  { name: "Other / not from a tribe", exogamy: false },
];

// Placeholder packages — prices to be confirmed by the client (docs/OPEN_QUESTIONS.md).
const PACKAGES = [
  {
    name: "Basic",
    slug: "basic",
    pricePaise: 0,
    credits: 3,
    validityDays: 90,
    features: ["3 curated dates", "Profile review & verification", "Valid for 3 months"],
    sortOrder: 1,
  },
  {
    name: "Premium",
    slug: "premium",
    pricePaise: 0,
    credits: 6,
    validityDays: 180,
    features: [
      "6 curated dates",
      "Profile review & verification",
      "1 personal call with a matchmaker",
      "Priority matching",
      "Valid for 6 months",
    ],
    sortOrder: 2,
  },
  {
    name: "Elite",
    slug: "elite",
    pricePaise: 0,
    credits: 10,
    validityDays: 365,
    features: [
      "10 curated dates",
      "Profile review & verification",
      "Dedicated matchmaker",
      "Priority matching",
      "Date venue arranged by our team",
      "Valid for 12 months",
    ],
    sortOrder: 3,
  },
];

export const DEFAULT_AUTOMATION = {
  profile_review: {
    mode: "suggest" as const,
    config: { minAge: 18, minAgeMale: 21, minAgeFemale: 18, minPhotos: 2, minAboutLength: 80, useAi: true },
  },
  matchmaking: {
    mode: "suggest" as const,
    config: {
      respondDays: 3, // days a member has to answer "Would you like to meet?"
      reminderAfterHours: 48, // one reminder if no answer yet
      cooloffDays: 2, // pause after a declined / expired introduction
      minScore: 30, // suggestions below this score are not made
      useAi: true, // AI re-ranks the top candidates and writes "why we matched you"
      requireBothPaid: true, // both people need dates left in an active package
    },
  },
};

/** Idempotent: only inserts reference data that is missing. */
export async function seed(d: Db) {
  const [{ count }] = await d.select({ count: sql<number>`count(*)::int` }).from(tribes);
  if (count === 0) {
    await d.insert(tribes).values(TRIBES.map((t, i) => ({ name: t.name, enforceClanExogamy: t.exogamy, sortOrder: i })));
  }
  const [{ pc }] = await d.select({ pc: sql<number>`count(*)::int` }).from(packages);
  if (pc === 0) await d.insert(packages).values(PACKAGES);

  for (const [key, v] of Object.entries(DEFAULT_AUTOMATION)) {
    await d.insert(automationSettings).values({ key, mode: v.mode, config: v.config }).onConflictDoNothing();
  }

  // First super admin comes from ADMIN_PHONE (e.g. +919876543210).
  const adminPhone = process.env.ADMIN_PHONE?.trim();
  if (adminPhone) {
    await d
      .insert(users)
      .values({ phone: adminPhone, role: "super_admin" })
      .onConflictDoUpdate({ target: users.phone, set: { role: "super_admin" } });
  }
}
