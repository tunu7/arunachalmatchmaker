import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { getProfileReviewSetting } from "@/lib/automated-review";
import { isAiConfigured, AI_MODEL } from "@/lib/ai";
import { Alert, PageHeader } from "@/components/ui";
import { AutomationForm } from "./automation-form";

export const metadata: Metadata = { title: "Automation" };

export default async function AutomationPage() {
  const admin = await requireAdmin();
  const setting = await getProfileReviewSetting();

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

      <section className="card mt-6 opacity-70">
        <h2 className="font-serif text-xl font-semibold text-brand-900">Matchmaking</h2>
        <p className="mt-1 text-sm text-stone-600">
          Daily match suggestions and “Want to meet?” messages arrive in Phase 3, with the same Off / Suggest / Auto switch.
        </p>
      </section>
    </div>
  );
}
