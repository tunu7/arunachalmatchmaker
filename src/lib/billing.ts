import "server-only";
import { and, desc, eq, gt, inArray, lt, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Order } from "@/db/schema";
import { notify, notifyAdmins } from "./notify";
import { audit } from "./audit";

// ---------- Business / invoice settings (Admin → Business & invoices) ----------

export type BusinessSettings = {
  legalName: string;
  address: string;
  state: string;
  gstin: string;
  gstEnabled: boolean; // only when the business is GST-registered (docs/OPEN_QUESTIONS.md)
  gstRatePercent: number;
  sacCode: string;
  invoicePrefix: string;
  supportEmail: string;
  grievanceName: string; // DPDP grievance officer, shown on the privacy page
  grievanceEmail: string;
  grievancePhone: string;
};

export const DEFAULT_BUSINESS: BusinessSettings = {
  legalName: "Arunachal Matchmaker",
  address: "",
  state: "Arunachal Pradesh",
  gstin: "",
  gstEnabled: false,
  gstRatePercent: 18,
  sacCode: "",
  invoicePrefix: "AM",
  supportEmail: "",
  grievanceName: "",
  grievanceEmail: "",
  grievancePhone: "",
};

export async function getBusinessSettings(): Promise<BusinessSettings> {
  const d = await db();
  const [row] = await d.select().from(schema.appSettings).where(eq(schema.appSettings.key, "business"));
  return { ...DEFAULT_BUSINESS, ...(row?.value as Partial<BusinessSettings>) };
}

/** Prices include GST. Splits a GST-inclusive amount into taxable value + CGST/SGST (same state) or IGST. */
export function taxBreakdown(amountPaise: number, business: BusinessSettings, buyerState: string | null) {
  if (!business.gstEnabled) return { taxable: amountPaise, lines: [] as { label: string; paise: number }[] };
  const rate = business.gstRatePercent / 100;
  const taxable = Math.round(amountPaise / (1 + rate));
  const tax = amountPaise - taxable;
  const sameState = !!buyerState && buyerState.trim().toLowerCase() === business.state.trim().toLowerCase();
  const lines = sameState
    ? [
        { label: `CGST @ ${business.gstRatePercent / 2}%`, paise: Math.floor(tax / 2) },
        { label: `SGST @ ${business.gstRatePercent / 2}%`, paise: tax - Math.floor(tax / 2) },
      ]
    : [{ label: `IGST @ ${business.gstRatePercent}%`, paise: tax }];
  return { taxable, lines };
}

export function formatINR(paise: number, decimals = false) {
  return (paise / 100).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: decimals ? 2 : 0,
    maximumFractionDigits: decimals ? 2 : 0,
  });
}

