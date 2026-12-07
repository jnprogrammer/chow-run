import { pgTable, pgEnum, uuid, text, timestamp, jsonb, index, unique } from "drizzle-orm/pg-core";
import { users } from "../auth/schema.ts";

/** One saved order per person per restaurant: "My usual". */
export const usuals = pgTable(
  "usuals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    restaurantKey: text("restaurant_key").notNull(), // normalised name, e.g. "mcdonalds"
    restaurantName: text("restaurant_name").notNull(),
    items: jsonb("items").$type<UsualItem[]>().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("usuals_user_restaurant_unique").on(t.userId, t.restaurantKey)],
);

export const preferenceKind = pgEnum("preference_kind", ["allergy", "avoid", "substitute"]);

/** Allergies, things to avoid and default swaps. Shown to the runner of runs you join. */
export const preferences = pgTable(
  "preferences",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    kind: preferenceKind("kind").notNull(),
    value: text("value").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("preferences_user_id_idx").on(t.userId)],
);

export interface UsualItem {
  itemName: string;
  options: string | null;
  notes: string | null;
  backupChoice: string | null;
  qty: number;
  priceCents: number | null;
}
