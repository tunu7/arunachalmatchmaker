import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { verifyWebhookSignature, type RazorpayPayment } from "@/lib/razorpay";
import { fulfillOrder, markOrderFailed } from "@/lib/billing";

/**
 * Razorpay webhook — the source of truth for payments.
 * Subscribe in Razorpay Dashboard → Webhooks to: payment.captured, payment.failed, order.paid
 * URL: https://<your-domain>/api/razorpay/webhook   Secret: RAZORPAY_WEBHOOK_SECRET
 */
export async function POST(req: Request) {
  const raw = await req.text(); // must be the raw body for the signature check
  if (!verifyWebhookSignature(raw, req.headers.get("x-razorpay-signature"))) {
    return new Response("Invalid signature", { status: 400 });
  }

  let body: { event?: string; payload?: { payment?: { entity?: RazorpayPayment } } };
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }
  const event = body.event ?? "unknown";
  const eventId = req.headers.get("x-razorpay-event-id") ?? createHash("sha256").update(raw).digest("hex");

  const d = await db();
  const [inserted] = await d
    .insert(schema.paymentEvents)
    .values({ eventId, event, payload: body as Record<string, unknown> })
    .onConflictDoNothing()
    .returning();
  if (!inserted) {
    const [existing] = await d.select().from(schema.paymentEvents).where(eq(schema.paymentEvents.eventId, eventId));
    if (existing?.processedAt) return Response.json({ ok: true, duplicate: true });
  }

  try {
    const payment = body.payload?.payment?.entity;
    if (payment?.order_id) {
      const [order] = await d.select().from(schema.orders).where(eq(schema.orders.razorpayOrderId, payment.order_id));
      if (order) {
        if (event === "payment.captured" || event === "order.paid") {
          await fulfillOrder(order.id, { paymentId: payment.id, method: payment.method, amountPaise: payment.amount, source: "webhook" });
        } else if (event === "payment.failed") {
          await markOrderFailed(order.id, payment.error_description ?? null);
        }
      }
    }
    await d.update(schema.paymentEvents).set({ processedAt: new Date(), error: null }).where(eq(schema.paymentEvents.eventId, eventId));
    return Response.json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[razorpay-webhook]", msg);
    await d.update(schema.paymentEvents).set({ error: msg.slice(0, 500) }).where(eq(schema.paymentEvents.eventId, eventId));
    return new Response("Processing failed", { status: 500 }); // Razorpay will retry
  }
}
