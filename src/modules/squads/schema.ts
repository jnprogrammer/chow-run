import { pgTable, pgEnum, uuid, text, timestamp, index, unique } from "drizzle-orm/pg-core";
import { users } from "../auth/schema.ts";

export const squadRole = pgEnum("squad_role", ["admin", "member"]);

/**
 * A standing group that does runs together. OPSEC: just a name its members choose.
 * Never a unit designation, location or base.
 */
export const squads = pgTable("squads", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  inviteCode: text("invite_code").notNull().unique(),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const squadMembers = pgTable(
  "squad_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    squadId: uuid("squad_id").notNull().references(() => squads.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    role: squadRole("role").notNull().default("member"),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("squad_members_squad_user_unique").on(t.squadId, t.userId), index("squad_members_user_id_idx").on(t.userId)],
);
