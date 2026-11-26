import "server-only";
import { headers } from "next/headers";
import { db, schema } from "@/db";

export async function requestMeta() {
  const h = await headers();
  return {
    ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? null,
    userAgent: h.get("user-agent"),
  };
}

export async function audit(
  actorId: string | null,
  action: string,
  target?: { type: string; id: string },
  meta?: Record<string, unknown>,
) {
  const { ip } = await requestMeta();
  const d = await db();
  await d.insert(schema.auditLog).values({
    actorId,
    action,
    targetType: target?.type,
    targetId: target?.id,
    meta,
    ip,
  });
}
