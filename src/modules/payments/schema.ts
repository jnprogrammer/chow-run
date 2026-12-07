import { pgTable, pgEnum, uuid, text, integer, timestamp, index } from "drizzle-orm/pg-core";
import { runs } from "../runs/schema.ts";
import { crewMembers } from "../crew/schema.ts";
import { users } from "../auth/schema.ts";

export const paymentStatus = pgEnum("payment_status", ["owed", "sent", "confirmed"]);
export const paymentMethod = pgEnum("payment_method", ["venmo", "cashapp", "paypal", "zelle", "cash"]);
/** After the receipt: the small top-up or refund that evens things out. */
export const settlementStatus = pgEnum("settlement_status", ["open", "sent", "settled", "waived"]);

/** Tracking only. Chow Run never moves money. */
export const payments = pgTable("payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  runId: uuid("run_id").notNull().references(() => runs.id, { onDelete: "cascade" }),
  crewMemberId: uuid("crew_member_id").notNull().unique().references(() => crewMembers.id, { onDelete: "cascade" }),
  shareCents: integer("share_cents"), // unused: shares are worked out from the receipt when shown
  runnerTipCents: integer("runner_tip_cents").notNull().default(0), // visible to tipper + runner only
  // Pay-first prepayment ("I sent it" -> runner's "Got it").
  status: paymentStatus("status").notNull().default("owed"),
  prepaidCents: integer("prepaid_cents").notNull().default(0),
  method: paymentMethod("method"),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  // After the receipt: top-up or refund.
  settlementStatus: settlementStatus("settlement_status").notNull().default("open"),
  settlementMethod: paymentMethod("settlement_method"),
  settledAt: timestamp("settled_at", { withTimezone: true }),
  lastNudgedAt: timestamp("last_nudged_at", { withTimezone: true }), // runner's friendly reminder, at most daily
});

/**
 * Where someone accepts money on a run: the runner for payments, a crew member for refunds.
 * A runner's handles are shown to their crew; a crew member's only to the runner.
 */
export const paymentHandles = pgTable("payment_handles", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  runId: uuid("run_id").references(() => runs.id, { onDelete: "cascade" }), // guest runners
  crewMemberId: uuid("crew_member_id").references(() => crewMembers.id, { onDelete: "cascade" }), // whose handle on this run
  method: paymentMethod("method").notNull(),
  handle: text("handle").notNull(),
}, (t) => [index("payment_handles_run_id_idx").on(t.runId)]);
