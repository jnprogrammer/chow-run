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

/**
 * What someone typed as a dollar amount -> cents. "4.99", "$4.99", "4", "4.5".
 * Empty -> null. Anything else -> RangeError (callers turn it into a friendly message).
 */
export function parseDollars(value: unknown, maxCents = 999_999): Cents | null {
  const raw = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim().replace(/^\$/, "").trim() : "";
  if (!raw) return null;
  const match = /^(\d{1,5})(?:\.(\d{1,2}))?$/.exec(raw);
  if (!match) throw new RangeError("Amounts should look like 4.99.");
  const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  if (cents > maxCents) throw new RangeError(`That's more than ${formatUsd(maxCents)}.`);
  return cents;
}

/** 1250 -> "$12.50" (for display). */
export function formatUsd(cents: Cents): string {
  return `$${toDecimalString(cents)}`;
}
