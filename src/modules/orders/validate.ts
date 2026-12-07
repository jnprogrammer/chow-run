import { cleanText, requireText, InputError } from "../../lib/input.ts";

export const ITEM_MAX = 80;
export const NOTES_MAX = 140;
export const QTY_MAX = 20;

/** What someone typed for one item, after checking. */
export interface OrderItemInput {
  itemName: string;
  options: string | null;
  notes: string | null;
  backupChoice: string | null;
  qty: number;
  priceCents: number | null;
}

/** "4.99", "$4.99", "4" -> cents. Empty -> null (price is optional in M1). */
export function parsePriceToCents(value: unknown): number | null {
  const raw = typeof value === "string" ? value.trim().replace(/^\$/, "").trim() : "";
  if (!raw) return null;
  const match = /^(\d{1,4})(?:\.(\d{1,2}))?$/.exec(raw);
  if (!match) throw new InputError("price", "Price should look like 4.99.");
  const dollars = Number(match[1]);
  const cents = Number((match[2] ?? "").padEnd(2, "0"));
  return dollars * 100 + cents;
}

export function parseQty(value: unknown): number {
  const raw = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim() : "";
  if (!raw) return 1;
  if (!/^\d+$/.test(raw)) throw new InputError("qty", "Quantity must be a whole number.");
  const qty = Number(raw);
  if (qty < 1 || qty > QTY_MAX) throw new InputError("qty", `Quantity must be between 1 and ${QTY_MAX}.`);
  return qty;
}

export function parseOrderItem(raw: Record<string, unknown>): OrderItemInput {
  return {
    itemName: requireText("itemName", raw.itemName, { label: "Item", max: ITEM_MAX }),
    options: cleanText("options", raw.options, { label: "Size and options", max: ITEM_MAX }),
    notes: cleanText("notes", raw.notes, { label: "Notes", max: NOTES_MAX }),
    backupChoice: cleanText("backupChoice", raw.backupChoice, { label: "Backup choice", max: ITEM_MAX }),
    qty: parseQty(raw.qty),
    priceCents: parsePriceToCents(raw.price),
  };
}
