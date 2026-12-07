import { pgTable, pgEnum, uuid, text, integer, timestamp } from "drizzle-orm/pg-core";
import { runs } from "../runs/schema.ts";
import { crewMembers } from "../crew/schema.ts";
import { users } from "../auth/schema.ts";

export const paymentStatus = pgEnum("payment_status", ["owed", "sent", "confirmed"]);
export const paymentMethod = pgEnum("payment_method", ["venmo", "cashapp", "paypal", "zelle", "cash"]);

/** Tracking only. Chow Run never moves money. */
export const payments = pgTable("payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  runId: uuid("run_id").notNull().references(() => runs.id, { onDelete: "cascade" }),
  crewMemberId: uuid("crew_member_id").notNull().unique().references(() => crewMembers.id, { onDelete: "cascade" }),
  shareCents: integer("share_cents").notNull(),
  runnerTipCents: integer("runner_tip_cents").notNull().default(0), // visible to tipper + runner only
  status: paymentStatus("status").notNull().default("owed"),
  method: paymentMethod("method"),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
});

/** Where a runner accepts money. Shown only to the crew on runs they're running. */
export const paymentHandles = pgTable("payment_handles", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  runId: uuid("run_id").references(() => runs.id, { onDelete: "cascade" }), // guest runners
  method: paymentMethod("method").notNull(),
  handle: text("handle").notNull(),
});
