import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { ageFrom } from "@/lib/validation";
import { memberFilters } from "@/app/admin/members/filters";

/** Super admin only. Exports the members matching the current filters. Every export is audit-logged. */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "super_admin") return new Response("Not found", { status: 404 });
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const { where, values } = memberFilters(sp);

  const d = await db();
  const rows = await d
    .select({ p: schema.profiles, u: schema.users, tribe: schema.tribes.name, clan: schema.clans.name })
    .from(schema.profiles)
    .innerJoin(schema.users, eq(schema.profiles.userId, schema.users.id))
    .leftJoin(schema.tribes, eq(schema.profiles.tribeId, schema.tribes.id))
    .leftJoin(schema.clans, eq(schema.profiles.clanId, schema.clans.id))
    .where(and(...where))
    .orderBy(desc(schema.profiles.createdAt))
    .limit(10_000);

  const header = ["First name", "Last name", "Phone", "Email", "Gender", "Age", "Tribe", "Clan", "City", "Home district", "Religion", "Occupation", "Status", "ID verified", "Paused", "Account", "Joined"];
  const lines = rows.map(({ p, u, tribe, clan }) => [
    p.firstName, p.lastName, u.phone, u.email, p.gender, p.dateOfBirth ? ageFrom(p.dateOfBirth) : "", tribe, clan ?? p.clanOther, p.currentCity, p.homeDistrict,
    p.religion, p.occupation, p.reviewStatus, p.idVerifiedAt ? "yes" : "no", p.isPaused ? "yes" : "no", u.status, p.createdAt.toISOString().slice(0, 10),
  ]);
  // Column 2 is the phone number in our own +91… format, so it is not formula-escaped.
  const csv = [header, ...lines].map((r) => r.map((v, i) => cell(v, i === 2)).join(",")).join("\r\n");
  await audit(user.id, "members.export_csv", undefined, { filters: values, rows: rows.length });

  return new Response("﻿" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="members-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

/** CSV-escape, and neutralise spreadsheet formulas (=, +, -, @) typed into member fields. */
function cell(v: unknown, trusted = false) {
  let s = v == null ? "" : String(v);
  if (!trusted && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) || s !== s.trim() ? `"${s.replaceAll('"', '""')}"` : s;
}
