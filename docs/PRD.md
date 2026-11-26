# Product Requirements — Arunachal Matchmaker

## 1. Summary

A website where singles register, share detailed information about themselves and what they
want in a partner, and pay for a matchmaking package. A small matchmaker team (admins) reviews
every member, proposes matches by hand, and arranges dates. Every step triggers a notification.

**Model:** curated / matchmaker-led (like a personal matchmaking agency), **not** a Tinder-style app.
Members never browse, swipe or search other profiles. The Arunachal Matchmaker team (helped by
automation, see §6A) does all the matching. A member's only job after registering and paying is to
answer **"Do you want to meet this person? Yes / No"** when a notification arrives.

## 2. Users and roles

| Role | Who | Can do |
|---|---|---|
| Visitor | Anyone | See landing page, how it works, packages, FAQ, contact |
| Member | Registered single (18+; see COMPLIANCE.md) | Fill profile, upload photos, verify phone/ID, buy package, accept/decline matches, give date feedback, see notifications |
| Admin (matchmaker) | Client's team | See all members and data, approve/reject profiles, propose matches, schedule dates, manage packages/payments, send messages |
| Super admin | Owner | Everything above + manage admin accounts, prices, settings, data exports/deletion |

Optional later: **Family/guardian contact** — many families take part in matchmaking; a member can
add a parent/guardian contact the matchmaker may talk to (only with the member's consent).

## 3. Core member flow

1. **Sign up** — phone number + OTP (main), email optional. Accept terms + privacy consent.
2. **Build profile** (multi-step form, save progress between steps):
   - Basics: name, gender, date of birth, height, marital status, phone, email
   - Location: current city/district, home district in Arunachal, willing to relocate
   - Community: tribe, sub-tribe, **clan** (needed to avoid same-clan matches — see §6), religion/faith, languages spoken
   - Education & work: highest education, field, occupation, employer type (govt/private/business/self), annual income band
   - Lifestyle: diet, drinking, smoking, hobbies
   - Family: father/mother occupation, siblings, family type
   - About me (free text) and what I'm looking for (free text)
   - Partner preferences: age range, height range, tribe(s) acceptable, religion, education, location, marital status
   - Photos (2–6), one required to be a clear face photo
   - Optional: government ID upload for "Verified" badge
3. **Submit for review** — status becomes *Pending review*. Member is notified.
4. **Automated review** runs first (§6A). Clean profiles are approved automatically (or queued for
   one-click admin approval, depending on settings); problem profiles go to the admin with the reasons.
   Member is notified of the result.
5. **Buy a package** (Razorpay: UPI, cards, netbanking). Credits are added after payment is confirmed by webhook.
6. **Receive a "Want to meet?" notification** (WhatsApp with Yes/No buttons, email, in-app). It links
   to a short intro card of the other person: first name, age, tribe, occupation, photo, short about,
   and a line on why the team thinks they fit. The member taps **Yes** or **No** — nothing else.
   No reply within N days → reminder → then marked expired.
7. If **both say Yes** → team arranges the date (time/venue or call) → both notified. One credit used
   per person *when both say Yes* (decision for client — see OPEN_QUESTIONS). If either says No,
   the other person is simply told "this one didn't work out, we're finding your next match" —
   never who declined or why.
8. **After the date** — both give feedback (went well / not a fit / want to meet again). Matchmaker sees feedback.
9. Repeat until credits run out → prompt to renew/upgrade.

## 4. Packages (placeholder numbers — client to confirm)

| | Basic | Premium | Elite |
|---|---|---|---|
| Curated dates/introductions | 3 | 6 | 10 |
| Validity | 3 months | 6 months | 12 months |
| Profile review & verification | ✓ | ✓ | ✓ |
| Personal matchmaker call | — | 1 call | Unlimited |
| Priority matching | — | ✓ | ✓ |
| Date venue arranged by team | — | — | ✓ |
| Price (₹, incl. GST) | TBD | TBD | TBD |

Rules to define: what counts as a "date" (both accepted? date actually happened?), refund policy,
expiry of unused credits, upgrade mid-package, and whether registration itself is free
(recommended: free registration + approval, pay to get matched).

Packages must be editable by super admin (name, price, credits, validity, features, active/inactive) —
never hard-coded.

## 5. Notifications

Channels: **in-app** (bell + list), **email**, **WhatsApp/SMS** (WhatsApp is how most people in
India actually read messages). Each member can choose channels; transactional ones can't be fully turned off.

| Event | To | Channels |
|---|---|---|
| OTP / login | Member | SMS/WhatsApp |
| Registration received | Member + admins | In-app, email, WhatsApp |
| Profile approved / changes requested / rejected | Member | All |
| Payment success / failure, invoice | Member + admins | All |
| "Want to meet?" (Yes/No buttons) | Member | WhatsApp (interactive buttons), email, in-app |
| No reply reminder | Member | WhatsApp, in-app |
| It's a match — both said Yes | Both members + admins | All |
| Didn't work out, next match coming | Member | In-app, WhatsApp |
| Date scheduled / changed / cancelled | Both members | All |
| Date reminder (24h and 2h before) | Both members | WhatsApp, in-app |
| Feedback request after date | Both members | WhatsApp, email |
| Credits low / package expiring | Member | Email, WhatsApp |
| Profile flagged by automated review | Admins | Email, in-app |
| New automated match suggestions ready to approve | Admins | In-app, email digest |
| Daily digest (new sign-ups, auto-approved, flagged, matches, Yes/No replies, dates) | Admins | Email |

All notification templates are editable text with variables (`{{first_name}}`, `{{date_time}}` …).
WhatsApp templates must be pre-approved by Meta through the provider.

## 6. Matchmaking logic

The matching engine finds candidates; the team (or full automation, §6A) decides who gets proposed.

- **Hard filters** (never suggest): same gender preference mismatch, outside each other's age range,
  already matched/declined before, blocked, profile not approved, no active credits,
  **same tribe + same clan** (clan exogamy is a strong custom among Tani tribes such as Nyishi —
  clan rules must be configurable per tribe by admin, not hard-coded).
- **Soft score** (rank suggestions): mutual preference fit on tribe, religion, education, location,
  height, lifestyle, relocation willingness. Show the score with reasons ("✓ both in Itanagar, ✓ age fits, ✗ diet differs").
- Admin can override anything and add a private note.

## 6A. Automation for the admin team

Goal: the team spends time only on judgement calls, not on routine checks. Every automation has a
switch in **Settings → Automation** with three levels: **Off** (manual), **Suggest** (system prepares,
admin clicks approve), **Auto** (system acts, admin is notified and can undo). Launch default: *Suggest*,
move to *Auto* once the team trusts the results.

### Automated profile review
Runs when a profile is submitted or edited:
- **Completeness**: required fields filled, about-me long enough, at least 2 photos.
- **Rule checks**: age ≥ minimum, phone verified, no duplicate account (same phone/email/photo), DOB matches ID if uploaded.
- **Photo checks**: a clear single face in the primary photo, no nudity/offensive content, not a celebrity/stock image (AI image check).
- **Text checks (AI)**: no phone numbers/social handles/links in free text, no offensive or scam-like content, reads as a genuine person; AI suggests small fixes ("add your occupation details").
- **Result**: ✅ pass → approve (Auto) or "ready to approve" (Suggest) · ⚠️ flagged → admin review queue with the exact reasons · ❌ hard fail (under age, duplicate) → blocked, admin notified.
- Every automated decision is logged with its reasons and can be reversed by an admin.

### Automated matchmaking
- A scheduled job (e.g. daily) runs for every approved member with active credits and no open proposal.
- Applies hard filters (§6), then scores candidates (rules + AI reading of "about me" / "looking for" text for compatibility), and writes a short **"why we matched you"** line.
- Fairness rules: spread proposals so the same few profiles aren't sent to everyone; max one open proposal per member at a time; don't re-propose declined pairs; cool-off after a No.
- **Suggest** mode: suggestions land in the admin's *Match approvals* list (approve / swap / reject with one click), admin is notified.
- **Auto** mode: top suggestion is sent as a "Want to meet?" notification straight away; admin sees it on the board and in the daily digest.
- When both say Yes → status *Both said yes* → admin notified to arrange the date (optionally an automatic message with suggested time slots).
- Feedback after the date (e.g. "not a fit because…") is fed back into the next round of suggestions.

### Other automations
- Reminders for unanswered Yes/No, date reminders, feedback requests, expiry of unanswered proposals.
- Package expiring / credits finished → renewal message.
- Payment confirmed → credits added → member enters the next matching run automatically.

## 7. Admin dashboard

- **Overview**: totals (members, pending reviews, active packages, revenue this month, matches proposed/accepted, dates this week), charts over time.
- **Members table**: search, filters (gender, age, tribe, clan, religion, district, status, package, verified, joined date), sort, export CSV (super admin only, logged).
- **Member detail**: full profile, photos, ID docs (view-only, access logged), payment history, credits, match history, feedback, internal notes, status change, send message.
- **Review queue**: only profiles the automation flagged (with reasons) or is waiting for approval on; approve / request changes / reject (with reason template). Bulk-approve for clean ones.
- **Match approvals**: automated suggestions with score + reasons, side-by-side comparison; approve / swap / reject. Admin can also build a match manually.
- **Matches & dates board**: columns *Waiting for Yes/No → Both said yes → Date scheduled → Completed → Feedback in* (plus *Declined / Expired*).
- **Automation settings & log**: Off/Suggest/Auto per automation, thresholds, run history, every automated decision with reasons and an undo.
- **Payments**: list of orders, status, refunds, invoice download.
- **Packages & settings**: edit packages, tribes/clans list, notification templates, admin users.
- **Audit log**: who viewed/changed what and when (required for sensitive data).

## 8. Public website pages

Home, How it works, Packages/Pricing, About the matchmakers, Success stories (with consent only),
FAQ, Contact (form + WhatsApp button), Privacy policy, Terms, Refund policy, Grievance officer contact.

## 9. Non-functional requirements

- Mobile-first (most users on phones), fast on slow 4G, works in Chrome on Android.
- English first; Hindi optional later.
- Photos and ID documents stored privately, served only via short-lived signed URLs.
- Members can never see another member's phone/email/full surname until the matchmaker releases it.
- Backups daily. Audit log on admin access to member data.
- Accessibility: WCAG AA contrast, labels on every form field.

## 10. Out of scope for v1

Member-to-member chat, any browsing/searching/swiping of profiles by members, mobile apps, video calls, AI matching,
multi-language UI. (Possible later — see ROADMAP.)
