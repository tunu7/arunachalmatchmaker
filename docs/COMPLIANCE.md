# Privacy, Legal and Safety

> Not legal advice. Have the client's lawyer/CA review before launch.

## DPDP Act 2023 + DPDP Rules 2025 (India)
The Rules were notified in November 2025 with phased compliance; consent/notice obligations
are reported to apply from around May 2027. A matchmaking site handles very personal data
(photos, religion, tribe, income, marital history, IDs), so build to the standard **now**:

- **Clear notice at sign-up**: what data, why (matchmaking, payments, notifications), who sees it
  (matchmaker team; limited fields to proposed matches), how long it's kept, how to withdraw.
- **Granular consent**, recorded in `consents` with version + timestamp: terms, privacy,
  sharing profile with proposed matches, guardian contact, marketing messages (separate, optional).
- **Withdraw consent / delete account** from settings — delete or anonymise data within a set period
  (keep payment/invoice records as required by tax law).
- **Data access & correction**: member can view and edit all their data, download a copy.
- **Purpose limitation**: don't use data for anything not stated (no selling, no ads targeting).
- **Grievance officer**: name + contact published on the site; respond within the required time.
- **Breach process**: written plan for notifying the Data Protection Board and affected users.
- **Retention**: delete ID document files after verification; auto-delete inactive accounts after X months (client to decide).

## Automated decisions and AI
- Tell members in the privacy notice that profiles are checked and matched with automated tools and
  AI, and that the team oversees the results.
- Send the AI only what each check needs (e.g. no phone, email or ID numbers); use zero-data-retention
  settings so the provider doesn't store or train on member data.
- A rejection or block is never final on AI alone without a way to appeal to a human; log the
  reasons for every automated decision.

## Age
- Minimum age **18** on the platform (avoids children's-data rules under DPDP).
- Legal marriage age in India is 21 for men and 18 for women — show a notice and enforce the
  relevant minimum in matching for marriage-intent members (client to confirm the policy).
- Date of birth checked at registration; ID verification confirms it.

## Payments & consumer law
- GST invoice for each purchase; prices shown inclusive of GST.
- Published **refund & cancellation policy** (required by Razorpay onboarding too).
- Terms of service: what a "date" is, no guarantee of marriage, member conduct, termination.

## Safety
- Manual review of every profile and photo before approval.
- Optional ID verification badge.
- Block & report on every match; admin queue for reports.
- Contact details shared only after both accept and the matchmaker releases them.
- Safety tips page for first dates (meet in public, tell a friend).
- Admin accounts: strong passwords + 2FA, least privilege, audit log of all data access.

## Cultural sensitivity
- Tribe/clan fields are used only to respect members' own preferences and customs
  (e.g. avoiding same-clan matches). Make them optional where possible and never public.
- Allow "open to any tribe" and inter-community matches.
