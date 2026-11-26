import "server-only";

/** AI goes through Vercel AI Gateway (AI_GATEWAY_API_KEY locally, OIDC token on Vercel). */
export const AI_MODEL = process.env.AI_MODEL ?? "anthropic/claude-sonnet-5.5";

export const isAiConfigured = () => Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN);

/** Only route to providers with zero-data-retention agreements: member data must not be stored or trained on. */
export const aiProviderOptions = {
  gateway: { zeroDataRetention: true, tags: ["profile-review"] },
};
