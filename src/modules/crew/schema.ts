import { pgTable, pgEnum, uuid, text, integer, timestamp, index, boolean } from "drizzle-orm/pg-core";
import { runs } from "../runs/schema.ts";
import { users } from "../auth/schema.ts";

export const crewRole = pgEnum("crew_role", ["runner", "crew"]);
export const appealStatus = pgEnum("appeal_status", ["pending", "accepted"]);
export const crewStatus = pgEnum("crew_status", ["joined", "declined", "dropped"]); // dropped: unpaid at the cutoff on a pay-first run

/** Everyone on a run, runner included. Guests and account holders join the same way. */
export const crewMembers = pgTable("crew_members", {
  id: uuid("id").primaryKey().defaultRandom(),
  runId: uuid("run_id").notNull().references(() => runs.id, { onDelete: "cascade" }),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  role: crewRole("role").notNull().default("crew"),
  displayName: text("display_name").notNull(),
  avatarSeed: text("avatar_seed").notNull(),
  status: crewStatus("status").notNull().default("joined"),
  guestTokenHash: text("guest_token_hash"), // lets a guest come back and edit; only the hash is stored
  payFirst: boolean("pay_first").notNull().default(false), // runner asked this person to pay up front
  warningAck: boolean("warning_ack").notNull().default(false), // runner saw the payment-history warning and let them in
  // One appeal per run after being declined: pay up front, optional pre-tip, short note.
  appealStatus: appealStatus("appeal_status"),
  appealNote: text("appeal_note"),
  appealTipCents: integer("appeal_tip_cents"),
  appealedAt: timestamp("appealed_at", { withTimezone: true }),
  joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("crew_members_run_id_idx").on(t.runId)]);
