import type { Metadata } from "next";
import { LegalDraftNote } from "../legal-draft-note";

export const metadata: Metadata = { title: "Refund & cancellation policy" };

export default function RefundPage() {
  return (
    <article className="prose-legal mx-auto max-w-3xl px-4 py-14">
      <h1 className="font-serif text-4xl font-semibold text-brand-900">Refund & cancellation policy</h1>
      <LegalDraftNote />
      <p>The final refund terms are being confirmed. The points below are placeholders for the client to decide:</p>
      <ul>
        <li>Full refund if requested before any match has been proposed: [days to be confirmed].</li>
        <li>After matches have been proposed: refund for unused dates, minus [fee to be confirmed].</li>
        <li>Unused dates expire at the end of the package validity.</li>
        <li>No refund for accounts removed for breaking the terms of service.</li>
        <li>Refunds are returned to the original payment method within [days] working days.</li>
      </ul>
    </article>
  );
}
