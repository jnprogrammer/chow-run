/**
 * Run actions: start a run, join it, change orders, lock it, and read it.
 * Every write checks the caller's guest token; pages and route handlers stay thin
 * and only call these functions.
 */
import { and, desc, eq, gt } from "drizzle-orm";
import { crewMembers } from "../crew/schema.ts";
import { getDb, type Queryable } from "../../db/client.ts";
import { cleanText, InputError } from "../../lib/input.ts";
import {
  cleanDisplayName,
  findCrewMemberByToken,
  findCrewMemberByUser,
  insertCrewMember,
  isValidAvatarSeed,
  listCrewMembers,
  type CrewMember,
} from "../crew/index.ts";
import { findUsual, listPreferencesFor, PREFERENCE_LABELS, saveUsual, type UsualItem } from "../profile/index.ts";
import {
  countItemsForMember,
  deleteOrderItem,
  insertOrderItem,
  listItemsForMembers,
  MAX_ITEMS_PER_MEMBER,
  parseOrderItem,
  updateOrderItem,
} from "../orders/index.ts";
import { newAvatarSeed } from "../avatars/index.ts";
import { runs } from "./schema.ts";
import { newShortCode, normaliseCode } from "./code.ts";
import { runTitle } from "./title.ts";
import type { Platform } from "./find-it.ts";
import {
  cutoffFromNow,
  denialFor,
  DENIAL_MESSAGES,
  effectiveStatus,
  extendedCutoff,
  parseCutoffMinutes,
  runExpiry,
  type Denial,
  type RunAction,
  type RunStatus,
} from "./rules.ts";
import { buildRunView, type RunView } from "./view.ts";

export type Run = typeof runs.$inferSelect;

export type RunErrorCode = "not_found" | "too_many_items" | "item_not_found" | "no_usual" | "signed_out" | Denial;

/**
 * Who's calling: this device's run cookie, plus their account when signed in.
 * Either one is enough to find their place on a run.
 */
export interface Caller {
  token?: unknown;
  user?: { id: string; displayName: string; avatarSeed: string } | null;
}

/** Something the caller can't do. The message is safe to show. */
export class RunError extends Error {
  code: RunErrorCode;
  constructor(code: RunErrorCode, message: string) {
    super(message);
    this.name = "RunError";
    this.code = code;
  }
}

export const RESTAURANT_MAX = 60;
export const NICKNAME_MAX = 40;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validTimeZone(value: unknown): string {
  if (typeof value !== "string" || !value) return "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return value;
  } catch {
    return "UTC";
  }
}

function isUniqueViolation(error: unknown): boolean {
  for (let e: unknown = error; e && typeof e === "object"; e = (e as { cause?: unknown }).cause) {
    if ((e as { code?: unknown }).code === "23505") return true;
  }
  return false;
}

async function findRun(db: Queryable, code: string, now: Date): Promise<Run | null> {
  const normalised = normaliseCode(code);
  if (!/^[A-Z0-9]{4,12}$/.test(normalised)) return null;
  const [run] = await db
    .select()
    .from(runs)
    .where(and(eq(runs.shortCode, normalised), gt(runs.expiresAt, now)))
    .limit(1);
  return run ?? null;
}

/** The caller's place on this run, by cookie first, then by account. */
async function findMe(db: Queryable, runId: string, caller: Caller): Promise<CrewMember | null> {
  const me = (await findCrewMemberByToken(db, runId, caller.token)) ?? (await findCrewMemberByUser(db, runId, caller.user?.id));
  return me && me.status === "joined" ? me : null;
}

async function requireRun(db: Queryable, code: string, now: Date): Promise<Run> {
  const run = await findRun(db, code, now);
  if (!run) throw new RunError("not_found", "There's no run with that code.");
  return run;
}

/** Load the run and the caller, and check they may do `action`. */
async function authorise(db: Queryable, code: string, caller: Caller, action: RunAction, now: Date) {
  const run = await requireRun(db, code, now);
  const active = await findMe(db, run.id, caller);
  const denial = denialFor(action, active?.role ?? null, effectiveStatus(run, now));
  if (denial) throw new RunError(denial, DENIAL_MESSAGES[denial]);
  return { run, me: active };
}

// ---------- start and join ----------

export interface CreateRunInput {
  restaurantName?: unknown;
  nickname?: unknown;
  runnerName?: unknown;
  avatarSeed?: unknown;
  cutoffMinutes?: unknown;
  timeZone?: unknown;
}

