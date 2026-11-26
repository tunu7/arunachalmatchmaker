import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser, isAdminRole } from "@/lib/auth";
import { getPrivate } from "@/lib/storage";
import { audit } from "@/lib/audit";

/** ID documents are shown to admins only, and every view is logged. */
export async function GET(_req: Request, ctx: RouteContext<"/api/id-documents/[id]">) {
  const { id } = await ctx.params;
  const user = await getCurrentUser();
  if (!user || !isAdminRole(user.role)) return new Response("Not found", { status: 404 });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const d = await db();
  const [doc] = await d.select().from(schema.idDocuments).where(eq(schema.idDocuments.id, id));
  if (!doc?.blobPath) return new Response("Not found", { status: 404 });
  const data = await getPrivate(doc.blobPath);
  if (!data) return new Response("Not found", { status: 404 });
  await audit(user.id, "id_document.view", { type: "id_document", id }, { profileId: doc.profileId });

  return new Response(Buffer.isBuffer(data) ? new Uint8Array(data) : data, {
    headers: {
      "Content-Type": doc.contentType,
      "Content-Disposition": "inline",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
