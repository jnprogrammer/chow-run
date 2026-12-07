/** All money in Chow Run is stored and computed as integer cents. */
export type Cents = number;

export function assertCents(value: number, label = "amount"): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a non-negative whole number of cents, got ${value}`);
  }
}

/** 1250 -> "12.50" (for payment links). */
export function toDecimalString(cents: Cents): string {
  assertCents(cents);
  const dollars = Math.floor(cents / 100);
  const rest = String(cents % 100).padStart(2, "0");
  return `${dollars}.${rest}`;
}

/** 1250 -> "$12.50" (for display). */
export function formatUsd(cents: Cents): string {
  return `$${toDecimalString(cents)}`;
}
