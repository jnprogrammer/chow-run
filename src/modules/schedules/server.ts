/**
 * Regular runs, database side. Server code only; `./index.ts` stays pure for the browser.
 * Anyone in the squad can see the schedule; admins add and remove entries.
 */
import { and, asc, count, eq } from "drizzle-orm";
import { getDb } from "../../db/client.ts";
import { InputError, requireText } from "../../lib/input.ts";
import { squadRole } from "../squads/service.ts";
import { squadSchedules } from "./schema.ts";
import { maskToDays, SCHEDULES_PER_SQUAD } from "./rules.ts";

export const SCHEDULE_RESTAURANT_MAX = 60;
const UUID = /^[0-9a-f-]{36}$/i;

export interface Schedule {
  id: string;
  restaurantName: string;
  days: number; // UTC weekday mask
  minuteUtc: number;
}

export class ScheduleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ScheduleError";
  }
}

export async function listSchedules(squadId: string, userId: string): Promise<Schedule[]> {
  if (!UUID.test(squadId)) return [];
  const db = getDb();
  if (!(await squadRole(db, squadId, userId))) return [];
  return db
    .select({ id: squadSchedules.id, restaurantName: squadSchedules.restaurantName, days: squadSchedules.days, minuteUtc: squadSchedules.minuteUtc })
    .from(squadSchedules)
    .where(eq(squadSchedules.squadId, squadId))
    .orderBy(asc(squadSchedules.minuteUtc), asc(squadSchedules.createdAt));
}

/** `days` and `minuteUtc` arrive already in UTC (the browser converts). */
export async function addSchedule(squadId: string, adminId: string, input: { restaurantName: unknown; days: unknown; minuteUtc: unknown }): Promise<void> {
  const db = getDb();
  if (!UUID.test(squadId) || (await squadRole(db, squadId, adminId)) !== "admin") {
    throw new ScheduleError("Only squad admins can set regular runs.");
  }
  const restaurantName = requireText("restaurantName", input.restaurantName, { label: "Restaurant", max: SCHEDULE_RESTAURANT_MAX });
  const days = Number(input.days);
  if (!Number.isInteger(days) || days <= 0 || days > 0b1111111 || maskToDays(days).length === 0) {
    throw new InputError("days", "Pick at least one day.");
  }
  const minuteUtc = Number(input.minuteUtc);
  if (!Number.isInteger(minuteUtc) || minuteUtc < 0 || minuteUtc >= 1440) throw new InputError("time", "Pick a time.");
  const [existing] = await db.select({ n: count() }).from(squadSchedules).where(eq(squadSchedules.squadId, squadId));
  if ((existing?.n ?? 0) >= SCHEDULES_PER_SQUAD) throw new ScheduleError(`A squad can have up to ${SCHEDULES_PER_SQUAD} regular runs.`);
  await db.insert(squadSchedules).values({ squadId, restaurantName, days, minuteUtc, createdBy: adminId });
}

export async function removeSchedule(squadId: string, adminId: string, scheduleId: string): Promise<void> {
  const db = getDb();
  if (!UUID.test(squadId) || !UUID.test(scheduleId) || (await squadRole(db, squadId, adminId)) !== "admin") {
    throw new ScheduleError("Only squad admins can change regular runs.");
  }
  await db.delete(squadSchedules).where(and(eq(squadSchedules.id, scheduleId), eq(squadSchedules.squadId, squadId)));
}
