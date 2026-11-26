import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, eq, ilike, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireSuperAdmin } from "@/lib/auth";
import { PageHeader, formatDate } from "@/components/ui";

export const metadata: Metadata = { title: "Audit log" };

const PAGE = 100;
const QUICK = [
  { label: "All", value: "" },
  { label: "ID documents", value: "id_document" },
  { label: "Profile views", value: "profile.view" },
  { label: "Exports", value: "export" },
  { label: "Deletions", value: "account.deleted" },
  { label: "Suspensions", value: "member.suspended" },
  { label: "Team", value: "team." },
  { label: "Settings", value: "settings" },
];

export default async function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  await requireSuperAdmin();
  const sp = await searchParams;
  const action = typeof sp.action === "string" ? sp.action.trim() : "";
  const target = typeof sp.target === "string" ? sp.target.trim() : "";
  const page = Math.max(1, Number(sp.page) || 1);

  const where: SQL[] = [];
  if (action) where.push(ilike(schema.auditLog.action, `%${action}%`));
  if (target) where.push(eq(schema.auditLog.targetId, target));
  const d = await db();
  const rows = await d
    .select({ log: schema.auditLog, actor: schema.users.phone, actorRole: schema.users.role })
    .from(schema.auditLog)
    .leftJoin(schema.users, eq(schema.auditLog.actorId, schema.users.id))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(schema.auditLog.createdAt))
    .limit(PAGE + 1)
    .offset((page - 1) * PAGE);
  const hasMore = rows.length > PAGE;
  const qs = (p: Record<string, string | number>) => `/admin/audit?${new URLSearchParams(Object.entries({ action, target, page, ...p }).filter(([, v]) => v !== "" && v !== 1).map(([k, v]) => [k, String(v)]))}`;

  return (
    <div className="space-y-5">
      <PageHeader title="Audit log" description="Who looked at or changed what, and when. Entries can’t be edited or deleted from the dashboard." />
      <div className="flex flex-wrap gap-2">
        {QUICK.map((q) => (
          <Link
            key={q.label}
            href={qs({ action: q.value, page: 1 })}
            className={`rounded-full px-3 py-1 text-sm font-semibold ${action === q.value ? "bg-brand-700 text-white" : "bg-white text-stone-700 ring-1 ring-stone-200"}`}
          >
            {q.label}
          </Link>
        ))}
      </div>
      <form className="flex flex-wrap gap-2">
        <input name="action" defaultValue={action} placeholder="Action contains…" className="input max-w-60" />
        <input name="target" defaultValue={target} placeholder="Target id" className="input max-w-80" />
        <button className="btn btn-secondary">Filter</button>
      </form>
      <div className="card overflow-x-auto !p-0">
        <table className="w-full min-w-[800px] text-sm">
          <thead className="bg-stone-50 text-left text-xs text-stone-500 uppercase">
            <tr>
              <th className="px-4 py-2">When</th>
              <th className="px-4 py-2">Who</th>
              <th className="px-4 py-2">Action</th>
              <th className="px-4 py-2">Target</th>
              <th className="px-4 py-2">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {rows.slice(0, PAGE).map(({ log, actor, actorRole }) => (
              <tr key={log.id} className="align-top">
                <td className="px-4 py-2 whitespace-nowrap">{formatDate(log.createdAt, true)}</td>
                <td className="px-4 py-2 whitespace-nowrap">
                  {actor ?? "System"}
                  {actorRole && actorRole !== "member" && <span className="ml-1 text-xs text-stone-500">({actorRole === "super_admin" ? "super admin" : "admin"})</span>}
                </td>
                <td className="px-4 py-2 font-mono text-xs">{log.action}</td>
                <td className="px-4 py-2 text-xs">
                  {log.targetType === "profile" && log.targetId ? (
                    <Link href={`/admin/members/${log.targetId}`} className="text-brand-700 underline">
                      profile {log.targetId.slice(0, 8)}
                    </Link>
                  ) : log.targetType === "match" && log.targetId ? (
                    <Link href={`/admin/matches/${log.targetId}`} className="text-brand-700 underline">
                      match {log.targetId.slice(0, 8)}
                    </Link>
                  ) : (
                    log.targetType && `${log.targetType} ${log.targetId?.slice(0, 12) ?? ""}`
                  )}
                </td>
                <td className="max-w-md px-4 py-2 font-mono text-xs break-all text-stone-500">{log.meta ? JSON.stringify(log.meta).slice(0, 200) : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex justify-between text-sm">
        {page > 1 ? <Link href={qs({ page: page - 1 })} className="underline">← Newer</Link> : <span />}
        {hasMore && <Link href={qs({ page: page + 1 })} className="underline">Older →</Link>}
      </div>
    </div>
  );
}
