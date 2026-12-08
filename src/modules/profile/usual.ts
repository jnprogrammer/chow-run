/**
 * "My usual": a saved order for one restaurant. Pure: no database.
 */
import { InputError, requireText } from "../../lib/input.ts";
import { parseOrderItem, type OrderItemInput } from "../orders/index.ts";

export type UsualItem = OrderItemInput;

export const MAX_USUAL_ITEMS = 25;
export const RESTAURANT_NAME_MAX = 60;

/**
 * Restaurants are free text, so match them loosely: case, spaces, apostrophes and
 * dashes don't matter. "Chick-fil-A", "chick fil a" and "ChickFilA" are one place.
 */
export function restaurantKey(name: string | null | undefined): string | null {
  const key = (name ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // é -> e
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  return key || null;
}

export function cleanRestaurantName(value: unknown): string {
  const name = requireText("restaurantName", value, { label: "Restaurant", max: RESTAURANT_NAME_MAX });
  if (!restaurantKey(name)) throw new InputError("restaurantName", "Restaurant needs at least one letter or number.");
  return name;
}

/** Check a whole saved order, item by item, with the same rules as ordering on a run. */
export function parseUsualItems(raw: unknown): UsualItem[] {
  if (!Array.isArray(raw) || raw.length === 0) throw new InputError("items", "Add at least one item.");
  if (raw.length > MAX_USUAL_ITEMS) throw new InputError("items", `A usual can have up to ${MAX_USUAL_ITEMS} items.`);
  return raw.map((item) => {
    if (!item || typeof item !== "object") throw new InputError("items", "That item doesn't look right.");
    const r = item as Record<string, unknown>;
    // Saved items carry priceCents; the order form sends a price string. Accept both.
    const price = typeof r.priceCents === "number" ? (r.priceCents / 100).toFixed(2) : r.price;
    return parseOrderItem({ ...r, qty: r.qty === undefined ? undefined : String(r.qty), price });
  });
}
