/**
 * Who owes what, at every stage of a run. Pure: no database.
 *
 * Pay-first (default): each crew member prepays an estimate (items + estimated tax + their
 * runner tip). After pickup the runner enters the receipt, the receipt total is split in
 * proportion to what each person actually got, and the gap between what they prepaid and
 * what they owe is settled as a small top-up or refund.
 *
 * Pay-after: nobody prepays, so the whole amount is settled after the receipt.
 */
import { assertCents, parseDollars, type Cents } from "./money.ts";
import { settle, upfrontEstimate, type Settlement } from "./split.ts";

export type PickupStatus = "pending" | "got" | "substituted" | "unavailable";
export type PrepayStatus = "owed" | "sent" | "confirmed";
export type SettlementStatus = "open" | "sent" | "settled" | "waived";

export interface CostedItem {
  qty: number;
  priceCents: number | null;
  pickupStatus: PickupStatus;
  substitutePriceCents: number | null;
}

/** What one item costs as it stands. Unavailable items cost nothing; substitutions may change the price. */
export function itemCost(item: CostedItem): { cents: Cents; priced: boolean } {
  if (item.pickupStatus === "unavailable") return { cents: 0, priced: true };
  const unit =
    item.pickupStatus === "substituted" && item.substitutePriceCents !== null ? item.substitutePriceCents : item.priceCents;
  if (unit === null) return { cents: 0, priced: false };
  return { cents: unit * item.qty, priced: true };
}

export function itemsCost(items: CostedItem[]): { cents: Cents; missingPrices: boolean } {
  let cents = 0;
  let missingPrices = false;
  for (const item of items) {
    const c = itemCost(item);
    cents += c.cents;
    if (!c.priced) missingPrices = true;
  }
  return { cents, missingPrices };
}

/**
 * Split `totalCents` in proportion to `weights`, to the cent, using the largest-remainder
 * method so the parts always add up to the total. All-zero weights split evenly.
 */
