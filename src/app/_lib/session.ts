import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { codeFromCookieName, runCookieName } from "@/modules/crew";
import { platformFromUserAgent, type Caller, type Platform } from "@/modules/runs";
import { findUserBySession, SESSION_COOKIE, type User } from "@/modules/auth";
import { env } from "@/config/env.ts";

/**
 * Two kinds of cookie, both HttpOnly and holding a random token whose hash is in the database:
 * - one per run ("cr_K7QF3M"): this device's place on that run, account or not;
 * - "chow_session": the signed-in account, if any.
 */

const cookieOptions = (expires: Date) => ({
  httpOnly: true,
  secure: env.isProduction,
  sameSite: "lax" as const,
  path: "/",
  expires,
});

export async function runToken(code: string): Promise<string | undefined> {
  return (await cookies()).get(runCookieName(code))?.value;
}

export async function setRunToken(code: string, token: string, expires: Date): Promise<void> {
  (await cookies()).set(runCookieName(code), token, cookieOptions(expires));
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

/** The signed-in account, or null. Cached for the length of one request. */
export const currentUser = cache(async (): Promise<User | null> => {
  return findUserBySession((await cookies()).get(SESSION_COOKIE)?.value);
});

export async function sessionToken(): Promise<string | undefined> {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

export async function setSessionToken(token: string, expires: Date): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, token, cookieOptions(expires));
}

export async function clearSessionToken(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

/** Who's calling, for the runs block: this run's cookie plus the account. */
export async function callerFor(code: string): Promise<Caller> {
  return { token: await runToken(code), user: await currentUser() };
}

export async function requestPlatform(): Promise<Platform> {
  return platformFromUserAgent((await headers()).get("user-agent") ?? "");
}
