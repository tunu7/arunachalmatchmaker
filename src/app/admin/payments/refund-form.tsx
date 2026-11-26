"use client";

import { useActionState, useState } from "react";
import { markRefundedAction } from "../billing-actions";

export function RefundForm({ orderId }: { orderId: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(markRefundedAction.bind(null, orderId), {});

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="text-xs text-red-700 underline">
        Mark refunded
      </button>
    );
  }
  return (
    <form action={action} className="flex min-w-64 flex-col gap-1">
      <p className="text-xs text-stone-600">First refund in the Razorpay dashboard, then record it here. This cancels the member’s remaining dates.</p>
      <input name="note" placeholder="Razorpay refund id + reason" className="input !py-1.5 text-xs" />
      {state.errors?.note && <span className="text-xs text-red-600">{state.errors.note}</span>}
      {state.message && <span className="text-xs text-red-600">{state.message}</span>}
      <div className="flex gap-2">
        <button className="btn btn-danger !px-2 !py-1 text-xs" disabled={pending}>
          {pending ? "Saving…" : "Confirm refund"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="text-xs underline">
          Cancel
        </button>
      </div>
    </form>
  );
}
