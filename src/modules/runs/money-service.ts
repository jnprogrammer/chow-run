/**
 * Money and pickup actions on a run. Like service.ts: every call checks the caller's
 * guest token and the run's stage (rules.ts), and Chow Run never moves money itself:
 * these only record what people say they sent and received.
 */
import { eq } from "drizzle-orm";
import { getDb, type Queryable } from "../../db/client.ts";
import { cleanText, InputError } from "../../lib/input.ts";
import { listCrewMembers, setCrewStatus } from "../crew/index.ts";
import { listItemsForMembers, setPickupStatus } from "../orders/index.ts";
import {
  applySettleMove,
  cleanPayHandle,
  memberMoney,
  parseDollars,
  parseReceipt,
  parseTip,
  sharesFromReceipt,
  SETTLE_MOVES,
  type CostedItem,
  type PaymentMethod,
  type SettleMove,
} from "../payments/index.ts";
import { listPayments, setHandle, upsertPayment, type PaymentRow } from "../payments/server.ts";
import { runs } from "./schema.ts";
import { authorise, RunError, type Run } from "./service.ts";
import { paysFirst } from "./conflict-rules.ts";
import { foodsHere, notify } from "../notify/index.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const METHODS: readonly PaymentMethod[] = ["venmo", "cashapp", "paypal", "zelle", "cash"];
export const SUBSTITUTE_NOTE_MAX = 80;

function asMethod(value: unknown): PaymentMethod {
  if (typeof value === "string" && (METHODS as readonly string[]).includes(value)) return value as PaymentMethod;
  throw new InputError("method", "Pick how you paid.");
}

function inputError(field: string, e: unknown): InputError {
  return new InputError(field, e instanceof Error ? e.message : "Check that value.");
}

/** Everything needed to work out who owes what on this run right now. */
export async function moneyState(db: Queryable, run: Run) {
  const members = (await listCrewMembers(db, run.id)).filter((m) => m.status === "joined");
  const items = await listItemsForMembers(db, members.map((m) => m.id));
  const payments = await listPayments(db, run.id);
  const itemsByMember = new Map<string, CostedItem[]>(members.map((m) => [m.id, []]));
  for (const i of items) itemsByMember.get(i.crewMemberId)?.push(i);
  const receipt =
    run.receiptSubtotalCents === null
      ? null
      : { subtotalCents: run.receiptSubtotalCents, taxCents: run.taxCents, restaurantTipCents: run.restaurantTipCents };
  const shares = receipt ? sharesFromReceipt(Object.fromEntries(itemsByMember), receipt) : null;
  const paymentOf = (id: string): PaymentRow | undefined => payments.find((p) => p.crewMemberId === id);
  const paysFirstOf = (id: string) => {
    const m = members.find((x) => x.id === id);
    return paysFirst({ payMode: run.payMode, payFirstGuests: run.payFirstGuests, memberPayFirst: m?.payFirst ?? false, isGuest: !m?.userId });
  };
  const moneyOf = (id: string) => {
    const p = paymentOf(id);
    return memberMoney({
      items: itemsByMember.get(id) ?? [],
      estTaxBps: run.estTaxBps,
      tipCents: p?.runnerTipCents ?? 0,
      prepayStatus: paysFirstOf(id) ? (p?.status ?? "owed") : "owed",
      prepaidCents: p?.prepaidCents ?? 0,
      shareCents: shares ? (shares[id] ?? 0) : null,
      settlementStatus: p?.settlementStatus ?? "open",
    });
  };
  return { members, itemsByMember, payments, paymentOf, moneyOf, paysFirstOf };
}

// ---------- handles ----------

/** Save where you accept money on this run (runner) or where refunds should go (crew). Empty clears it. */
export async function savePayHandle(code: string, token: unknown, method: unknown, handle: unknown, now = new Date()): Promise<void> {
  const db = getDb();
  const { run, me } = await authorise(db, code, token, "handles", now);
  const m = typeof method === "string" ? method : "";
  let clean: string | null;
  try {
    clean = cleanPayHandle(m, handle);
  } catch (e) {
    throw inputError(`handle-${m}`, e);
  }
  await setHandle(db, run.id, me!.id, m as PaymentMethod, clean);
}

