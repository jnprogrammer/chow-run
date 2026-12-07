/**
 * Run lifecycle rules: cutoff, lock and who may do what. Pure: no database.
 * Status flow: open -> locked -> picked_up -> closed (M1 covers open -> locked).
 */

export type RunStatus = "open" | "locked" | "picked_up" | "closed";
export type CrewRole = "runner" | "crew";

export const CUTOFF_QUICK_PICKS_MIN = [15, 30, 45] as const;
export const MAX_CUTOFF_MIN = 12 * 60;
export const EXTEND_BY_MIN = 10;
/** Detailed run data is purged after this (plan §5; still an open decision). */
export const RUN_RETENTION_DAYS = 30;

const MINUTE = 60_000;

/** Minutes from now until the cutoff, from a quick pick or a custom time the browser converted. */
export function parseCutoffMinutes(value: unknown): number {
  const n = typeof value === "number" ? value : Number(typeof value === "string" ? value.trim() : NaN);
  if (!Number.isInteger(n) || n < 1 || n > MAX_CUTOFF_MIN) {
    throw new RangeError(`Cutoff must be between 1 minute and ${MAX_CUTOFF_MIN / 60} hours from now.`);
  }
  return n;
}

export function cutoffFromNow(minutes: number, now: Date): Date {
  return new Date(now.getTime() + minutes * MINUTE);
}

export function runExpiry(now: Date): Date {
  return new Date(now.getTime() + RUN_RETENTION_DAYS * 24 * 60 * MINUTE);
}

/** An open run whose cutoff has passed is locked, even before anyone saves that. */
export function effectiveStatus(run: { status: RunStatus; cutoffAt: Date | null }, now: Date): RunStatus {
  if (run.status === "open" && run.cutoffAt && now.getTime() >= run.cutoffAt.getTime()) return "locked";
  return run.status;
}

/** Push the cutoff back. If it already passed, count from now. */
export function extendedCutoff(cutoffAt: Date | null, now: Date, minutes = EXTEND_BY_MIN): Date {
  const from = Math.max(cutoffAt?.getTime() ?? 0, now.getTime());
  return new Date(from + minutes * MINUTE);
}

/** Whole minutes left, rounded up, never negative. */
export function minutesLeft(cutoffAt: Date | null, now: Date): number | null {
  if (!cutoffAt) return null;
  return Math.max(0, Math.ceil((cutoffAt.getTime() - now.getTime()) / MINUTE));
}

export type RunAction = "join" | "order" | "lock" | "extend";

export type Denial = "not_on_run" | "runner_only" | "run_locked" | "already_joined";

/**
 * Who may do what. `role` is the viewer's role on THIS run (null = not on it yet).
 * Returns null when allowed, or the reason it isn't.
 */
export function denialFor(action: RunAction, role: CrewRole | null, status: RunStatus): Denial | null {
  if (status !== "open") return "run_locked";
  switch (action) {
    case "join":
      return role ? "already_joined" : null;
    case "order":
      return role ? null : "not_on_run";
    case "lock":
    case "extend":
      if (!role) return "not_on_run";
      return role === "runner" ? null : "runner_only";
  }
}

export const DENIAL_MESSAGES: Record<Denial, string> = {
  not_on_run: "Join the run first.",
  runner_only: "Only the runner can do that.",
  run_locked: "This run is locked. Orders can't change now.",
  already_joined: "You're already on this run.",
};
