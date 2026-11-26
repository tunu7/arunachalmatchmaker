import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { displayName } from "@/lib/profiles";
import { ageFrom } from "@/lib/validation";

export type Person = { id: string; name: string; firstName: string; age: number | null; community: string | null; clan: string | null; city: string | null; photoId: string | null };

/** Admin-only summary of the people in a set of matches. */
export async function peopleFor(profileIds: string[]): Promise<Map<string, Person>> {
  const ids = [...new Set(profileIds)];
  if (!ids.length) return new Map();
  const d = await db();
  const rows = await d
    .select({ p: schema.profiles, tribe: schema.tribes.name, clan: schema.clans.name })
    .from(schema.profiles)
    .leftJoin(schema.tribes, eq(schema.profiles.tribeId, schema.tribes.id))
    .leftJoin(schema.clans, eq(schema.profiles.clanId, schema.clans.id))
    .where(inArray(schema.profiles.id, ids));
  const photos = await d
    .select({ id: schema.photos.id, profileId: schema.photos.profileId })
    .from(schema.photos)
    .where(and(inArray(schema.photos.profileId, ids), eq(schema.photos.isPrimary, true)));
  return new Map(
    rows.map(({ p, tribe, clan }) => [
      p.id,
      {
        id: p.id,
        name: displayName(p),
        firstName: p.firstName ?? "Member",
        age: p.dateOfBirth ? ageFrom(p.dateOfBirth) : null,
        community: tribe,
        clan: clan ?? p.clanOther,
        city: p.currentCity,
        photoId: photos.find((x) => x.profileId === p.id)?.id ?? null,
      },
    ]),
  );
}
