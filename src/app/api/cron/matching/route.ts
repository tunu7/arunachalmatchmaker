import { runMatching } from "@/lib/matching/service";

/** Daily at 04:30 UTC (10:00 India time) — see vercel.json. Respects the Off/Suggest/Auto setting. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const res = await runMatching("cron");
  if (res?.errors.length) console.error("[matching]", res.errors);
  return Response.json(res ?? { skipped: "matchmaking is off" });
}
