/**
 * Background worker: a separate process from the web app, built from the same code.
 *
 * Planned jobs (added in later milestones, queued in Postgres with pg-boss):
 *   - cutoff reminders and "run started" push notifications (M5)
 *   - purging expired run data (OPSEC retention rule)
 *
 * Run with: npm run worker
 */
console.info("chow-run worker: no jobs registered yet. Exiting.");
