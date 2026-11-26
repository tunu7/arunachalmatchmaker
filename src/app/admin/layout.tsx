import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { Logo } from "@/components/ui";
import { AdminNav, type NavGroup } from "@/components/nav";
import { logoutAction } from "../login/actions";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const admin = await requireAdmin();
  const d = await db();
  // All sidebar counters in one round trip.
  type Counts = { pending: number; matches: number; ids: number; reports: number; unread: number };
  const res = await d.execute(sql`
    select
      (select count(*) from profiles where review_status = 'pending')::int as pending,
      (select count(*) from matches where status in ('suggested', 'both_yes'))::int as matches,
      (select count(*) from id_documents where status = 'pending')::int as ids,
      (select count(*) from reports where status = 'open')::int as reports,
      (select count(*) from notifications where user_id = ${admin.id} and read_at is null)::int as unread
  `);
  const [c] = (res as unknown as { rows: Counts[] }).rows ?? (res as unknown as Counts[]);

  const groups: NavGroup[] = [
    {
      title: "Today",
      items: [
        { href: "/admin", label: "Overview", exact: true },
        { href: "/admin/review", label: "Review queue", count: c.pending },
        { href: "/admin/matches", label: "Matches", count: c.matches },
        { href: "/admin/verification", label: "ID verification", count: c.ids },
        { href: "/admin/reports", label: "Reports & blocks", count: c.reports },
        { href: "/admin/notifications", label: "Notifications", count: c.unread },
      ],
    },
    {
      title: "Records",
      items: [
        { href: "/admin/members", label: "Members" },
        { href: "/admin/payments", label: "Payments" },
      ],
    },
    {
      title: "Setup",
      items: [
        { href: "/admin/packages", label: "Packages" },
        { href: "/admin/tribes", label: "Tribes & clans" },
        { href: "/admin/automation", label: "Automation" },
        { href: "/admin/settings", label: "Business & invoices" },
        ...(admin.role === "super_admin"
          ? [
              { href: "/admin/team", label: "Team" },
              { href: "/admin/audit", label: "Audit log" },
            ]
          : []),
      ],
    },
  ];

  return (
    <div className="flex flex-1 flex-col bg-stone-50 lg:flex-row">
      <AdminNav
        groups={groups}
        attention={c.pending + c.matches + c.ids + c.reports}
        logo={<Logo light />}
        footer={
          <div className="flex items-center justify-between gap-3 text-xs text-brand-200">
            <Link href="/dashboard" className="hover:text-white">
              Member view
            </Link>
            <form action={logoutAction}>
              <button className="hover:text-white">Log out</button>
            </form>
          </div>
        }
      />
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">{children}</main>
    </div>
  );
}
