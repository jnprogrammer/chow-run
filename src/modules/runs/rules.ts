/**
 * Run lifecycle rules: cutoff, lock and who may do what. Pure: no database.
 * Status flow: open -> locked -> picked_up -> closed.
 */

export type RunStatus = "open" | "locked" | "picked_up" | "closed";
export type CrewRole = "runner" | "crew";

export const CUTOFF_QUICK_PICKS_MIN = [15, 30, 45] as const;
export const MAX_CUTOFF_MIN = 12 * 60;
export const EXTEND_BY_MIN = 10;
/** Detailed run data is purged after this (plan §5; still an open decision). */
export const RUN_RETENTION_DAYS = 30;
/** Everyone on one run, runner included. Stops a shared code being used to flood a run. */
export const MAX_CREW_PER_RUN = 50;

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

export type RunAction =
  // M1: building the order
  | "join"
  | "order"
  | "lock"
  | "extend"
  // M2: money and pickup
  | "handles" // save where you accept money (runner) or refunds (crew)
  | "tip" // pick your runner tip
  | "prepay" // "I sent it" for a pay-first estimate
  | "confirm" // runner: "Got it" / "Paid cash"
  | "pickup" // runner: mark items got / substituted / unavailable
  | "drop_unpaid" // runner: drop orders that weren't paid before the cutoff
  | "receipt" // runner: enter the receipt (moves the run to picked_up)
  | "settle" // crew: top-up sent, refund received / kept
  | "settle_runner" // runner: top-up received / waived, refund sent
  | "close" // runner: finish the run
  | "save_usual" // save your order on this run as "My usual"
  // When things go wrong
  | "nudge" // runner: friendly private reminder to pay
  | "decline" // runner: not taking this person's order on this run
  | "member_pay_first" // runner: ask one person to pay up front (pay-after runs)
  | "guests_pay_first" // runner: guests pay up front (pay-after runs)
  | "ack_warning" // runner: saw the payment-history warning, let them in
  | "accept_appeal"; // runner: accept a declined person's appeal

export type Denial = "not_on_run" | "runner_only" | "crew_only" | "run_locked" | "wrong_stage" | "already_joined";

type Who = "newcomer" | "member" | "runner" | "crew";

const RULES: Record<RunAction, { who: Who; when: readonly RunStatus[] }> = {
  join: { who: "newcomer", when: ["open"] },
  order: { who: "member", when: ["open"] },
  lock: { who: "runner", when: ["open"] },
  extend: { who: "runner", when: ["open"] },
  handles: { who: "member", when: ["open", "locked", "picked_up"] },
  tip: { who: "crew", when: ["open", "locked"] },
  prepay: { who: "crew", when: ["open", "locked"] },
  confirm: { who: "runner", when: ["open", "locked", "picked_up"] },
  pickup: { who: "runner", when: ["locked"] },
  drop_unpaid: { who: "runner", when: ["locked"] },
  receipt: { who: "runner", when: ["locked", "picked_up"] },
  settle: { who: "crew", when: ["picked_up"] },
  settle_runner: { who: "runner", when: ["picked_up"] },
  close: { who: "runner", when: ["picked_up"] },
  save_usual: { who: "member", when: ["open", "locked", "picked_up", "closed"] },
  nudge: { who: "runner", when: ["open", "locked", "picked_up"] },
  decline: { who: "runner", when: ["open", "locked"] },
  member_pay_first: { who: "runner", when: ["open", "locked"] },
  guests_pay_first: { who: "runner", when: ["open", "locked"] },
  ack_warning: { who: "runner", when: ["open", "locked"] },
  accept_appeal: { who: "runner", when: ["open"] },
};

/** M1 actions all need an open run; their "wrong stage" is the run being locked. */
const ORDERING: readonly RunAction[] = ["join", "order", "lock", "extend"];

/**
 * Who may do what. `role` is the viewer's role on THIS run (null = not on it yet).
 * Returns null when allowed, or the reason it isn't.
 */
export function denialFor(action: RunAction, role: CrewRole | null, status: RunStatus): Denial | null {
  const rule = RULES[action];
  if (!rule.when.includes(status)) return ORDERING.includes(action) ? "run_locked" : "wrong_stage";
  switch (rule.who) {
    case "newcomer":
      return role ? "already_joined" : null;
    case "member":
      return role ? null : "not_on_run";
    case "runner":
      if (!role) return "not_on_run";
      return role === "runner" ? null : "runner_only";
    case "crew":
      if (!role) return "not_on_run";
      return role === "crew" ? null : "crew_only";
  }
}

export const DENIAL_MESSAGES: Record<Denial, string> = {
  not_on_run: "Join the run first.",
  runner_only: "Only the runner can do that.",
  run_locked: "This run is locked. Orders can't change now.",
  already_joined: "You're already on this run.",
  crew_only: "That's for the crew, not the runner.",
  wrong_stage: "That can't be done at this stage of the run.",
};
