import { z } from "zod";
import {
  GENDERS, MARITAL_STATUSES, RELIGIONS, ARUNACHAL_DISTRICTS, EDUCATION_LEVELS, EMPLOYER_TYPES,
  INCOME_BANDS, DIETS, YES_NO_OCCASIONALLY, FAMILY_TYPES, LANGUAGES, type Option, type StepSlug,
} from "./options";

const oneOf = (list: Option[], msg = "Please choose an option") =>
  z.string({ error: msg }).refine((v) => list.some((o) => o.value === v), msg);
const req = (label: string, max = 100) =>
  z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long`);
const opt = (max = 200) =>
  z.string().trim().max(max, "Too long").optional().transform((v) => (v ? v : null));
const yesNo = z.enum(["yes", "no"], { error: "Please choose yes or no" }).transform((v) => v === "yes");
const checkbox = z.string().optional().transform((v) => v === "on");
const uuid = z.uuid("Please choose an option");
const optUuid = z.string().optional().transform((v) => (v ? v : null)).pipe(z.uuid().nullable());
const intIn = (label: string, min: number, max: number) =>
  z.coerce.number({ error: `${label} must be a number` }).int().min(min, `${label} must be at least ${min}`).max(max, `${label} must be at most ${max}`);
const optInt = (label: string, min: number, max: number) =>
  z
    .string()
    .optional()
    .transform((v) => (v ? Number(v) : null))
    .pipe(z.number({ error: `${label} must be a number` }).int().min(min, `${label} must be at least ${min}`).max(max, `${label} must be at most ${max}`).nullable());

export function ageFrom(dob: string | Date, now = new Date()) {
  const d = typeof dob === "string" ? new Date(dob + "T00:00:00") : dob;
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  return age;
}

export const stepSchemas = {
  basics: z.object({
    firstName: req("First name", 50),
    lastName: req("Last name", 50),
    gender: oneOf(GENDERS),
    dateOfBirth: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter your date of birth")
      .refine((v) => ageFrom(v) >= 18, "You must be at least 18 years old to register")
      .refine((v) => ageFrom(v) <= 80, "Please check the date of birth"),
    heightCm: intIn("Height", 120, 230),
    maritalStatus: oneOf(MARITAL_STATUSES),
    hasChildren: yesNo,
    email: z.union([z.literal(""), z.email("Enter a valid email")]).optional().transform((v) => (v ? v.toLowerCase() : null)),
  }),
  background: z.object({
    currentCity: req("Current city / town"),
    currentState: req("Current state"),
    homeDistrict: oneOf(ARUNACHAL_DISTRICTS),
    willingToRelocate: yesNo,
    tribeId: uuid,
    subTribe: opt(100),
    clanId: optUuid,
    clanOther: opt(100),
    religion: oneOf(RELIGIONS),
    languages: z.array(z.string()).transform((a) => a.filter((v) => LANGUAGES.some((o) => o.value === v))),
  }),
  career: z.object({
    educationLevel: oneOf(EDUCATION_LEVELS),
    educationField: opt(100),
    occupation: req("Occupation"),
    employerType: oneOf(EMPLOYER_TYPES),
    incomeBand: oneOf(INCOME_BANDS),
  }),
  family: z.object({
    diet: oneOf(DIETS),
    drinks: oneOf(YES_NO_OCCASIONALLY),
    smokes: oneOf(YES_NO_OCCASIONALLY),
    hobbies: opt(300),
    fatherOccupation: opt(100),
    motherOccupation: opt(100),
    siblings: opt(200),
    familyType: z.string().optional().transform((v) => (v && FAMILY_TYPES.some((o) => o.value === v) ? v : null)),
    guardianName: opt(100),
    guardianPhone: opt(20),
    guardianContactConsent: checkbox,
  }),
  about: z.object({
    aboutMe: z.string().trim().min(80, "Please write at least 80 characters about yourself").max(2000, "Please keep it under 2000 characters"),
    lookingFor: z.string().trim().min(30, "Please write at least 30 characters").max(1500, "Please keep it under 1500 characters"),
  }),
  preferences: z
    .object({
      ageMin: intIn("Minimum age", 18, 80),
      ageMax: intIn("Maximum age", 18, 80),
      heightMinCm: optInt("Minimum height", 120, 230),
      heightMaxCm: optInt("Maximum height", 120, 230),
      tribeIds: z.array(z.uuid()),
      religions: z.array(z.string()),
      educationMin: z.string().optional().transform((v) => (v ? v : null)),
      maritalStatuses: z.array(z.string()),
      locations: opt(300),
      notes: opt(1000),
    })
    .refine((v) => v.ageMax >= v.ageMin, { path: ["ageMax"], message: "Maximum age must be at least the minimum age" })
    .refine((v) => !v.heightMinCm || !v.heightMaxCm || v.heightMaxCm >= v.heightMinCm, {
      path: ["heightMaxCm"],
      message: "Maximum height must be at least the minimum height",
    }),
} satisfies Partial<Record<StepSlug, z.ZodType>>;

export type FormStepSlug = keyof typeof stepSchemas;
export const ARRAY_FIELDS = new Set(["languages", "tribeIds", "religions", "maritalStatuses"]);

/** FormData → plain object, keeping multi-value fields as arrays. */
export function formToObject(fd: FormData) {
  const out: Record<string, unknown> = {};
  for (const key of new Set(fd.keys())) {
    if (key.startsWith("$")) continue; // React internal action fields
    out[key] = ARRAY_FIELDS.has(key) ? fd.getAll(key).map(String) : String(fd.get(key) ?? "");
  }
  for (const k of ARRAY_FIELDS) if (!(k in out)) out[k] = [];
  return out;
}

export type FormState = {
  ok?: boolean;
  message?: string;
  errors?: Record<string, string>;
  values?: Record<string, unknown>;
};

export function zodErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const k = String(issue.path[0] ?? "_form");
    if (!out[k]) out[k] = issue.message;
  }
  return out;
}
