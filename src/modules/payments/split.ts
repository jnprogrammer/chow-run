import { assertCents, type Cents } from "./money.ts";

export interface ReceiptInput {
  /** Each crew member's items total, keyed by crew member id. */
  itemsCents: Record<string, Cents>;
  taxCents: Cents;
  /** Tip paid to the restaurant (delivery or sit-down). Often 0 for pickup. */
  restaurantTipCents: Cents;
}

/**
 * Split a receipt across the crew.
 *
 * Each person's share = their items + a share of tax and restaurant tip,
 * in proportion to their items. Shares are rounded with the largest-remainder
 * method so they always add up to the receipt total exactly.
 *
 * Runner tips are NOT part of this. They're chosen per person and added on top.
 */
export function splitReceipt(input: ReceiptInput): Record<string, Cents> {
  const ids = Object.keys(input.itemsCents);
  assertCents(input.taxCents, "taxCents");
  assertCents(input.restaurantTipCents, "restaurantTipCents");
  for (const id of ids) assertCents(input.itemsCents[id] ?? 0, `itemsCents[${id}]`);
  if (ids.length === 0) return {};

  const extras = input.taxCents + input.restaurantTipCents;
  const subtotal = ids.reduce((sum, id) => sum + (input.itemsCents[id] ?? 0), 0);

  // If nobody entered prices, split the extras evenly.
  const weights = ids.map((id) => (subtotal === 0 ? 1 : (input.itemsCents[id] ?? 0)));
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  const floors: number[] = [];
  const remainders: { index: number; remainder: number }[] = [];
  weights.forEach((weight, index) => {
    const exactNumerator = extras * weight; // integer math avoids float drift
    floors.push(Math.floor(exactNumerator / totalWeight));
    remainders.push({ index, remainder: exactNumerator % totalWeight });
  });

  let leftover = extras - floors.reduce((a, b) => a + b, 0);
  remainders.sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (const { index } of remainders) {
    if (leftover === 0) break;
    floors[index] = (floors[index] ?? 0) + 1;
    leftover--;
  }

  const shares: Record<string, Cents> = {};
  ids.forEach((id, index) => {
    shares[id] = (input.itemsCents[id] ?? 0) + (floors[index] ?? 0);
  });
  return shares;
}

/** What a crew member sends the runner: their share plus their optional runner tip. */
export function amountToSend(shareCents: Cents, runnerTipCents: Cents, isRunner: boolean): Cents {
  assertCents(shareCents, "shareCents");
  assertCents(runnerTipCents, "runnerTipCents");
  return isRunner ? 0 : shareCents + runnerTipCents;
}

/** Default estimated sales tax for up-front estimates: 8.00%, in basis points. The runner can change it. */
export const DEFAULT_EST_TAX_BPS = 800;

/**
 * Pay-first: what a crew member pays before the runner leaves.
 * items + estimated tax (rounded up, so estimates lean slightly high) + their runner tip.
 */
export function upfrontEstimate(itemsCents: Cents, estTaxBps: number, runnerTipCents: Cents): Cents {
  assertCents(itemsCents, "itemsCents");
  assertCents(runnerTipCents, "runnerTipCents");
  if (!Number.isSafeInteger(estTaxBps) || estTaxBps < 0 || estTaxBps > 5000) {
    throw new RangeError(`estTaxBps must be 0–5000 (0–50%), got ${estTaxBps}`);
  }
  return itemsCents + Math.ceil((itemsCents * estTaxBps) / 10_000) + runnerTipCents;
}

export type Settlement =
  | { kind: "even" }
  /** The crew member owes the runner a bit more. */
  | { kind: "top_up"; cents: Cents }
  /** The runner owes the crew member a bit back. */
  | { kind: "refund"; cents: Cents };

/** Compare what someone prepaid with their real share + tip, after the receipt. */
export function settle(prepaidCents: Cents, shareCents: Cents, runnerTipCents: Cents): Settlement {
  assertCents(prepaidCents, "prepaidCents");
  const due = amountToSend(shareCents, runnerTipCents, false);
  if (due === prepaidCents) return { kind: "even" };
  return due > prepaidCents ? { kind: "top_up", cents: due - prepaidCents } : { kind: "refund", cents: prepaidCents - due };
}

/** Quick-pick runner tip amounts. The default is always 0. */
export const RUNNER_TIP_PRESETS_CENTS: readonly Cents[] = [100, 200, 500];
