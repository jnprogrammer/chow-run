import { pgTable, pgEnum, uuid, text, timestamp } from "drizzle-orm/pg-core";
import { runs } from "../runs/schema.ts";
import { users } from "../auth/schema.ts";

export const crewRole = pgEnum("crew_role", ["runner", "crew"]);

/** Everyone on a run, runner included. Guests and account holders join the same way. */
export const crewMembers = pgTable("crew_members", {
  id: uuid("id").primaryKey().defaultRandom(),
  runId: uuid("run_id").notNull().references(() => runs.id, { onDelete: "cascade" }),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  role: crewRole("role").notNull().default("crew"),
  displayName: text("display_name").notNull(),
  avatarSeed: text("avatar_seed").notNull(),
  guestTokenHash: text("guest_token_hash"), // lets a guest come back and edit; only the hash is stored
  joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
});
