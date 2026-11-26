import "server-only";
import { and, asc, eq, gt, inArray, isNull, lt, sql } from "drizzle-orm";
import { db, schema, type Db } from "@/db";
import { OPEN_MATCH_STATUSES, type AutomationMode, type Match } from "@/db/schema";
import { DEFAULT_AUTOMATION } from "@/db/seed";
import { notify, notifyAdmins } from "../notify";
import { audit } from "../audit";
import { isAiConfigured } from "../ai";
import { ageFrom } from "../validation";
import { hardRuleViolation, pairKey, scorePair, whyMatchedFromReasons, type PoolMember } from "./engine";
import { aiPickBest } from "./ai";

export type MatchmakingConfig = typeof DEFAULT_AUTOMATION.matchmaking.config;

export async function getMatchmakingSetting(): Promise<{ mode: AutomationMode; config: MatchmakingConfig }> {
  const d = await db();
  const [row] = await d.select().from(schema.automationSettings).where(eq(schema.automationSettings.key, "matchmaking"));
  const def = DEFAULT_AUTOMATION.matchmaking;
  return { mode: row?.mode ?? def.mode, config: { ...def.config, ...(row?.config as Partial<MatchmakingConfig>) } };
}

// ---------- Pool ----------

export type PoolEntry = PoolMember & { credits: number; hasOpen: boolean; lastClosedAt: Date | null; userId: string };

/** All approved, active, un-paused members with everything matching needs. */
export async function loadPool(): Promise<{ pool: PoolEntry[]; pairs: Set<string> }> {
  const d = await db();
  const rows = await d
    .select({ profile: schema.profiles, prefs: schema.partnerPreferences, tribe: schema.tribes, clan: schema.clans.name })
    .from(schema.profiles)
    .innerJoin(schema.users, eq(schema.profiles.userId, schema.users.id))
    .leftJoin(schema.partnerPreferences, eq(schema.partnerPreferences.profileId, schema.profiles.id))
    .leftJoin(schema.tribes, eq(schema.profiles.tribeId, schema.tribes.id))
    .leftJoin(schema.clans, eq(schema.profiles.clanId, schema.clans.id))
    .where(
      and(
        eq(schema.profiles.reviewStatus, "approved"),
        eq(schema.profiles.isPaused, false),
        eq(schema.users.role, "member"),
        eq(schema.users.status, "active"),
      ),
    );

  const credits = await d
    .select({ userId: schema.memberships.userId, left: sql<number>`sum(${schema.memberships.creditsTotal} - ${schema.memberships.creditsUsed})::int` })
    .from(schema.memberships)
    .where(and(eq(schema.memberships.status, "active"), gt(schema.memberships.expiresAt, new Date())))
    .groupBy(schema.memberships.userId);
  const creditMap = new Map(credits.map((c) => [c.userId, c.left]));

  const allMatches = await d
    .select({
      a: schema.matches.profileAId,
      b: schema.matches.profileBId,
      key: schema.matches.pairKey,
      status: schema.matches.status,
      updatedAt: schema.matches.updatedAt,
    })
    .from(schema.matches);
  // Pairs that must never be proposed: already introduced, or one of them blocked the other.
  const pairs = new Set(allMatches.map((m) => m.key));
  const blocked = await d.select({ a: schema.blocks.blockerProfileId, b: schema.blocks.blockedProfileId }).from(schema.blocks);
  for (const bl of blocked) pairs.add(pairKey(bl.a, bl.b));
  const open = new Set<string>();
  const lastClosed = new Map<string, Date>();
  for (const m of allMatches) {
    if (OPEN_MATCH_STATUSES.includes(m.status)) {
      open.add(m.a);
      open.add(m.b);
    } else if (m.status === "declined" || m.status === "expired" || m.status === "cancelled") {
      for (const id of [m.a, m.b]) {
        const prev = lastClosed.get(id);
        if (!prev || prev < m.updatedAt) lastClosed.set(id, m.updatedAt);
      }
    }
  }

  const pool: PoolEntry[] = rows
    .filter((r) => r.profile.dateOfBirth)
    .map((r) => ({
      profile: r.profile,
      userId: r.profile.userId,
      prefs: r.prefs,
      tribe: r.tribe ? { id: r.tribe.id, name: r.tribe.name, enforceClanExogamy: r.tribe.enforceClanExogamy } : null,
      clanName: r.clan ?? r.profile.clanOther ?? null,
      age: ageFrom(r.profile.dateOfBirth!),
      credits: creditMap.get(r.profile.userId) ?? 0,
      hasOpen: open.has(r.profile.id),
      lastClosedAt: lastClosed.get(r.profile.id) ?? null,
    }));
  return { pool, pairs };
}

