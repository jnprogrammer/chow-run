import { getRunView } from "@/modules/runs";
import { callerFor, requestPlatform } from "@/app/_lib/session.ts";

// The live board polls this. It returns only what the caller may see (see getRunView).
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const view = await getRunView(code, await callerFor(code), await requestPlatform());
  if (!view) return Response.json({ error: "not_found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  return Response.json(view, { headers: { "Cache-Control": "no-store" } });
}
