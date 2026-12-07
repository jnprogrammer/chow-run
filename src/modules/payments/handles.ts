/**
 * Where someone accepts money (a runner for payments, a crew member for refunds),
 * and the buttons the other person sees. Pure: no database.
 */
import { payAction, type PayAction, type PaymentMethod } from "./links.ts";
import type { Cents } from "./money.ts";

export const PAY_METHOD_LABELS: Record<PaymentMethod, string> = {
  venmo: "Venmo",
  cashapp: "Cash App",
  paypal: "PayPal",
  zelle: "Zelle",
  cash: "Cash",
};

/** Methods that need a handle. Cash never does. */
export const HANDLE_METHODS = ["venmo", "cashapp", "paypal", "zelle"] as const satisfies readonly PaymentMethod[];
export type HandleMethod = (typeof HANDLE_METHODS)[number];

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const PHONE = /^\+?[\d\s().-]{7,20}$/;

/** Check a handle someone typed. Returns the cleaned handle, null for empty, or throws RangeError. */
export function cleanPayHandle(method: string, value: unknown): string | null {
  if (!(HANDLE_METHODS as readonly string[]).includes(method)) throw new RangeError("Pick Venmo, Cash App, PayPal or Zelle.");
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return null;
  if (raw.length > 100) throw new RangeError("That handle is too long.");
  if (method === "zelle") {
    if (!EMAIL.test(raw) && !PHONE.test(raw)) throw new RangeError("Zelle needs the email or phone number your bank uses.");
    return raw;
  }
  try {
    // Throws for anything that can't become a safe link.
    payAction(method as PaymentMethod, raw, 100);
  } catch {
    throw new RangeError(`That doesn't look like a ${PAY_METHOD_LABELS[method as PaymentMethod]} handle.`);
  }
  return raw;
}

export interface PayOption {
  method: PaymentMethod;
  label: string;
  action: PayAction;
}

/**
 * The buttons for paying `amountCents` to someone with these handles, plus cash.
 * Bad handles are skipped rather than breaking the screen.
 */
export function payOptions(handles: { method: PaymentMethod; handle: string }[], amountCents: Cents, note?: string): PayOption[] {
  const options: PayOption[] = [];
  for (const method of HANDLE_METHODS) {
    const h = handles.find((x) => x.method === method);
    if (!h) continue;
    try {
      options.push({ method, label: PAY_METHOD_LABELS[method], action: payAction(method, h.handle, amountCents, note) });
    } catch {
      // skip
    }
  }
  options.push({ method: "cash", label: "Cash", action: { kind: "in_person" } });
  return options;
}
