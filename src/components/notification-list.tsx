import Link from "next/link";
import type { notifications } from "@/db/schema";
import { cx, formatDate } from "./ui";

export function NotificationList({
  list,
  hasUnread,
  markAllRead,
}: {
  list: (typeof notifications.$inferSelect)[];
  hasUnread: boolean;
  markAllRead: () => Promise<void>;
}) {
  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-5 flex items-center justify-between">
        <h1 className="font-serif text-3xl font-semibold text-brand-900">Notifications</h1>
        {hasUnread && (
          <form action={markAllRead}>
            <button className="btn btn-secondary !py-1.5 text-xs">Mark all as read</button>
          </form>
        )}
      </div>
      {list.length === 0 ? (
        <p className="card text-stone-500">No notifications yet.</p>
      ) : (
        <ul className="space-y-2">
          {list.map((n) => (
            <li key={n.id} className={cx("card !p-4", !n.readAt && "border-l-4 !border-l-brand-600")}>
              <div className="flex items-start justify-between gap-3">
                <div className="font-semibold text-brand-900">{n.title}</div>
                <time className="shrink-0 text-xs text-stone-500">{formatDate(n.createdAt, true)}</time>
              </div>
              <p className="mt-1 text-sm text-stone-700">{n.body}</p>
              {n.link && (
                <Link href={n.link} className="mt-2 inline-block text-sm font-semibold text-brand-700 underline">
                  Open
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
