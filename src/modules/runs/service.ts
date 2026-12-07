/**
 * Run actions: start a run, join it, change orders, lock it, and read it.
 * Every write checks the caller's guest token; pages and route handlers stay thin
 * and only call these functions.
 */
import { and, eq, gt } from "drizzle-orm";
import { getDb, type Queryable } from "../../db/client.ts";
import { cleanText, InputError } from "../../lib/input.ts";
import { cleanDisplayName, findCrewMemberByToken, insertCrewMember, isValidAvatarSeed, listCrewMembers, type CrewMember } from "../crew/index.ts";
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
import { parseTaxPercent } from "../payments/index.ts";
import { listHandles, listPayments, listUserHandles, setHandle } from "../payments/server.ts";
import { isSquadMember } from "../squads/index.ts";
import { preferencesFor } from "../usuals/index.ts";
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

export type RunErrorCode = "not_found" | "too_many_items" | "item_not_found" | "needs_prices" | "nothing_to_do" | Denial;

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

export async function findRun(db: Queryable, code: string, now: Date): Promise<Run | null> {
  const normalised = normaliseCode(code);
  if (!/^[A-Z0-9]{4,12}$/.test(normalised)) return null;
  const [run] = await db
    .select()
    .from(runs)
    .where(and(eq(runs.shortCode, normalised), gt(runs.expiresAt, now)))
    .limit(1);
  return run ?? null;
}

/** Load the run and the caller, and check they may do `action`. (Internal to the runs block.) */
export async function authorise(db: Queryable, code: string, token: unknown, action: RunAction, now: Date) {
  const run = await findRun(db, code, now);
  if (!run) throw new RunError("not_found", "There's no run with that code.");
  const me = await findCrewMemberByToken(db, run.id, token);
  const active = me && me.status === "joined" ? me : null;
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
  /** "pay_first" (default) or "pay_after". */
  payMode?: unknown;
  /** Estimated tax for pay-first estimates, e.g. "8.25". */
  estTaxPercent?: unknown;
  /** Optional: start it for one of your squads (must be a member). */
  squadId?: unknown;
}

/** Who's starting or joining, if they're signed in. */
export interface Account {
  userId: string;
}

export async function createRun(
  input: CreateRunInput,
  now = new Date(),
  account: Account | null = null,
): Promise<{ run: Run; runner: CrewMember; token: string }> {
  const restaurantName = cleanText("restaurantName", input.restaurantName, { label: "Restaurant", max: RESTAURANT_MAX });
  const nickname = cleanText("nickname", input.nickname, { label: "Nickname", max: NICKNAME_MAX });
  if (!restaurantName && !nickname) throw new InputError("restaurantName", "Add a restaurant name or a nickname.");
  const displayName = cleanDisplayName(input.runnerName, "runnerName");
  let cutoffMinutes: number;
  try {
    cutoffMinutes = parseCutoffMinutes(input.cutoffMinutes);
  } catch (e) {
    throw new InputError("cutoffMinutes", (e as Error).message);
  }
  const avatarSeed = isValidAvatarSeed(input.avatarSeed) ? input.avatarSeed : newAvatarSeed();
  const payMode = input.payMode === "pay_after" ? "pay_after" : "pay_first";
  let estTaxBps: number;
  try {
    estTaxBps = parseTaxPercent(input.estTaxPercent) ?? 800;
  } catch (e) {
    throw new InputError("estTaxPercent", (e as Error).message);
  }
  let squadId: string | null = null;
  if (typeof input.squadId === "string" && input.squadId) {
    if (!account || !UUID.test(input.squadId) || !(await isSquadMember(getDb(), input.squadId, account.userId))) {
      throw new InputError("squadId", "You can only start runs for squads you're in.");
    }
    squadId = input.squadId;
  }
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
            payMode,
            estTaxBps,
            squadId,
          })
          .returning();
        const { member, token } = await insertCrewMember(tx, {
          runId: run!.id,
          role: "runner",
          displayName,
          avatarSeed,
          userId: account?.userId ?? null,
        });
        // Account holders: copy their saved Venmo / Cash App / PayPal / Zelle onto the run.
        if (account) {
          for (const h of await listUserHandles(tx, account.userId)) await setHandle(tx, run!.id, member.id, h.method, h.handle);
        }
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
  token: unknown,
  input: { displayName?: unknown; avatarSeed?: unknown },
  now = new Date(),
  account: Account | null = null,
): Promise<{ run: Run; member: CrewMember; token: string }> {
  const db = getDb();
  const { run } = await authorise(db, code, token, "join", now);
  const displayName = cleanDisplayName(input.displayName);
  const avatarSeed = isValidAvatarSeed(input.avatarSeed) ? input.avatarSeed : newAvatarSeed();
  const created = await insertCrewMember(db, { runId: run.id, role: "crew", displayName, avatarSeed, userId: account?.userId ?? null });
  return { run, ...created };
}

