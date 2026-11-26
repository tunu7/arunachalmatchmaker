import { and, eq, gt, inArray, lt } from "drizzle-orm";
import { db, schema } from "@/db";
import { expireMemberships, fulfillOrder } from "@/lib/billing";
import { lifecycleTick } from "@/lib/matching/service";
import { fetchRazorpayOrder, fetchRazorpayOrderPayments, isRazorpayConfigured } from "@/lib/razorpay";

/**
 * Daily on the Hobby plan (vercel.json); switch to hourly ("0 * * * *") on Pro. Safety net for missed webhooks: any recent unpaid order that Razorpay
 * says is paid gets fulfilled. Also expires memberships, and runs introduction reminders/expiry,
 * meeting reminders and feedback requests.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  let reconciled = 0;
  const errors: string[] = [];

  if (isRazorpayConfigured()) {
    const d = await db();
    const now = Date.now();
    const candidates = await d
      .select()
      .from(schema.orders)
      .where(
        and(
          eq(schema.orders.provider, "razorpay"),
          inArray(schema.orders.status, ["created", "failed"]),
          gt(schema.orders.createdAt, new Date(now - 3 * 86_400_000)),
          lt(schema.orders.createdAt, new Date(now - 10 * 60_000)),
        ),
      )
      .limit(100);

    for (const order of candidates) {
      if (!order.razorpayOrderId) continue;
      try {
        const rp = await fetchRazorpayOrder(order.razorpayOrderId);
        if (rp.status !== "paid") continue;
        const payments = await fetchRazorpayOrderPayments(order.razorpayOrderId);
        const captured = payments.find((p) => p.status === "captured");
        if (!captured) continue;
        if (await fulfillOrder(order.id, { paymentId: captured.id, method: captured.method, amountPaise: captured.amount, source: "reconcile" })) {
          reconciled++;
        }
      } catch (e) {
        errors.push(`${order.id}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }

  const expired = await expireMemberships();
  const matches = await lifecycleTick();
  if (errors.length) console.error("[reconcile]", errors);
  return Response.json({ reconciled, expired, matches, errors: errors.length });
}
