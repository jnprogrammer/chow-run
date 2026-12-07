import { toDecimalString, type Cents } from "./money.ts";

/**
 * Hand-off to the payment apps the crew already uses.
 * Chow Run never touches money. It only builds a link or shows what to copy.
 *
 * These link formats belong to the payment companies and can change.
 * Keep every format in this one file so a change is a one-line fix.
 */

export type PaymentMethod = "venmo" | "cashapp" | "paypal" | "zelle" | "cash";

export type PayAction =
  /** Open a link that launches the payment app with the amount filled in. */
  | { kind: "open"; url: string }
  /** No link exists (Zelle): show the recipient and amount with Copy buttons. */
  | { kind: "copy"; recipient: string; amount: string }
  /** Hand over cash; the runner marks it received. */
  | { kind: "in_person" };

const HANDLE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;

function cleanHandle(raw: string, prefixes: string[]): string {
  let handle = raw.trim();
  for (const prefix of prefixes) {
    if (handle.toLowerCase().startsWith(prefix)) handle = handle.slice(prefix.length);
  }
  if (!HANDLE.test(handle)) throw new Error(`Invalid payment handle: "${raw}"`);
  return handle;
}

export function payAction(
  method: PaymentMethod,
  handle: string,
  amountCents: Cents,
  note?: string,
): PayAction {
  const amount = toDecimalString(amountCents);

  switch (method) {
    case "venmo": {
      const user = cleanHandle(handle, ["https://venmo.com/u/", "https://venmo.com/", "venmo.com/u/", "venmo.com/", "@"]);
      const params = new URLSearchParams({ txn: "pay", amount });
      if (note) params.set("note", note);
      return { kind: "open", url: `https://venmo.com/${encodeURIComponent(user)}?${params}` };
    }
    case "cashapp": {
      const tag = cleanHandle(handle, ["https://cash.app/$", "cash.app/$", "$"]);
      return { kind: "open", url: `https://cash.app/$${encodeURIComponent(tag)}/${amount}` };
    }
    case "paypal": {
      const user = cleanHandle(handle, ["https://paypal.me/", "https://www.paypal.me/", "paypal.me/"]);
      return { kind: "open", url: `https://paypal.me/${encodeURIComponent(user)}/${amount}` };
    }
    case "zelle": {
      const recipient = handle.trim();
      if (!recipient) throw new Error("Zelle needs an email or phone number");
      return { kind: "copy", recipient, amount };
    }
    case "cash":
      return { kind: "in_person" };
  }
}
