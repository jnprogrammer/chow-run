/**
 * Squads: standing groups that do runs together. Members join with an invite link;
 * anyone in the squad can start a run for it. Admins can remove members and refresh the link.
 */
import { and, asc, count, eq, inArray } from "drizzle-orm";
import { getDb, type Queryable } from "../../db/client.ts";
import { getUsers } from "../auth/index.ts";
import { squadMembers, squads } from "./schema.ts";
import { cleanSquadName, newInviteCode, normaliseInviteCode, SQUAD_MEMBER_MAX } from "./rules.ts";

export type Squad = typeof squads.$inferSelect;

export class SquadError extends Error {
  code: "not_found" | "not_admin" | "full";
  constructor(code: SquadError["code"], message: string) {
    super(message);
    this.name = "SquadError";
    this.code = code;
  }
}

function isUniqueViolation(error: unknown): boolean {
  for (let e: unknown = error; e && typeof e === "object"; e = (e as { cause?: unknown }).cause) {
    if ((e as { code?: unknown }).code === "23505") return true;
  }
  return false;
}

export async function createSquad(userId: string, rawName: unknown): Promise<Squad> {
  const name = cleanSquadName(rawName);
  for (let attempt = 0; ; attempt++) {
    try {
      return await getDb().transaction(async (tx) => {
        const [squad] = await tx.insert(squads).values({ name, inviteCode: newInviteCode(), createdBy: userId }).returning();
        await tx.insert(squadMembers).values({ squadId: squad!.id, userId, role: "admin" });
        return squad!;
      });
    } catch (e) {
      if (attempt < 4 && isUniqueViolation(e)) continue;
      throw e;
    }
  }
}

export interface MySquad {
  id: string;
  name: string;
  role: "admin" | "member";
  memberCount: number;
}

export async function listMySquads(userId: string, db: Queryable = getDb()): Promise<MySquad[]> {
  const mine = await db
    .select({ id: squads.id, name: squads.name, role: squadMembers.role })
    .from(squadMembers)
    .innerJoin(squads, eq(squads.id, squadMembers.squadId))
    .where(eq(squadMembers.userId, userId))
    .orderBy(asc(squads.name));
  if (mine.length === 0) return [];
  const counts = await db
    .select({ squadId: squadMembers.squadId, n: count() })
    .from(squadMembers)
    .where(inArray(squadMembers.squadId, mine.map((s) => s.id)))
    .groupBy(squadMembers.squadId);
  return mine.map((s) => ({ ...s, memberCount: counts.find((c) => c.squadId === s.id)?.n ?? 1 }));
}

/** Your role in a squad, or null if you're not in it. */
export async function squadRole(db: Queryable, squadId: string, userId: string): Promise<"admin" | "member" | null> {
  const [row] = await db
    .select({ role: squadMembers.role })
    .from(squadMembers)
    .where(and(eq(squadMembers.squadId, squadId), eq(squadMembers.userId, userId)))
    .limit(1);
  return row?.role ?? null;
}

export async function isSquadMember(db: Queryable, squadId: string, userId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: squadMembers.id })
    .from(squadMembers)
    .where(and(eq(squadMembers.squadId, squadId), eq(squadMembers.userId, userId)))
    .limit(1);
  return Boolean(row);
}

export interface SquadDetail {
  squad: Squad;
  myRole: "admin" | "member";
  members: { userId: string; displayName: string; avatarSeed: string; role: "admin" | "member" }[];
}

/** A squad as one of its members sees it, or null if you're not in it. */
export async function getSquad(squadId: string, userId: string): Promise<SquadDetail | null> {
  if (!/^[0-9a-f-]{36}$/i.test(squadId)) return null;
  const db = getDb();
  const [squad] = await db.select().from(squads).where(eq(squads.id, squadId)).limit(1);
  if (!squad) return null;
  const rows = await db.select().from(squadMembers).where(eq(squadMembers.squadId, squadId)).orderBy(asc(squadMembers.joinedAt));
  const people = await getUsers(db, rows.map((r) => r.userId));
  const members = rows.flatMap((r) => {
    const u = people.find((p) => p.id === r.userId);
    return u ? [{ userId: u.id, displayName: u.displayName, avatarSeed: u.avatarSeed, role: r.role }] : [];
  });
  const me = members.find((m) => m.userId === userId);
  if (!me) return null;
  return { squad, myRole: me.role, members };
}

