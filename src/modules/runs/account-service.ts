/**
 * The parts of runs that need an account: claiming guest spots after signing in,
 * squad runs on the home screen, "My usual", and order history.
 */
import { and, desc, eq, gt, inArray, ne } from "drizzle-orm";
import { getDb } from "../../db/client.ts";
import { InputError } from "../../lib/input.ts";
import { claimCrewMember, findCrewMemberByToken, listCrewForRuns, listMembershipsForUser } from "../crew/index.ts";
import { countItemsForMember, insertOrderItem, listItemsForMembers, MAX_ITEMS_PER_MEMBER } from "../orders/index.ts";
import { isSquadMember, mySquadIds } from "../squads/index.ts";
import { getUsual, saveUsual } from "../usuals/index.ts";
import { runs } from "./schema.ts";
import { effectiveStatus, RUN_RETENTION_DAYS, type RunStatus } from "./rules.ts";
import { tallyRunners, type RunnerTally } from "./stats.ts";
import { authorise, findRun, RunError } from "./service.ts";

/** After signing in, link the runs this device joined as a guest to the account. */
export async function claimRuns(tokens: { code: string; token: string }[], userId: string, now = new Date()): Promise<void> {
  const db = getDb();
  for (const { code, token } of tokens.slice(0, 20)) {
    const run = await findRun(db, code, now);
    if (!run) continue;
    const me = await findCrewMemberByToken(db, run.id, token);
    if (me) await claimCrewMember(db, me.id, userId);
  }
}

export interface SquadRun {
  code: string;
  title: string;
  status: RunStatus;
  cutoffAt: string | null;
  squadId: string;
}

/** Runs taking orders (or just locked) in the squads you're in. */
export async function listSquadRuns(userId: string, now = new Date()): Promise<SquadRun[]> {
  const db = getDb();
  const squadIds = await mySquadIds(db, userId);
  if (squadIds.length === 0) return [];
  const rows = await db
    .select()
    .from(runs)
    .where(and(inArray(runs.squadId, squadIds), ne(runs.status, "closed")))
    .orderBy(desc(runs.createdAt))
    .limit(20);
  return rows
    .filter((r) => r.expiresAt > now)
    .map((r) => ({ run: r, status: effectiveStatus(r, now) }))
    .filter(({ status }) => status === "open" || status === "locked")
    .map(({ run, status }) => ({
      code: run.shortCode,
      title: run.title,
      status,
      cutoffAt: run.cutoffAt?.toISOString() ?? null,
      squadId: run.squadId!,
    }));
}

export interface SquadStats {
  days: number;
  runs: number;
  orders: number;
  runners: RunnerTally[];
}

/** The squad's last 30 days (what runs still hold): runs, orders, and who ran them. Members only. */
export async function squadStats(squadId: string, userId: string, now = new Date()): Promise<SquadStats | null> {
  const db = getDb();
  if (!(await isSquadMember(db, squadId, userId))) return null;
  const since = new Date(now.getTime() - RUN_RETENTION_DAYS * 24 * 60 * 60_000);
  const recent = await db
    .select({ id: runs.id })
    .from(runs)
    .where(and(eq(runs.squadId, squadId), gt(runs.createdAt, since)));
  const crew = await listCrewForRuns(db, recent.map((r) => r.id));
  return {
    days: RUN_RETENTION_DAYS,
    runs: recent.length,
    orders: crew.filter((c) => c.status === "joined").length,
    runners: tallyRunners(crew.filter((c) => c.role === "runner")),
  };
}

/** Add your saved usual for this restaurant to your order. */
export async function applyUsual(code: string, token: unknown, userId: string, now = new Date()): Promise<number> {
  const db = getDb();
  const { run, me } = await authorise(db, code, token, "order", now);
  const usual = await getUsual(userId, run.restaurantName, db);
  if (!usual) throw new RunError("nothing_to_do", "You don't have a usual saved for this restaurant yet.");
  const room = MAX_ITEMS_PER_MEMBER - (await countItemsForMember(db, me!.id));
  const items = usual.items.slice(0, Math.max(0, room));
  for (const item of items) await insertOrderItem(db, me!.id, item);
  return items.length;
}

/** Save what you ordered on this run as your usual for this restaurant. */
export async function saveRunAsUsual(code: string, token: unknown, userId: string, now = new Date()): Promise<void> {
  const db = getDb();
  const { run, me } = await authorise(db, code, token, "save_usual", now);
  if (!run.restaurantName) throw new InputError("restaurant", "This run has no restaurant name, so there's nothing to save a usual for.");
  const items = await listItemsForMembers(db, [me!.id]);
  await saveUsual(userId, run.restaurantName, items);
}

/** Does this person have a usual saved for this run's restaurant? */
export async function hasUsualFor(userId: string, restaurantName: string | null): Promise<boolean> {
  return Boolean(await getUsual(userId, restaurantName));
}

export interface HistoryEntry {
  title: string;
  date: string;
  role: "runner" | "crew";
  status: RunStatus;
  items: { itemName: string; options: string | null; qty: number; pickupStatus: string }[];
}

/** Your recent runs (detailed run data is deleted after the retention period). */
export async function listHistory(userId: string, now = new Date()): Promise<HistoryEntry[]> {
  const db = getDb();
  const memberships = (await listMembershipsForUser(db, userId)).filter((m) => m.status === "joined");
  if (memberships.length === 0) return [];
  const runRows = await db.select().from(runs).where(inArray(runs.id, [...new Set(memberships.map((m) => m.runId))]));
  const items = await listItemsForMembers(db, memberships.map((m) => m.id));
  const out: HistoryEntry[] = [];
  for (const m of memberships) {
    const run = runRows.find((r) => r.id === m.runId);
    if (!run || run.expiresAt <= now) continue;
    out.push({
      title: run.title,
      date: run.createdAt.toISOString(),
      role: m.role,
      status: effectiveStatus(run, now),
      items: items
        .filter((i) => i.crewMemberId === m.id)
        .map((i) => ({ itemName: i.itemName, options: i.options, qty: i.qty, pickupStatus: i.pickupStatus })),
    });
  }
  return out;
}

/** The squad a run belongs to, if any (for the run page). */
export async function runSquadId(code: string, now = new Date()): Promise<string | null> {
  const run = await findRun(getDb(), code, now);
  return run?.squadId ?? null;
}


/**
 * This browser's spots on runs: from its run cookies, plus (when signed in) every run the
 * account is on. Used to find which alerts belong to it.
 */
export async function memberIdsForDevice(tokens: { code: string; token: string }[], userId: string | null, now = new Date()): Promise<string[]> {
  const db = getDb();
  const ids = new Set<string>();
  for (const { code, token } of tokens.slice(0, 20)) {
    const run = await findRun(db, code, now);
    if (!run) continue;
    const me = await findCrewMemberByToken(db, run.id, token);
    if (me) ids.add(me.id);
  }
  if (userId) for (const m of await listMembershipsForUser(db, userId)) ids.add(m.id);
  return [...ids];
}

/** This browser's spot on one run, if any (for "alerts for this run"). */
export async function memberIdForRun(code: string, token: unknown, now = new Date()): Promise<string | null> {
  const db = getDb();
  const run = await findRun(db, code, now);
  if (!run) return null;
  return (await findCrewMemberByToken(db, run.id, token))?.id ?? null;
}
