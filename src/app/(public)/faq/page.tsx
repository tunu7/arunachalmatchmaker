import type { Metadata } from "next";

export const metadata: Metadata = { title: "FAQ" };

const FAQ = [
  ["Who can register?", "Anyone 18 or older from Arunachal Pradesh, or anyone looking for a partner from Arunachal, who is genuinely looking for a serious relationship or marriage."],
  ["Can other members see my profile?", "No. Profiles are never listed or searchable. Only a person our team proposes to you sees a short introduction (first name, age, community, occupation, a photo and a few lines about you)."],
  ["When is my phone number shared?", "Only after both of you say Yes to meeting. Until then, all contact goes through our team."],
  ["How do you choose matches?", "Our matchmakers consider what you both told us: age, values, education, location, family, faith, tribe and customs. We never suggest a same-clan match where your community follows clan rules."],
  ["What counts as one date in my package?", "A date is counted only when both of you say Yes to meeting. If either of you declines, nothing is used up."],
  ["What if I say No?", "That’s completely fine. The other person is simply told we’re finding their next match — they never learn who declined or why."],
  ["Do my parents or family get involved?", "Only if you want. You can add a parent or guardian contact and choose whether our team may speak with them."],
  ["How do I delete my account?", "Contact us at any time and we will delete your profile and photos. Payment records are kept only as long as tax law requires."],
];

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14">
      <h1 className="font-serif text-4xl font-semibold text-brand-900">Frequently asked questions</h1>
      <div className="mt-8 space-y-3">
        {FAQ.map(([q, a]) => (
          <details key={q} className="card group !py-4">
            <summary className="cursor-pointer list-none font-semibold text-brand-900 marker:hidden">
              <span className="mr-2 inline-block text-gold-700 transition group-open:rotate-90">›</span>
              {q}
            </summary>
            <p className="mt-2 pl-5 text-stone-600">{a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
