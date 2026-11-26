import Link from "next/link";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser, isAdminRole } from "@/lib/auth";
import { Logo } from "@/components/ui";
import { logoutAction } from "../login/actions";

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const user = await requireUser();
  const d = await db();
  const [{ unread }] = await d
    .select({ unread: sql<number>`count(*)::int` })
    .from(schema.notifications)
    .where(and(eq(schema.notifications.userId, user.id), isNull(schema.notifications.readAt)));

  return (
    <>
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Logo compact />
          <nav className="flex items-center gap-1 text-sm font-medium sm:gap-3">
            <Link href="/dashboard" className="rounded-lg px-2 py-1.5 hover:bg-stone-100">
              Home
            </Link>
            <Link href="/dashboard/profile/basics" className="rounded-lg px-2 py-1.5 hover:bg-stone-100">
              <span className="sm:hidden">Profile</span>
              <span className="hidden sm:inline">My profile</span>
            </Link>
            <Link href="/dashboard/matches" className="rounded-lg px-2 py-1.5 hover:bg-stone-100">
              Matches
            </Link>
            <Link href="/dashboard/billing" className="hidden rounded-lg px-2 py-1.5 hover:bg-stone-100 sm:inline">
              Package
            </Link>
            <Link href="/dashboard/account" className="hidden rounded-lg px-2 py-1.5 hover:bg-stone-100 sm:inline">
              Account
            </Link>
            <Link href="/dashboard/notifications" className="relative rounded-lg px-2 py-1.5 hover:bg-stone-100" aria-label={`Notifications, ${unread} unread`}>
              🔔
              {unread > 0 && (
                <span className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">
                  {unread}
                </span>
              )}
            </Link>
            {isAdminRole(user.role) && (
              <Link href="/admin" className="rounded-lg bg-brand-50 px-2 py-1.5 text-brand-700">
                Admin
              </Link>
            )}
            <form action={logoutAction}>
              <button className="rounded-lg px-2 py-1.5 whitespace-nowrap text-stone-500 hover:bg-stone-100">Log out</button>
            </form>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
    </>
  );
}
