import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Dating safety", description: "How to stay safe when you meet someone through Arunachal Matchmaker." };

const TIPS = [
  { title: "Meet in a public place", text: "Choose a busy café or restaurant for the first few meetings. Our team suggests venues we know." },
  { title: "Tell someone you trust", text: "Let a family member or friend know where you are going, who you are meeting and when you expect to be back." },
  { title: "Travel on your own", text: "Arrange your own way there and back, so you can leave whenever you want." },
  { title: "Never send money", text: "No genuine match will ask you for money, loans or gifts. If anyone does, report them to us straight away." },
  { title: "Take your time", text: "Share personal details such as your home address or workplace only when you are comfortable." },
  { title: "Trust your instincts", text: "If something feels wrong, leave. You never owe anyone a second meeting." },
];

export default function SafetyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14">
      <h1 className="font-serif text-4xl font-semibold text-brand-900">Meeting safely</h1>
      <p className="mt-3 text-lg text-stone-600">
        Every member is phone-verified and reviewed by our team, and many verify their ID. Still, a first meeting is with someone new — these simple habits help.
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {TIPS.map((t) => (
          <div key={t.title} className="card">
            <h2 className="font-semibold text-brand-900">{t.title}</h2>
            <p className="mt-1 text-sm text-stone-600">{t.text}</p>
          </div>
        ))}
      </div>
      <div className="card mt-8 space-y-2 text-sm">
        <h2 className="font-semibold text-brand-900">If something goes wrong</h2>
        <p>
          In an emergency call <strong>112</strong>. For women’s helpline call <strong>181</strong>.
        </p>
        <p>
          On any introduction you can choose <em>Report or block</em> — the other person is never told who reported them, and our team follows up. You can also{" "}
          <Link href="/contact" className="underline">
            contact us
          </Link>{" "}
          at any time.
        </p>
      </div>
    </div>
  );
}
