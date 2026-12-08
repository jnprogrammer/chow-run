/** Squad menu rules. Pure: no database. */

export const MENU_SUGGESTIONS = 12;

export interface MenuEntry {
  itemName: string;
  options: string;
  priceCents: number | null;
  timesOrdered: number;
  lastOrderedAt: Date;
}

/** Most-ordered first, then most recent. */
export function rankMenu(entries: MenuEntry[], limit = MENU_SUGGESTIONS): MenuEntry[] {
  return [...entries]
    .sort((a, b) => b.timesOrdered - a.timesOrdered || b.lastOrderedAt.getTime() - a.lastOrderedAt.getTime())
    .slice(0, limit);
}

/** "#2 combo (large, Dr Pepper) · $10.49" */
export function menuLabel(e: { itemName: string; options: string; priceCents: number | null }): string {
  const price = e.priceCents === null ? "" : ` · $${(e.priceCents / 100).toFixed(2)}`;
  return `${e.itemName}${e.options ? ` (${e.options})` : ""}${price}`;
}

/** Menus store a matching key ("taco bell"); show it as "Taco Bell". */
export function restaurantLabel(key: string): string {
  return key.replace(/\b[a-z]/g, (c) => c.toUpperCase());
}
