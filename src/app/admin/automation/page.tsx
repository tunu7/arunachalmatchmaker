import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { getProfileReviewSetting } from "@/lib/automated-review";
import { isAiConfigured, AI_MODEL } from "@/lib/ai";
import { Alert, PageHeader } from "@/components/ui";
import { AutomationForm } from "./automation-form";
import { MatchmakingForm } from "./matchmaking-form";
import { RunNowButton } from "../matches/forms";
import { getMatchmakingSetting } from "@/lib/matching/service";
import { desc } from "drizzle-orm";
import { db, schema } from "@/db";
import { formatDate } from "@/components/ui";

export const metadata: Metadata = { title: "Automation" };

export default async function AutomationPage() {
  const admin = await requireAdmin();
  const setting = await getProfileReviewSetting();
  const matchSetting = await getMatchmakingSetting();
  const d = await db();
  const runs = await d.select().from(schema.matchRuns).orderBy(desc(schema.matchRuns.startedAt)).limit(10);

  return (
    <div className="max-w-3xl">
      <PageHeader title="Automation" description="Decide how much the system does on its own. Every automated decision is logged and can be undone." />

      {!isAiConfigured() && (
        <div className="mb-5">
          <Alert tone="info">
            AI is not connected. Rule checks still run; AI photo and text checks are skipped, and profiles are never auto-approved without them.
          </Alert>
        </div>
      )}

      <section className="card">
        <h2 className="font-serif text-xl font-semibold text-brand-900">Profile review</h2>
        <p className="mt-1 text-sm text-stone-600">
          Runs when a member submits their profile. Checks: complete profile, minimum age, phone verified, enough photos, no contact details in
          text, possible duplicate, clan given where needed, and (with AI, {AI_MODEL}) photo and text checks.
        </p>
        <div className="mt-5">
          <AutomationForm initial={setting} canEdit={admin.role === "super_admin"} />
        </div>
      </section>

      <section className="card mt-6">
        <h2 className="font-serif text-xl font-semibold text-brand-900">Matchmaking</h2>
        <p className="mt-1 text-sm text-stone-600">
          Runs every morning at 10:00 for approved members with dates left and no open introduction. Never broken: clan rules, both people’s
          age/community/faith/marital preferences, no pair introduced twice, one open introduction per person. {matchSetting.config.useAi ? "AI reads the top 5 candidates’ own words (no names, contacts, clans or income) to pick the best fit and write “why we matched you”." : ""}
        </p>
        <div className="mt-5">
          <MatchmakingForm initial={matchSetting} canEdit={admin.role === "super_admin"} />
        </div>
        <div className="mt-6 border-t border-stone-100 pt-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h3 className="font-semibold text-brand-900">Recent runs</h3>
            <RunNowButton />
          </div>
          {runs.length === 0 ? (
            <p className="text-sm text-stone-500">No runs yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-stone-500 uppercase">
                <tr>
                  <th className="py-1">When</th>
                  <th>How</th>
                  <th>Waiting</th>
                  <th>Suggested</th>
                  <th>Sent</th>
                  <th>AI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {runs.map((r) => (
                  <tr key={r.id}>
                    <td className="py-1.5">{formatDate(r.startedAt, true)}</td>
                    <td>{r.trigger === "cron" ? "Scheduled" : "By hand"} · {r.mode}</td>
                    <td>{r.membersConsidered}</td>
                    <td>{r.suggestionsCreated}</td>
                    <td>{r.sentToMembers}</td>
                    <td title={r.errors.join("\n")}>{r.aiUsed ? (r.errors.length ? `yes (${r.errors.length} errors)` : "yes") : "no"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
