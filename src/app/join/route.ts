import { normaliseCode } from "@/modules/runs";

// "Join a run" on the home screen submits here (works without JavaScript).
// Accepts any case, spaces or dashes: "k7q-f3m" -> /r/K7QF3M.
// A relative Location keeps the redirect right behind any proxy.
export function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("code") ?? "";
  const code = normaliseCode(raw).replace(/[^A-Z0-9]/g, "").slice(0, 12);
  return new Response(null, { status: 303, headers: { Location: code ? `/r/${code}` : "/?join=empty" } });
}
