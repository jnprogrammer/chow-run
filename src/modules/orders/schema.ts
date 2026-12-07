import { pgTable, pgEnum, uuid, text, integer, timestamp, index } from "drizzle-orm/pg-core";
import { crewMembers } from "../crew/schema.ts";

export const pickupStatus = pgEnum("pickup_status", ["pending", "got", "substituted", "unavailable"]);

export const orderItems = pgTable("order_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  crewMemberId: uuid("crew_member_id").notNull().references(() => crewMembers.id, { onDelete: "cascade" }),
  itemName: text("item_name").notNull(),
  options: text("options"), // "large, Dr Pepper"
  notes: text("notes"), // "no onions"
  qty: integer("qty").notNull().default(1),
  priceCents: integer("price_cents"), // optional; the runner can fill it in from the receipt
  backupChoice: text("backup_choice"), // "if no McFlurry, get a sundae"
  pickupStatus: pickupStatus("pickup_status").notNull().default("pending"),
  substituteNote: text("substitute_note"),
  substitutePriceCents: integer("substitute_price_cents"), // each; null keeps the original price
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("order_items_crew_member_id_idx").on(t.crewMemberId)]);
