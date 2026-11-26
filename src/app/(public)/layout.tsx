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
      <header className="sticky top-0 z-30 border-b border-stone-200/70 bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3">
          <Logo />
          <nav className="hidden items-center gap-6 text-sm font-medium text-stone-700 md:flex">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="hover:text-brand-700">
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login" className="btn btn-secondary !px-3 !py-2 whitespace-nowrap">
              Log in
            </Link>
            <Link href="/login?register=1" className="btn btn-primary !px-3 !py-2 whitespace-nowrap">
              Register<span className="hidden sm:inline"> free</span>
            </Link>
          </div>
        </div>
        <nav className="flex gap-5 overflow-x-auto px-4 pb-2 text-sm font-medium text-stone-700 md:hidden">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="whitespace-nowrap">
              {n.label}
            </Link>
          ))}
        </nav>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-brand-900 text-brand-100">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3">
          <div>
            <Logo light />
            <p className="mt-3 text-sm text-brand-200">
              Personal, private matchmaking for the people of Arunachal Pradesh. Every profile is reviewed, every match is hand-picked.
            </p>
          </div>
          <div className="text-sm">
            <div className="mb-2 font-semibold text-white">Explore</div>
            <ul className="space-y-1.5">
              {NAV.map((n) => (
                <li key={n.href}>
                  <Link href={n.href} className="hover:text-white">
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="text-sm">
            <div className="mb-2 font-semibold text-white">Legal</div>
            <ul className="space-y-1.5">
              <li><Link href="/privacy" className="hover:text-white">Privacy policy</Link></li>
              <li><Link href="/terms" className="hover:text-white">Terms of service</Link></li>
              <li><Link href="/refund-policy" className="hover:text-white">Refund & cancellation</Link></li>
              <li><Link href="/privacy#grievance" className="hover:text-white">Grievance officer</Link></li>
              <li><Link href="/safety" className="hover:text-white">Dating safety</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs text-brand-200">
          © {new Date().getFullYear()} Arunachal Matchmaker. Members must be 18 or older.
        </div>
      </footer>
    </>
  );
}