// ---------- before pickup ----------

/** Pick your runner tip. Private between you and the runner. */
export async function setRunnerTip(code: string, token: unknown, tip: unknown, now = new Date()): Promise<void> {
  const db = getDb();
  const { run, me } = await authorise(db, code, token, "tip", now);
  let tipCents: number;
  try {
    tipCents = parseTip(tip);
  } catch (e) {
    throw inputError("tip", e);
  }
  await upsertPayment(db, run.id, me!.id, { runnerTipCents: tipCents });
}

/** Pay-first: "I sent it". Records the estimate as it stands now; any change settles after the receipt. */
export async function markPrepaySent(code: string, token: unknown, method: unknown, now = new Date()): Promise<void> {
  const db = getDb();
  const { run, me } = await authorise(db, code, token, "prepay", now);
  const state = await moneyState(db, run);
  if (!state.paysFirstOf(me!.id)) throw new RunError("wrong_stage", "On this run, you pay after pickup.");
  const money = state.moneyOf(me!.id);
  if (money.prepayStatus !== "owed") return; // already sent: nothing to do
  if (money.estimateCents === null) throw new RunError("needs_prices", "Add a price to every item first, so the runner knows what to expect.");
  await upsertPayment(db, run.id, me!.id, {
    status: "sent",
    prepaidCents: money.estimateCents,
    method: asMethod(method),
    sentAt: now,
  });
}

/** Runner: "Got it" for a prepayment that was sent, or "Paid cash" for one that wasn't. */
export async function confirmPrepay(code: string, token: unknown, memberId: unknown, cash: boolean, now = new Date()): Promise<void> {
  const db = getDb();
  const { run } = await authorise(db, code, token, "confirm", now);
  const state = await moneyState(db, run);
  const member = typeof memberId === "string" && UUID.test(memberId) ? state.members.find((m) => m.id === memberId && m.role === "crew") : undefined;
  if (!member) throw new RunError("not_on_run", "That person isn't on this run.");
  const money = state.moneyOf(member.id);
  if (money.prepayStatus === "confirmed") return;
  if (money.prepayStatus === "sent") {
    await upsertPayment(db, run.id, member.id, { status: "confirmed", confirmedAt: now });
    return;
  }
  if (!cash) throw new RunError("nothing_to_do", "They haven't sent anything yet.");
  if (money.estimateCents === null) throw new RunError("needs_prices", "Their order needs prices before you can record cash.");
  await upsertPayment(db, run.id, member.id, {
    status: "confirmed",
    prepaidCents: money.estimateCents,
    method: "cash",
    sentAt: now,
    confirmedAt: now,
  });
}

/** Runner, at the cutoff: drop pay-first orders that weren't paid. They see a plain notice. */
export async function dropUnpaidOrders(code: string, token: unknown, now = new Date()): Promise<number> {
  const db = getDb();
  const { run } = await authorise(db, code, token, "drop_unpaid", now);
  const state = await moneyState(db, run);
  const unpaid = state.members.filter(
    (m) =>
      m.role === "crew" &&
      state.paysFirstOf(m.id) &&
      (state.itemsByMember.get(m.id)?.length ?? 0) > 0 &&
      state.moneyOf(m.id).prepayStatus === "owed",
  );
  await setCrewStatus(db, run.id, unpaid.map((m) => m.id), "dropped");
  return unpaid.length;
}

// ---------- pickup ----------

export interface PickupInput {
  status?: unknown;
  note?: unknown;
  price?: unknown;
}

/** Runner at the counter: got it, swapped it, or they were out. */
export async function markPickup(code: string, token: unknown, itemId: unknown, input: PickupInput, now = new Date()): Promise<void> {
  const db = getDb();
  const { run } = await authorise(db, code, token, "pickup", now);
  const status = input.status;
  if (status !== "pending" && status !== "got" && status !== "substituted" && status !== "unavailable") {
    throw new InputError("status", "Pick got, swapped or out.");
  }
  let substitutePriceCents: number | null = null;
  let substituteNote: string | null = null;
  if (status === "substituted") {
    substituteNote = cleanText("note", input.note, { label: "What they got instead", max: SUBSTITUTE_NOTE_MAX });
    try {
      substitutePriceCents = parseDollars(input.price, 99_999);
    } catch (e) {
      throw inputError("price", e);
    }
  }
  const members = (await listCrewMembers(db, run.id)).filter((m) => m.status === "joined");
  const ok =
    typeof itemId === "string" &&
    UUID.test(itemId) &&
    (await setPickupStatus(db, itemId, members.map((m) => m.id), { pickupStatus: status, substituteNote, substitutePriceCents }));
  if (!ok) throw new RunError("item_not_found", "That item isn't on this run.");
}

