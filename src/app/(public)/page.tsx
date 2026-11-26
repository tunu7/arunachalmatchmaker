import Link from "next/link";
import { connection } from "next/server";
import { PackageCards } from "./packages/package-cards";

const STEPS = [
  { n: "01", title: "Tell us about you", text: "Your background, family, values and what you hope to find in a partner." },
  { n: "02", title: "We review your profile", text: "Our team checks every profile and photo, so everyone you meet is genuine." },
  { n: "03", title: "Choose a package", text: "Select the number of curated introductions that suits you. Pay securely by UPI, card or netbanking." },
  { n: "04", title: "Simply say yes or no", text: "When we find someone right for you, we ask one question: would you like to meet?" },
];

const WHY = [
  { title: "No swiping, no browsing", text: "Your profile is never listed publicly. Only the person we propose to you sees a short introduction." },
  { title: "Every profile reviewed", text: "Phone-verified members, reviewed photos and profiles, and optional ID verification." },
  { title: "Respect for custom", text: "We understand tribe, clan and family expectations, and never suggest a same-clan match where your community avoids it." },
  { title: "Private by design", text: "Contact details are shared only when both of you say yes." },
];

export default async function HomePage({ searchParams }: PageProps<"/">) {
  await connection();
  const { deleted } = await searchParams;
  return (
    <>
      {deleted && (
        <div className="border-b border-stone-200 px-4 py-3 text-center text-sm text-stone-600">
          Your account has been deleted. Thank you for being with us — we wish you well.
        </div>
      )}

      <section className="mx-auto max-w-5xl px-5 pt-20 pb-24 text-center sm:pt-32 sm:pb-36">
        <p className="eyebrow">Curated matchmaking · Arunachal Pradesh</p>
        <h1 className="mx-auto mt-6 max-w-3xl font-serif text-[2.6rem] leading-[1.08] text-brand-900 sm:text-6xl lg:text-7xl">
          Meet someone who understands <em className="text-gold-700">where you come from.</em>
        </h1>
        <p className="mx-auto mt-8 max-w-xl text-lg leading-relaxed text-stone-600">
          A private, personal matchmaking service for the people of Arunachal. We review every profile and hand-pick every introduction.
          You only decide whether to meet.
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Link href="/login?register=1" className="btn btn-primary !px-8 !py-3.5">
            Begin your profile
          </Link>
          <Link href="/how-it-works" className="btn btn-secondary !px-8 !py-3.5">
            How it works
          </Link>
        </div>
        <p className="mt-6 text-xs tracking-wide text-stone-500">Registration is free · Every introduction reviewed by our team</p>
      </section>

      <section className="border-t border-stone-200/80">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:py-28">
          <div className="max-w-xl">
            <p className="eyebrow">The process</p>
            <h2 className="mt-4 font-serif text-3xl text-brand-900 sm:text-4xl">Quietly, carefully, personally.</h2>
          </div>
          <ol className="mt-14 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s) => (
              <li key={s.n} className="border-t border-stone-300 pt-6">
                <span className="font-serif text-sm text-gold-700">{s.n}</span>
                <h3 className="mt-3 font-serif text-xl text-brand-900">{s.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-stone-600">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto grid max-w-6xl gap-14 px-5 py-20 sm:py-28 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <p className="eyebrow">Why Arunachal Matchmaker</p>
            <h2 className="mt-4 font-serif text-3xl text-brand-900 sm:text-4xl">Discretion is the whole point.</h2>
            <div className="hairline mt-8" />
          </div>
          <dl className="divide-y divide-stone-200">
            {WHY.map((w) => (
              <div key={w.title} className="grid gap-2 py-6 first:pt-0 sm:grid-cols-[13rem_1fr] sm:gap-8">
                <dt className="font-serif text-lg text-brand-900">{w.title}</dt>
                <dd className="text-[15px] leading-relaxed text-stone-600">{w.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20 sm:py-28">
        <div className="text-center">
          <p className="eyebrow">Packages</p>
          <h2 className="mt-4 font-serif text-3xl text-brand-900 sm:text-4xl">Choose your pace</h2>
          <p className="mx-auto mt-4 max-w-md text-stone-600">Registration is free. Choose a package once your profile is approved.</p>
        </div>
        <div className="mt-14">
          <PackageCards />
        </div>
      </section>

      <section className="bg-brand-900 text-white">
        <div className="mx-auto max-w-3xl px-5 py-20 text-center sm:py-24">
          <h2 className="font-serif text-3xl sm:text-5xl">When you are ready.</h2>
          <p className="mt-5 text-brand-200">Your profile takes about ten minutes. Everything after that, we handle.</p>
          <Link href="/login?register=1" className="btn btn-gold mt-10 !px-8 !py-3.5">
            Begin your profile
          </Link>
        </div>
      </section>
    </>
  );
}
