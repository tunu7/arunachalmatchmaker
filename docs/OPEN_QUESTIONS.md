# Open Questions for the Client

Answer these before (or during) Phase 1. Defaults in *italics* are what we'll build if no answer.

## Business
1. Package names, prices, number of dates, validity? *Basic 3 / Premium 6 / Elite 10 dates; 3/6/12 months.*
2. Is registration free, with payment only to get matched? *Yes.*
3. When is a credit used — on proposal, when both accept, or when the date happens? *When both accept.*
4. If a member declines a proposal, do they lose a credit? *No.* Limit on declines? *None.*
5. Do both people need an active package to be matched? *Yes* (or admin can match a paying member with a non-paying one for free?).
6. Refund policy and expiry of unused credits?
7. Who arranges the actual date — team books venue, or just shares contacts? *Team shares a time/place suggestion; contacts released after both accept.*
8. Only Arunachal people, or also those outside who want an Arunachali partner?
9. Is GST registration in place (needed for invoices and Razorpay)?

## Matching rules
10. Which tribes need clan-exogamy rules, and the clan lists for each? (We'll seed a list; admin can edit.)
11. Should members see photos of a proposed match before accepting, or a blurred version? *Clear primary photo only.*
12. Same-gender matching supported? *Configurable; ask client.*
13. Minimum age policy (18 for everyone, or 21 for men / 18 for women)?

## Automation
14. At launch, should automation **approve profiles itself** or only prepare them for one-click approval? *Prepare (Suggest mode).*
15. Should automated matches be **sent to members directly**, or should a team member approve each one first? *Team approves first, switch to fully automatic later.*
16. How often should matching run, and how many days does a member get to answer Yes/No? *Daily; 3 days + 1 reminder.*
17. After both say Yes, does the team call to arrange the date, or should the system send suggested time slots? *Team arranges.*

## Notifications & providers
18. WhatsApp business number available? Which provider (MSG91 / Gupshup / Interakt)?
19. Sender email/domain for emails?
20. Admin team size and who gets admin alerts?

## Brand & content
21. Logo, colours, photos, tone (traditional / modern)?
22. Domain name (e.g. arunachalmatchmaker.com / .in)?
23. Success stories, testimonials, matchmaker bios?
24. Grievance officer name and contact for the privacy policy?

## Defaults used in Phase 3 (please confirm)
- A date (credit) is used from each person only when **both say Yes**; closing an introduction can give it back.
- Phone numbers are shared with each other when the team sets the meeting (tick box, on by default).
- Members get **3 days** to answer, one reminder after **48 hours**, and a **2-day pause** after a No/expiry. All editable in Admin → Automation.
- Matching needs **both people to have dates left** (switch in Admin → Automation).
- Same-gender matching is **off** (the engine supports it; needs a profile field for preference if the client wants it).
- Clan rule: within a tribe marked "clan rules", a pair is never proposed if clans match **or if either clan is missing**.

## Defaults used in Phase 4 (please confirm)
- **Account deletion** is immediate (no grace period): profile, photos, ID files, introductions and notifications are deleted;
  unused dates are forfeited; payment records and invoices are kept with the billing name frozen. The phone number becomes free to register again.
- **Inactive accounts** are not auto-deleted yet — the client must choose a period (e.g. 24 months without login).
- **ID verification** is optional and shows a "✓ ID verified" badge on the introduction card. Accepted: masked Aadhaar, voter ID, passport, driving licence, PAN.
- **Blocking** closes the open introduction (no date returned to the blocker automatically — the team can return it when closing).
- Removing someone from the team turns their number into a suspended member account.
