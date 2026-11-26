import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "How it works" };

const STEPS = [
  {
    title: "1. Register with your phone number",
    text: "Sign in with a one-time code sent to your phone. No passwords to remember.",
  },
  {
    title: "2. Build your profile",
    text: "Tell us about yourself, your family, your community and what you’re looking for in a partner. Add a few clear photos. You can save and come back anytime.",
  },
  {
    title: "3. Our team reviews it",
    text: "We check every profile and photo to keep the community genuine and safe. If anything needs changing, we’ll tell you exactly what.",
  },
  {
    title: "4. Choose a package",
    text: "Pick how many curated dates you’d like. Pay securely by UPI, card or netbanking.",
  },
  {
    title: "5. We find your matches",
    text: "Our matchmakers look at what you both want — age, values, family, location, community and customs, including clan rules — and pick someone for you.",
  },
  {
    title: "6. You say Yes or No",
    text: "You get a message with a short introduction: “Would you like to meet?” If you both say Yes, we arrange the meeting and share contact details. If not, we simply keep looking — no awkwardness, the other person never learns who declined.",
  },
  {
    title: "7. Tell us how it went",
    text: "After each date, a quick feedback note helps us find an even better match next time.",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14">
      <h1 className="font-serif text-4xl font-semibold text-brand-900">How it works</h1>
      <p className="mt-3 text-lg text-stone-600">
        Arunachal Matchmaker is not a dating app. There is no swiping and no browsing — our team does the searching for you.
      </p>
      <ol className="mt-10 space-y-6">
        {STEPS.map((s) => (
          <li key={s.title} className="card">
            <h2 className="font-semibold text-brand-900">{s.title}</h2>
            <p className="mt-1 text-stone-600">{s.text}</p>
          </li>
        ))}
      </ol>
      <div className="mt-10 text-center">
        <Link href="/login?register=1" className="btn btn-primary !px-6 !py-3 text-base">
          Register free
        </Link>
      </div>
    </div>
  );
}
