import type { Metadata } from "next";
import { LegalDraftNote } from "../legal-draft-note";

export const metadata: Metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <article className="prose-legal mx-auto max-w-3xl px-4 py-14">
      <h1 className="font-serif text-4xl font-semibold text-brand-900">Privacy policy</h1>
      <LegalDraftNote />
      <p>
        Arunachal Matchmaker (“we”) runs a personal matchmaking service. This notice explains what personal data we collect, why, who can see
        it, and your rights under India&apos;s Digital Personal Data Protection Act, 2023 and the DPDP Rules, 2025.
      </p>
      <h2>What we collect</h2>
      <ul>
        <li>Account: phone number (verified by one-time code), email (optional).</li>
        <li>Profile: name, gender, date of birth, height, marital status, location, tribe, clan, religion, languages, education, work, income band, lifestyle, family details, your own descriptions and partner preferences.</li>
        <li>Photos you upload, and an identity document if you choose to get verified.</li>
        <li>Payments (handled by our payment partner; we never see your card or UPI PIN).</li>
        <li>Your responses to proposed matches and feedback after dates.</li>
      </ul>
      <h2>Why we use it</h2>
      <ul>
        <li>To review your profile and keep the community genuine and safe.</li>
        <li>To find and propose suitable matches for you, including respecting tribe and clan customs you tell us about.</li>
        <li>To send you notifications by SMS, WhatsApp, email and on the website.</li>
        <li>To process payments and issue invoices.</li>
      </ul>
      <h2>Automated tools and AI</h2>
      <p>
        We use automated checks and AI tools to help our team review profiles (for example, checking that photos clearly show your face and that
        profile text contains no contact details) and, later, to suggest possible matches. AI tools receive only the information each check needs —
        never your phone number, email or ID numbers — and are used under agreements that do not allow them to keep or train on your data. Our team
        oversees these results, and you can always ask a person to review a decision.
      </p>
      <h2>Who can see your data</h2>
      <ul>
        <li>Our matchmaking team, who see your full profile. Access to identity documents is logged.</li>
        <li>A person we propose to you sees only a short introduction: first name, age, community, occupation, your main photo and a few lines about you, plus a line on what you have in common (for example faith, community or where you live).</li>
        <li>Your contact details are shared with a match only after you both say Yes.</li>
        <li>Service providers who help us run the service (hosting, payments, messaging), only for that purpose.</li>
      </ul>
      <h2>Your rights</h2>
      <ul>
        <li>See and correct your data at any time from your dashboard.</li>
        <li>Withdraw consent and delete your account; we delete your profile and photos, keeping payment records only as long as tax law requires.</li>
        <li>Nominate another person to exercise your rights in case of death or incapacity.</li>
        <li>Raise a grievance with us, and if unresolved, with the Data Protection Board of India.</li>
      </ul>
      <h2>How long we keep it</h2>
      <p>For as long as your account is active. Identity documents are deleted once verification is complete.</p>
      <h2 id="grievance">Grievance officer</h2>
      <p>Name: [to be provided] · Email: [to be provided] · Phone: [to be provided]. We respond to grievances within the time required by law.</p>
    </article>
  );
}
