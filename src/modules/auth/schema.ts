import { pgTable, uuid, text, timestamp, index } from "drizzle-orm/pg-core";

/** Optional accounts. Guests can join runs without one. */
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").unique(), // lower-cased; nullable so the column can be cleared
  displayName: text("display_name").notNull(), // "" until the person picks one
  avatarSeed: text("avatar_seed").notNull(), // random; never derived from name/email
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Email sign-in links. Only the token's hash is stored; each link works once. */
export const magicLinks = pgTable(
  "magic_links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
  },
  (t) => [index("magic_links_email_idx").on(t.email)],
);

/** Signed-in sessions, kept in the database so the app servers stay stateless. */
export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("sessions_user_id_idx").on(t.userId)],
);
