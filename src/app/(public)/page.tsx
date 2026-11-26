import Link from "next/link";
import { connection } from "next/server";
import { PackageCards } from "./packages/package-cards";

const STEPS = [
  { n: "1", title: "Register & tell us about you", text: "Fill in your profile — your background, family, values and what you are looking for in a partner." },
  { n: "2", title: "We review your profile", text: "Our team checks every profile and photo so that everyone you meet is genuine." },
  { n: "3", title: "Choose a package", text: "Pick the number of curated dates that suits you. Pay securely by UPI, card or netbanking." },
  { n: "4", title: "Just say Yes or No", text: "When we find someone right for you, you get a message: “Would you like to meet?” — that’s all you do." },
];

const WHY = [
  { title: "No swiping, no browsing", text: "Your profile is never shown in a public list. Only people our team proposes to you see a short introduction." },
  { title: "Every profile reviewed", text: "Phone-verified members, reviewed photos and profiles, and optional ID verification." },
  { title: "Respects our customs", text: "We understand tribe, clan and family expectations — and we never suggest a same-clan match where your community avoids it." },
  { title: "Private by design", text: "Your phone number and contact details are shared only when both of you say Yes." },
];

export default async function HomePage({ searchParams }: PageProps<"/">) {
  await connection();
  const { deleted } = await searchParams;
  return (
    <>
      {deleted && (
        <div className="bg-emerald-50 px-4 py-3 text-center text-sm text-emerald-900">Your account has been deleted. Thank you for being with us — we wish you well. 💛</div>
      )}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-800 via-brand-700 to-brand-900 text-white">
        <div aria-hidden className="absolute -top-24 -right-24 h-96 w-96 rounded-full bg-gold-500/20 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:py-24 md:grid-cols-[1.2fr_1fr] md:items-center">
          <div>
            <p className="mb-3 inline-block rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-gold-400 uppercase">
              Curated matchmaking · Arunachal Pradesh
            </p>
            <h1 className="font-serif text-4xl leading-tight font-semibold sm:text-5xl">
              Meet someone who understands <span className="text-gold-400">where you come from.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-brand-100">
              A personal matchmaking service for the people of Arunachal. Our team reviews every profile and hand-picks your matches. You only
              decide whether you’d like to meet.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/login?register=1" className="btn btn-gold !px-6 !py-3 text-base">
                Register free
              </Link>
              <Link href="/how-it-works" className="btn !px-6 !py-3 text-base text-white ring-1 ring-white/30 hover:bg-white/10">
                How it works
              </Link>
            </div>
          </div>
          <div className="hidden md:block">
            <div className="rounded-3xl bg-white/10 p-6 ring-1 ring-white/15 backdrop-blur">
              <p className="text-sm text-brand-100">New message from Arunachal Matchmaker</p>
              <div className="mt-3 rounded-2xl bg-white p-5 text-ink shadow-xl">
                <p className="font-serif text-lg font-semibold text-brand-800">We found someone for you 💛</p>
                <p className="mt-2 text-sm text-stone-600">
                  <strong>Yarin, 28</strong> · Adi · Teacher, Pasighat. “Loves trekking, cooking for family and dreams of starting a small school.”
                </p>
                <p className="mt-3 text-sm text-stone-700">Would you like to meet?</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <span className="btn btn-primary">Yes</span>
                  <span className="btn btn-secondary">Not this time</span>
                </div>
              </div>
              <p className="mt-3 text-center text-xs text-brand-200">Example only</p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-center font-serif text-3xl font-semibold text-brand-900">How it works</h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s) => (
            <div key={s.n} className="card">
              <div className="grid h-10 w-10 place-items-center rounded-full bg-gold-100 font-serif text-lg font-semibold text-gold-700">{s.n}</div>
              <h3 className="mt-4 font-semibold text-brand-900">{s.title}</h3>
              <p className="mt-2 text-sm text-stone-600">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center font-serif text-3xl font-semibold text-brand-900">Why Arunachal Matchmaker</h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-2">
            {WHY.map((w) => (
              <div key={w.title} className="flex gap-4">
                <div aria-hidden className="mt-1 h-3 w-3 shrink-0 rounded-full bg-gold-500" />
                <div>
                  <h3 className="font-semibold text-brand-900">{w.title}</h3>
                  <p className="mt-1 text-stone-600">{w.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-center font-serif text-3xl font-semibold text-brand-900">Packages</h2>
        <p className="mx-auto mt-2 max-w-xl text-center text-stone-600">Registration is free. Choose a package once your profile is approved.</p>
        <div className="mt-10">
          <PackageCards />
        </div>
      </section>

      <section className="bg-brand-50 py-14">
        <div className="mx-auto max-w-3xl px-4 text-center">
          <h2 className="font-serif text-3xl font-semibold text-brand-900">Ready to begin?</h2>
          <p className="mt-2 text-stone-600">It takes about 10 minutes to complete your profile.</p>
          <Link href="/login?register=1" className="btn btn-primary mt-6 !px-6 !py-3 text-base">
            Register free
          </Link>
        </div>
      </section>
    </>
  );
}