/** Ranked candidates for one member (used by the admin match builder). Hard rules always apply. */
export async function candidatesFor(profileId: string) {
  const { pool, pairs } = await loadPool();
  const me = pool.find((p) => p.profile.id === profileId);
  if (!me) return { me: null, candidates: [], excluded: 0 };
  let excluded = 0;
  const candidates = [];
  for (const other of pool) {
    if (other.profile.id === me.profile.id) continue;
    if (pairs.has(pairKey(me.profile.id, other.profile.id)) || hardRuleViolation(me, other)) {
      excluded++;
      continue;
    }
    candidates.push({ m: other, ...scorePair(me, other) });
  }
  candidates.sort((x, y) => y.score - x.score);
  return { me, candidates, excluded };
}

// ---------- Automated run ----------

export async function runMatching(trigger: "cron" | "manual", startedBy: string | null = null) {
  const { mode: settingMode, config } = await getMatchmakingSetting();
  if (settingMode === "off" && trigger === "cron") return null;
  const mode: AutomationMode = settingMode === "off" ? "suggest" : settingMode; // a manual run in Off mode only suggests
  const useAi = config.useAi && isAiConfigured();

  const d = await db();
  const [run] = await d.insert(schema.matchRuns).values({ trigger, mode, aiUsed: useAi, startedBy }).returning();
  const errors: string[] = [];
  const { pool, pairs } = await loadPool();
  const cooloffMs = config.cooloffDays * 86_400_000;
  const now = Date.now();

  const eligible = pool
    .filter((p) => !p.hasOpen)
    .filter((p) => !config.requireBothPaid || p.credits > 0)
    .filter((p) => !p.lastClosedAt || now - p.lastClosedAt.getTime() >= cooloffMs)
    // Longest-waiting first, so nobody is left behind.
    .sort((x, y) => (x.lastClosedAt ?? x.profile.reviewedAt ?? x.profile.createdAt).getTime() - (y.lastClosedAt ?? y.profile.reviewedAt ?? y.profile.createdAt).getTime());

  const taken = new Set<string>();
  const created: Match[] = [];

  for (const a of eligible) {
    if (taken.has(a.profile.id)) continue;
    const scored = eligible
      .filter((b) => b.profile.id !== a.profile.id && !taken.has(b.profile.id) && !pairs.has(pairKey(a.profile.id, b.profile.id)))
      .filter((b) => !hardRuleViolation(a, b))
      .map((b) => ({ m: b as PoolMember & PoolEntry, ...scorePair(a, b) }))
      .filter((c) => c.score >= config.minScore)
      .sort((x, y) => y.score - x.score)
      .slice(0, 5);
    if (!scored.length) continue;

    let pick = scored[0];
    let whyMatched = whyMatchedFromReasons(pick.reasons);
    let teamNote: string | null = null;
    if (useAi && scored.length > 1) {
      try {
        const ai = await aiPickBest(a, scored);
        pick = scored[ai.index];
        whyMatched = ai.whyMatched;
        teamNote = `AI: ${ai.reasonForTeam}`;
      } catch (e) {
        errors.push(`AI for ${a.profile.id.slice(0, 8)}: ${e instanceof Error ? e.message : String(e)}`);
        whyMatched = whyMatchedFromReasons(pick.reasons);
      }
    }

    const b = pick.m;
    const [m] = await d
      .insert(schema.matches)
      .values({
        profileAId: a.profile.id,
        profileBId: b.profile.id,
        pairKey: pairKey(a.profile.id, b.profile.id),
        source: "auto",
        status: "suggested",
        score: pick.score,
        scoreReasons: pick.reasons,
        whyMatched,
        adminNote: teamNote,
        matchRunId: run.id,
      })
      .onConflictDoNothing()
      .returning();
    if (!m) continue;
    taken.add(a.profile.id);
    taken.add(b.profile.id);
    pairs.add(m.pairKey);
    created.push(m);
  }

  let sent = 0;
  if (mode === "auto") {
    for (const m of created) {
      await sendProposal(m.id, null);
      sent++;
    }
  }

  await d
    .update(schema.matchRuns)
    .set({ finishedAt: new Date(), membersConsidered: eligible.length, suggestionsCreated: created.length, sentToMembers: sent, errors })
    .where(eq(schema.matchRuns.id, run.id));

  if (created.length) {
    await notifyAdmins(mode === "auto" ? "admin_match_digest" : "admin_match_suggestions", {
      title: mode === "auto" ? `${sent} new introductions sent` : `${created.length} new match suggestions to approve`,
      body:
        mode === "auto"
          ? `Today's matching run sent ${sent} "Would you like to meet?" messages (${eligible.length} members were waiting).`
          : `Today's matching run prepared ${created.length} suggestions from ${eligible.length} waiting members. Approve them to send.`,
      link: "/admin/matches",
    });
  }
  return { runId: run.id, considered: eligible.length, created: created.length, sent, errors };
}