// ---------- orders ----------

/** Add an item, or edit one of your own when `itemId` is given. */
export async function saveOrderItem(code: string, token: unknown, raw: Record<string, unknown>, itemId?: unknown, now = new Date()) {
  const db = getDb();
  const { me } = await authorise(db, code, token, "order", now);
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

export async function removeOrderItem(code: string, token: unknown, itemId: unknown, now = new Date()): Promise<void> {
  const db = getDb();
  const { me } = await authorise(db, code, token, "order", now);
  const ok = typeof itemId === "string" && UUID.test(itemId) && (await deleteOrderItem(db, me!.id, itemId));
  if (!ok) throw new RunError("item_not_found", "That item isn't yours to remove.");
}

// ---------- runner controls ----------

export async function lockRun(code: string, token: unknown, now = new Date()): Promise<void> {
  const db = getDb();
  const { run } = await authorise(db, code, token, "lock", now);
  await db.update(runs).set({ status: "locked" }).where(and(eq(runs.id, run.id), eq(runs.status, "open")));
}

export async function extendCutoff(code: string, token: unknown, now = new Date()): Promise<Date> {
  const db = getDb();
  const { run } = await authorise(db, code, token, "extend", now);
  const cutoffAt = extendedCutoff(run.cutoffAt, now);
  await db.update(runs).set({ cutoffAt }).where(and(eq(runs.id, run.id), eq(runs.status, "open")));
  return cutoffAt;
}

// ---------- reading ----------

/** Save the lock once the cutoff has passed (M1 does it on read; the worker can later). */
export async function syncAutoLock(db: Queryable, run: Run, now: Date): Promise<Run> {
  const status = effectiveStatus(run, now);
  if (status === run.status) return run;
  await db.update(runs).set({ status }).where(and(eq(runs.id, run.id), eq(runs.status, run.status)));
  return { ...run, status };
}

/** The run as this viewer may see it, or null if there's no such run. */
export async function getRunView(code: string, token: unknown, platform: Platform, now = new Date()): Promise<RunView | null> {
  const db = getDb();
  const found = await findRun(db, code, now);
  if (!found) return null;
  const run = await syncAutoLock(db, found, now);
  const me = await findCrewMemberByToken(db, run.id, token);
  const members = await listCrewMembers(db, run.id);
  const items = await listItemsForMembers(db, members.map((m) => m.id));
  const [paymentRows, handleRows] = await Promise.all([listPayments(db, run.id), listHandles(db, run.id)]);
  // Allergies and things to avoid: only loaded for (and shown to) the runner.
  const prefs =
    me?.role === "runner" ? await preferencesFor(db, members.flatMap((m) => (m.userId ? [m.userId] : []))) : new Map<string, { kind: "allergy" | "avoid" | "substitute"; value: string }[]>();
  return buildRunView(
    {
      run: {
        ...run,
        receipt:
          run.receiptSubtotalCents === null
            ? null
            : { subtotalCents: run.receiptSubtotalCents, taxCents: run.taxCents, restaurantTipCents: run.restaurantTipCents },
      },
      payments: paymentRows,
      handles: handleRows.filter((h) => h.crewMemberId !== null),
      members: members.map((m) => ({
        id: m.id,
        role: m.role,
        displayName: m.displayName,
        avatarSeed: m.avatarSeed,
        status: m.status,
        preferences: m.userId ? (prefs.get(m.userId) ?? []) : [],
      })),
      items: items.map((i) => ({
        id: i.id,
        crewMemberId: i.crewMemberId,
        itemName: i.itemName,
        options: i.options,
        notes: i.notes,
        backupChoice: i.backupChoice,
        qty: i.qty,
        priceCents: i.priceCents,
        pickupStatus: i.pickupStatus,
        substituteNote: i.substituteNote,
        substitutePriceCents: i.substitutePriceCents,
      })),
    },
    me?.id ?? null,
    now,
    platform,
  );
}

export interface MyRun {
  code: string;
  title: string;
  status: RunStatus;
  role: "runner" | "crew";
  cutoffAt: string | null;
}

/** "Your active runs" on the home screen, from the run cookies on this device. */
export async function listMyRuns(tokens: { code: string; token: string }[], now = new Date()): Promise<MyRun[]> {
  const db = getDb();
  const mine: MyRun[] = [];
  for (const { code, token } of tokens.slice(0, 20)) {
    const run = await findRun(db, code, now);
    if (!run) continue;
    const status = effectiveStatus(run, now);
    if (status === "closed") continue;
    const me = await findCrewMemberByToken(db, run.id, token);
    if (!me || me.status !== "joined") continue;
    mine.push({ code: run.shortCode, title: run.title, status, role: me.role, cutoffAt: run.cutoffAt?.toISOString() ?? null });
  }
  return mine.sort((a, b) => (b.cutoffAt ?? "").localeCompare(a.cutoffAt ?? ""));
}
