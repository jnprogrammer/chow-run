import { pgTable, uuid, text, timestamp, index } from "drizzle-orm/pg-core";
import { users } from "../auth/schema.ts";
import { crewMembers } from "../crew/schema.ts";

/**
 * A browser that asked for alerts. Tied to an account (alerts for your squads) or to one
 * spot on a run (guests). Keys are kept for possible encrypted payloads later; today we
 * only send empty "tickle" pushes.
 */
export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    crewMemberId: uuid("crew_member_id").references(() => crewMembers.id, { onDelete: "cascade" }),
    endpoint: text("endpoint").notNull().unique(),
    p256dh: text("p256dh"),
    auth: text("auth"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("push_subscriptions_user_id_idx").on(t.userId), index("push_subscriptions_crew_member_id_idx").on(t.crewMemberId)],
);

/** The message itself. The phone fetches it from here after a tickle; it never rides in the push. */
export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    crewMemberId: uuid("crew_member_id").references(() => crewMembers.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body").notNull(),
    url: text("url").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
  },
  (t) => [index("notifications_user_id_idx").on(t.userId), index("notifications_crew_member_id_idx").on(t.crewMemberId)],
);
