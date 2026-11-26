import "server-only";
import { and, desc, eq, inArray, or } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Match, Meeting } from "@/db/schema";
import { ageFrom } from "../validation";

/** The ONLY data about another member that a member ever sees (PRD §3 step 6). */
export type IntroCard = {
  firstName: string;
  age: number | null;
  community: string | null;
  occupation: string | null;
  about: string | null;
  photoId: string | null;
  idVerified: boolean;
  phone: string | null; // only after both said Yes and the team released contacts
};

export type MemberMatchView = {
  match: Pick<Match, "id" | "status" | "whyMatched" | "respondBy" | "sentAt" | "contactsShared">;
  myAnswer: "pending" | "yes" | "no";
  other: IntroCard;
  meeting: Pick<Meeting, "scheduledAt" | "mode" | "venue" | "notes" | "status"> | null;
  feedbackGiven: boolean;
};

const VISIBLE = ["awaiting_response", "both_yes", "date_scheduled", "completed", "declined", "expired", "cancelled"] as const;
const CONTACT_STATUSES = ["both_yes", "date_scheduled", "completed"];

export async function matchesForUser(userId: string, matchId?: string): Promise<MemberMatchView[]> {
  const d = await db();
  const [me] = await d.select({ id: schema.profiles.id }).from(schema.profiles).where(eq(schema.profiles.userId, userId));
  if (!me) return [];
  const rows = await d
    .select()
    .from(schema.matches)
    .where(
      and(
        or(eq(schema.matches.profileAId, me.id), eq(schema.matches.profileBId, me.id)),
        inArray(schema.matches.status, [...VISIBLE]),
        matchId ? eq(schema.matches.id, matchId) : undefined,
      ),
    )
    .orderBy(desc(schema.matches.sentAt))
    .limit(50);
  // "Closed" introductions are only listed if they were actually sent to the member.
  const sent = rows.filter((m) => m.sentAt);
  if (!sent.length) return [];

  const otherIds = sent.map((m) => (m.profileAId === me.id ? m.profileBId : m.profileAId));
  const others = await d
    .select({
      id: schema.profiles.id,
      firstName: schema.profiles.firstName,
      dateOfBirth: schema.profiles.dateOfBirth,
      occupation: schema.profiles.occupation,
      aboutMe: schema.profiles.aboutMe,
      idVerifiedAt: schema.profiles.idVerifiedAt,
      tribe: schema.tribes.name,
      phone: schema.users.phone,
    })
    .from(schema.profiles)
    .innerJoin(schema.users, eq(schema.profiles.userId, schema.users.id))
    .leftJoin(schema.tribes, eq(schema.profiles.tribeId, schema.tribes.id))
    .where(inArray(schema.profiles.id, otherIds));
  const photos = await d
    .select({ id: schema.photos.id, profileId: schema.photos.profileId })
    .from(schema.photos)
    .where(and(inArray(schema.photos.profileId, otherIds), eq(schema.photos.isPrimary, true)));
  const meetings = await d.select().from(schema.meetings).where(inArray(schema.meetings.matchId, sent.map((m) => m.id)));
  const fbs = meetings.length
    ? await d
        .select({ meetingId: schema.feedback.meetingId })
        .from(schema.feedback)
        .where(and(eq(schema.feedback.fromProfileId, me.id), inArray(schema.feedback.meetingId, meetings.map((m) => m.id))))
    : [];

  return sent.map((m) => {
    const isA = m.profileAId === me.id;
    const otherId = isA ? m.profileBId : m.profileAId;
    const o = others.find((x) => x.id === otherId)!;
    const meeting = meetings.find((x) => x.matchId === m.id) ?? null;
    const about = o.aboutMe ? (o.aboutMe.length > 300 ? `${o.aboutMe.slice(0, 297)}…` : o.aboutMe) : null;
    return {
      match: { id: m.id, status: m.status, whyMatched: m.whyMatched, respondBy: m.respondBy, sentAt: m.sentAt, contactsShared: m.contactsShared },
      myAnswer: isA ? m.aResponse : m.bResponse,
      other: {
        firstName: o.firstName ?? "Member",
        age: o.dateOfBirth ? ageFrom(o.dateOfBirth) : null,
        community: o.tribe,
        occupation: o.occupation,
        about,
        photoId: photos.find((p) => p.profileId === otherId)?.id ?? null,
        idVerified: !!o.idVerifiedAt,
        phone: m.contactsShared && CONTACT_STATUSES.includes(m.status) ? o.phone : null,
      },
      meeting: meeting && meeting.status !== "cancelled" ? meeting : null,
      feedbackGiven: !!meeting && fbs.some((f) => f.meetingId === meeting.id),
    };
  });
}
