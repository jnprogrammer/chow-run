import { takeInbox } from "@/modules/notify";
import { alertOwner } from "@/app/_lib/session.ts";

// The service worker calls this after an (empty) push to get the actual message.
// Only this browser's own alerts: its account and its spots on runs.
export const dynamic = "force-dynamic";

export async function GET() {
  const items = await takeInbox(await alertOwner());
  return Response.json({ items }, { headers: { "Cache-Control": "no-store" } });
}
