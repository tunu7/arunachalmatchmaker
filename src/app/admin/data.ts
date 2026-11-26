import "server-only";
import { desc, inArray } from "drizzle-orm";
import { db, schema } from "@/db";

/** Latest automated review per profile, for a list of profile ids. */
export async function latestReviewsFor(profileIds: string[]) {
  const map = new Map<string, typeof schema.automatedReviews.$inferSelect>();
  if (!profileIds.length) return map;
  const d = await db();
  const rows = await d
    .select()
    .from(schema.automatedReviews)
    .where(inArray(schema.automatedReviews.profileId, profileIds))
    .orderBy(desc(schema.automatedReviews.createdAt));
  for (const r of rows) if (!map.has(r.profileId)) map.set(r.profileId, r);
  return map;
}
