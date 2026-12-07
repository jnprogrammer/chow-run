import { sql } from "drizzle-orm";
import { getDb } from "@/db/client.ts";

// Readiness: the app can reach its database. Kubernetes stops sending traffic if this fails.
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await getDb().execute(sql`select 1`);
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
