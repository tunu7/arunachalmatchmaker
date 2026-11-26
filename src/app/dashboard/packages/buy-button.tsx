"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { confirmCheckoutAction, devCompleteOrderAction, startCheckoutAction } from "../billing/actions";
import { cx } from "@/components/ui";

type RazorpayResponse = { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string };
type RazorpayInstance = { open: () => void; on: (event: string, cb: (r: { error?: { description?: string } }) => void) => void };
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

function loadCheckout(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

export function BuyButton({ packageId, label, primary }: { packageId: string; label: string; primary?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [devOrder, setDevOrder] = useState<{ orderId: string; packageName: string } | null>(null);

  const done = (status: "paid" | "processing") => router.push(`/dashboard/billing?${status === "paid" ? "paid=1" : "processing=1"}`);

  async function buy() {
    setBusy(true);
    setError(null);
    const start = await startCheckoutAction(packageId);
    if (!start.ok) {
      setError(start.error);
      setBusy(false);
      return;
    }
    if (start.mode === "dev") {
      setDevOrder({ orderId: start.orderId, packageName: start.packageName });
      setBusy(false);
      return;
    }
    if (!(await loadCheckout()) || !window.Razorpay) {
      setError("Couldn’t load the payment window. Check your internet connection and try again.");
      setBusy(false);
      return;
    }
    const rzp = new window.Razorpay({
      key: start.keyId,
      amount: start.amountPaise,
      currency: "INR",
      name: "Arunachal Matchmaker",
      description: `${start.packageName} package`,
      order_id: start.razorpayOrderId,
      prefill: start.prefill,
      theme: { color: "#7a1f3d" },
      handler: async (response: RazorpayResponse) => {
        const result = await confirmCheckoutAction(start.orderId, response);
        if (result.ok) done(result.status);
        else {
          setError(result.error);
          setBusy(false);
        }
      },
      modal: { ondismiss: () => setBusy(false) },
    });
    rzp.on("payment.failed", (r) => setError(r.error?.description ?? "Payment failed. You can try again."));
    rzp.open();
  }

  async function simulate() {
    if (!devOrder) return;
    setBusy(true);
    const result = await devCompleteOrderAction(devOrder.orderId);
    if (result.ok) done(result.status);
    else {
      setError(result.error);
      setBusy(false);
    }
  }

  return (
    <div className="mt-6">
      {devOrder ? (
        <div className="space-y-2 rounded-xl border border-dashed border-sky-300 bg-sky-50 p-3 text-sm text-sky-900">
          <p>
            <strong>Development mode:</strong> Razorpay keys are not set, so no real payment is taken.
          </p>
          <button onClick={simulate} disabled={busy} className="btn btn-primary w-full">
            {busy ? "Completing…" : "Simulate successful payment"}
          </button>
          <button onClick={() => setDevOrder(null)} className="w-full text-xs underline">
            Cancel
          </button>
        </div>
      ) : (
        <button onClick={buy} disabled={busy} className={cx("btn w-full", primary ? "btn-primary" : "btn-secondary")}>
          {busy ? "Opening payment…" : label}
        </button>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
