import type { Metadata } from "next";
import { asc, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireSuperAdmin } from "@/lib/auth";
import { PageHeader, formatDate } from "@/components/ui";
import { AddTeamForm, TeamRoleButtons } from "../safety-forms";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage() {
  const me = await requireSuperAdmin();
  const d = await db();
  const team = await d.select().from(schema.users).where(inArray(schema.users.role, ["admin", "super_admin"])).orderBy(asc(schema.users.createdAt));

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Team"
        description="People who can log in to the admin dashboard with their own mobile number. Matchmakers (admins) review profiles and manage matches; super admins also change prices, settings, exports and the team."
      />
      <section className="card">
        <h2 className="mb-3 font-semibold text-brand-900">Add someone</h2>
        <AddTeamForm />
      </section>
      <section className="card !p-0">
        <ul className="divide-y divide-stone-100">
          {team.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
              <div>
                <div className="font-semibold">{u.phone}</div>
                <div className="text-xs text-stone-500">
                  {u.role === "super_admin" ? "Super admin" : "Matchmaker"} · last login {formatDate(u.lastLoginAt, true)}
                </div>
              </div>
              {u.id === me.id ? <span className="text-xs text-stone-500">You</span> : <TeamRoleButtons userId={u.id} role={u.role} />}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
