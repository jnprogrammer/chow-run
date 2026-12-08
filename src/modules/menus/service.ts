/** Squad menus: remember what the squad orders, suggest it next time. */
import { and, desc, eq, sql } from "drizzle-orm";
import type { Queryable } from "../../db/client.ts";
import { restaurantKey } from "../usuals/index.ts";
import { menuItems } from "./schema.ts";
import { rankMenu, MENU_SUGGESTIONS, type MenuEntry } from "./rules.ts";

/**
 * Remember an item ordered on a squad run. `fresh` counts a new order; an edit just
 * refreshes the price. Never throws: a menu hiccup must not stop someone ordering.
 */
export async function rememberMenuItem(
  db: Queryable,
  squadId: string,
  restaurantName: string | null,
  item: { itemName: string; options: string | null; priceCents: number | null },
  fresh: boolean,
  now = new Date(),
): Promise<void> {
  const key = restaurantKey(restaurantName);
  if (!key) return;
  try {
    await db
      .insert(menuItems)
      .values({ squadId, restaurantKey: key, itemName: item.itemName, options: item.options ?? "", priceCents: item.priceCents, lastOrderedAt: now })
      .onConflictDoUpdate({
        target: [menuItems.squadId, menuItems.restaurantKey, menuItems.itemName, menuItems.options],
        set: {
          lastOrderedAt: now,
          ...(item.priceCents !== null ? { priceCents: item.priceCents } : {}),
          ...(fresh ? { timesOrdered: sql`${menuItems.timesOrdered} + 1` } : {}),
        },
      });
  } catch (e) {
    console.error("menu remember failed", e);
  }
}

/** The squad's usual picks at this restaurant. */
export async function squadMenu(db: Queryable, squadId: string, restaurantName: string | null, limit = MENU_SUGGESTIONS): Promise<MenuEntry[]> {
  const key = restaurantKey(restaurantName);
  if (!key) return [];
  const rows = await db
    .select()
    .from(menuItems)
    .where(and(eq(menuItems.squadId, squadId), eq(menuItems.restaurantKey, key)))
    .limit(200);
  return rankMenu(rows, limit);
}

/** The squad's most-ordered items anywhere, for the squad page. */
export async function topSquadItems(db: Queryable, squadId: string, limit = 5): Promise<{ itemName: string; restaurantKey: string; timesOrdered: number }[]> {
  return db
    .select({ itemName: menuItems.itemName, restaurantKey: menuItems.restaurantKey, timesOrdered: menuItems.timesOrdered })
    .from(menuItems)
    .where(eq(menuItems.squadId, squadId))
    .orderBy(desc(menuItems.timesOrdered), desc(menuItems.lastOrderedAt))
    .limit(limit);
}
