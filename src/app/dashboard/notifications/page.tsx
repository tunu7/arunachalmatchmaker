import type { Metadata } from "next";
import { and, desc, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { NotificationList } from "@/components/notification-list";

export const metadata: Metadata = { title: "Notifications" };

async function markAllRead() {
  "use server";
  const user = await requireUser();
  const d = await db();
  await d
    .update(schema.notifications)
    .set({ readAt: new Date() })
    .where(and(eq(schema.notifications.userId, user.id), isNull(schema.notifications.readAt)));
  revalidatePath("/dashboard", "layout");
}

export default async function NotificationsPage() {
  const user = await requireUser();
  const d = await db();
  const list = await d
    .select()
    .from(schema.notifications)
    .where(eq(schema.notifications.userId, user.id))
    .orderBy(desc(schema.notifications.createdAt))
    .limit(100);
  const hasUnread = list.some((n) => !n.readAt);

  return <NotificationList list={list} hasUnread={hasUnread} markAllRead={markAllRead} />;
}
