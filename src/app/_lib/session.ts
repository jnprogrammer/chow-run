import "server-only";
import { cookies, headers } from "next/headers";
import { codeFromCookieName, runCookieName } from "@/modules/crew";
import { platformFromUserAgent, type Platform } from "@/modules/runs";
import { env } from "@/config/env.ts";
import { redirect } from "next/navigation";
import { endSession, SESSION_COOKIE, userForSession, type User } from "@/modules/auth";
import { memberIdsForDevice } from "@/modules/runs";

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

// ---------- accounts (optional) ----------

/** The signed-in user on this device, or null. Joining runs never needs one. */
export async function currentUser(): Promise<User | null> {
  return userForSession((await cookies()).get(SESSION_COOKIE)?.value);
}

/** For pages that need an account: sends people to sign in and back again. */
export async function requireUser(next: string): Promise<User> {
  const user = await currentUser();
  if (!user) redirect(`/signin?next=${encodeURIComponent(next)}`);
  return user;
}

export async function setSessionCookie(token: string, expires: Date): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, token, { httpOnly: true, secure: env.isProduction, sameSite: "lax", path: "/", expires });
}

export async function signOutHere(): Promise<void> {
  const jar = await cookies();
  await endSession(jar.get(SESSION_COOKIE)?.value);
  jar.delete(SESSION_COOKIE);
}

/** This browser's account (if signed in) and its spots on runs, for alerts. */
export async function alertOwner(): Promise<{ userId: string | null; crewMemberIds: string[] }> {
  const user = await currentUser();
  return { userId: user?.id ?? null, crewMemberIds: await memberIdsForDevice(await allRunTokens(), user?.id ?? null) };
}
