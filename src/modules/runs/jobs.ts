/**
 * Background jobs, run by src/worker. Each is safe to run again (idempotent) and safe
 * if two workers overlap: the worker holds a Postgres advisory lock for each tick.
 */
import { and, eq, gt, isNull, lt, lte } from "drizzle-orm";
import type { Queryable } from "../../db/client.ts";
import { listCrewMembers } from "../crew/index.ts";
import { cutoffSoon, notify } from "../notify/index.ts";
import { runs } from "./schema.ts";

export const CUTOFF_REMINDER_MIN = 10;

/** Lock open runs whose cutoff has passed (the app also does this on read). */
export async function autoLockDue(db: Queryable, now: Date): Promise<number> {
  const rows = await db
    .update(runs)
    .set({ status: "locked" })
    .where(and(eq(runs.status, "open"), lte(runs.cutoffAt, now)))
    .returning({ id: runs.id });
  return rows.length;
}

/** "Cutoff in 10 min" to everyone on a run, once. */
export async function sendCutoffReminders(db: Queryable, now: Date): Promise<number> {
  const soon = new Date(now.getTime() + CUTOFF_REMINDER_MIN * 60_000);
  // Claim the runs first, so a reminder is never sent twice.
  const due = await db
    .update(runs)
    .set({ cutoffReminderSentAt: now })
    .where(and(eq(runs.status, "open"), isNull(runs.cutoffReminderSentAt), gt(runs.cutoffAt, now), lte(runs.cutoffAt, soon)))
    .returning();
  for (const run of due) {
    const minutes = Math.max(1, Math.ceil(((run.cutoffAt?.getTime() ?? now.getTime()) - now.getTime()) / 60_000));
    const members = (await listCrewMembers(db, run.id)).filter((m) => m.status === "joined");
    await notify(
      members.map((m) => ({ crewMemberId: m.id, userId: m.userId })),
      cutoffSoon(run.title, run.shortCode, minutes),
      db,
    );
  }
  return due.length;
}

/**
 * OPSEC retention: delete runs past their expiry. Their crew, orders, payments, handles,
 * alerts and push subscriptions go with them (foreign keys cascade).
 */
export async function purgeExpiredRuns(db: Queryable, now: Date): Promise<number> {
  const rows = await db.delete(runs).where(lt(runs.expiresAt, now)).returning({ id: runs.id });
  return rows.length;
}
