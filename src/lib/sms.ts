import "server-only";
import { demoShortcutsAllowed } from "./env";

/**
 * OTP delivery. The SMS/WhatsApp provider (MSG91 / Gupshup / Interakt …) is still to be chosen
 * (docs/OPEN_QUESTIONS.md). Until then:
 *  - development / staging demo: the code is printed in the log and shown on the verify page
 *  - production: login fails loudly instead of silently not sending codes
 */
export async function sendOtp(phone: string, code: string): Promise<{ ok: boolean; devMode: boolean }> {
  const providerConfigured = Boolean(process.env.SMS_PROVIDER_API_KEY);

  if (!providerConfigured) {
    if (!demoShortcutsAllowed()) {
      console.error("[sms] No SMS provider configured — cannot send OTP in production");
      return { ok: false, devMode: false };
    }
    console.log(`\n[sms:dev] OTP for ${phone}: ${code}\n`);
    return { ok: true, devMode: true };
  }

  // TODO(provider): call the chosen provider's OTP / DLT-template API here.
  console.error("[sms] SMS_PROVIDER_API_KEY is set but no provider is wired yet");
  return { ok: false, devMode: false };
}
