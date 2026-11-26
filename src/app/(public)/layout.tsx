import Link from "next/link";
import { Logo } from "@/components/ui";

const NAV = [
  { href: "/how-it-works", label: "How it works" },
  { href: "/packages", label: "Packages" },
  { href: "/faq", label: "FAQ" },
  { href: "/contact", label: "Contact" },
];

export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-stone-200/60 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-5 py-4">
          <Logo compact />
          <nav className="hidden items-center gap-8 text-[13px] tracking-wide text-stone-600 md:flex">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="transition hover:text-ink">
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-4">
            <Link href="/login" className="text-[13px] tracking-wide whitespace-nowrap text-stone-600 transition hover:text-ink">
              Log in
            </Link>
            <Link href="/login?register=1" className="btn btn-primary !px-4 !py-2 text-[13px] whitespace-nowrap">
              Register
            </Link>
          </div>
        </div>
        <nav className="flex gap-6 overflow-x-auto px-5 pb-3 text-[13px] tracking-wide text-stone-600 md:hidden">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="whitespace-nowrap">
              {n.label}
            </Link>
          ))}
        </nav>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-stone-200/80">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:grid-cols-[1.5fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-stone-500">
              Personal, private matchmaking for the people of Arunachal Pradesh.
            </p>
          </div>
          <div className="text-sm">
            <div className="eyebrow mb-4 !text-stone-400">Explore</div>
            <ul className="space-y-2.5 text-stone-600">
              {NAV.map((n) => (
                <li key={n.href}>
                  <Link href={n.href} className="transition hover:text-ink">
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="text-sm">
            <div className="eyebrow mb-4 !text-stone-400">Legal</div>
            <ul className="space-y-2.5 text-stone-600">
              <li><Link href="/privacy" className="transition hover:text-ink">Privacy policy</Link></li>
              <li><Link href="/terms" className="transition hover:text-ink">Terms of service</Link></li>
              <li><Link href="/refund-policy" className="transition hover:text-ink">Refund & cancellation</Link></li>
              <li><Link href="/privacy#grievance" className="transition hover:text-ink">Grievance officer</Link></li>
              <li><Link href="/safety" className="transition hover:text-ink">Dating safety</Link></li>
            </ul>
          </div>
        </div>
        <div className="mx-auto max-w-6xl border-t border-stone-200/80 px-5 py-6 text-xs tracking-wide text-stone-400">
          © {new Date().getFullYear()} Arunachal Matchmaker · Members must be 18 or older
        </div>
      </footer>
    </>
  );
}
