# Launch checklist

Work through this before the first real member registers. ☐ = to do, ✅ = done in code.

## Staging
A preview deployment with `DEMO_MODE=true` shows login codes on screen and simulates payments, with a
"STAGING / DEMO" banner. Production deployments ignore the flag. Server region: Singapore (`sin1`),
next to the Neon database.

## Accounts & services (client)
- ☐ Domain bought and added to the Vercel project; `NEXT_PUBLIC_SITE_URL` set.
- ☐ Neon Postgres connected; `npm run db:migrate && npm run db:seed` run against production.
- ☐ Private Vercel Blob store connected (`BLOB_READ_WRITE_TOKEN`).
- ☐ **SMS/WhatsApp OTP provider** wired in `src/lib/sms.ts` (DLT-registered sender + template for India). Login does not work in production without it.
- ☐ Resend: domain verified, `RESEND_API_KEY`, `EMAIL_FROM`.
- ☐ AI Gateway key (`AI_GATEWAY_API_KEY`) — optional; without it rule checks still run and matching uses the rule score.
- ☐ Razorpay **live** keys + webhook (`/api/razorpay/webhook`: payment.captured, payment.failed, order.paid). Test one real ₹1 package first, then refund it.
- ☐ `CRON_SECRET` set (`/api/cron/reconcile` and `/api/cron/matching` in `vercel.json`).
- ☐ **Upgrade the Vercel team to Pro** before launch: Hobby is for non-commercial use and only allows daily cron jobs.
  On Pro, change the reconcile schedule back to hourly (`0 * * * *`) so reminders, expiry and missed-payment checks run every hour.
- ☐ Turn off `DEMO_MODE` (it only ever works on preview deployments, never production).
- ☐ `AUTH_SECRET` (long random) and `ADMIN_PHONE` set.

## Content & legal (client + lawyer/CA)
- ☐ Lawyer reviews Privacy policy, Terms, Refund policy (pages are marked as drafts).
- ☐ Admin → Business & invoices: legal name, address, GSTIN (if registered), SAC code, **grievance officer**.
- ☐ Admin → Packages: real prices.
- ☐ Admin → Tribes & clans: confirm which tribes follow clan rules; add clan lists (unknown clans are flagged for review).
- ☐ Answer `docs/OPEN_QUESTIONS.md` (defaults are listed there).
- ☐ Remove the "draft" note from legal pages (`src/app/(public)/legal-draft-note.tsx`).

## Security review (done in code, 2026-11-26)
- ✅ Every server action and admin route checks the role on the server (`requireUser` / `requireAdmin` / `requireSuperAdmin`); scripted check in review found none missing.
- ✅ Members can only read their own data; matches see only the intro card fields and the primary photo; other ids return 404, not 403.
- ✅ ID documents: admins only, each view audit-logged, file deleted on decision.
- ✅ Uploads: type detected from file bytes (not the name), size-limited, stored privately.
- ✅ Payments: prices from the DB, amount re-checked, webhook signature verified, idempotent fulfilment, hourly reconcile.
- ✅ Session cookie httpOnly, Secure in production, SameSite=Lax; suspended/deleted users lose access immediately.
- ✅ OTP: hashed, 5 attempts, 3 sends per 15 minutes.
- ✅ Headers: HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy.
- ✅ CSV export formula-injection safe; export is super-admin only and logged.
- ☐ Content-Security-Policy: not set yet (Razorpay Checkout needs `checkout.razorpay.com` + `api.razorpay.com`); add and test after Razorpay live keys.
- ☐ Admin 2FA: admins sign in with phone OTP (one factor they own). Consider a second factor if the team grows.
- ☐ Rate limiting for report/feedback forms (low risk: members only, one per introduction).

## Backups & recovery
- ☐ Neon: confirm point-in-time restore window on the chosen plan (7 days on paid plans) and do one test restore to a branch.
- ☐ Blob: photos are not backed up separately — accepted risk (members can re-upload); decide with client.
- ☐ Write down who gets breach notifications and the DPDP breach steps (see COMPLIANCE.md).

## Soft launch
- ☐ Matchmaking automation on **Suggest** (default) for the first weeks.
- ☐ Invite 20–30 members from the client's network; run matching by hand from Admin → Matches.
- ☐ Check mobile on a real low-end Android phone (forms, photo upload, Razorpay UPI).
- ☐ Watch Admin → Notifications, Payments and Reports daily; then open publicly.
