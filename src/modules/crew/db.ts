import { and, asc, eq } from "drizzle-orm";
import type { Queryable } from "../../db/client.ts";
import { crewMembers } from "./schema.ts";
import { hashGuestToken, isWellFormedToken, newGuestToken } from "./token.ts";

export type CrewMember = typeof crewMembers.$inferSelect;

/** Add someone to a run. Returns the member and the raw token for their cookie (never stored). */
export async function insertCrewMember(
  db: Queryable,
  input: { runId: string; role: "runner" | "crew"; displayName: string; avatarSeed: string },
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
