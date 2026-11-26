import type { Metadata } from "next";
import { LegalDraftNote } from "../legal-draft-note";

export const metadata: Metadata = { title: "Terms of service" };

export default function TermsPage() {
  return (
    <article className="prose-legal mx-auto max-w-3xl px-4 py-14">
      <h1 className="font-serif text-4xl font-semibold text-brand-900">Terms of service</h1>
      <LegalDraftNote />
      <h2>Eligibility</h2>
      <p>You must be at least 18 years old, legally able to marry, and genuinely looking for a serious relationship or marriage.</p>
      <h2>Your profile</h2>
      <ul>
        <li>Everything you tell us must be true and about you. Photos must be recent photos of you.</li>
        <li>Do not include phone numbers, social media or other contact details in your profile text.</li>
        <li>We may ask for changes, or decline or remove a profile, to keep the community safe.</li>
      </ul>
      <h2>How matchmaking works</h2>
      <ul>
        <li>Our team proposes matches; members cannot browse or search other profiles.</li>
        <li>A date from your package is used only when both people say Yes to meeting.</li>
        <li>We do not guarantee a relationship or marriage.</li>
      </ul>
      <h2>Conduct</h2>
      <p>Treat every match with respect. Harassment, fraud, asking for money, or sharing another member&apos;s details will lead to removal without refund.</p>
      <h2>Safety</h2>
      <p>Meet in a public place for first meetings, tell a friend or family member where you are going, and contact us if anything feels wrong.</p>
    </article>
  );
}
