import Link from "next/link";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser, isAdminRole } from "@/lib/auth";
import { Logo } from "@/components/ui";
import { BellLink, MemberTabBar, MemberTopNav, type NavItem } from "@/components/nav";

// Five destinations, nothing else. Log out lives on the Account page.
const NAV: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: "home", exact: true },
  { href: "/dashboard/matches", label: "Matches", icon: "heart" },
  { href: "/dashboard/profile", label: "Profile", icon: "user" },
  { href: "/dashboard/billing", label: "Package", icon: "card" },
  { href: "/dashboard/account", label: "Account", icon: "gear" },
];

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const user = await requireUser();
  const d = await db();
  const [{ unread }] = await d
    .select({ unread: sql<number>`count(*)::int` })
    .from(schema.notifications)
    .where(and(eq(schema.notifications.userId, user.id), isNull(schema.notifications.readAt)));

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-stone-200/70 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Logo compact />
          <MemberTopNav items={NAV} />
          <div className="flex items-center gap-1">
            {isAdminRole(user.role) && (
              <Link href="/admin" className="rounded-full border border-stone-300 px-3 py-1.5 text-[13px] tracking-wide text-ink hover:border-ink">
                Admin
              </Link>
            )}
            <BellLink href="/dashboard/notifications" unread={unread} />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-28 sm:px-6 sm:pt-10 md:pb-16">{children}</main>
      <MemberTabBar items={NAV} />
    </>
  );
}
