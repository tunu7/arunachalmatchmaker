import {
  pgTable,
  uuid,
  text,
  timestamp,
  integer,
  boolean,
  date,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

// ---------- Auth ----------

export const users = pgTable("users", {
  id: id(),
  phone: text("phone").notNull().unique(), // E.164, e.g. +919876543210
  email: text("email").unique(),
  role: text("role", { enum: ["member", "admin", "super_admin"] })
    .notNull()
    .default("member"),
  status: text("status", { enum: ["active", "suspended", "deleted"] })
    .notNull()
    .default("active"),
  phoneVerifiedAt: timestamp("phone_verified_at", { withTimezone: true }),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const otpCodes = pgTable(
  "otp_codes",
  {
    id: id(),
    phone: text("phone").notNull(),
    codeHash: text("code_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("otp_phone_idx").on(t.phone)],
);

export const sessions = pgTable("sessions", {
  id: id(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
});

// ---------- Reference data (admin-managed) ----------

export const tribes = pgTable("tribes", {
  id: id(),
  name: text("name").notNull().unique(),
  enforceClanExogamy: boolean("enforce_clan_exogamy").notNull().default(false),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const clans = pgTable(
  "clans",
  {
    id: id(),
    tribeId: uuid("tribe_id")
      .notNull()
      .references(() => tribes.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    active: boolean("active").notNull().default(true),
  },
  (t) => [uniqueIndex("clan_tribe_name_idx").on(t.tribeId, t.name)],
);

// ---------- Profiles ----------

export const REVIEW_STATUSES = [
  "draft",
  "pending",
  "changes_requested",
  "approved",
  "rejected",
] as const;

export const profiles = pgTable(
  "profiles",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: "cascade" }),
    // basics
    firstName: text("first_name"),
    lastName: text("last_name"),
    gender: text("gender"),
    dateOfBirth: date("date_of_birth"),
    heightCm: integer("height_cm"),
    maritalStatus: text("marital_status"),
    hasChildren: boolean("has_children"),
    // location
    currentCity: text("current_city"),
    currentState: text("current_state"),
    homeDistrict: text("home_district"),
    willingToRelocate: boolean("willing_to_relocate"),
    // community
    tribeId: uuid("tribe_id").references(() => tribes.id),
    subTribe: text("sub_tribe"),
    clanId: uuid("clan_id").references(() => clans.id),
    clanOther: text("clan_other"), // free text when clan not in list yet
    religion: text("religion"),
    languages: text("languages").array(),
    // education & work
    educationLevel: text("education_level"),
    educationField: text("education_field"),
    occupation: text("occupation"),
    employerType: text("employer_type"),
    incomeBand: text("income_band"),
    // lifestyle
    diet: text("diet"),
    drinks: text("drinks"),
    smokes: text("smokes"),
    hobbies: text("hobbies"),
    // family
    fatherOccupation: text("father_occupation"),
    motherOccupation: text("mother_occupation"),
    siblings: text("siblings"),
    familyType: text("family_type"),
    guardianName: text("guardian_name"),
    guardianPhone: text("guardian_phone"),
    guardianContactConsent: boolean("guardian_contact_consent"),
    // text
    aboutMe: text("about_me"),
    lookingFor: text("looking_for"),
    // state
    completedSteps: text("completed_steps").array().notNull().default([]),
    reviewStatus: text("review_status", { enum: REVIEW_STATUSES })
      .notNull()
      .default("draft"),
    reviewNote: text("review_note"),
    reviewedBy: uuid("reviewed_by").references(() => users.id),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    isVerified: boolean("is_verified").notNull().default(false),
    isPaused: boolean("is_paused").notNull().default(false),
    idVerifiedAt: timestamp("id_verified_at", { withTimezone: true }),
    version: integer("version").notNull().default(1),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("profiles_review_status_idx").on(t.reviewStatus),
    index("profiles_tribe_idx").on(t.tribeId),
  ],
);

export const partnerPreferences = pgTable("partner_preferences", {
  id: id(),
  profileId: uuid("profile_id")
    .notNull()
    .unique()
    .references(() => profiles.id, { onDelete: "cascade" }),
  ageMin: integer("age_min"),
  ageMax: integer("age_max"),
  heightMinCm: integer("height_min_cm"),
  heightMaxCm: integer("height_max_cm"),
  tribeIds: uuid("tribe_ids").array().notNull().default([]), // empty = any
  religions: text("religions").array().notNull().default([]),
  educationMin: text("education_min"),
  maritalStatuses: text("marital_statuses").array().notNull().default([]),
  locations: text("locations"),
  notes: text("notes"),
  updatedAt: updatedAt(),
});

export const photos = pgTable(
  "photos",
  {
    id: id(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    blobPath: text("blob_path").notNull(),
    contentType: text("content_type").notNull(),
    isPrimary: boolean("is_primary").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    status: text("status", { enum: ["pending", "approved", "rejected"] })
      .notNull()
      .default("pending"),
    createdAt: createdAt(),
  },
  (t) => [index("photos_profile_idx").on(t.profileId)],
);

// ---------- Automation ----------

export const AUTOMATION_MODES = ["off", "suggest", "auto"] as const;
export type AutomationMode = (typeof AUTOMATION_MODES)[number];

export const automationSettings = pgTable("automation_settings", {
  key: text("key").primaryKey(), // e.g. "profile_review"
  mode: text("mode", { enum: AUTOMATION_MODES }).notNull().default("suggest"),
  config: jsonb("config").$type<Record<string, unknown>>().notNull().default({}),
  updatedBy: uuid("updated_by").references(() => users.id),
  updatedAt: updatedAt(),
});

export type CheckResult = {
  key: string;
  label: string;
  result: "pass" | "flag" | "fail" | "skipped";
  reason?: string;
};

export const automatedReviews = pgTable(
  "automated_reviews",
  {
    id: id(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    profileVersion: integer("profile_version").notNull(),
    checks: jsonb("checks").$type<CheckResult[]>().notNull(),
    aiSummary: text("ai_summary"),
    aiSuggestedFixes: text("ai_suggested_fixes").array(),
    outcome: text("outcome", { enum: ["pass", "flagged", "failed"] }).notNull(),
    actionTaken: text("action_taken", {
      enum: ["auto_approved", "auto_rejected", "queued"],
    }).notNull(),
    mode: text("mode", { enum: AUTOMATION_MODES }).notNull(),
    model: text("model"),
    overriddenBy: uuid("overridden_by").references(() => users.id),
    overriddenAt: timestamp("overridden_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("automated_reviews_profile_idx").on(t.profileId)],
);

// ---------- Notifications ----------

export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    link: text("link"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.createdAt)],
);

export const notificationDeliveries = pgTable("notification_deliveries", {
  id: id(),
  notificationId: uuid("notification_id")
    .notNull()
    .references(() => notifications.id, { onDelete: "cascade" }),
  channel: text("channel", { enum: ["email", "whatsapp", "sms"] }).notNull(),
  status: text("status", { enum: ["sent", "failed", "skipped"] }).notNull(),
  providerMessageId: text("provider_message_id"),
  error: text("error"),
  createdAt: createdAt(),
});

// ---------- Packages, orders, memberships ----------

export const packages = pgTable("packages", {
  id: id(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  pricePaise: integer("price_paise").notNull(),
  credits: integer("credits").notNull(),
  validityDays: integer("validity_days").notNull(),
  features: jsonb("features").$type<string[]>().notNull().default([]),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export type PackageSnapshot = { name: string; credits: number; validityDays: number; features: string[] };

export const ORDER_STATUSES = ["created", "paid", "failed", "refunded"] as const;

export const orders = pgTable(
  "orders",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    packageId: uuid("package_id")
      .notNull()
      .references(() => packages.id),
    packageSnapshot: jsonb("package_snapshot").$type<PackageSnapshot>().notNull(),
    amountPaise: integer("amount_paise").notNull(),
    currency: text("currency").notNull().default("INR"),
    status: text("status", { enum: ORDER_STATUSES }).notNull().default("created"),
    provider: text("provider", { enum: ["razorpay", "dev"] }).notNull().default("razorpay"),
    razorpayOrderId: text("razorpay_order_id").unique(),
    razorpayPaymentId: text("razorpay_payment_id"),
    method: text("method"), // upi, card, netbanking, wallet…
    failureReason: text("failure_reason"),
    invoiceNumber: text("invoice_number").unique(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    refundedAt: timestamp("refunded_at", { withTimezone: true }),
    refundNote: text("refund_note"),
    refundedBy: uuid("refunded_by").references(() => users.id),
    // Buyer details frozen when paid, so invoices survive account deletion (tax records are kept).
    billingDetails: jsonb("billing_details").$type<{ name: string; phone: string; email: string | null; state: string | null }>(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("orders_user_idx").on(t.userId), index("orders_status_idx").on(t.status, t.createdAt)],
);

/** Raw provider webhook events. event_id is unique so a re-delivered event is processed once. */
export const paymentEvents = pgTable("payment_events", {
  id: id(),
  eventId: text("event_id").notNull().unique(),
  event: text("event").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  processedAt: timestamp("processed_at", { withTimezone: true }),
  error: text("error"),
  createdAt: createdAt(),
});

export const memberships = pgTable(
  "memberships",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    packageId: uuid("package_id")
      .notNull()
      .references(() => packages.id),
    orderId: uuid("order_id")
      .notNull()
      .unique()
      .references(() => orders.id),
    creditsTotal: integer("credits_total").notNull(),
    creditsUsed: integer("credits_used").notNull().default(0),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    status: text("status", { enum: ["active", "expired", "cancelled"] }).notNull().default("active"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("memberships_user_idx").on(t.userId, t.status)],
);

/** Generic key/value settings edited by the super admin (e.g. "business" details for invoices). */
export const appSettings = pgTable("app_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<Record<string, unknown>>().notNull(),
  updatedBy: uuid("updated_by").references(() => users.id),
  updatedAt: updatedAt(),
});

/** Gap-free counters, e.g. invoice numbers per financial year. */
export const counters = pgTable("counters", {
  key: text("key").primaryKey(),
  value: integer("value").notNull().default(0),
});

// ---------- Matchmaking ----------

export const MATCH_STATUSES = [
  "suggested", // created by automation, waiting for an admin to approve (Suggest mode)
  "awaiting_response", // "Would you like to meet?" sent to both
  "both_yes",
  "declined",
  "expired",
  "date_scheduled",
  "completed",
  "cancelled",
] as const;
export type MatchStatus = (typeof MATCH_STATUSES)[number];
export const OPEN_MATCH_STATUSES: MatchStatus[] = ["suggested", "awaiting_response", "both_yes", "date_scheduled"];

export type ScoreReason = { ok: boolean; text: string; member?: string };

export const matchRuns = pgTable("match_runs", {
  id: id(),
  trigger: text("trigger", { enum: ["cron", "manual"] }).notNull(),
  mode: text("mode", { enum: AUTOMATION_MODES }).notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  membersConsidered: integer("members_considered").notNull().default(0),
  suggestionsCreated: integer("suggestions_created").notNull().default(0),
  sentToMembers: integer("sent_to_members").notNull().default(0),
  aiUsed: boolean("ai_used").notNull().default(false),
  errors: jsonb("errors").$type<string[]>().notNull().default([]),
  startedBy: uuid("started_by").references(() => users.id),
});

export const matches = pgTable(
  "matches",
  {
    id: id(),
    profileAId: uuid("profile_a_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    profileBId: uuid("profile_b_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    pairKey: text("pair_key").notNull().unique(), // sorted profile ids — a pair is never proposed twice
    source: text("source", { enum: ["auto", "manual"] }).notNull(),
    status: text("status", { enum: MATCH_STATUSES }).notNull(),
    score: integer("score").notNull().default(0),
    scoreReasons: jsonb("score_reasons").$type<ScoreReason[]>().notNull().default([]),
    whyMatched: text("why_matched"), // shown to both members
    adminNote: text("admin_note"), // team only
    aResponse: text("a_response", { enum: ["pending", "yes", "no"] }).notNull().default("pending"),
    bResponse: text("b_response", { enum: ["pending", "yes", "no"] }).notNull().default("pending"),
    aRespondedAt: timestamp("a_responded_at", { withTimezone: true }),
    bRespondedAt: timestamp("b_responded_at", { withTimezone: true }),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    respondBy: timestamp("respond_by", { withTimezone: true }),
    reminderSentAt: timestamp("reminder_sent_at", { withTimezone: true }),
    creditsCharged: boolean("credits_charged").notNull().default(false),
    aMembershipId: uuid("a_membership_id").references(() => memberships.id),
    bMembershipId: uuid("b_membership_id").references(() => memberships.id),
    contactsShared: boolean("contacts_shared").notNull().default(false),
    createdBy: uuid("created_by").references(() => users.id), // admin for manual; null for automation
    approvedBy: uuid("approved_by").references(() => users.id),
    matchRunId: uuid("match_run_id").references(() => matchRuns.id),
    closedReason: text("closed_reason"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("matches_a_idx").on(t.profileAId, t.status),
    index("matches_b_idx").on(t.profileBId, t.status),
    index("matches_status_idx").on(t.status, t.createdAt),
  ],
);

export const meetings = pgTable("meetings", {
  id: id(),
  matchId: uuid("match_id")
    .notNull()
    .unique()
    .references(() => matches.id, { onDelete: "cascade" }),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
  mode: text("mode", { enum: ["in_person", "phone", "video"] }).notNull(),
  venue: text("venue"),
  notes: text("notes"), // shown to both members
  status: text("status", { enum: ["scheduled", "completed", "cancelled"] }).notNull().default("scheduled"),
  reminderSentAt: timestamp("reminder_sent_at", { withTimezone: true }),
  feedbackRequestedAt: timestamp("feedback_requested_at", { withTimezone: true }),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const FEEDBACK_OUTCOMES = ["want_to_meet_again", "not_a_fit", "no_show", "other"] as const;

export const feedback = pgTable(
  "feedback",
  {
    id: id(),
    meetingId: uuid("meeting_id")
      .notNull()
      .references(() => meetings.id, { onDelete: "cascade" }),
    fromProfileId: uuid("from_profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    outcome: text("outcome", { enum: FEEDBACK_OUTCOMES }).notNull(),
    rating: integer("rating"),
    comment: text("comment"), // team only
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("feedback_meeting_from_idx").on(t.meetingId, t.fromProfileId)],
);

// ---------- Safety: ID verification, blocks, reports ----------

export const ID_DOC_TYPES = ["aadhaar_masked", "voter_id", "passport", "driving_licence", "pan"] as const;

export const idDocuments = pgTable(
  "id_documents",
  {
    id: id(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    docType: text("doc_type", { enum: ID_DOC_TYPES }).notNull(),
    blobPath: text("blob_path"), // null once the file is deleted after review — only the result is kept
    contentType: text("content_type").notNull(),
    status: text("status", { enum: ["pending", "verified", "rejected"] }).notNull().default("pending"),
    dobMatches: boolean("dob_matches"),
    note: text("note"), // shown to the member when rejected
    reviewedBy: uuid("reviewed_by").references(() => users.id),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    fileDeletedAt: timestamp("file_deleted_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("id_docs_status_idx").on(t.status, t.createdAt)],
);

export const blocks = pgTable(
  "blocks",
  {
    id: id(),
    blockerProfileId: uuid("blocker_profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    blockedProfileId: uuid("blocked_profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("blocks_pair_idx").on(t.blockerProfileId, t.blockedProfileId)],
);

export const REPORT_CATEGORIES = ["inappropriate_behaviour", "harassment", "fake_profile", "safety_concern", "asked_for_money", "other"] as const;

export const reports = pgTable(
  "reports",
  {
    id: id(),
    reporterProfileId: uuid("reporter_profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    reportedProfileId: uuid("reported_profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    matchId: uuid("match_id").references(() => matches.id, { onDelete: "set null" }),
    category: text("category", { enum: REPORT_CATEGORIES }).notNull(),
    details: text("details"),
    status: text("status", { enum: ["open", "resolved"] }).notNull().default("open"),
    resolution: text("resolution"),
    resolvedBy: uuid("resolved_by").references(() => users.id),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("reports_status_idx").on(t.status, t.createdAt)],
);

// ---------- Consent, notes, audit ----------

export const consents = pgTable("consents", {
  id: id(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  purpose: text("purpose").notNull(), // terms_privacy | share_with_matches | guardian_contact | marketing
  version: text("version").notNull(),
  grantedAt: timestamp("granted_at", { withTimezone: true }).notNull().defaultNow(),
  withdrawnAt: timestamp("withdrawn_at", { withTimezone: true }),
  ip: text("ip"),
  userAgent: text("user_agent"),
});

export const adminNotes = pgTable("admin_notes", {
  id: id(),
  profileId: uuid("profile_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  authorId: uuid("author_id")
    .notNull()
    .references(() => users.id),
  body: text("body").notNull(),
  createdAt: createdAt(),
});

export const auditLog = pgTable(
  "audit_log",
  {
    id: id(),
    actorId: uuid("actor_id").references(() => users.id),
    action: text("action").notNull(),
    targetType: text("target_type"),
    targetId: text("target_id"),
    meta: jsonb("meta").$type<Record<string, unknown>>(),
    ip: text("ip"),
    createdAt: createdAt(),
  },
  (t) => [index("audit_created_idx").on(t.createdAt)],
);

export type User = typeof users.$inferSelect;
export type Profile = typeof profiles.$inferSelect;
export type Photo = typeof photos.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type Membership = typeof memberships.$inferSelect;
export type Package = typeof packages.$inferSelect;
export type Match = typeof matches.$inferSelect;
export type Meeting = typeof meetings.$inferSelect;
