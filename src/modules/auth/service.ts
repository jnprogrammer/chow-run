/**
 * Optional accounts with magic links. Joining a run never needs one; accounts add
 * squads, "My usual", preferences and history.
 *
 * Built in-house rather than with an auth library: a single-use link whose hash is
 * stored, then a session cookie whose hash is stored. The verify page asks for a tap
 * before using the link, because email scanners often open links on their own.
 */
import { and, count, eq, gt, inArray, isNull, lt } from "drizzle-orm";
import { getDb, type Queryable } from "../../db/client.ts";
import { getEmailSender } from "../../adapters/email/index.ts";
import { env } from "../../config/env.ts";
import { requireText } from "../../lib/input.ts";
// Direct file import: the avatars index also exports a .tsx component, which plain Node (the worker) can't load.
import { newAvatarSeed } from "../avatars/identicon.ts";
import { magicLinks, sessions, users } from "./schema.ts";
import {
  hashSecret,
  isWellFormedSecret,
  linkExpiry,
  LINKS_PER_HOUR,
  LINKS_PER_MINUTE_ALL,
  newSecret,
  normaliseEmail,
  safeNextPath,
  sessionExpiry,
  signInEmail,
} from "./rules.ts";

export type User = typeof users.$inferSelect;
export const DISPLAY_NAME_MAX = 40;
/** Placeholder name for a brand-new account, until they pick one. Never derived from the email. */
export const NEW_MEMBER_NAME = "New member";

export class AuthError extends Error {
  code: "bad_email" | "too_many" | "bad_link";
  constructor(code: AuthError["code"], message: string) {
    super(message);
    this.name = "AuthError";
    this.code = code;
  }
}

/** Email a sign-in link. The answer is the same whether or not an account exists. */
export async function requestMagicLink(rawEmail: unknown, next: unknown, now = new Date()): Promise<void> {
  const email = normaliseEmail(rawEmail);
  if (!email) throw new AuthError("bad_email", "That doesn't look like an email address.");
  const db = getDb();
  const hourAgo = new Date(now.getTime() - 60 * 60_000);
  const [recent] = await db
    .select({ n: count() })
    .from(magicLinks)
    .where(and(eq(magicLinks.email, email), gt(magicLinks.createdAt, hourAgo)));
  if ((recent?.n ?? 0) >= LINKS_PER_HOUR) {
    throw new AuthError("too_many", "That's a lot of links. Check your email, or try again in an hour.");
  }
  const minuteAgo = new Date(now.getTime() - 60_000);
  const [everyone] = await db.select({ n: count() }).from(magicLinks).where(gt(magicLinks.createdAt, minuteAgo));
  if ((everyone?.n ?? 0) >= LINKS_PER_MINUTE_ALL) {
    throw new AuthError("too_many", "Lots of people are signing in right now. Try again in a minute.");
  }
  const token = newSecret();
  await db.insert(magicLinks).values({ email, tokenHash: hashSecret(token), createdAt: now, expiresAt: linkExpiry(now) });
  const url = new URL("/auth/verify", env.APP_URL);
  url.searchParams.set("token", token);
  const path = safeNextPath(next);
  if (path !== "/") url.searchParams.set("next", path);
  await getEmailSender().send({ to: email, ...signInEmail(url.toString()) });
}

/** Use a sign-in link: find or create the account and start a session. */
export async function verifyMagicLink(
  token: unknown,
  now = new Date(),
): Promise<{ user: User; sessionToken: string; expires: Date; isNew: boolean }> {
  if (!isWellFormedSecret(token)) throw new AuthError("bad_link", "That sign-in link doesn't work. Ask for a new one.");
  const db = getDb();
  return db.transaction(async (tx) => {
    const [link] = await tx
      .update(magicLinks)
      .set({ usedAt: now })
      .where(and(eq(magicLinks.tokenHash, hashSecret(token)), isNull(magicLinks.usedAt), gt(magicLinks.expiresAt, now)))
      .returning();
    if (!link) throw new AuthError("bad_link", "That sign-in link has expired or was already used. Ask for a new one.");

    let [user] = await tx.select().from(users).where(eq(users.email, link.email)).limit(1);
    let isNew = false;
    if (!user) {
      [user] = await tx.insert(users).values({ email: link.email, displayName: NEW_MEMBER_NAME, avatarSeed: newAvatarSeed() }).returning();
      isNew = true;
    }
    const sessionToken = newSecret();
    const expires = sessionExpiry(now);
    await tx.insert(sessions).values({ userId: user!.id, tokenHash: hashSecret(sessionToken), createdAt: now, expiresAt: expires });
    return { user: user!, sessionToken, expires, isNew };
  });
}

/** The signed-in user for a session cookie, or null. */
export async function userForSession(token: unknown, now = new Date(), db: Queryable = getDb()): Promise<User | null> {
  if (!isWellFormedSecret(token)) return null;
  const [row] = await db
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hashSecret(token)), gt(sessions.expiresAt, now)))
    .limit(1);
  return row?.user ?? null;
}

export async function endSession(token: unknown): Promise<void> {
  if (!isWellFormedSecret(token)) return;
  await getDb().delete(sessions).where(eq(sessions.tokenHash, hashSecret(token)));
}

/** Change your name and avatar. */
export async function updateProfile(userId: string, input: { displayName?: unknown; avatarSeed?: unknown }): Promise<void> {
  const displayName = requireText("displayName", input.displayName, { label: "Name", max: DISPLAY_NAME_MAX });
  const patch: Partial<User> = { displayName };
  if (typeof input.avatarSeed === "string" && /^[0-9a-f]{18}$/.test(input.avatarSeed)) patch.avatarSeed = input.avatarSeed;
  await getDb().update(users).set(patch).where(eq(users.id, userId));
}

/**
 * Delete an account for good. The database removes what hangs off it (sessions, usuals,
 * preferences, saved pay handles, alert subscriptions, squad places). Past orders stay on
 * their runs, unlinked, until those runs are purged. Callers leave squads first so each keeps an admin.
 */
export async function deleteAccount(userId: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [user] = await tx.delete(users).where(eq(users.id, userId)).returning({ email: users.email });
    if (user?.email) await tx.delete(magicLinks).where(eq(magicLinks.email, user.email));
  });
}

export async function getUsers(db: Queryable, ids: string[]): Promise<User[]> {
  if (ids.length === 0) return [];
  return db.select().from(users).where(inArray(users.id, ids));
}

/** Worker cleanup: expired sessions and old sign-in links. */
export async function purgeAuth(db: Queryable, now = new Date()): Promise<void> {
  await db.delete(sessions).where(lt(sessions.expiresAt, now));
  await db.delete(magicLinks).where(lt(magicLinks.expiresAt, new Date(now.getTime() - 24 * 60 * 60_000)));
}