/** The squad an invite code points to (name only, for the invite page). */
export async function squadForInvite(code: unknown): Promise<{ id: string; name: string } | null> {
  const invite = normaliseInviteCode(code);
  if (!invite) return null;
  const [squad] = await getDb().select({ id: squads.id, name: squads.name }).from(squads).where(eq(squads.inviteCode, invite)).limit(1);
  return squad ?? null;
}

export async function joinSquad(code: unknown, userId: string): Promise<Squad> {
  const invite = normaliseInviteCode(code);
  const db = getDb();
  const [squad] = invite ? await db.select().from(squads).where(eq(squads.inviteCode, invite)).limit(1) : [];
  if (!squad) throw new SquadError("not_found", "That invite link doesn't work any more. Ask for a new one.");
  if (await isSquadMember(db, squad.id, userId)) return squad;
  const [members] = await db.select({ n: count() }).from(squadMembers).where(eq(squadMembers.squadId, squad.id));
  if ((members?.n ?? 0) >= SQUAD_MEMBER_MAX) throw new SquadError("full", `A squad can have up to ${SQUAD_MEMBER_MAX} members.`);
  await db.insert(squadMembers).values({ squadId: squad.id, userId, role: "member" }).onConflictDoNothing();
  return squad;
}

async function requireAdmin(db: Queryable, squadId: string, userId: string): Promise<void> {
  const [row] = await db
    .select({ role: squadMembers.role })
    .from(squadMembers)
    .where(and(eq(squadMembers.squadId, squadId), eq(squadMembers.userId, userId)))
    .limit(1);
  if (row?.role !== "admin") throw new SquadError("not_admin", "Only a squad admin can do that.");
}

/** Leave a squad. If the last admin leaves, the longest-standing member becomes admin. */
export async function leaveSquad(squadId: string, userId: string): Promise<void> {
  await getDb().transaction((tx) => leaveOne(tx, squadId, userId));
}

/** Leave every squad, e.g. before deleting an account. Each squad keeps an admin, or is removed if empty. */
export async function leaveAllSquads(userId: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    for (const squadId of await mySquadIds(tx, userId)) await leaveOne(tx, squadId, userId);
  });
}

async function leaveOne(tx: Queryable, squadId: string, userId: string): Promise<void> {
  await tx.delete(squadMembers).where(and(eq(squadMembers.squadId, squadId), eq(squadMembers.userId, userId)));
  const rest = await tx.select().from(squadMembers).where(eq(squadMembers.squadId, squadId)).orderBy(asc(squadMembers.joinedAt));
  if (rest.length === 0) {
    await tx.delete(squads).where(eq(squads.id, squadId));
  } else if (!rest.some((m) => m.role === "admin")) {
    await tx.update(squadMembers).set({ role: "admin" }).where(eq(squadMembers.id, rest[0]!.id));
  }
}

export async function removeSquadMember(squadId: string, adminId: string, memberUserId: string): Promise<void> {
  const db = getDb();
  await requireAdmin(db, squadId, adminId);
  if (memberUserId === adminId) return leaveSquad(squadId, adminId);
  await db.delete(squadMembers).where(and(eq(squadMembers.squadId, squadId), eq(squadMembers.userId, memberUserId)));
}

/** A fresh invite link; the old one stops working. */
export async function refreshInvite(squadId: string, adminId: string): Promise<void> {
  const db = getDb();
  await requireAdmin(db, squadId, adminId);
  await db.update(squads).set({ inviteCode: newInviteCode() }).where(eq(squads.id, squadId));
}

export async function mySquadIds(db: Queryable, userId: string): Promise<string[]> {
  const rows = await db.select({ id: squadMembers.squadId }).from(squadMembers).where(eq(squadMembers.userId, userId));
  return rows.map((r) => r.id);
}

/** Everyone in a squad (account ids), e.g. to tell them a run started. */
export async function squadMemberUserIds(db: Queryable, squadId: string): Promise<string[]> {
  const rows = await db.select({ userId: squadMembers.userId }).from(squadMembers).where(eq(squadMembers.squadId, squadId));
  return rows.map((r) => r.userId);
}
