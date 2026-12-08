import { and, asc, eq, isNull } from "drizzle-orm";
import type { Queryable } from "../../db/client.ts";
import { crewMembers } from "./schema.ts";
import { hashGuestToken, isWellFormedToken, newGuestToken } from "./token.ts";

export type CrewMember = typeof crewMembers.$inferSelect;

/** Add someone to a run. Returns the member and the raw token for their cookie (never stored). */
export async function insertCrewMember(
  db: Queryable,
  input: { runId: string; role: "runner" | "crew"; displayName: string; avatarSeed: string; userId?: string | null },
): Promise<{ member: CrewMember; token: string }> {
  const token = newGuestToken();
  const [member] = await db
    .insert(crewMembers)
    .values({ ...input, guestTokenHash: hashGuestToken(token) })
    .returning();
  return { member: member!, token };
}

/** Who this cookie belongs to on this run, if anyone. */
export async function findCrewMemberByToken(db: Queryable, runId: string, token: unknown): Promise<CrewMember | null> {
  if (!isWellFormedToken(token)) return null;
  const [member] = await db
    .select()
    .from(crewMembers)
    .where(and(eq(crewMembers.runId, runId), eq(crewMembers.guestTokenHash, hashGuestToken(token))))
    .limit(1);
  return member ?? null;
}

export async function listCrewMembers(db: Queryable, runId: string): Promise<CrewMember[]> {
  return db.select().from(crewMembers).where(eq(crewMembers.runId, runId)).orderBy(asc(crewMembers.joinedAt));
}

/** A signed-in person's place on a run, whichever device they joined from. */
export async function findCrewMemberByUser(db: Queryable, runId: string, userId: string | null | undefined): Promise<CrewMember | null> {
  if (!userId) return null;
  const [member] = await db
    .select()
    .from(crewMembers)
    .where(and(eq(crewMembers.runId, runId), eq(crewMembers.userId, userId)))
    .limit(1);
  return member ?? null;
}

/**
 * After signing in, attach the guest places this device already holds to the account.
 * Skips any run the account is already on (one place per run).
 */
export async function claimGuestPlaces(db: Queryable, tokens: string[], userId: string): Promise<number> {
  let claimed = 0;
  for (const token of tokens) {
    if (!isWellFormedToken(token)) continue;
    const [member] = await db
      .select()
      .from(crewMembers)
      .where(and(eq(crewMembers.guestTokenHash, hashGuestToken(token)), isNull(crewMembers.userId)))
      .limit(1);
    if (!member || (await findCrewMemberByUser(db, member.runId, userId))) continue;
    await db.update(crewMembers).set({ userId }).where(eq(crewMembers.id, member.id));
    claimed++;
  }
  return claimed;
}
