# Architecture

## Stack (recommended)

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript** | One codebase for public site, member area, admin dashboard and API |
| UI | Tailwind CSS + shadcn/ui | Fast, accessible forms and data tables |
| Forms/validation | react-hook-form + Zod | Same schemas on client and server |
| Database | **Postgres (Neon, via Vercel Marketplace)** | Relational data, filters, reporting |
| ORM | Drizzle | Typed SQL, simple migrations |
| Auth | Phone OTP (primary) + email; role-based access | Indian users expect phone login |
| Payments | **Razorpay** (Standard Checkout + webhooks) | UPI, cards, netbanking; India-first |
| File storage | **Vercel Blob (private)** | Photos and ID docs never public; signed URLs |
| Email | Resend (or similar) | Transactional email |
| WhatsApp/SMS | Indian BSP such as MSG91 / Gupshup / Interakt | DLT-registered SMS + Meta-approved WhatsApp templates |
| Background jobs | Vercel Cron + Workflow/Queues | Automated reviews, daily matching runs, reminders, expiries, notification fan-out with retries |
| AI | AI SDK via **Vercel AI Gateway** (zero data retention enabled) | Profile text/photo checks, compatibility reading, "why we matched you" lines |
| Hosting | Vercel | Preview deploys per change, Node.js runtime |
| Monitoring | Vercel logs/analytics + error tracker | |

Provider choices for auth, email and WhatsApp are confirmed in OPEN_QUESTIONS.md.

## App areas (routes)

```
app/
  (public)/            home, how-it-works, packages, faq, contact, legal pages
  (auth)/              login, verify-otp
  (member)/dashboard   profile wizard, my matches, my dates, notifications, billing, settings
  (admin)/admin        overview, members, review-queue, match-builder, matches, payments, packages, settings, audit
  api/
    razorpay/webhook   payment confirmation (signature verified, idempotent)
    cron/*             reminders, expire proposals, expire memberships
```

Access control is checked on the **server** for every admin page, server action and API route —
never only by hiding links.

## Key flows

### Payment
1. Server creates Razorpay order from the package's DB price (never trust client price).
2. Client opens Razorpay Checkout.
3. Client handler verifies signature server-side and shows "processing".
4. **Webhook (`payment.captured` / `order.paid`) is the source of truth**: verify signature,
   store event by `event_id` (skip duplicates), mark order paid, create membership with credits,
   send notifications. Return 200 quickly.
5. Nightly reconcile job checks orders still `created` against Razorpay.

### Automated profile review
Profile submitted → workflow runs rule checks (code) + photo/text checks (AI, structured output) →
writes `automated_reviews` → depending on `automation_settings.profile_review.mode`: approve,
queue for one-click approval, or flag → notify member and/or admins.

### Automated matching
Daily cron starts a `match_run` → for each eligible member: hard filters in SQL → rule score →
AI re-ranks the top ~10 using about/looking-for text and past feedback → best candidate saved as
`suggested` (Suggest mode, admins notified) or sent straight away as `awaiting_response` (Auto mode).

### "Want to meet?" responses
Notification with Yes/No → reply comes from the in-app button, email link (signed one-time token), or
WhatsApp interactive button (provider webhook) → all three call the same `respondToMatch()` →
when both are Yes, charge one credit each in a single DB transaction → notify both + admins →
admin schedules date → reminders by cron → feedback request after date.

AI never makes a decision that can't be undone: every AI result is stored with its reasons and
the rules in code have the final say on hard filters (age, clan, duplicates).

### Notifications
One `notify(userId, event, data)` function: writes in-app row, then enqueues email/WhatsApp
deliveries per user preferences. Deliveries retry and log status. Templates come from the DB.

## Security essentials
- Private blob storage; photos to matches only after both accept (or a blurred/limited version before — client decision).
- Signed URLs with short expiry; ID docs viewable only by admins, every view audit-logged.
- Rate-limit OTP and login; bot protection on sign-up.
- Secrets only in Vercel env vars (`vercel env`), never committed.
- Encrypt especially sensitive columns (ID numbers if ever stored — prefer not storing them).

## Environment variables (expected)
`DATABASE_URL`, `BLOB_READ_WRITE_TOKEN`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`,
`RAZORPAY_WEBHOOK_SECRET`, `AI_GATEWAY_API_KEY` (or Vercel OIDC), `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `RESEND_API_KEY`,
`WHATSAPP_PROVIDER_API_KEY`, `SMS_PROVIDER_API_KEY`, `AUTH_SECRET`, `CRON_SECRET`.
