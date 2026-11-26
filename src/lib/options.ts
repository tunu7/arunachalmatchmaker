// Fixed choice lists used in forms, validation and admin filters.
// Tribes and clans are NOT here: they live in the database and are edited in Admin → Tribes & clans.

export type Option = { value: string; label: string };
const opts = (...labels: string[]): Option[] =>
  labels.map((l) => ({ value: l.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""), label: l }));

export const GENDERS = opts("Male", "Female");

export const MARITAL_STATUSES = opts("Never married", "Divorced", "Widowed", "Separated");

export const RELIGIONS = opts(
  "Donyi-Polo",
  "Christianity",
  "Buddhism",
  "Hinduism",
  "Rangfrah",
  "Nyedar Namlo",
  "Islam",
  "Other",
  "Prefer not to say",
);

export const ARUNACHAL_DISTRICTS = [
  "Anjaw", "Bichom", "Changlang", "Dibang Valley", "East Kameng", "East Siang", "Kamle",
  "Keyi Panyor", "Kra Daadi", "Kurung Kumey", "Lepa Rada", "Lohit", "Longding",
  "Lower Dibang Valley", "Lower Siang", "Lower Subansiri", "Namsai", "Pakke Kessang",
  "Papum Pare (incl. Itanagar Capital Complex)", "Shi Yomi", "Siang", "Tawang", "Tirap",
  "Upper Siang", "Upper Subansiri", "West Kameng", "West Siang", "Outside Arunachal Pradesh",
].map((d) => ({ value: d, label: d }));

export const EDUCATION_LEVELS = opts(
  "Below 10th",
  "10th pass",
  "12th pass",
  "Diploma",
  "Bachelor's degree",
  "Master's degree",
  "Doctorate / PhD",
  "Professional (MBBS, LLB, CA etc.)",
);

export const EMPLOYER_TYPES = opts(
  "Government / PSU",
  "Private company",
  "Own business",
  "Self-employed / professional",
  "Defence / police",
  "Not working",
  "Student",
);

export const INCOME_BANDS = opts(
  "Up to ₹3 lakh",
  "₹3–6 lakh",
  "₹6–10 lakh",
  "₹10–20 lakh",
  "₹20 lakh+",
  "Prefer not to say",
);

export const DIETS = opts("Non-vegetarian", "Vegetarian", "Eggetarian", "Vegan");
export const YES_NO_OCCASIONALLY = opts("No", "Occasionally", "Yes");
export const FAMILY_TYPES = opts("Joint family", "Nuclear family");

export const LANGUAGES = opts(
  "English", "Hindi", "Nyishi", "Adi", "Apatani", "Galo", "Tagin", "Monpa", "Mishmi",
  "Nocte", "Wancho", "Tangsa", "Khamti", "Assamese", "Nepali", "Bengali", "Other",
);

export function labelOf(list: Option[], value: string | null | undefined): string {
  if (!value) return "—";
  return list.find((o) => o.value === value)?.label ?? value;
}

export const STEPS = [
  { slug: "basics", title: "Basic details" },
  { slug: "background", title: "Location & community" },
  { slug: "career", title: "Education & work" },
  { slug: "family", title: "Family & lifestyle" },
  { slug: "about", title: "About you" },
  { slug: "preferences", title: "Partner preferences" },
  { slug: "photos", title: "Photos" },
  { slug: "submit", title: "Review & submit" },
] as const;
export type StepSlug = (typeof STEPS)[number]["slug"];

export const CONSENT_VERSION = "2026-11-v2"; // v2: introduction also says why we matched you
