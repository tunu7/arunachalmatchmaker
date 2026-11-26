"use server";

import { demoShortcutsAllowed } from "@/lib/env";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { getOrCreateProfile } from "@/lib/profiles";
import { fulfillOrder } from "@/lib/billing";
import {
  createRazorpayOrder,
  fetchRazorpayPayment,
  isRazorpayConfigured,
  razorpayKeyId,
  verifyCheckoutSignature,
} from "@/lib/razorpay";

export type CheckoutStart =
  | { ok: false; error: string }
  | {
      ok: true;
      mode: "razorpay";
      orderId: string;
      keyId: string;
      razorpayOrderId: string;
      amountPaise: number;
      packageName: string;
      prefill: { name?: string; email?: string; contact?: string };
    }
  | { ok: true; mode: "dev"; orderId: string; amountPaise: number; packageName: string };

const devPaymentsAllowed = () => demoShortcutsAllowed() && !isRazorpayConfigured();

export async function startCheckoutAction(packageId: string): Promise<CheckoutStart> {
  const user = await requireUser();
  const profile = await getOrCreateProfile(user.id);
  if (profile.reviewStatus !== "approved") {
    return { ok: false, error: "Your profile needs to be approved before you can choose a package." };
  }

  const d = await db();
  const [pkg] = await d.select().from(schema.packages).where(and(eq(schema.packages.id, packageId), eq(schema.packages.isActive, true)));
  if (!pkg || pkg.pricePaise <= 0) return { ok: false, error: "This package isn’t available to buy yet." };

  const provider = isRazorpayConfigured() ? "razorpay" : devPaymentsAllowed() ? "dev" : null;
  if (!provider) return { ok: false, error: "Online payments are not available yet. Please contact us." };

  const [order] = await d
    .insert(schema.orders)
    .values({
      userId: user.id,
      packageId: pkg.id,
      packageSnapshot: { name: pkg.name, credits: pkg.credits, validityDays: pkg.validityDays, features: pkg.features },
      amountPaise: pkg.pricePaise, // price always comes from the database, never from the browser
      provider,
    })
    .returning();

  if (provider === "dev") {
    return { ok: true, mode: "dev", orderId: order.id, amountPaise: order.amountPaise, packageName: pkg.name };
  }

  try {
    // Notes carry only our ids — no personal data goes to the payment provider beyond what checkout collects.
    const rp = await createRazorpayOrder({ amountPaise: order.amountPaise, receipt: order.id, notes: { order_id: order.id, package: pkg.slug } });
    await d.update(schema.orders).set({ razorpayOrderId: rp.id }).where(eq(schema.orders.id, order.id));
    const name = [profile.firstName, profile.lastName].filter(Boolean).join(" ") || undefined;
    return {
      ok: true,
      mode: "razorpay",
      orderId: order.id,
      keyId: razorpayKeyId(),
      razorpayOrderId: rp.id,
      amountPaise: order.amountPaise,
      packageName: pkg.name,
      prefill: { name, email: user.email ?? undefined, contact: user.phone },
    };
  } catch (e) {
    console.error("[checkout]", e);
    await d.update(schema.orders).set({ status: "failed", failureReason: "Could not create payment order" }).where(eq(schema.orders.id, order.id));
    return { ok: false, error: "We couldn’t start the payment. Please try again in a moment." };
  }
}

export type CheckoutResult = { ok: true; status: "paid" | "processing" } | { ok: false; error: string };

/** Called by the checkout handler. The webhook will also confirm; whichever arrives first grants the credits. */
export async function confirmCheckoutAction(
  orderId: string,
  response: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string },
): Promise<CheckoutResult> {
  const user = await requireUser();
  const d = await db();
  const [order] = await d.select().from(schema.orders).where(and(eq(schema.orders.id, orderId), eq(schema.orders.userId, user.id)));
  if (!order?.razorpayOrderId) return { ok: false, error: "Order not found" };

  // Verify against OUR stored Razorpay order id, not the one sent back by the browser.
  if (!verifyCheckoutSignature(order.razorpayOrderId, response.razorpay_payment_id, response.razorpay_signature)) {
    return { ok: false, error: "We couldn’t verify this payment. If money was taken, it will be confirmed automatically or refunded." };
  }

  try {
    const payment = await fetchRazorpayPayment(response.razorpay_payment_id);
    if (payment.order_id !== order.razorpayOrderId) return { ok: false, error: "Payment does not match this order" };
    if (payment.status === "captured") {
      await fulfillOrder(order.id, { paymentId: payment.id, method: payment.method, amountPaise: payment.amount, source: "checkout" });
      revalidatePath("/dashboard", "layout");
      return { ok: true, status: "paid" };
    }
  } catch (e) {
    console.error("[checkout-confirm]", e);
  }
  // Authorized but not yet captured, or the API was slow: the webhook / reconcile job will finish it.
  return { ok: true, status: "processing" };
}

/** Development only (no Razorpay keys): completes an order without real money so the flow can be tested. */
export async function devCompleteOrderAction(orderId: string): Promise<CheckoutResult> {
  if (!devPaymentsAllowed()) return { ok: false, error: "Not available" };
  const user = await requireUser();
  const d = await db();
  const [order] = await d
    .select()
    .from(schema.orders)
    .where(and(eq(schema.orders.id, orderId), eq(schema.orders.userId, user.id), eq(schema.orders.provider, "dev")));
  if (!order) return { ok: false, error: "Order not found" };
  await fulfillOrder(order.id, { paymentId: `dev_${order.id.slice(0, 8)}`, method: "dev", source: "dev" });
  revalidatePath("/dashboard", "layout");
  return { ok: true, status: "paid" };
}