// ---------- Proposal lifecycle ----------

async function profilesOf(m: Match) {
  const d = await db();
  const rows = await d.select().from(schema.profiles).where(inArray(schema.profiles.id, [m.profileAId, m.profileBId]));
  const a = rows.find((r) => r.id === m.profileAId)!;
  const b = rows.find((r) => r.id === m.profileBId)!;
  return { a, b };
}

/** Sends "Would you like to meet?" to both people. */
export async function sendProposal(matchId: string, approvedBy: string | null) {
  const d = await db();
  const { config } = await getMatchmakingSetting();
  const now = new Date();
  const [m] = await d
    .update(schema.matches)
    .set({ status: "awaiting_response", sentAt: now, respondBy: new Date(now.getTime() + config.respondDays * 86_400_000), approvedBy })
    .where(and(eq(schema.matches.id, matchId), eq(schema.matches.status, "suggested")))
    .returning();
  if (!m) return false;
  const { a, b } = await profilesOf(m);
  for (const [me, other] of [
    [a, b],
    [b, a],
  ] as const) {
    await notify(me.userId, "match_proposed", {
      title: "We found someone for you 💛",
      body: `Meet ${other.firstName}. ${m.whyMatched ?? ""} Would you like to meet? Please answer within ${config.respondDays} days.`,
      link: `/dashboard/matches/${m.id}`,
    });
  }
  await audit(approvedBy, "match.sent", { type: "match", id: m.id });
  return true;
}

/** Admin creates an introduction by hand. Hard rules still apply. */
export async function createManualMatch(aId: string, bId: string, adminId: string, adminNote: string | null, whyMatched: string | null) {
  const { pool, pairs } = await loadPool();
  const { config } = await getMatchmakingSetting();
  const a = pool.find((p) => p.profile.id === aId);
  const b = pool.find((p) => p.profile.id === bId);
  if (!a || !b) return { ok: false as const, error: "Both members must be approved and active." };
  if (pairs.has(pairKey(aId, bId))) return { ok: false as const, error: "These two have already been introduced, or one has blocked the other." };
  if (a.hasOpen || b.hasOpen) return { ok: false as const, error: "One of them already has an open introduction." };
  const rule = hardRuleViolation(a, b);
  if (rule) return { ok: false as const, error: `Not allowed: ${rule}.` };
  if (config.requireBothPaid && (a.credits <= 0 || b.credits <= 0)) return { ok: false as const, error: "Both members need dates left in an active package." };

  const { score, reasons } = scorePair(a, b);
  const d = await db();
  const [m] = await d
    .insert(schema.matches)
    .values({
      profileAId: aId,
      profileBId: bId,
      pairKey: pairKey(aId, bId),
      source: "manual",
      status: "suggested",
      score,
      scoreReasons: reasons,
      whyMatched: whyMatched?.trim() || whyMatchedFromReasons(reasons),
      adminNote,
      createdBy: adminId,
    })
    .returning();
  await sendProposal(m.id, adminId);
  return { ok: true as const, matchId: m.id };
}

