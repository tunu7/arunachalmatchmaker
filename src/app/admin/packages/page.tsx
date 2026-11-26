import type { Metadata } from "next";
import { asc } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { formatINR } from "@/lib/billing";
import { Alert, PageHeader } from "@/components/ui";
import { PackageForm } from "./package-form";

export const metadata: Metadata = { title: "Packages" };

export default async function AdminPackagesPage() {
  const admin = await requireAdmin();
  const canEdit = admin.role === "super_admin";
  const d = await db();
  const list = await d.select().from(schema.packages).orderBy(asc(schema.packages.sortOrder));

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title="Packages"
        description="Changes apply to new purchases only — members who already paid keep what they bought. A package with price ₹0 shows “Price coming soon” and can’t be bought."
      />
      {!canEdit && <Alert tone="info">Only the super admin can change packages.</Alert>}

      {list.map((p) => (
        <section key={p.id} className="card">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold text-brand-900">{p.name}</h2>
            <span className="text-sm text-stone-500">
              {p.pricePaise > 0 ? formatINR(p.pricePaise) : "No price yet"} · {p.isActive ? "On sale" : "Hidden"}
            </span>
          </div>
          <PackageForm pkg={p} canEdit={canEdit} />
        </section>
      ))}

      {canEdit && (
        <section className="card border-dashed">
          <h2 className="mb-4 font-serif text-xl font-semibold text-brand-900">Add a package</h2>
          <PackageForm pkg={null} canEdit />
        </section>
      )}
    </div>
  );
}
