import type { Metadata } from "next";

export const metadata: Metadata = { title: "Contact" };

// TODO(client): real WhatsApp number, email and office address (docs/OPEN_QUESTIONS.md).
const WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER; // e.g. 919876543210
const EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14">
      <h1 className="font-serif text-4xl font-semibold text-brand-900">Contact us</h1>
      <p className="mt-3 text-lg text-stone-600">Questions about joining, packages or your profile? We’re happy to help.</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="card">
          <h2 className="font-semibold text-brand-900">WhatsApp</h2>
          {WHATSAPP ? (
            <a className="btn btn-primary mt-3" href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noopener noreferrer">
              Chat on WhatsApp
            </a>
          ) : (
            <p className="mt-2 text-stone-500">Number coming soon.</p>
          )}
        </div>
        <div className="card">
          <h2 className="font-semibold text-brand-900">Email</h2>
          {EMAIL ? (
            <a className="mt-2 block text-brand-700 underline" href={`mailto:${EMAIL}`}>
              {EMAIL}
            </a>
          ) : (
            <p className="mt-2 text-stone-500">Email coming soon.</p>
          )}
        </div>
      </div>
    </div>
  );
}