/** Indian financial year (April–March), e.g. 2026-27. */
export function financialYear(date = new Date()) {
  const ist = new Date(date.toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
  const y = ist.getFullYear();
  const start = ist.getMonth() >= 3 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

// ---------- Memberships ----------

export async function getCreditSummary(userId: string) {
  const d = await db();
  const active = await d
    .select()
    .from(schema.memberships)
    .where(and(eq(schema.memberships.userId, userId), eq(schema.memberships.status, "active"), gt(schema.memberships.expiresAt, new Date())))
    .orderBy(schema.memberships.expiresAt);
  const remaining = active.reduce((n, m) => n + (m.creditsTotal - m.creditsUsed), 0);
  return { active, remaining, nextExpiry: active[0]?.expiresAt ?? null };
}

// ---------- Fulfilment ----------

type PaymentInfo = { paymentId: string | null; method?: string | null; amountPaise?: number; source: "checkout" | "webhook" | "reconcile" | "dev" };

/**
 * Marks an order paid and grants credits — exactly once, however many times it is called
 * (checkout handler, webhook and reconcile job can all race). Returns true if this call did the work.
 */
export async function fulfillOrder(orderId: string, info: PaymentInfo): Promise<boolean> {
  const d = await db();
  const [order] = await d.select().from(schema.orders).where(eq(schema.orders.id, orderId));
  if (!order || order.status === "paid" || order.status === "refunded") return false;

  if (info.amountPaise != null && info.amountPaise !== order.amountPaise) {
    await d
      .update(schema.orders)
      .set({ failureReason: `Amount mismatch: paid ${info.amountPaise}, expected ${order.amountPaise}` })
      .where(eq(schema.orders.id, order.id));
    await notifyAdmins("admin_payment_problem", {
      title: "Payment amount mismatch",
      body: `Order ${order.id.slice(0, 8)} was paid ${formatINR(info.amountPaise)} but should be ${formatINR(order.amountPaise)}. Credits were not added — please check in Razorpay.`,
      link: "/admin/payments",
    });
    return false;
  }

  const business = await getBusinessSettings();
  const fy = financialYear();
  const now = new Date();
  const billingDetails = await billingDetailsFor(order.userId);

  const done = await d.transaction(async (tx) => {
    // The status condition makes this the single winner if several callers race.
    const [paid] = await tx
      .update(schema.orders)
      .set({
        status: "paid",
        razorpayPaymentId: info.paymentId ?? order.razorpayPaymentId,
        method: info.method ?? order.method,
        paidAt: now,
        failureReason: null,
      })
      .where(and(eq(schema.orders.id, order.id), inArray(schema.orders.status, ["created", "failed"])))
      .returning();
    if (!paid) return null;

    const [counter] = await tx
      .insert(schema.counters)
      .values({ key: `invoice:${fy}`, value: 1 })
      .onConflictDoUpdate({ target: schema.counters.key, set: { value: sql`${schema.counters.value} + 1` } })
      .returning();
    const invoiceNumber = `${business.invoicePrefix}/${fy}/${String(counter.value).padStart(5, "0")}`;
    await tx.update(schema.orders).set({ invoiceNumber, billingDetails }).where(eq(schema.orders.id, order.id));

    const snap = order.packageSnapshot;
    await tx.insert(schema.memberships).values({
      userId: order.userId,
      packageId: order.packageId,
      orderId: order.id,
      creditsTotal: snap.credits,
      startsAt: now,
      expiresAt: new Date(now.getTime() + snap.validityDays * 86_400_000),
    });
    return { invoiceNumber };
  });

  if (!done) return false;

  const snap = order.packageSnapshot;
  await audit(null, "order.paid", { type: "order", id: order.id }, { source: info.source, paymentId: info.paymentId, invoice: done.invoiceNumber });
  await notify(order.userId, "payment_success", {
    title: `Payment received — ${snap.name} package`,
    body: `Thank you! ${formatINR(order.amountPaise)} received. ${snap.credits} curated dates have been added to your account, valid for ${snap.validityDays} days. Our team will start looking for your matches.`,
    link: "/dashboard/billing",
  });
  await notifyAdmins("admin_payment_received", {
    title: `New payment: ${snap.name} (${formatINR(order.amountPaise)})`,
    body: `Invoice ${done.invoiceNumber}.`,
    link: "/admin/payments",
  });
  return true;
}

export async function markOrderFailed(orderId: string, reason: string | null) {
  const d = await db();
  // No member notification: Razorpay shows the failure inside checkout and the member can retry
  // on the same order (a later success moves it from "failed" to "paid").
  await d
    .update(schema.orders)
    .set({ status: "failed", failureReason: reason?.slice(0, 300) ?? "Payment failed" })
    .where(and(eq(schema.orders.id, orderId), eq(schema.orders.status, "created")));
}

/** Records a refund done in the Razorpay dashboard: order → refunded, its membership → cancelled. */
export async function markOrderRefunded(orderId: string, note: string, adminId: string) {
  const d = await db();
  const result = await d.transaction(async (tx) => {
    const [order] = await tx
      .update(schema.orders)
      .set({ status: "refunded", refundedAt: new Date(), refundNote: note, refundedBy: adminId })
      .where(and(eq(schema.orders.id, orderId), eq(schema.orders.status, "paid")))
      .returning();
    if (!order) return null;
    await tx.update(schema.memberships).set({ status: "cancelled" }).where(eq(schema.memberships.orderId, order.id));
    return order;
  });
  if (!result) return false;
  await audit(adminId, "order.refunded", { type: "order", id: orderId }, { note });
  await notify(result.userId, "membership_refunded", {
    title: "Refund processed",
    body: `Your payment of ${formatINR(result.amountPaise)} for the ${result.packageSnapshot.name} package has been refunded. It may take 5–7 working days to reach your account.`,
    link: "/dashboard/billing",
  });
  return true;
}

export async function expireMemberships() {
  const d = await db();
  const expired = await d
    .update(schema.memberships)
    .set({ status: "expired" })
    .where(and(eq(schema.memberships.status, "active"), lt(schema.memberships.expiresAt, new Date())))
    .returning({ id: schema.memberships.id });
  return expired.length;
}

export async function ordersForUser(userId: string): Promise<Order[]> {
  const d = await db();
  return d.select().from(schema.orders).where(eq(schema.orders.userId, userId)).orderBy(desc(schema.orders.createdAt));
}

/** Buyer details as they should appear on the invoice (frozen on the order when paid). */
export async function billingDetailsFor(userId: string) {
  const d = await db();
  const [row] = await d
    .select({ user: schema.users, profile: schema.profiles })
    .from(schema.users)
    .leftJoin(schema.profiles, eq(schema.profiles.userId, schema.users.id))
    .where(eq(schema.users.id, userId));
  return {
    name: [row?.profile?.firstName, row?.profile?.lastName].filter(Boolean).join(" ") || "Member",
    phone: row?.user.phone ?? "",
    email: row?.user.email ?? null,
    state: row?.profile?.currentState ?? null,
  };
}
