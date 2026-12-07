import { pgTable, uuid, text, integer, timestamp, unique } from "drizzle-orm/pg-core";
import { squads } from "../squads/schema.ts";

/**
 * A squad's menu: what the squad has ordered at each restaurant, with the last price.
 * Built automatically from squad runs; only shown on that squad's runs. Free-text
 * restaurant names only: never looked up against a places database.
 */
export const menuItems = pgTable(
  "menu_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    squadId: uuid("squad_id").notNull().references(() => squads.id, { onDelete: "cascade" }),
    restaurantKey: text("restaurant_key").notNull(),
    itemName: text("item_name").notNull(),
    options: text("options").notNull().default(""), // "" when none, so the unique key works
    priceCents: integer("price_cents"),
    timesOrdered: integer("times_ordered").notNull().default(1),
    lastOrderedAt: timestamp("last_ordered_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("menu_items_squad_restaurant_item_unique").on(t.squadId, t.restaurantKey, t.itemName, t.options)],
);
