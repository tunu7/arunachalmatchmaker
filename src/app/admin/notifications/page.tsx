import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { NotificationList } from "@/components/notification-list";
import { markAdminNotificationsReadAction } from "../actions";

export const metadata: Metadata = { title: "Admin notifications" };

export default async function AdminNotificationsPage() {
  const admin = await requireAdmin();
  const d = await db();
  const list = await d
    .select()
    .from(schema.notifications)
    .where(eq(schema.notifications.userId, admin.id))
    .orderBy(desc(schema.notifications.createdAt))
    .limit(100);
  return <NotificationList list={list} hasUnread={list.some((n) => !n.readAt)} markAllRead={markAdminNotificationsReadAction} />;
}