/** Runner: enter the receipt. Moves the run to "picked up"; can be corrected while settling. */
export async function enterReceipt(code: string, token: unknown, raw: { subtotal?: unknown; tax?: unknown; tip?: unknown }, now = new Date()): Promise<void> {
  const db = getDb();
  const { run } = await authorise(db, code, token, "receipt", now);
  let receipt;
  try {
    receipt = parseReceipt(raw);
  } catch (e) {
    throw inputError("subtotal", e);
  }
  // Once anyone has sent or settled a top-up or refund, changing the receipt would quietly
  // change what they owe. Keep it fixed from then on.
  if (run.status === "picked_up" && (await listPayments(db, run.id)).some((p) => p.settlementStatus !== "open")) {
    throw new RunError("nothing_to_do", "Someone has already settled up, so the receipt can't change now.");
  }
  await db
    .update(runs)
    .set({
      receiptSubtotalCents: receipt.subtotalCents,
      taxCents: receipt.taxCents,
      restaurantTipCents: receipt.restaurantTipCents,
      status: "picked_up",
      pickedUpAt: run.pickedUpAt ?? now,
    })
    .where(eq(runs.id, run.id));
  // First time only: "Food's here", with what each person still owes.
  if (run.status === "locked") {
    const after = { ...run, receiptSubtotalCents: receipt.subtotalCents, taxCents: receipt.taxCents, restaurantTipCents: receipt.restaurantTipCents };
    const state = await moneyState(db, after);
    for (const m of state.members.filter((x) => x.role === "crew")) {
      const s = state.moneyOf(m.id).settlement;
      await notify([{ crewMemberId: m.id, userId: m.userId }], foodsHere(run.title, run.shortCode, s?.kind === "top_up" ? s.cents : 0), db);
    }
  }
}

// ---------- settling up ----------

/**
 * A move on the top-up or refund after the receipt. Crew moves are about their own
 * payment; runner moves name the crew member. Waiving is only ever done by whoever is owed.
 */
export async function settleMove(
  code: string,
  token: unknown,
  move: unknown,
  opts: { memberId?: unknown; method?: unknown } = {},
  now = new Date(),
): Promise<void> {
  if (typeof move !== "string" || !(move in SETTLE_MOVES)) throw new InputError("move", "Unknown action.");
  const m = move as SettleMove;
  const by = SETTLE_MOVES[m].by;
  const db = getDb();
  const { run, me } = await authorise(db, code, token, by === "runner" ? "settle_runner" : "settle", now);
  const state = await moneyState(db, run);
  const targetId = by === "runner" ? opts.memberId : me!.id;
  const target =
    typeof targetId === "string" && UUID.test(targetId) ? state.members.find((x) => x.id === targetId && x.role === "crew") : undefined;
  if (!target) throw new RunError("not_on_run", "That person isn't on this run.");
  const next = applySettleMove(m, by, state.moneyOf(target.id));
  if (!next) throw new RunError("nothing_to_do", "That's already been taken care of.");
  const method = m === "topup_sent" || m === "refund_sent" ? asMethod(opts.method) : undefined;
  await upsertPayment(db, run.id, target.id, {
    settlementStatus: next,
    ...(method ? { settlementMethod: method } : {}),
    ...(next === "settled" || next === "waived" ? { settledAt: now } : {}),
  });
}

/** Runner: finish the run. */
export async function closeRun(code: string, token: unknown, now = new Date()): Promise<void> {
  const db = getDb();
  const { run } = await authorise(db, code, token, "close", now);
  await db.update(runs).set({ status: "closed" }).where(eq(runs.id, run.id));
}
