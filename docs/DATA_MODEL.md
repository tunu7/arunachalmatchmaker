# Data Model

Postgres. Names are indicative; final schema lives in code (Drizzle). All tables have
`id` (uuid), `created_at`, `updated_at`.

## users
Auth account.
- `phone` (unique, E.164), `email` (nullable, unique), `role` (`member` | `admin` | `super_admin`)
- `phone_verified_at`, `email_verified_at`, `last_login_at`, `status` (`active` | `suspended` | `deleted`)

## profiles (1:1 with member users)
- **Basics:** `first_name`, `last_name`, `gender`, `date_of_birth`, `height_cm`, `marital_status` (never_married / divorced / widowed / separated), `has_children`
- **Location:** `current_city`, `current_state`, `home_district` (Arunachal district list), `willing_to_relocate`
- **Community:** `tribe_id`, `sub_tribe`, `clan_id` (nullable), `religion` (Donyi-Polo, Christianity, Buddhism, Hinduism, Rangfrah, Other…), `languages[]`
- **Education/work:** `education_level`, `education_field`, `occupation`, `employer_type`, `income_band`
- **Lifestyle:** `diet`, `drinks`, `smokes`, `hobbies[]`
- **Family:** `father_occupation`, `mother_occupation`, `siblings`, `family_type`, `guardian_name`, `guardian_phone`, `guardian_contact_consent`
- **Text:** `about_me`, `looking_for`
- **State:** `review_status` (`draft` | `pending` | `changes_requested` | `approved` | `rejected`), `review_note`, `reviewed_by`, `reviewed_at`, `is_verified` (ID checked), `is_paused` (member paused matching)

## partner_preferences (1:1 with profile)
`age_min`, `age_max`, `height_min_cm`, `height_max_cm`, `tribe_ids[]` (empty = any), `religions[]`,
`education_min`, `locations[]`, `marital_statuses[]`, `notes`

## photos
`profile_id`, `blob_path` (private), `is_primary`, `sort_order`, `status` (`pending` | `approved` | `rejected`)

## id_documents
`profile_id`, `doc_type` (Aadhaar (masked) / voter ID / passport / driving licence), `blob_path` (private),
`status`, `verified_by`, `verified_at`, `delete_after` (delete file after verification — keep only the result)

## tribes / clans (admin-managed reference data)
- `tribes`: `name`, `enforce_clan_exogamy` (bool), `active`
- `clans`: `tribe_id`, `name`, `active`
- `clan_exclusions` (optional): pairs of clans that should not be matched (some tribes treat related clans as one group)

## packages (admin-editable)
`name`, `slug`, `price_paise`, `credits`, `validity_days`, `features` (json), `is_active`, `sort_order`

## orders / payments
- `orders`: `user_id`, `package_id`, `amount_paise`, `currency`, `razorpay_order_id`, `status` (`created` | `paid` | `failed` | `refunded`), `invoice_number`
- `payment_events`: raw webhook payloads, `event_id` (unique — idempotency), `processed_at`

## memberships (credits)
`user_id`, `package_id`, `order_id`, `credits_total`, `credits_used`, `starts_at`, `expires_at`, `status`

## matches
- `member_a_id`, `member_b_id`, `proposed_by` (admin), `admin_note`, `score`, `score_reasons` (json)
- `source` (`auto` | `manual`), `approved_by` (null if fully automatic), `match_run_id`
- `a_response`, `b_response` (`pending` | `yes` | `no`), `a_responded_at`, `b_responded_at`, `respond_by`
- `status` (`suggested` (awaiting admin) | `awaiting_response` | `both_yes` | `declined` | `expired` | `date_scheduled` | `completed` | `cancelled`)
- `credits_charged` (bool)
- Unique constraint on the unordered pair so the same two people aren't proposed twice.

## automation_settings
One row per automation (`profile_review`, `match_suggestions`, `reminders`…): `mode` (`off` | `suggest` | `auto`),
`config` (json: thresholds, run schedule, max open proposals, cool-off days), `updated_by`.

## automated_reviews
`profile_id`, `profile_version`, `checks` (json: each check → pass/flag/fail + reason), `ai_summary`,
`ai_suggested_fixes`, `outcome` (`pass` | `flagged` | `failed`), `action_taken` (`auto_approved` | `queued` | `blocked`),
`overridden_by`, `overridden_at`, `model`

## match_runs
`started_at`, `finished_at`, `mode`, `members_considered`, `suggestions_created`, `errors` — one row per scheduled run.

## dates
`match_id`, `scheduled_at`, `mode` (in_person / phone / video), `venue`, `status`, `admin_notes`

## feedback
`date_id`, `from_user_id`, `outcome` (`want_to_meet_again` | `not_a_fit` | `no_show` | `other`), `rating`, `comment` (visible to admins only)

## blocks / reports
`blocker_id`, `blocked_id`, `reason` — reports go to admin queue.

## notifications
`user_id`, `type`, `title`, `body`, `link`, `read_at`, plus `notification_deliveries`
(`channel`, `provider_message_id`, `status`, `error`) for email/WhatsApp/SMS.

## notification_preferences / notification_templates
Per-user channel opt-ins; admin-editable templates per event per channel.

## consents
`user_id`, `purpose` (terms, privacy, marketing, guardian_contact, photo_sharing_with_matches), `version`, `granted_at`, `withdrawn_at`, `ip`, `user_agent` — needed for DPDP.

## admin_notes / audit_log
- `admin_notes`: `profile_id`, `author_id`, `body`
- `audit_log`: `actor_id`, `action` (view_profile, view_id_doc, export_csv, change_status…), `target_type`, `target_id`, `meta`, `ip`
