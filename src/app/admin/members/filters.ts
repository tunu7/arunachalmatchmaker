import { eq, gte, ilike, lte, or, type SQL } from "drizzle-orm";
import { schema } from "@/db";
import { REVIEW_STATUSES } from "@/db/schema";

function dobCutoff(years: number) {
  const d = new Date();
  d.setFullYear(d.getFullYear() - years);
  return d.toISOString().slice(0, 10);
}

/** Members list filters, shared by the admin table and the CSV export. */
export function memberFilters(sp: Record<string, string | string[] | undefined>) {
  const get = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const values = {
    q: get("q").trim(),
    status: get("status"),
    gender: get("gender"),
    tribe: get("tribe"),
    district: get("district"),
    religion: get("religion"),
    ageMin: Number(get("ageMin")) || 0,
    ageMax: Number(get("ageMax")) || 0,
  };
  const where: SQL[] = [eq(schema.users.role, "member")];
  if (values.q) {
    const like = `%${values.q}%`;
    where.push(
      or(
        ilike(schema.profiles.firstName, like),
        ilike(schema.profiles.lastName, like),
        ilike(schema.users.phone, `%${values.q.replace(/\s/g, "")}%`),
        ilike(schema.users.email, like),
        ilike(schema.profiles.occupation, like),
      )!,
    );
  }
  if ((REVIEW_STATUSES as readonly string[]).includes(values.status))
    where.push(eq(schema.profiles.reviewStatus, values.status as (typeof REVIEW_STATUSES)[number]));
  if (values.gender) where.push(eq(schema.profiles.gender, values.gender));
  if (/^[0-9a-f-]{36}$/i.test(values.tribe)) where.push(eq(schema.profiles.tribeId, values.tribe));
  if (values.district) where.push(eq(schema.profiles.homeDistrict, values.district));
  if (values.religion) where.push(eq(schema.profiles.religion, values.religion));
  if (values.ageMin) where.push(lte(schema.profiles.dateOfBirth, dobCutoff(values.ageMin)));
  if (values.ageMax) where.push(gte(schema.profiles.dateOfBirth, dobCutoff(values.ageMax + 1)));
  return { values, where };
}