export async function rejectSuggestion(matchId: string, adminId: string, reason: string | null) {
  const d = await db();
  const [m] = await d
    .update(schema.matches)
    .set({ status: "cancelled", closedReason: reason ?? "Suggestion rejected by admin" })
    .where(and(eq(schema.matches.id, matchId), eq(schema.matches.status, "suggested")))
    .returning();
  if (m) await audit(adminId, "match.suggestion_rejected", { type: "match", id: matchId }, { reason });
  return !!m;
}

/** Uses one date from the member's soonest-expiring active package. Returns the membership id or null. */
async function chargeOneCredit(tx: Parameters<Parameters<Db["transaction"]>[0]>[0], userId: string) {
  const [mem] = await tx
    .select()
    .from(schema.memberships)
    .where(
      and(
        eq(schema.memberships.userId, userId),
        eq(schema.memberships.status, "active"),
        gt(schema.memberships.expiresAt, new Date()),
        lt(schema.memberships.creditsUsed, schema.memberships.creditsTotal),
      ),
    )
    .orderBy(asc(schema.memberships.expiresAt))
    .limit(1);
  if (!mem) return null;
  const [updated] = await tx
    .update(schema.memberships)
    .set({ creditsUsed: sql`${schema.memberships.creditsUsed} + 1` })
    .where(and(eq(schema.memberships.id, mem.id), lt(schema.memberships.creditsUsed, schema.memberships.creditsTotal)))
    .returning();
  return updated?.id ?? null;
}

export async function respondToMatch(matchId: string, userId: string, answer: "yes" | "no") {
  const d = await db();
  const [m] = await d.select().from(schema.matches).where(eq(schema.matches.id, matchId));
  if (!m || m.status !== "awaiting_response") return { ok: false as const, error: "This introduction is no longer open." };
  const { a, b } = await profilesOf(m);
  const side = a.userId === userId ? "a" : b.userId === userId ? "b" : null;
  if (!side) return { ok: false as const, error: "Not found" };
  if (m.respondBy && m.respondBy < new Date()) return { ok: false as const, error: "The time to answer has passed." };

  const col = side === "a" ? { response: schema.matches.aResponse, set: { aResponse: answer, aRespondedAt: new Date() } } : { response: schema.matches.bResponse, set: { bResponse: answer, bRespondedAt: new Date() } };
  const [updated] = await d
    .update(schema.matches)
    .set(col.set)
    .where(and(eq(schema.matches.id, matchId), eq(schema.matches.status, "awaiting_response"), eq(col.response, "pending")))
    .returning();
  if (!updated) return { ok: false as const, error: "You have already answered." };
  await audit(userId, `match.answer_${answer}`, { type: "match", id: matchId });

  const other = side === "a" ? b : a;

  if (answer === "no") {
    const [closed] = await d
      .update(schema.matches)
      .set({ status: "declined", closedReason: `${side.toUpperCase()} said no` })
      .where(and(eq(schema.matches.id, matchId), eq(schema.matches.status, "awaiting_response")))
      .returning();
    if (closed) {
      // The other person never learns who declined or why.
      await notify(other.userId, "match_closed", {
        title: "This introduction didn’t work out",
        body: "Not every introduction is the right one. Don’t worry — no date was used, and our team is already looking for your next match.",
        link: "/dashboard/matches",
      });
    }
    return { ok: true as const, status: "declined" as const };
  }

  if (updated.aResponse === "yes" && updated.bResponse === "yes") {
    const result = await d.transaction(async (tx) => {
      const [locked] = await tx
        .update(schema.matches)
        .set({ status: "both_yes" })
        .where(and(eq(schema.matches.id, matchId), eq(schema.matches.status, "awaiting_response")))
        .returning();
      if (!locked) return null;
      const aMem = await chargeOneCredit(tx, a.userId);
      const bMem = await chargeOneCredit(tx, b.userId);
      if (!aMem || !bMem) {
        tx.rollback(); // never charge one side only
      }
      await tx.update(schema.matches).set({ creditsCharged: true, aMembershipId: aMem, bMembershipId: bMem }).where(eq(schema.matches.id, matchId));
      return { charged: true };
    }).catch(async (e) => {
      // Rolled back (someone ran out of dates): still a mutual Yes, but the team must sort out credits.
      if (!(e instanceof Error) || !/rollback/i.test(e.message)) throw e;
      await d.update(schema.matches).set({ status: "both_yes", creditsCharged: false }).where(and(eq(schema.matches.id, matchId), eq(schema.matches.status, "awaiting_response")));
      await notifyAdmins("admin_match_problem", {
        title: "Mutual Yes, but dates could not be used",
        body: `${a.firstName} & ${b.firstName} both said Yes, but one of them has no dates left. Please check before arranging the meeting.`,
        link: `/admin/matches/${matchId}`,
      });
      return { charged: false };
    });
    if (!result) return { ok: true as const, status: "both_yes" as const };

    for (const [x, y] of [
      [a, b],
      [b, a],
    ] as const) {
      await notify(x.userId, "match_both_yes", {
        title: `It’s a match — you and ${y.firstName} both said Yes! 🎉`,
        body: "Our team will get in touch shortly to arrange your first meeting. One date has been used from your package.",
        link: `/dashboard/matches/${matchId}`,
      });
    }
    await notifyAdmins("admin_both_yes", {
      title: `Both said Yes: ${a.firstName} & ${b.firstName}`,
      body: "Please arrange their first meeting.",
      link: `/admin/matches/${matchId}`,
    });
    return { ok: true as const, status: "both_yes" as const };
  }

  return { ok: true as const, status: "waiting" as const };
}

