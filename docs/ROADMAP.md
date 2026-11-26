# Roadmap

## Phase 0 — Decisions & setup
- Client answers OPEN_QUESTIONS.md (prices, package rules, branding, providers)
- Create repo, Next.js app, Vercel project, Neon DB, Blob store
- Brand: logo, colours, photos; domain

## Phase 1 — Public site + registration (MVP core) ✅ built 2026-11-26
- Public pages (home, how it works, packages, FAQ, contact, legal)
- Phone OTP login, roles
- Profile wizard (save per step), photos upload, partner preferences
- Consent capture
- Admin: login, members table with filters, member detail, review queue (approve/changes/reject)
- Automated profile review: rule checks first, then AI photo/text checks; Off/Suggest/Auto setting
- In-app + email notifications for registration and review

## Phase 2 — Packages & payments ✅ built 2026-11-26
- Package management in admin
- Razorpay checkout + webhook + memberships/credits
- Invoices, payment list in admin, refund marking
- Payment notifications

## Phase 3 — Matchmaking ✅ built 2026-11-26 (except WhatsApp — needs a provider and approved templates)
- Matching engine: hard filters (incl. clan rules), score, AI re-ranking, "why we matched you"
- Daily automated match runs; Match approvals screen (Suggest mode) → Auto mode once trusted
- "Want to meet?" Yes/No via in-app, email link and WhatsApp buttons; credit charging
- Admin daily digest + automation log with undo
- Date scheduling, reminders (cron), feedback
- Matches board in admin
- WhatsApp notifications (after template approval)

## Phase 4 — Polish & launch ✅ built 2026-11-26 (soft launch pending — see LAUNCH_CHECKLIST.md)
- Overview analytics, audit log viewer, CSV export
- ID verification flow, block/report
- Account deletion & data download
- Performance pass on mobile, security review, backups check
- Soft launch with a small group, then public

## Later ideas
Hindi/local language UI, member chat after mutual accept, video intro calls, events/mixers,
referral discounts, mobile app (PWA first), AI help writing members' profile text.