export function splitByWeight(weights: Record<string, Cents>, totalCents: Cents): Record<string, Cents> {
  assertCents(totalCents, "totalCents");
  const ids = Object.keys(weights);
  if (ids.length === 0) return {};
  for (const id of ids) assertCents(weights[id] ?? 0, `weights[${id}]`);
  const sum = ids.reduce((s, id) => s + (weights[id] ?? 0), 0);
  const w = ids.map((id) => (sum === 0 ? 1 : (weights[id] ?? 0)));
  const total = w.reduce((a, b) => a + b, 0);

  const parts = w.map((weight) => Math.floor((totalCents * weight) / total));
  const order = w
    .map((weight, index) => ({ index, remainder: (totalCents * weight) % total }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  let leftover = totalCents - parts.reduce((a, b) => a + b, 0);
  for (const { index } of order) {
    if (leftover === 0) break;
    parts[index] = (parts[index] ?? 0) + 1;
    leftover--;
  }
  return Object.fromEntries(ids.map((id, i) => [id, parts[i] ?? 0]));
}

export interface Receipt {
  subtotalCents: Cents;
  taxCents: Cents;
  restaurantTipCents: Cents;
}

export function receiptTotal(r: Receipt): Cents {
  return r.subtotalCents + r.taxCents + r.restaurantTipCents;
}

/** Check what the runner typed from the receipt. Throws RangeError with a friendly message. */
export function parseReceipt(raw: { subtotal?: unknown; tax?: unknown; tip?: unknown }): Receipt {
  const subtotalCents = parseDollars(raw.subtotal);
  if (subtotalCents === null || subtotalCents === 0) throw new RangeError("Enter the subtotal from the receipt.");
  return {
    subtotalCents,
    taxCents: parseDollars(raw.tax) ?? 0,
    restaurantTipCents: parseDollars(raw.tip) ?? 0,
  };
}

/**
 * Each person's real share of the receipt, by crew member id. The whole receipt total is
 * divided in proportion to what each person actually got, so menu prices that were a bit
 * off are evened out fairly and the shares always add up to the receipt exactly.
 */
export function sharesFromReceipt(itemsByMember: Record<string, CostedItem[]>, receipt: Receipt): Record<string, Cents> {
  const weights = Object.fromEntries(Object.entries(itemsByMember).map(([id, items]) => [id, itemsCost(items).cents]));
  return splitByWeight(weights, receiptTotal(receipt));
}

export const RUNNER_TIP_MAX_CENTS = 10_000;

/** A runner tip someone picked or typed. Empty means no tip. */
export function parseTip(value: unknown): Cents {
  return parseDollars(value, RUNNER_TIP_MAX_CENTS) ?? 0;
}

/** Estimated tax as typed ("8", "8.25") -> basis points. Between 0% and 20%. */
export function parseTaxPercent(value: unknown): number | null {
  const raw = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim().replace(/%$/, "").trim() : "";
  if (!raw) return null;
  const match = /^(\d{1,2})(?:\.(\d{1,2}))?$/.exec(raw);
  if (!match) throw new RangeError("Tax should look like 8 or 8.25.");
  const bps = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  if (bps > 2000) throw new RangeError("Estimated tax can't be more than 20%.");
  return bps;
}

/** 825 -> "8.25". */
export function formatTaxPercent(bps: number): string {
  return (bps / 100).toFixed(2).replace(/\.?0+$/, "");
}

export interface MemberMoneyInput {
  items: CostedItem[];
  estTaxBps: number;
  tipCents: Cents;
  prepayStatus: PrepayStatus;
  prepaidCents: Cents;
  /** Known once the runner enters the receipt. */
  shareCents: Cents | null;
  settlementStatus: SettlementStatus;
}

export interface MemberMoney {
  itemsCents: Cents;
  missingPrices: boolean;
  /** Up-front amount for pay-first runs; null until every item has a price. */
  estimateCents: Cents | null;
  tipCents: Cents;
  prepayStatus: PrepayStatus;
  /** What they've sent up front (0 if nothing yet). */
  paidCents: Cents;
  shareCents: Cents | null;
  /** Share + tip, once the receipt is in. */
  dueCents: Cents | null;
  /** After the receipt: even, a top-up they owe, or a refund they're owed. */
  settlement: Settlement | null;
  settlementStatus: SettlementStatus;
  /** True when nothing more needs to happen for this person. */
  done: boolean;
}

export function memberMoney(input: MemberMoneyInput): MemberMoney {
  const { cents: itemsCents, missingPrices } = itemsCost(input.items);
  const estimateCents =
    input.items.length > 0 && !missingPrices ? upfrontEstimate(itemsCents, input.estTaxBps, input.tipCents) : null;
  const paidCents = input.prepayStatus === "owed" ? 0 : input.prepaidCents;
  const settlement = input.shareCents === null ? null : settle(paidCents, input.shareCents, input.tipCents);
  const settlementStatus = settlement?.kind === "even" ? "settled" : input.settlementStatus;
  return {
    itemsCents,
    missingPrices,
    estimateCents,
    tipCents: input.tipCents,
    prepayStatus: input.prepayStatus,
    paidCents,
    shareCents: input.shareCents,
    dueCents: input.shareCents === null ? null : input.shareCents + input.tipCents,
    settlement,
    settlementStatus,
    done: settlement !== null && (settlementStatus === "settled" || settlementStatus === "waived"),
  };
}

/** Moves allowed on a settlement after the receipt, and by whom. */
export type SettleMove =
  | "topup_sent" // crew: I sent the top-up
  | "topup_received" // runner: got it
  | "topup_waived" // runner: don't worry about it
  | "refund_sent" // runner: I sent the refund
  | "refund_received" // crew: got it
  | "refund_kept"; // crew: keep it

export const SETTLE_MOVES: Record<SettleMove, { by: "runner" | "crew"; kind: "top_up" | "refund"; from: SettlementStatus[]; to: SettlementStatus }> = {
  topup_sent: { by: "crew", kind: "top_up", from: ["open"], to: "sent" },
  topup_received: { by: "runner", kind: "top_up", from: ["open", "sent"], to: "settled" },
  topup_waived: { by: "runner", kind: "top_up", from: ["open", "sent"], to: "waived" },
  refund_sent: { by: "runner", kind: "refund", from: ["open"], to: "sent" },
  refund_received: { by: "crew", kind: "refund", from: ["open", "sent"], to: "settled" },
  refund_kept: { by: "crew", kind: "refund", from: ["open", "sent"], to: "waived" },
};

/**
 * Can `by` make `move` on this settlement? Returns the new status, or null if not.
 * Waiving is only ever done by the person who is OWED the money.
 */
export function applySettleMove(move: SettleMove, by: "runner" | "crew", money: MemberMoney): SettlementStatus | null {
  const rule = SETTLE_MOVES[move];
  if (!rule || rule.by !== by) return null;
  if (money.settlement?.kind !== rule.kind) return null;
  if (!rule.from.includes(money.settlementStatus)) return null;
  return rule.to;
}
