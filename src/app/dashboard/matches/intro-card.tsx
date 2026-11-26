import type { IntroCard as Card } from "@/lib/matching/views";

/** The short introduction a member sees of a proposed match. Nothing else about the other person is shown. */
export function IntroCard({ person, whyMatched }: { person: Card; whyMatched: string | null }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
      <div className="aspect-[4/5] max-h-[420px] w-full bg-brand-50 sm:aspect-[16/10]">
        {person.photoId ? (
          // eslint-disable-next-line @next/next/no-img-element -- private, authorised photo route
          <img src={`/api/photos/${person.photoId}`} alt={`Photo of ${person.firstName}`} className="h-full w-full object-cover" />
        ) : (
          <div className="grid h-full place-items-center font-serif text-6xl text-brand-300">{person.firstName.charAt(0)}</div>
        )}
      </div>
      <div className="space-y-3 p-5">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-brand-900">
            {person.firstName}
            {person.age ? <span className="font-normal text-stone-600">, {person.age}</span> : null}
            {person.idVerified && (
              <span className="ml-2 inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 align-middle font-sans text-xs font-semibold text-emerald-800">
                ✓ ID verified
              </span>
            )}
          </h2>
          <p className="text-sm text-stone-600">{[person.community, person.occupation].filter(Boolean).join(" · ")}</p>
        </div>
        {whyMatched && (
          <p className="rounded-xl bg-gold-50 px-4 py-3 text-sm text-brand-900">
            <span className="font-semibold">Why we matched you: </span>
            {whyMatched}
          </p>
        )}
        {person.about && <p className="text-sm whitespace-pre-line text-stone-700">{person.about}</p>}
      </div>
    </div>
  );
}
