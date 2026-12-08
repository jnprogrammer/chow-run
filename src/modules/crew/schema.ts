import { sql } from "drizzle-orm";
import { pgTable, pgEnum, uuid, text, timestamp, index, uniqueIndex } from "drizzle-orm/pg-core";
import { runs } from "../runs/schema.ts";
import { users } from "../auth/schema.ts";

export const crewRole = pgEnum("crew_role", ["runner", "crew"]);
export const crewStatus = pgEnum("crew_status", ["joined", "declined"]);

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
  joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("crew_members_run_id_idx").on(t.runId),
  // A signed-in person is on a run once, whichever device they use.
  uniqueIndex("crew_members_run_user_idx").on(t.runId, t.userId).where(sql`${t.userId} is not null`),
]);
