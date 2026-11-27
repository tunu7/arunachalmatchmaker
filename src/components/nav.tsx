"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cx } from "./ui";

export type NavItem = {
  href: string;
  label: string;
  icon?: IconName;
  count?: number;
  exact?: boolean;
};

function useIsActive() {
  const path = usePathname();
  return (item: NavItem) =>
    item.exact
      ? path === item.href
      : path === item.href || path.startsWith(item.href + "/");
}

// ---------- icons (1.5px stroke, 24px grid) ----------
const PATHS = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  heart:
    "M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20z",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7.5 9a7.5 7.5 0 0 1 15 0",
  card: "M3 6.5A1.5 1.5 0 0 1 4.5 5h15A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5zM3 10h18",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.5 7.5 0 0 0-2-1.2L14.5 3h-5l-.4 2.6a7.5 7.5 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.5 7.5 0 0 0 2 1.2l.4 2.6h5l.4-2.6a7.5 7.5 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z",
  bell: "M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6 6 18",
} as const;
export type IconName = keyof typeof PATHS;

export function Icon({
  name,
  className = "h-5 w-5",
}: {
  name: IconName;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

const Badge = ({ n, className }: { n?: number; className?: string }) =>
  n ? (
    <span
      className={cx(
        "grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[10px] font-semibold tabular-nums",
        className,
      )}
    >
      {n > 99 ? "99+" : n}
    </span>
  ) : null;

// ---------- member ----------

/** Desktop: inline links in the header. */
export function MemberTopNav({ items }: { items: NavItem[] }) {
  const isActive = useIsActive();
  return (
    <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
      {items.map((n) => (
        <Link
          key={n.href}
          href={n.href}
          aria-current={isActive(n) ? "page" : undefined}
          className={cx(
            "rounded-full px-3.5 py-1.5 text-[13px] tracking-wide transition",
            isActive(n)
              ? "bg-brand-900 text-white"
              : "text-stone-600 hover:text-ink",
          )}
        >
          {n.label}
        </Link>
      ))}
    </nav>
  );
}

/** Phones: fixed bottom tab bar — thumb reach, always visible, no hidden menu. */
export function MemberTabBar({ items }: { items: NavItem[] }) {
  const isActive = useIsActive();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200 bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <ul
        className="mx-auto grid max-w-md"
        style={{
          gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`,
        }}
      >
        {items.map((n) => {
          const active = isActive(n);
          return (
            <li key={n.href}>
              <Link
                href={n.href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "flex flex-col items-center gap-1 py-2.5 text-[11px] tracking-wide transition",
                  active ? "text-brand-900" : "text-stone-500",
                )}
              >
                {n.icon && (
                  <Icon
                    name={n.icon}
                    className={cx(
                      "h-[22px] w-[22px]",
                      active && "stroke-[1.9]",
                    )}
                  />
                )}
                {n.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function BellLink({ href, unread }: { href: string; unread: number }) {
  const isActive = useIsActive();
  const active = isActive({ href, label: "" });
  return (
    <Link
      href={href}
      aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
      className={cx(
        "relative grid h-9 w-9 place-items-center rounded-full transition",
        active ? "bg-brand-900 text-white" : "text-stone-600 hover:text-ink",
      )}
    >
      <Icon name="bell" />
      <Badge
        n={unread}
        className="absolute -top-0.5 -right-0.5 bg-brand-600 text-white ring-2 ring-background"
      />
    </Link>
  );
}

// ---------- admin ----------

export type NavGroup = { title: string; items: NavItem[] };

function AdminLinks({
  groups,
  onNavigate,
}: {
  groups: NavGroup[];
  onNavigate?: () => void;
}) {
  const isActive = useIsActive();
  return (
    <div className="space-y-6">
      {groups.map((g) => (
        <div key={g.title}>
          <div className="px-3 pb-2 text-[10px] font-medium tracking-[0.2em] text-brand-300 uppercase">
            {g.title}
          </div>
          <ul className="space-y-0.5">
            {g.items.map((n) => {
              const active = isActive(n);
              return (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cx(
                      "flex items-center justify-between gap-2 rounded-md px-3 py-2 text-sm transition",
                      active
                        ? "bg-white/10 text-white"
                        : "text-brand-100 hover:bg-white/5 hover:text-white",
                    )}
                  >
                    {n.label}
                    <Badge n={n.count} className="bg-gold-400 text-brand-900" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

/**
 * Desktop: fixed sidebar. Phones/tablets: a slim top bar with a menu button that opens the same
 * links in a drawer (14 links don't fit in a scrolling strip).
 */
export function AdminNav({
  groups,
  logo,
  footer,
  attention,
}: {
  groups: NavGroup[];
  logo: ReactNode;
  footer: ReactNode;
  attention: number;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <div className="sticky top-0 z-40 flex items-center justify-between bg-brand-900 px-4 py-3 lg:hidden">
        {logo}
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-controls="admin-drawer"
          className="relative grid h-10 w-10 place-items-center rounded-full text-white hover:bg-white/10"
        >
          <span className="sr-only">Open menu</span>
          <Icon name="menu" className="h-6 w-6" />
          {attention > 0 && (
            <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-gold-400" />
          )}
        </button>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setOpen(false)}
          aria-hidden
        />
      )}
      <aside
        id="admin-drawer"
        className={cx(
          "fixed inset-y-0 left-0 z-50 flex w-80 max-w-[88vw] flex-col bg-brand-900 transition-transform duration-200 lg:sticky lg:top-0 lg:z-auto lg:h-dvh lg:w-[17rem] lg:max-w-none lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center justify-between gap-2 py-5 pr-3 pl-5">
          {logo}
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="grid h-9 w-9 place-items-center rounded-full text-white hover:bg-white/10 lg:hidden"
          >
            <span className="sr-only">Close menu</span>
            <Icon name="close" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto px-2 pb-6" aria-label="Admin">
          <AdminLinks groups={groups} onNavigate={() => setOpen(false)} />
        </nav>
        <div className="border-t border-white/10 px-5 py-4">{footer}</div>
      </aside>
    </>
  );
}

// ---------- public site ----------

/** Phones/tablets: hamburger that opens a full-width panel under the header. Hidden from md up. */
export function PublicMobileMenu({
  items,
}: {
  items: { href: string; label: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [top, setTop] = useState(64);
  const isActive = useIsActive();
  const toggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    // Panel starts right under the header, wherever it is (e.g. below the staging banner).
    setTop(
      e.currentTarget.closest("header")?.getBoundingClientRect().bottom ?? 64,
    );
    setOpen((o) => !o);
  };
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const close = () => setOpen(false);

  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls="site-menu"
        className="-mr-2 grid h-10 w-10 place-items-center rounded-full text-ink transition hover:bg-stone-100"
      >
        <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
        <Icon name={open ? "close" : "menu"} className="h-6 w-6" />
      </button>

      {open &&
        // Portal: the header's backdrop blur would otherwise trap this fixed panel inside the header.
        createPortal(
          <div
            id="site-menu"
            style={{ top }}
            className="fixed inset-x-0 bottom-0 z-40 overflow-y-auto bg-background"
          >
            <nav
              aria-label="Main"
              className="flex min-h-full flex-col px-5 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))]"
            >
              <ul className="divide-y divide-stone-200 border-b border-stone-200">
                {items.map((n) => (
                  <li key={n.href}>
                    <Link
                      href={n.href}
                      onClick={close}
                      aria-current={isActive(n) ? "page" : undefined}
                      className={cx(
                        "block py-4 font-serif text-2xl transition",
                        isActive(n) ? "text-gold-700" : "text-brand-900",
                      )}
                    >
                      {n.label}
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="mt-auto grid gap-3 pt-10">
                <Link
                  href="/login?register=1"
                  onClick={close}
                  className="btn btn-primary !py-3.5"
                >
                  Register free
                </Link>
                <Link
                  href="/login"
                  onClick={close}
                  className="btn btn-secondary !py-3.5"
                >
                  Log in
                </Link>
              </div>
            </nav>
          </div>,
          document.body,
        )}
    </div>
  );
}
