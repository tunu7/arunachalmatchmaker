/**
 * Shortcuts for trying the site without real SMS / payments:
 *  - local development (always), or
 *  - a Vercel **preview** (staging) deployment with DEMO_MODE=true.
 * Never on a production deployment — there, login codes go by SMS and payments by Razorpay only.
 */
export function demoShortcutsAllowed() {
  if (process.env.NODE_ENV !== "production") return true;
  return process.env.VERCEL_ENV === "preview" && process.env.DEMO_MODE === "true";
}

export const isStagingDemo = () => process.env.NODE_ENV === "production" && demoShortcutsAllowed();
