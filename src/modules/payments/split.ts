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

/** Quick-pick runner tip amounts. The default is always 0. */
export const RUNNER_TIP_PRESETS_CENTS: readonly Cents[] = [100, 200, 500];
