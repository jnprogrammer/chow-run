import { and, eq, gt, isNull } from "drizzle-orm";
import { getDb } from "../../db/client.ts";
import { InputError } from "../../lib/input.ts";
import { hashToken, isWellFormedToken, newToken } from "../../lib/token.ts";
import { newAvatarSeed } from "../avatars/index.ts";
import { magicLinks, sessions, users } from "./schema.ts";
import { addMinutes, MAGIC_LINK_TTL_MIN, MAX_LINKS_PER_HOUR, normaliseEmail, SESSION_DAYS } from "./rules.ts";

export type User = typeof users.$inferSelect;

/** Make a one-time sign-in token for this email. Returns the raw token for the link. */
export async function createMagicLink(emailInput: unknown, now = new Date()): Promise<{ email: string; token: string }> {
  const email = normaliseEmail(emailInput);
  const db = getDb();
  const recent = await db
    .select({ id: magicLinks.id })
    .from(magicLinks)
    .where(and(eq(magicLinks.email, email), gt(magicLinks.createdAt, addMinutes(now, -60))));
  if (recent.length >= MAX_LINKS_PER_HOUR) {
    throw new InputError("email", "That's a lot of sign-in emails. Check your inbox, or try again in an hour.");
  }
  const token = newToken();
  await db.insert(magicLinks).values({ email, tokenHash: hashToken(token), createdAt: now, expiresAt: addMinutes(now, MAGIC_LINK_TTL_MIN) });
  return { email, token };
}

/**
 * Use a sign-in link: works once, before it expires. Finds or creates the account
 * and starts a session. Returns null for a bad, used or expired link.
 */
export async function consumeMagicLink(
  token: unknown,
  now = new Date(),
): Promise<{ user: User; isNew: boolean; sessionToken: string; sessionExpires: Date } | null> {
  if (!isWellFormedToken(token)) return null;
  return getDb().transaction(async (tx) => {
    // Marking it used in the same statement that finds it means two taps can't both win.
    const [link] = await tx
      .update(magicLinks)
      .set({ usedAt: now })
      .where(and(eq(magicLinks.tokenHash, hashToken(token)), isNull(magicLinks.usedAt), gt(magicLinks.expiresAt, now)))
      .returning();
    if (!link) return null;

    let [user] = await tx.select().from(users).where(eq(users.email, link.email)).limit(1);
    const isNew = !user;
    if (!user) {
      [user] = await tx.insert(users).values({ email: link.email, displayName: "", avatarSeed: newAvatarSeed() }).returning();
    }
    const sessionToken = newToken();
    const sessionExpires = addMinutes(now, SESSION_DAYS * 24 * 60);
    await tx.insert(sessions).values({ userId: user!.id, tokenHash: hashToken(sessionToken), createdAt: now, expiresAt: sessionExpires });
    return { user: user!, isNew, sessionToken, sessionExpires };
  });
}

export async function findUserBySession(token: unknown, now = new Date()): Promise<User | null> {
  if (!isWellFormedToken(token)) return null;
  const [row] = await getDb()
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, now)))
    .limit(1);
  return row?.user ?? null;
}

export async function endSession(token: unknown): Promise<void> {
  if (!isWellFormedToken(token)) return;
  await getDb().delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
}

export async function updateUser(userId: string, values: { displayName: string; avatarSeed: string }): Promise<void> {
  await getDb().update(users).set(values).where(eq(users.id, userId));
}

/** Delete the account and everything saved in it. Past run orders stay with the run, unlinked. */
export async function deleteUser(userId: string): Promise<void> {
  await getDb().delete(users).where(eq(users.id, userId));
}
