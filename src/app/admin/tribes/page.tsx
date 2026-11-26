import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { addClansAction, addTribeAction, removeClanAction, updateTribeAction } from "../actions";

export const metadata: Metadata = { title: "Tribes & clans" };

export default async function TribesPage() {
  await requireAdmin();
  const d = await db();
  const tribes = await d.select().from(schema.tribes).orderBy(asc(schema.tribes.sortOrder), asc(schema.tribes.name));
  const clans = await d.select().from(schema.clans).where(eq(schema.clans.active, true)).orderBy(asc(schema.clans.name));

  return (
    <div className="max-w-4xl">
      <PageHeader
        title="Tribes & clans"
        description="These lists appear in the member profile form. “Clan rules” means members of that tribe are never matched with someone of the same clan."
      />

      <form action={addTribeAction} className="card mb-6 flex flex-wrap items-end gap-3 !p-4">
        <div className="flex-1">
          <label htmlFor="name" className="mb-1 block text-sm font-medium">
            Add a tribe / community
          </label>
          <input id="name" name="name" className="input" required />
        </div>
        <label className="flex items-center gap-2 pb-2.5 text-sm">
          <input type="checkbox" name="exogamy" className="h-4 w-4 accent-brand-700" /> Clan rules
        </label>
        <button className="btn btn-primary">Add</button>
      </form>

      <ul className="space-y-3">
        {tribes.map((t) => {
          const list = clans.filter((c) => c.tribeId === t.id);
          return (
            <li key={t.id}>
              <details className="card group !p-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
                  <span className="font-semibold text-brand-900">
                    {t.name}
                    {!t.active && <span className="ml-2 text-xs font-normal text-stone-500">(hidden)</span>}
                  </span>
                  <span className="text-sm text-stone-500">
                    {t.enforceClanExogamy ? "Clan rules · " : ""}
                    {list.length} clan{list.length === 1 ? "" : "s"}
                  </span>
                </summary>

                <div className="mt-4 space-y-4 border-t border-stone-100 pt-4">
                  <form action={updateTribeAction.bind(null, t.id)} className="flex flex-wrap items-center gap-4 text-sm">
                    <label className="flex items-center gap-2">
                      <input type="checkbox" name="exogamy" defaultChecked={t.enforceClanExogamy} className="h-4 w-4 accent-brand-700" />
                      Never match people of the same clan
                    </label>
                    <label className="flex items-center gap-2">
                      <input type="checkbox" name="active" defaultChecked={t.active} className="h-4 w-4 accent-brand-700" />
                      Show in member form
                    </label>
                    <button className="btn btn-secondary !py-1.5 text-xs">Save</button>
                  </form>

                  {list.length > 0 && (
                    <ul className="flex flex-wrap gap-2">
                      {list.map((c) => (
                        <li key={c.id} className="flex items-center gap-1 rounded-full bg-stone-100 py-1 pr-1 pl-3 text-sm">
                          {c.name}
                          <form action={removeClanAction.bind(null, c.id)}>
                            <button className="grid h-5 w-5 place-items-center rounded-full text-stone-500 hover:bg-stone-200" aria-label={`Remove ${c.name}`}>
                              ×
                            </button>
                          </form>
                        </li>
                      ))}
                    </ul>
                  )}

                  <form action={addClansAction.bind(null, t.id)} className="space-y-2">
                    <label htmlFor={`clans-${t.id}`} className="block text-sm font-medium">
                      Add clans (one per line, or separated by commas)
                    </label>
                    <textarea id={`clans-${t.id}`} name="names" rows={3} className="input" />
                    <button className="btn btn-secondary !py-1.5 text-xs">Add clans</button>
                  </form>
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
