/**
 * Background worker: a separate process from the web app, built from the same code.
 * Every 30 seconds it:
 *   - locks runs whose cutoff has passed
 *   - sends "cutoff in 10 min" alerts
 *   - asks squads "anyone running?" when a regular run comes round
 *   - deletes expired run data (OPSEC retention), old alerts, expired sessions and links
 *
 * A Postgres advisory lock means only one worker does a tick at a time, so you can run
 * several copies (e.g. on Kubernetes) safely. No job queue library needed yet; pg-boss
 * can come in if jobs ever need retries or scheduling beyond this.
 *
 * Run with: npm run worker        (or: npm run worker -- --once  for a single tick)
 */
import { sql } from "drizzle-orm";
import { getDb } from "../db/client.ts";
import { autoLockDue, purgeExpiredRuns, sendCutoffReminders } from "../modules/runs/jobs.ts";
import { purgeAuth } from "../modules/auth/index.ts";
import { purgeNotifications } from "../modules/notify/index.ts";
import { promptRegularRuns } from "../modules/schedules/jobs.ts";

const TICK_MS = 30_000;
const LOCK_ID = 4_242_017; // any constant; shared by every worker
const NOTIFICATION_DAYS = 7;

export async function tick(now = new Date()): Promise<{ ran: boolean; locked: number; reminded: number; prompted: number; purged: number }> {
  return getDb().transaction(async (tx) => {
    const rows = await tx.execute<{ locked: boolean }>(sql`select pg_try_advisory_xact_lock(${LOCK_ID}) as locked`);
    if (!rows[0]?.locked) return { ran: false, locked: 0, reminded: 0, prompted: 0, purged: 0 };
    const locked = await autoLockDue(tx, now);
    const reminded = await sendCutoffReminders(tx, now);
    const prompted = await promptRegularRuns(tx, now);
    const purged = await purgeExpiredRuns(tx, now);
    await purgeNotifications(new Date(now.getTime() - NOTIFICATION_DAYS * 24 * 60 * 60_000), tx);
    await purgeAuth(tx, now);
    return { ran: true, locked, reminded, prompted, purged };
  });
}

async function main() {
  const once = process.argv.includes("--once");
  const run = async () => {
    try {
      const r = await tick();
      if (r.ran && (r.locked || r.reminded || r.prompted || r.purged)) {
        console.info(`worker: locked ${r.locked}, reminded ${r.reminded}, prompted ${r.prompted}, purged ${r.purged}`);
      }
      return r;
    } catch (e) {
      console.error("worker tick failed", e);
      if (once) process.exitCode = 1;
    }
  };
  if (once) {
    const r = await run();
    console.info(`worker: one tick ${r?.ran ? "done" : "skipped (another worker holds the lock)"}`);
    process.exit(process.exitCode ?? 0);
  }
  console.info("chow-run worker started");
  await run();
  const timer = setInterval(run, TICK_MS);
  const stop = () => {
    clearInterval(timer);
    process.exit(0);
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}

void main();
