import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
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

/** Take people off a run (dropped for not paying, or declined by the runner). */
export async function setCrewStatus(db: Queryable, runId: string, memberIds: string[], status: "joined" | "declined" | "dropped"): Promise<void> {
  if (memberIds.length === 0) return;
  await db.update(crewMembers).set({ status }).where(and(eq(crewMembers.runId, runId), inArray(crewMembers.id, memberIds)));
}

/** Link this device's guest spots on runs to an account (after signing in). */
export async function claimCrewMember(db: Queryable, memberId: string, userId: string): Promise<void> {
  await db.update(crewMembers).set({ userId }).where(and(eq(crewMembers.id, memberId), isNull(crewMembers.userId)));
}

/** Every run someone with an account has been on, newest first (for history). */
export async function listMembershipsForUser(db: Queryable, userId: string): Promise<CrewMember[]> {
  return db.select().from(crewMembers).where(eq(crewMembers.userId, userId)).orderBy(desc(crewMembers.joinedAt)).limit(50);
}

type MemberPatch = Partial<Pick<CrewMember, "status" | "payFirst" | "warningAck" | "appealStatus" | "appealNote" | "appealTipCents" | "appealedAt">>;

/** Change one person's standing on a run (decline, pay first, appeal...). Scoped to the run. */
export async function updateCrewMember(db: Queryable, runId: string, memberId: string, patch: MemberPatch): Promise<void> {
  await db.update(crewMembers).set(patch).where(and(eq(crewMembers.runId, runId), eq(crewMembers.id, memberId)));
}

/** Everyone on a set of runs (for squad stats). */
export async function listCrewForRuns(db: Queryable, runIds: string[]): Promise<CrewMember[]> {
  if (runIds.length === 0) return [];
  return db.select().from(crewMembers).where(inArray(crewMembers.runId, runIds));
}
