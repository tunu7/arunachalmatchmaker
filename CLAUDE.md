# CLAUDE.md — Arunachal Matchmaker

Curated matchmaking website for Arunachal Pradesh. Read `docs/PRD.md` before building features
and `docs/DATA_MODEL.md` before touching the schema. Unresolved business rules are in
`docs/OPEN_QUESTIONS.md` — don't invent answers; use the stated defaults and flag them.

## Stack
Next.js 16 App Router + TypeScript (strict), Tailwind v4, Drizzle + Postgres (Neon; PGlite locally),
Razorpay, Vercel Blob (private), Resend email, WhatsApp/SMS via Indian provider, hosted on Vercel.

@AGENTS.md

## Commands
- `npm run dev` — local dev (no env needed: embedded PGlite DB in ./.data, OTP shown on screen)
- `npm run lint` / `npm run typecheck` / `npm run build`
- `npm run db:generate` after editing `src/db/schema.ts` (local DB migrates itself on start)
- `npm run db:migrate` / `npm run db:seed` against `DATABASE_URL`

## Conventions in this codebase
- DB access: `const d = await db()` from `@/db`; auth helpers in `src/lib/auth.ts` (`requireUser`, `requireAdmin`, `requireSuperAdmin`).
- Review decisions only through `applyReviewDecision()` (`src/lib/profiles.ts`); automated review in `src/lib/automated-review.ts`.
- Forms: server actions return `FormState` (`src/lib/validation.ts`). Always send `values` back on error — React resets forms after actions. Profile steps use `StepForm` (submits via transition, no reset).
- Cache Components is off (nearly every page is per-user).
- Matchmaking: hard rules live in `src/lib/matching/engine.ts` (pure, no I/O) and apply to automated AND manual matches.
  Match state changes go through `src/lib/matching/service.ts`. Anything a member sees about another member comes from
  `src/lib/matching/views.ts` (`IntroCard`) — add fields there only if PRD §3 step 6 allows them.
- Account deletion and suspension only via `src/lib/account.ts`; block/report and ID review via `src/lib/safety.ts`.
  ID files are deleted as soon as they are reviewed — keep only the result.
- Payments: credits are granted only by `fulfillOrder()` (`src/lib/billing.ts`), which is idempotent — checkout handler,
  webhook and reconcile job may all call it. Orders store a `packageSnapshot`; never read live package data for a paid order.

## Rules
- **Privacy first.** Member data is sensitive. Never expose phone, email, surname, ID docs or
  full profiles to other members. Only the fields listed in PRD §3 step 6 go to a proposed match.
- **Authorisation on the server** for every admin route, server action and API handler
  (`requireRole('admin')`). Hiding UI is not security.
- **Audit log** every admin view of an ID document, every export, and every status change.
- **Money**: store amounts in paise (integers). Prices come from the DB, never from the client.
  Razorpay webhook is the source of truth; verify signatures; handle duplicates by `event_id`.
- **Credits** change only inside DB transactions.
- **Files** go to private Blob storage; serve with short-lived signed URLs.
- **Notifications** go through the single `notify()` service — don't send email/WhatsApp directly from features.
- **Packages, tribes, clans, templates** are data in the DB, editable in admin — never hard-coded.
- **Members never browse other profiles.** No search, list or swipe UI for members; they only see the intro card of a match proposed to them and answer Yes/No.
- **Automation** respects `automation_settings` (off/suggest/auto). Every automated decision is stored with reasons and can be undone by an admin. Hard rules (age, clan, duplicates, blocks) are enforced in code, never left to AI.
- AI calls go through the AI Gateway with minimal data (no contact details or ID numbers).
- Validate all input with Zod schemas shared between form and server.
- Mobile-first UI; test forms on a narrow screen.
- Never commit secrets; use `vercel env pull` for `.env.local`.
- Default Node.js runtime (no edge runtime).