export async function createRun(input: CreateRunInput, caller: Caller = {}, now = new Date()): Promise<{ run: Run; runner: CrewMember; token: string }> {
  const restaurantName = cleanText("restaurantName", input.restaurantName, { label: "Restaurant", max: RESTAURANT_MAX });
  const nickname = cleanText("nickname", input.nickname, { label: "Nickname", max: NICKNAME_MAX });
  if (!restaurantName && !nickname) throw new InputError("restaurantName", "Add a restaurant name or a nickname.");
  const user = caller.user ?? null;
  const displayName = cleanDisplayName(input.runnerName || user?.displayName, "runnerName");
  let cutoffMinutes: number;
  try {
    cutoffMinutes = parseCutoffMinutes(input.cutoffMinutes);
  } catch (e) {
    throw new InputError("cutoffMinutes", (e as Error).message);
  }
  const avatarSeed = isValidAvatarSeed(input.avatarSeed) ? input.avatarSeed : (user?.avatarSeed ?? newAvatarSeed());
  const title = runTitle({ restaurantName, nickname, date: now, timeZone: validTimeZone(input.timeZone) });

  for (let attempt = 0; ; attempt++) {
    try {
      return await getDb().transaction(async (tx) => {
        const [run] = await tx
          .insert(runs)
          .values({
            shortCode: newShortCode(),
            title,
            restaurantName,
            nickname,
            cutoffAt: cutoffFromNow(cutoffMinutes, now),
            expiresAt: runExpiry(now),
          })
          .returning();
        const { member, token } = await insertCrewMember(tx, { runId: run!.id, role: "runner", displayName, avatarSeed, userId: user?.id });
        return { run: run!, runner: member, token };
      });
    } catch (e) {
      // ~887 million codes; a clash is rare, so just try a new one.
      if (attempt < 4 && isUniqueViolation(e)) continue;
      throw e;
    }
  }
}

export async function joinRun(
  code: string,
  caller: Caller,
  input: { displayName?: unknown; avatarSeed?: unknown; withUsual?: boolean },
  now = new Date(),
): Promise<{ run: Run; member: CrewMember; token: string }> {
  const db = getDb();
  const { run } = await authorise(db, code, caller, "join", now);
  const user = caller.user ?? null;
  // Signed in: your account's name and avatar, unless you typed something else.
  const displayName = cleanDisplayName(input.displayName || user?.displayName);
  const avatarSeed = isValidAvatarSeed(input.avatarSeed) ? input.avatarSeed : (user?.avatarSeed ?? newAvatarSeed());
  const usual = input.withUsual && user ? await findUsual(user.id, runPlaceName(run)) : null;

  return db.transaction(async (tx) => {
    const created = await insertCrewMember(tx, { runId: run.id, role: "crew", displayName, avatarSeed, userId: user?.id });
    for (const item of usual?.items.slice(0, MAX_ITEMS_PER_MEMBER) ?? []) await insertOrderItem(tx, created.member.id, item);
    return { run, ...created };
  });
}

/** The name a usual is saved under: the restaurant, or the runner's nickname for it. */
function runPlaceName(run: Run): string | null {
  return run.restaurantName ?? run.nickname;
}

// ---------- orders ----------

/** Add an item, or edit one of your own when `itemId` is given. */
export async function saveOrderItem(code: string, caller: Caller, raw: Record<string, unknown>, itemId?: unknown, now = new Date()) {
  const db = getDb();
  const { me } = await authorise(db, code, caller, "order", now);
  const input = parseOrderItem(raw);
  if (itemId) {
    if (typeof itemId !== "string" || !UUID.test(itemId)) throw new RunError("item_not_found", "That item isn't yours to change.");
    const updated = await updateOrderItem(db, me!.id, itemId, input);
    if (!updated) throw new RunError("item_not_found", "That item isn't yours to change.");
    return updated;
  }
  if ((await countItemsForMember(db, me!.id)) >= MAX_ITEMS_PER_MEMBER) {
    throw new RunError("too_many_items", `That's the limit of ${MAX_ITEMS_PER_MEMBER} items on one order.`);
  }
  return insertOrderItem(db, me!.id, input);
}

export async function removeOrderItem(code: string, caller: Caller, itemId: unknown, now = new Date()): Promise<void> {
  const db = getDb();
  const { me } = await authorise(db, code, caller, "order", now);
  const ok = typeof itemId === "string" && UUID.test(itemId) && (await deleteOrderItem(db, me!.id, itemId));
  if (!ok) throw new RunError("item_not_found", "That item isn't yours to remove.");
}

// ---------- my usual ----------

/** Add your saved usual for this restaurant to your order on this run. */
export async function addMyUsual(code: string, caller: Caller, now = new Date()): Promise<void> {
  const db = getDb();
  if (!caller.user) throw new RunError("signed_out", "Sign in to use your usual.");
  const { run, me } = await authorise(db, code, caller, "order", now);
  const usual = await findUsual(caller.user.id, runPlaceName(run));
  if (!usual) throw new RunError("no_usual", "You haven't saved a usual for this restaurant yet.");
  const room = MAX_ITEMS_PER_MEMBER - (await countItemsForMember(db, me!.id));
  if (room < usual.items.length) throw new RunError("too_many_items", `That's the limit of ${MAX_ITEMS_PER_MEMBER} items on one order.`);
  await db.transaction(async (tx) => {
    for (const item of usual.items) await insertOrderItem(tx, me!.id, item);
  });
}

