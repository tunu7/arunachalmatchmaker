import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser, isAdminRole } from "@/lib/auth";
import { getPrivate } from "@/lib/storage";
import { canSeePrimaryPhoto } from "@/lib/matching/service";

/**
 * Serves a private photo to: the member who owns it, or an admin.
 * A member who has been introduced to this person may see only their primary photo.
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/photos/[id]">) {
  const { id } = await ctx.params;
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });

  const d = await db();
  const [row] = await d
    .select({ photo: schema.photos, ownerId: schema.profiles.userId })
    .from(schema.photos)
    .innerJoin(schema.profiles, eq(schema.photos.profileId, schema.profiles.id))
    .where(eq(schema.photos.id, id));
  if (!row) return new Response("Not found", { status: 404 });

  const allowed =
    row.ownerId === user.id ||
    isAdminRole(user.role) ||
    (row.photo.isPrimary && row.photo.status !== "rejected" && (await canSeePrimaryPhoto(user.id, row.photo.profileId)));
  if (!allowed) return new Response("Not found", { status: 404 });

  const data = await getPrivate(row.photo.blobPath);
  if (!data) return new Response("Not found", { status: 404 });

  return new Response(Buffer.isBuffer(data) ? new Uint8Array(data) : data, {
    headers: {
      "Content-Type": row.photo.contentType,
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
