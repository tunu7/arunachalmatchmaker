# Arunachal Matchmaker

A curated matchmaking service for people from (and connected to) Arunachal Pradesh.
Members register, fill in a detailed profile and buy a package (e.g. 3 curated dates). The
Arunachal Matchmaker team, helped by automation, reviews profiles and picks matches. Members never
browse or swipe: they only answer **"Would you like to meet? Yes / No"**.

## Status

- **Phase 1 built**: public site, phone-OTP login, profile wizard, photos, automated review, admin dashboard.
- **Phase 2 built**: packages (admin-editable), Razorpay checkout + webhook + hourly reconcile, credits (memberships),
  GST-aware invoices, payments admin with refund recording.
- **Phase 3 built**: matching engine (hard rules incl. clan exogamy, scoring, optional AI re-ranking), daily run
  (Off/Suggest/Auto), match approvals, manual match builder, Yes/No intro cards, credits on mutual Yes,
  meeting scheduling, reminders/expiry, feedback, matches board.

- **Phase 4 built**: ID verification (file deleted after review), block & report with admin queue, suspend,
  account page (pause, download my data, delete account), super-admin team management, audit log viewer,
  CSV export, overview trends, grievance officer settings, safety page, security headers.

Before going live, work through **[docs/LAUNCH_CHECKLIST.md](docs/LAUNCH_CHECKLIST.md)**.

## Run it locally

```bash
npm install
cp .env.example .env.local      # then set AUTH_SECRET (openssl rand -base64 32) and ADMIN_PHONE
npm run dev                     # http://localhost:3000
```

No database or accounts are needed locally:

- **Database**: with no `DATABASE_URL`, an embedded Postgres (PGlite) is created in `./.data`, migrated and seeded automatically.
- **Login codes**: with no SMS provider, the 6-digit code is printed in the terminal and shown on the verify page.
- **Photos**: with no `BLOB_READ_WRITE_TOKEN`, stored privately in `./.data/uploads`.
- **Email**: printed in the terminal.
- **AI checks**: skipped (rule checks still run) until `AI_GATEWAY_API_KEY` is set.
- **Payments**: with no Razorpay keys, members see a "Simulate successful payment" button (development only).

Log in with the `ADMIN_PHONE` number to reach `/admin`. Delete `./.data` to start fresh.

## Deploy (Vercel)

1. `npm i -g vercel && vercel login && vercel link`
2. Add integrations: **Neon** (Postgres), **Blob** (private store), **AI Gateway**, **Resend** (email).
3. Run migrations and the seed against Neon **before** deploying (`npm run db:migrate && npm run db:seed` with
   `DATABASE_URL` from `vercel env pull` into a temporary file — never into `.env.local`, which keeps local dev on PGlite).
   Secret variables pull as `[SENSITIVE]`, so pass the real `ADMIN_PHONE` yourself when seeding.
4. Set `AUTH_SECRET`, `ADMIN_PHONE`, `NEXT_PUBLIC_SITE_URL`, `EMAIL_FROM` in project env vars.
5. An SMS/WhatsApp OTP provider must be wired in `src/lib/sms.ts` before production login works.
6. Razorpay: set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`; in Razorpay Dashboard → Webhooks add
   `https://<domain>/api/razorpay/webhook` with events `payment.captured`, `payment.failed`, `order.paid`; keep payment auto-capture on.
7. Set `CRON_SECRET` (used by the hourly `/api/cron/reconcile` job in `vercel.json`).
8. Admin → Packages: set real prices. Admin → Business & invoices: legal name, address, GSTIN (if registered).

### Current deployment
- Vercel project `tunus-projects/arunachal-matchmaker`, region `sin1` (Singapore, next to the Neon database).
- Production: https://arunachal-matchmaker.vercel.app — public pages only until an SMS provider is wired (login refuses without one).
- Staging: preview deployments (`vercel deploy`) with `DEMO_MODE=true` — login codes on screen, simulated payments, yellow banner.
  Previews are behind Vercel Deployment Protection (team members only).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript |
| `npm run db:generate` | Create a migration after editing `src/db/schema.ts` |
| `npm run db:migrate` / `db:seed` | Apply migrations / seed reference data to `DATABASE_URL` |

## Code map

```
src/
  app/(public)/        home, how-it-works, packages, faq, contact, privacy, terms, refund-policy
  app/login/           phone → OTP → session (consent for new users)
  app/dashboard/       member home, 8-step profile wizard, photos, submit, notifications
  app/admin/           overview, review queue, members (filters), member detail + decision,
                       tribes & clans, automation settings, notifications
  app/dashboard/packages, billing   buy a package (Razorpay checkout), credits, payment history
  app/invoice/[orderId]            printable invoice (owner or admin)
  app/api/photos/[id]  private photo serving (owner, admin, or an introduced member — primary photo only)
  app/api/id-documents/[id]        ID document (admins only, every view audit-logged)
  app/api/account/export           "Download my data" (JSON)
  app/api/admin/members-export     CSV export (super admin, audit-logged)
  app/dashboard/account            ID verification, pause, download data, delete account
  app/admin/verification, reports, team, audit   safety queues and super-admin tools
  app/api/razorpay/webhook         payment webhook (signature-verified, idempotent)
  app/api/cron/reconcile           hourly: fulfil missed payments, expire memberships, match reminders/expiry, feedback requests
  app/api/cron/matching            daily 10:00 IST: matching run (respects Off/Suggest/Auto)
  app/dashboard/matches            member: introductions, intro card + Yes/No, meeting, feedback
  app/admin/matches                approvals, board, match detail (meeting, close/undo); members/[id]/match = builder
  lib/safety.ts, lib/account.ts    block/report, ID review, data export, account deletion, suspension
  lib/matching/                    engine.ts (pure rules + score), service.ts (runs, lifecycle), views.ts (what members may see)
  db/                  Drizzle schema, client (Neon or local PGlite), seed
  lib/                 auth, automated-review, notify, storage, audit, validation, options
drizzle/               SQL migrations
docs/                  PRD, data model, architecture, compliance, roadmap, open questions
```

## Documents

| File | What it holds |
|---|---|
| [CLAUDE.md](CLAUDE.md) | Rules and conventions for anyone (or any AI agent) writing code here |
| [docs/PRD.md](docs/PRD.md) | Product requirements |
| [docs/DATA_MODEL.md](docs/DATA_MODEL.md) | Database tables and fields |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Stack, integrations, flows |
| [docs/COMPLIANCE.md](docs/COMPLIANCE.md) | DPDP Act, consent, age, safety |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Phases |
| [docs/OPEN_QUESTIONS.md](docs/OPEN_QUESTIONS.md) | Decisions the client must make |