/** Admin closes an introduction (undo). Optionally gives the used dates back. */
export async function cancelMatch(matchId: string, adminId: string, reason: string, returnCredits: boolean) {
  const d = await db();
  const [m] = await d.select().from(schema.matches).where(eq(schema.matches.id, matchId));
  if (!m || !OPEN_MATCH_STATUSES.includes(m.status)) return false;

  await d.transaction(async (tx) => {
    await tx.update(schema.matches).set({ status: "cancelled", closedReason: reason }).where(eq(schema.matches.id, matchId));
    await tx.update(schema.meetings).set({ status: "cancelled" }).where(eq(schema.meetings.matchId, matchId));
    if (returnCredits && m.creditsCharged) {
      for (const memId of [m.aMembershipId, m.bMembershipId]) {
        if (!memId) continue;
        await tx
          .update(schema.memberships)
          .set({ creditsUsed: sql`greatest(${schema.memberships.creditsUsed} - 1, 0)` })
          .where(eq(schema.memberships.id, memId));
      }
      await tx.update(schema.matches).set({ creditsCharged: false }).where(eq(schema.matches.id, matchId));
    }
  });
  await audit(adminId, "match.cancelled", { type: "match", id: matchId }, { reason, returnCredits });

  if (m.sentAt) {
    const { a, b } = await profilesOf(m);
    for (const p of [a, b]) {
      await notify(p.userId, "match_closed", {
        title: "An introduction has been closed",
        body: `Our team has closed this introduction.${returnCredits && m.creditsCharged ? " The date used has been returned to your package." : ""} We’ll be in touch with your next match.`,
        link: "/dashboard/matches",
      });
    }
  }
  return true;
}

