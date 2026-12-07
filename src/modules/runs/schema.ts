import { pgTable, pgEnum, uuid, text, integer, timestamp, index, boolean } from "drizzle-orm/pg-core";
import { squads } from "../squads/schema.ts";

export const runStatus = pgEnum("run_status", ["open", "locked", "picked_up", "closed"]);
export const payMode = pgEnum("pay_mode", ["pay_first", "pay_after"]);

/**
 * One trip to one restaurant. OPSEC: no address, coordinates, unit or base.
 * Only a free-text restaurant name (optional when nicknamed) and a title.
 */
export const runs = pgTable(
  "runs",
  {
  id: uuid("id").primaryKey().defaultRandom(),
  shortCode: text("short_code").notNull().unique(),
  squadId: uuid("squad_id").references(() => squads.id, { onDelete: "set null" }), // optional standing group
  title: text("title").notNull(),
  restaurantName: text("restaurant_name"),
  nickname: text("nickname"),
  status: runStatus("status").notNull().default("open"),
  cutoffAt: timestamp("cutoff_at", { withTimezone: true }),
  payMode: payMode("pay_mode").notNull().default("pay_first"),
  payFirstGuests: boolean("pay_first_guests").notNull().default(false), // pay-after runs: guests still pay up front
  estTaxBps: integer("est_tax_bps").notNull().default(800), // estimated tax in basis points; used from M2
  taxCents: integer("tax_cents").notNull().default(0),
  restaurantTipCents: integer("restaurant_tip_cents").notNull().default(0),
  receiptSubtotalCents: integer("receipt_subtotal_cents"), // set when the runner enters the receipt
  pickedUpAt: timestamp("picked_up_at", { withTimezone: true }),
  cutoffReminderSentAt: timestamp("cutoff_reminder_sent_at", { withTimezone: true }), // worker: "cutoff in 10 min" sent
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
},
  (t) => [index("runs_squad_id_idx").on(t.squadId)],
);
