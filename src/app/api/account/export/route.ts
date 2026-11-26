import { getCurrentUser } from "@/lib/auth";
import { exportMyData } from "@/lib/account";
import { audit } from "@/lib/audit";

/** "Download my data": a JSON copy of everything we hold about the signed-in member. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const data = await exportMyData(user.id);
  await audit(user.id, "account.data_downloaded", { type: "user", id: user.id });
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="arunachal-matchmaker-my-data-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
