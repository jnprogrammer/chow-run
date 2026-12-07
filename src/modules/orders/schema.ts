import { pgTable, uuid, text, integer, timestamp } from "drizzle-orm/pg-core";
import { crewMembers } from "../crew/schema.ts";

export const orderItems = pgTable("order_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  crewMemberId: uuid("crew_member_id").notNull().references(() => crewMembers.id, { onDelete: "cascade" }),
  itemName: text("item_name").notNull(),
  options: text("options"), // "large, Dr Pepper"
  notes: text("notes"), // "no onions"
  qty: integer("qty").notNull().default(1),
  priceCents: integer("price_cents"), // optional; the runner can fill it in from the receipt
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
