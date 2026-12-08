import { pgTable, pgEnum, uuid, text, timestamp, jsonb, index, uniqueIndex } from "drizzle-orm/pg-core";
import { users } from "../auth/schema.ts";
import type { UsualItem } from "./usual.ts";

/**
 * "My usual": one saved order per restaurant, filled in with one tap on any run there.
 * Restaurants are free text, so they're matched by a normalised key ("chickfila").
 */
export const usuals = pgTable(
  "usuals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    restaurantKey: text("restaurant_key").notNull(),
    restaurantName: text("restaurant_name").notNull(), // as the person typed it, for display
    items: jsonb("items").$type<UsualItem[]>().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("usuals_user_restaurant_idx").on(t.userId, t.restaurantKey)],
);

export const preferenceKind = pgEnum("preference_kind", ["allergy", "avoid", "substitute"]);

/** Allergies, things to avoid and default swaps. Shown only to the runner of a run they join. */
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
