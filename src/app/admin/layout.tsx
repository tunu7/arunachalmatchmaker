import Link from "next/link";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { Logo } from "@/components/ui";
import { logoutAction } from "../login/actions";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const admin = await requireAdmin();
  const d = await db();
  const [{ pending }] = await d
    .select({ pending: sql<number>`count(*)::int` })
    .from(schema.profiles)
    .where(eq(schema.profiles.reviewStatus, "pending"));
  const [{ suggestions }] = await d
    .select({ suggestions: sql<number>`count(*) filter (where ${schema.matches.status} in ('suggested', 'both_yes'))::int` })
    .from(schema.matches);
  const [{ unread }] = await d
    .select({ unread: sql<number>`count(*)::int` })
    .from(schema.notifications)
    .where(and(eq(schema.notifications.userId, admin.id), isNull(schema.notifications.readAt)));

  const nav = [
    { href: "/admin", label: "Overview" },
    { href: "/admin/review", label: "Review queue", count: pending },
    { href: "/admin/members", label: "Members" },
    { href: "/admin/matches", label: "Matches", count: suggestions },
    { href: "/admin/payments", label: "Payments" },
    { href: "/admin/packages", label: "Packages" },
    { href: "/admin/tribes", label: "Tribes & clans" },
    { href: "/admin/automation", label: "Automation" },
    { href: "/admin/settings", label: "Business & invoices" },
    { href: "/admin/notifications", label: "Notifications", count: unread },
  ];

  return (
    <div className="flex flex-1 flex-col md:flex-row">
      <aside className="border-b border-brand-800 bg-brand-900 text-brand-100 md:w-60 md:shrink-0 md:border-r md:border-b-0">
        <div className="flex items-center justify-between px-4 py-4">
          <Logo light />
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-3 text-sm md:flex-col md:pb-0">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 whitespace-nowrap hover:bg-white/10">
              {n.label}
              {!!n.count && <span className="rounded-full bg-gold-500 px-2 text-xs font-bold text-brand-900">{n.count}</span>}
            </Link>
          ))}
        </nav>
        <div className="hidden px-4 py-6 text-xs text-brand-200 md:block">
          Signed in as {admin.role === "super_admin" ? "super admin" : "admin"}
          <br />
          {admin.phone}
          <form action={logoutAction} className="mt-2">
            <button className="underline hover:text-white">Log out</button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 bg-stone-50 px-4 py-6 sm:px-8">{children}</main>
    </div>
  );
}
