import "server-only";
import { cookies, headers } from "next/headers";
import { codeFromCookieName, runCookieName } from "@/modules/crew";
import { platformFromUserAgent, type Platform } from "@/modules/runs";
import { env } from "@/config/env.ts";

/**
 * Guest identity: one HttpOnly cookie per run, named after its join code, holding
 * the raw guest token. The database only ever sees the token's hash.
 */

export async function runToken(code: string): Promise<string | undefined> {
  return (await cookies()).get(runCookieName(code))?.value;
}

export async function setRunToken(code: string, token: string, expires: Date): Promise<void> {
  (await cookies()).set(runCookieName(code), token, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: "lax",
    path: "/",
    expires,
  });
}

/** Every run this device has joined, for "Your active runs". */
export async function allRunTokens(): Promise<{ code: string; token: string }[]> {
  const out: { code: string; token: string }[] = [];
  for (const { name, value } of (await cookies()).getAll()) {
    const code = codeFromCookieName(name);
    if (code) out.push({ code, token: value });
  }
  return out;
}

export async function requestPlatform(): Promise<Platform> {
  return platformFromUserAgent((await headers()).get("user-agent") ?? "");
}