export async function scheduleMeeting(
  matchId: string,
  adminId: string,
  input: { scheduledAt: Date; mode: "in_person" | "phone" | "video"; venue: string | null; notes: string | null; shareContacts: boolean },
) {
  const d = await db();
  const [m] = await d.select().from(schema.matches).where(eq(schema.matches.id, matchId));
  if (!m || (m.status !== "both_yes" && m.status !== "date_scheduled")) return false;
  const rescheduling = m.status === "date_scheduled";

  await d
    .insert(schema.meetings)
    .values({ matchId, ...input, createdBy: adminId })
    .onConflictDoUpdate({
      target: schema.meetings.matchId,
      set: { scheduledAt: input.scheduledAt, mode: input.mode, venue: input.venue, notes: input.notes, status: "scheduled", reminderSentAt: null, feedbackRequestedAt: null },
    });
  await d
    .update(schema.matches)
    .set({ status: "date_scheduled", contactsShared: m.contactsShared || input.shareContacts })
    .where(eq(schema.matches.id, matchId));
  await audit(adminId, rescheduling ? "meeting.rescheduled" : "meeting.scheduled", { type: "match", id: matchId });

  const when = input.scheduledAt.toLocaleString("en-IN", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Kolkata" });
  const how = input.mode === "in_person" ? `at ${input.venue ?? "the venue we share with you"}` : input.mode === "phone" ? "by phone" : "by video call";
  const { a, b } = await profilesOf(m);
  for (const [x, y] of [
    [a, b],
    [b, a],
  ] as const) {
    await notify(x.userId, "meeting_scheduled", {
      title: rescheduling ? `Your meeting with ${y.firstName} has changed` : `Your meeting with ${y.firstName} is set`,
      body: `${when}, ${how}.${input.notes ? ` ${input.notes}` : ""}`,
      link: `/dashboard/matches/${matchId}`,
    });
  }
  return true;
}

export async function submitFeedback(
  matchId: string,
  userId: string,
  input: { outcome: (typeof schema.feedback.$inferInsert)["outcome"]; rating: number | null; comment: string | null },
) {
  const d = await db();
  const [row] = await d
    .select({ match: schema.matches, meeting: schema.meetings })
    .from(schema.matches)
    .innerJoin(schema.meetings, eq(schema.meetings.matchId, schema.matches.id))
    .where(eq(schema.matches.id, matchId));
  if (!row || row.meeting.status !== "completed") return { ok: false as const, error: "Feedback opens after your meeting." };
  const { a, b } = await profilesOf(row.match);
  const me = a.userId === userId ? a : b.userId === userId ? b : null;
  if (!me) return { ok: false as const, error: "Not found" };

  const [fb] = await d
    .insert(schema.feedback)
    .values({ meetingId: row.meeting.id, fromProfileId: me.id, ...input })
    .onConflictDoNothing()
    .returning();
  if (!fb) return { ok: false as const, error: "You have already shared feedback. Thank you!" };

  const all = await d.select().from(schema.feedback).where(eq(schema.feedback.meetingId, row.meeting.id));
  const both = all.length === 2 && all.every((f) => f.outcome === "want_to_meet_again");
  await notifyAdmins(both ? "admin_both_yes" : "admin_feedback", {
    title: both ? `${a.firstName} & ${b.firstName} both want to meet again 💛` : `Feedback from ${me.firstName}`,
    body: both ? "Great news — consider following up with both families." : `Outcome: ${input.outcome.replaceAll("_", " ")}.`,
    link: `/admin/matches/${matchId}`,
  });
  return { ok: true as const };
}

// ---------- Hourly lifecycle (reminders, expiry, feedback requests) ----------

export async function lifecycleTick() {
  const d = await db();
  const { config } = await getMatchmakingSetting();
  const now = new Date();
  const out = { reminded: 0, expired: 0, meetingReminders: 0, feedbackRequests: 0 };

  // 1. One reminder for unanswered introductions
  const remindBefore = new Date(now.getTime() - config.reminderAfterHours * 3_600_000);
  const toRemind = await d
    .select()
    .from(schema.matches)
    .where(and(eq(schema.matches.status, "awaiting_response"), isNull(schema.matches.reminderSentAt), lt(schema.matches.sentAt, remindBefore), gt(schema.matches.respondBy, now)));
  for (const m of toRemind) {
    const { a, b } = await profilesOf(m);
    for (const [p, resp, other] of [
      [a, m.aResponse, b],
      [b, m.bResponse, a],
    ] as const) {
      if (resp !== "pending") continue;
      await notify(p.userId, "match_reminder", {
        title: `Reminder: would you like to meet ${other.firstName}?`,
        body: "Please answer Yes or No soon — the introduction closes if there’s no answer.",
        link: `/dashboard/matches/${m.id}`,
      });
    }
    await d.update(schema.matches).set({ reminderSentAt: now }).where(eq(schema.matches.id, m.id));
    out.reminded++;
  }

  // 2. Expire unanswered introductions
  const expired = await d
    .update(schema.matches)
    .set({ status: "expired", closedReason: "No answer in time" })
    .where(and(eq(schema.matches.status, "awaiting_response"), lt(schema.matches.respondBy, now)))
    .returning();
  for (const m of expired) {
    const { a, b } = await profilesOf(m);
    for (const [p, resp] of [
      [a, m.aResponse],
      [b, m.bResponse],
    ] as const) {
      await notify(p.userId, "match_closed", {
        title: resp === "pending" ? "An introduction has closed" : "This introduction didn’t work out",
        body:
          resp === "pending"
            ? "We didn’t hear back in time, so this introduction has closed. No date was used."
            : "Not every introduction is the right one. No date was used, and we’re looking for your next match.",
        link: "/dashboard/matches",
      });
    }
    out.expired++;
  }

  // 3. Meeting reminders (within the next 24 hours)
  const soon = await d
    .select({ meeting: schema.meetings, match: schema.matches })
    .from(schema.meetings)
    .innerJoin(schema.matches, eq(schema.meetings.matchId, schema.matches.id))
    .where(
      and(
        eq(schema.meetings.status, "scheduled"),
        isNull(schema.meetings.reminderSentAt),
        gt(schema.meetings.scheduledAt, now),
        lt(schema.meetings.scheduledAt, new Date(now.getTime() + 24 * 3_600_000)),
      ),
    );
  for (const { meeting, match } of soon) {
    const { a, b } = await profilesOf(match);
    const when = meeting.scheduledAt.toLocaleString("en-IN", { weekday: "long", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
    for (const [x, y] of [
      [a, b],
      [b, a],
    ] as const) {
      await notify(x.userId, "meeting_reminder", {
        title: `Your meeting with ${y.firstName} is ${when}`,
        body: "Meet somewhere public, tell a friend or family member where you’ll be, and enjoy getting to know each other.",
        link: `/dashboard/matches/${match.id}`,
      });
    }
    await d.update(schema.meetings).set({ reminderSentAt: now }).where(eq(schema.meetings.id, meeting.id));
    out.meetingReminders++;
  }

  // 4. Three hours after a meeting: mark completed and ask both for feedback
  const past = await d
    .select({ meeting: schema.meetings, match: schema.matches })
    .from(schema.meetings)
    .innerJoin(schema.matches, eq(schema.meetings.matchId, schema.matches.id))
    .where(and(eq(schema.meetings.status, "scheduled"), isNull(schema.meetings.feedbackRequestedAt), lt(schema.meetings.scheduledAt, new Date(now.getTime() - 3 * 3_600_000))));
  for (const { match } of past) {
    if (await completeMeeting(match.id, null)) out.feedbackRequests++;
  }
  return out;
}

/** Marks the meeting as held and asks both members for feedback (hourly job, or an admin after the date). */
export async function completeMeeting(matchId: string, adminId: string | null) {
  const d = await db();
  const [meeting] = await d
    .update(schema.meetings)
    .set({ status: "completed", feedbackRequestedAt: new Date() })
    .where(and(eq(schema.meetings.matchId, matchId), eq(schema.meetings.status, "scheduled")))
    .returning();
  if (!meeting) return false;
  const [match] = await d
    .update(schema.matches)
    .set({ status: "completed" })
    .where(and(eq(schema.matches.id, matchId), eq(schema.matches.status, "date_scheduled")))
    .returning();
  if (!match) return false;
  if (adminId) await audit(adminId, "meeting.completed", { type: "match", id: matchId });
  const { a, b } = await profilesOf(match);
  for (const [x, y] of [
    [a, b],
    [b, a],
  ] as const) {
    await notify(x.userId, "feedback_request", {
      title: `How did it go with ${y.firstName}?`,
      body: "Tell us in one tap — it stays private with our team and helps us find your next match.",
      link: `/dashboard/matches/${match.id}`,
    });
  }
  return true;
}

/** Profile ids that are the other side of an introduction shown to this profile (for photo access). */
export async function canSeePrimaryPhoto(viewerUserId: string, ownerProfileId: string) {
  const d = await db();
  const [viewer] = await d.select({ id: schema.profiles.id }).from(schema.profiles).where(eq(schema.profiles.userId, viewerUserId));
  if (!viewer) return false;
  const [m] = await d
    .select({ id: schema.matches.id })
    .from(schema.matches)
    .where(
      and(
        eq(schema.matches.pairKey, pairKey(viewer.id, ownerProfileId)),
        inArray(schema.matches.status, ["awaiting_response", "both_yes", "date_scheduled", "completed"]),
      ),
    );
  return !!m;
}

