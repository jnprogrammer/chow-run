import { pgTable, pgEnum, uuid, text, integer, timestamp } from "drizzle-orm/pg-core";

export const runStatus = pgEnum("run_status", ["open", "locked", "picked_up", "closed"]);

/**
 * One trip to one restaurant. OPSEC: no address, coordinates, unit or base.
 * Only a free-text restaurant name (optional when nicknamed) and a title.
 */
export const runs = pgTable("runs", {
  id: uuid("id").primaryKey().defaultRandom(),
  shortCode: text("short_code").notNull().unique(),
  title: text("title").notNull(),
  restaurantName: text("restaurant_name"),
  nickname: text("nickname"),
  status: runStatus("status").notNull().default("open"),
  cutoffAt: timestamp("cutoff_at", { withTimezone: true }),
  taxCents: integer("tax_cents").notNull().default(0),
  restaurantTipCents: integer("restaurant_tip_cents").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});
