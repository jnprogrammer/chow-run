import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";

/** Optional accounts (v0.2). Guests can join runs without one. */
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").unique(), // nullable: no email required to exist
  displayName: text("display_name").notNull(),
  avatarSeed: text("avatar_seed").notNull(), // random; never derived from name/email
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
