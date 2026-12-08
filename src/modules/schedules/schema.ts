import { pgTable, uuid, text, integer, timestamp, index } from "drizzle-orm/pg-core";
import { users } from "../auth/schema.ts";
import { squads } from "../squads/schema.ts";

/**
 * A squad's regular run ("Taco Tuesday"). At the set time the worker asks the squad
 * whether anyone's running; it never picks a runner or starts a run on its own.
 *
 * OPSEC: no time zone is stored. The browser turns its local day and time into UTC
 * before saving, so the schedule says nothing about where the squad is. The price is
 * that a clock change (daylight saving) moves the alert by an hour until someone edits it.
 */
export const squadSchedules = pgTable(
  "squad_schedules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    squadId: uuid("squad_id").notNull().references(() => squads.id, { onDelete: "cascade" }),
    restaurantName: text("restaurant_name").notNull(),
    days: integer("days").notNull(), // bitmask of UTC weekdays, bit 0 = Sunday
    minuteUtc: integer("minute_utc").notNull(), // 0..1439
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    lastPromptedAt: timestamp("last_prompted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("squad_schedules_squad_id_idx").on(t.squadId)],
);
