/**
 * The runner's consolidated list: everyone's items grouped so they can be read
 * to the cashier in one go, e.g. "3× #2 combo (large)", one of them "no pickles".
 * Pure: no database.
 */

export interface ItemForList {
  itemName: string;
  options: string | null;
  notes: string | null;
  backupChoice: string | null;
  qty: number;
  /** Display name of whoever ordered it (runner's view only). */
  who: string;
}

/** One way of making the item: same notes and backup. */
export interface Variant {
  notes: string | null;
  backupChoice: string | null;
  qty: number;
  who: string[];
}

export interface ItemGroup {
  key: string;
  itemName: string;
  options: string | null;
  qty: number;
  /** Plain version (no notes) first, then the rest in the order they were added. */
  variants: Variant[];
}

/** Case, spacing and trailing punctuation don't make a different item. */
export function normaliseForGrouping(text: string | null): string {
  return (text ?? "").toLowerCase().replace(/\s+/g, " ").replace(/[.!]+$/, "").trim();
}

export function consolidate(items: ItemForList[]): ItemGroup[] {
  const groups = new Map<string, ItemGroup>();
  for (const item of items) {
    const key = `${normaliseForGrouping(item.itemName)}|${normaliseForGrouping(item.options)}`;
    let group = groups.get(key);
    if (!group) {
      group = { key, itemName: item.itemName, options: item.options, qty: 0, variants: [] };
      groups.set(key, group);
    }
    group.qty += item.qty;

    const vKey = `${normaliseForGrouping(item.notes)}|${normaliseForGrouping(item.backupChoice)}`;
    let variant = group.variants.find(
      (v) => `${normaliseForGrouping(v.notes)}|${normaliseForGrouping(v.backupChoice)}` === vKey,
    );
    if (!variant) {
      variant = { notes: item.notes, backupChoice: item.backupChoice, qty: 0, who: [] };
      group.variants.push(variant);
    }
    variant.qty += item.qty;
    if (!variant.who.includes(item.who)) variant.who.push(item.who);
  }

  for (const group of groups.values()) {
    group.variants.sort((a, b) => Number(Boolean(a.notes || a.backupChoice)) - Number(Boolean(b.notes || b.backupChoice)));
  }
  // Biggest groups first: that's how people read a list to a cashier.
  return [...groups.values()].sort((a, b) => b.qty - a.qty || a.itemName.localeCompare(b.itemName));
}

/** "3× #2 combo (large)" */
export function groupLabel(group: Pick<ItemGroup, "qty" | "itemName" | "options">): string {
  return `${group.qty}× ${group.itemName}${group.options ? ` (${group.options})` : ""}`;
}

/** One line to read aloud for a variant: "1× #2 combo (large), no pickles". */
export function variantLabel(group: Pick<ItemGroup, "itemName" | "options">, variant: Variant): string {
  const base = `${variant.qty}× ${group.itemName}${group.options ? ` (${group.options})` : ""}`;
  return variant.notes ? `${base}, ${variant.notes}` : base;
}

/** "N orders": one order per crew member who has added at least one item. */
export function countOrders(itemCountsByMember: Iterable<number>): number {
  let n = 0;
  for (const count of itemCountsByMember) if (count > 0) n++;
  return n;
}

/** "1 order" / "3 orders". We count orders, never people. */
export function ordersLabel(n: number): string {
  return `${n} ${n === 1 ? "order" : "orders"}`;
}