/** Save your order on this run as your usual for its restaurant (replacing any old one). */
export async function saveMyUsual(code: string, caller: Caller, now = new Date()): Promise<void> {
  const db = getDb();
  if (!caller.user) throw new RunError("signed_out", "Sign in to save your usual.");
  const run = await requireRun(db, code, now);
  const me = await findMe(db, run.id, caller);
  if (!me) throw new RunError("not_on_run", DENIAL_MESSAGES.not_on_run);
  const items: UsualItem[] = (await listItemsForMembers(db, [me.id])).map((i) => ({
    itemName: i.itemName,
    options: i.options,
    notes: i.notes,
    backupChoice: i.backupChoice,
    qty: i.qty,
    priceCents: i.priceCents,
  }));
  await saveUsual(caller.user.id, runPlaceName(run), items);
}

// ---------- runner controls ----------

export async function lockRun(code: string, caller: Caller, now = new Date()): Promise<void> {
  const db = getDb();
  const { run } = await authorise(db, code, caller, "lock", now);
  await db.update(runs).set({ status: "locked" }).where(and(eq(runs.id, run.id), eq(runs.status, "open")));
}

export async function extendCutoff(code: string, caller: Caller, now = new Date()): Promise<Date> {
  const db = getDb();
  const { run } = await authorise(db, code, caller, "extend", now);
  const cutoffAt = extendedCutoff(run.cutoffAt, now);
  await db.update(runs).set({ cutoffAt }).where(and(eq(runs.id, run.id), eq(runs.status, "open")));
  return cutoffAt;
}

// ---------- reading ----------

/** Save the lock once the cutoff has passed (M1 does it on read; the worker can later). */
async function syncAutoLock(db: Queryable, run: Run, now: Date): Promise<Run> {
  const status = effectiveStatus(run, now);
  if (status === run.status) return run;
  await db.update(runs).set({ status }).where(and(eq(runs.id, run.id), eq(runs.status, run.status)));
  return { ...run, status };
}

/** The run as this viewer may see it, or null if there's no such run. */
export async function getRunView(code: string, caller: Caller, platform: Platform, now = new Date()): Promise<RunView | null> {
  const db = getDb();
  const found = await findRun(db, code, now);
  if (!found) return null;
  const run = await syncAutoLock(db, found, now);
  const me = await findMe(db, run.id, caller);
  const members = (await listCrewMembers(db, run.id)).filter((m) => m.status === "joined");
  const items = await listItemsForMembers(db, members.map((m) => m.id));

  // Preferences are shown to the runner only.
  let preferences: Map<string, string[]> | undefined;
  if (me?.role === "runner") {
    const byUser = await listPreferencesFor(members.flatMap((m) => (m.userId ? [m.userId] : [])));
    preferences = new Map(
      members.map((m) => [m.id, (byUser.get(m.userId ?? "") ?? []).map((p) => `${PREFERENCE_LABELS[p.kind]}: ${p.value}`)]),
    );
  }

  const user = caller.user ?? null;
  const usual = user ? await findUsual(user.id, runPlaceName(run)) : null;

  return buildRunView(
    {
      run,
      members: members.map((m) => ({ id: m.id, role: m.role, displayName: m.displayName, avatarSeed: m.avatarSeed, status: m.status })),
      items: items.map((i) => ({
        id: i.id,
        crewMemberId: i.crewMemberId,
        itemName: i.itemName,
        options: i.options,
        notes: i.notes,
        backupChoice: i.backupChoice,
        qty: i.qty,
        priceCents: i.priceCents,
      })),
      preferences,
    },
    me?.id ?? null,
    now,
    platform,
    {
      account: user ? { displayName: user.displayName, avatarSeed: user.avatarSeed } : null,
      usual: usual ? { restaurantName: usual.restaurantName, items: usual.items } : null,
    },
  );
}

export interface MyRun {
  code: string;
  title: string;
  status: RunStatus;
  role: "runner" | "crew";
  cutoffAt: string | null;
}

/** "Your active runs" on the home screen: this device's run cookies, plus the account's runs. */
export async function listMyRuns(tokens: { code: string; token: string }[], user: Caller["user"] = null, now = new Date()): Promise<MyRun[]> {
  const db = getDb();
  const mine = new Map<string, MyRun>();
  const add = (run: Run, role: "runner" | "crew") => {
    const status = effectiveStatus(run, now);
    if (status === "closed" || mine.has(run.shortCode)) return;
    mine.set(run.shortCode, { code: run.shortCode, title: run.title, status, role, cutoffAt: run.cutoffAt?.toISOString() ?? null });
  };

  for (const { code, token } of tokens.slice(0, 20)) {
    const run = await findRun(db, code, now);
    if (!run) continue;
    const me = await findCrewMemberByToken(db, run.id, token);
    if (me && me.status === "joined") add(run, me.role);
  }
  if (user) {
    const rows = await db
      .select({ run: runs, role: crewMembers.role })
      .from(crewMembers)
      .innerJoin(runs, eq(crewMembers.runId, runs.id))
      .where(and(eq(crewMembers.userId, user.id), eq(crewMembers.status, "joined"), gt(runs.expiresAt, now)))
      .orderBy(desc(runs.createdAt))
      .limit(20);
    for (const { run, role } of rows) add(run, role);
  }
  return [...mine.values()].sort((a, b) => (b.cutoffAt ?? "").localeCompare(a.cutoffAt ?? ""));
}
