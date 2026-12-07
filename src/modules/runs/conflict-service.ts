/**
 * When things go wrong: nudges, payment-history warnings, pay-first for some people,
 * declining someone on a run, and their one appeal. Runner tools are private: the
 * crew never sees warnings, nudges or appeals that aren't their own.
 */
import { and, eq, gte, lte } from "drizzle-orm";
import { getDb, type Queryable } from "../../db/client.ts";
import { listCrewMembers, listMembershipsForUser, updateCrewMember, findCrewMemberByToken } from "../crew/index.ts";
import { upsertPayment } from "../payments/server.ts";
import { runs } from "./schema.ts";
import { authorise, findRun, RunError, type Run } from "./service.ts";
import { moneyState } from "./money-service.ts";
import { canNudge, cleanAppeal, warningWindow } from "./conflict-rules.ts";
import { effectiveStatus } from "./rules.ts";
import { appealReceived, notify, reminder } from "../notify/index.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function crewMemberOn(db: Queryable, run: Run, memberId: unknown, status: "joined" | "declined" = "joined") {
  if (typeof memberId !== "string" || !UUID.test(memberId)) throw new RunError("not_on_run", "That person isn't on this run.");
  const member = (await listCrewMembers(db, run.id)).find((m) => m.id === memberId && m.role === "crew" && m.status === status);
  if (!member) throw new RunError("not_on_run", "That person isn't on this run.");
  return member;
}

/** Runner: one friendly, private reminder a day to someone who owes. */
export async function nudge(code: string, token: unknown, memberId: unknown, now = new Date()): Promise<void> {
  const db = getDb();
  const { run } = await authorise(db, code, token, "nudge", now);
  const member = await crewMemberOn(db, run, memberId);
  const state = await moneyState(db, run);
  const money = state.moneyOf(member.id);
  const owes = money.settlement
    ? money.settlement.kind === "top_up" && money.settlementStatus === "open"
    : state.paysFirstOf(member.id) && money.prepayStatus === "owed" && (state.itemsByMember.get(member.id)?.length ?? 0) > 0;
  if (!owes) throw new RunError("nothing_to_do", "They don't owe anything right now.");
  if (!canNudge(state.paymentOf(member.id)?.lastNudgedAt ?? null, now)) {
    throw new RunError("nothing_to_do", "You already sent a reminder today.");
  }
  await upsertPayment(db, run.id, member.id, { lastNudgedAt: now });
  const owed = money.settlement?.kind === "top_up" ? money.settlement.cents : (money.estimateCents ?? 0);
  await notify([{ crewMemberId: member.id, userId: member.userId }], reminder(run.title, run.shortCode, owed), db);
}

/** Runner: not taking this person's order on this run. Not a ban: just this run. */
export async function declineMember(code: string, token: unknown, memberId: unknown, now = new Date()): Promise<void> {
  const db = getDb();
  const { run } = await authorise(db, code, token, "decline", now);
  const member = await crewMemberOn(db, run, memberId);
  const state = await moneyState(db, run);
  if (state.moneyOf(member.id).prepayStatus !== "owed") {
    throw new RunError("nothing_to_do", "They've already sent money for this run. Settle up with them instead.");
  }
  await updateCrewMember(db, run.id, member.id, { status: "declined" });
}

/** Runner: ask one person to pay up front (pay-after runs), or stop asking. */
export async function setMemberPayFirst(code: string, token: unknown, memberId: unknown, on: boolean, now = new Date()): Promise<void> {
  const db = getDb();
  const { run } = await authorise(db, code, token, "member_pay_first", now);
  const member = await crewMemberOn(db, run, memberId);
  await updateCrewMember(db, run.id, member.id, { payFirst: on, warningAck: true });
}

/** Runner: on a pay-after run, guests (no account, so no history) pay up front. */
export async function setGuestsPayFirst(code: string, token: unknown, on: boolean, now = new Date()): Promise<void> {
  const db = getDb();
  const { run } = await authorise(db, code, token, "guests_pay_first", now);
  await db.update(runs).set({ payFirstGuests: on }).where(eq(runs.id, run.id));
}

/** Runner: saw the payment-history warning and is letting them in as normal. */
export async function acknowledgeWarning(code: string, token: unknown, memberId: unknown, now = new Date()): Promise<void> {
  const db = getDb();
  const { run } = await authorise(db, code, token, "ack_warning", now);
  const member = await crewMemberOn(db, run, memberId);
  await updateCrewMember(db, run.id, member.id, { warningAck: true });
}

/**
 * A declined person's one appeal on this run: pay their whole order up front, an
 * optional pre-tip, and a short note. Nothing is paid unless the runner accepts.
 */
export async function sendAppeal(code: string, token: unknown, raw: { note?: unknown; tip?: unknown }, now = new Date()): Promise<void> {
  const db = getDb();
  const run = await findRun(db, code, now);
  if (!run) throw new RunError("not_found", "There's no run with that code.");
  if (effectiveStatus(run, now) !== "open") throw new RunError("run_locked", "This run is locked, so it can't take appeals.");
  const me = await findCrewMemberByToken(db, run.id, token);
  if (!me || me.status !== "declined") throw new RunError("not_on_run", "Only someone the runner declined can appeal.");
  if (me.appealStatus) throw new RunError("nothing_to_do", "You've already sent your appeal for this run.");
  const appeal = cleanAppeal(raw.note, raw.tip);
  await updateCrewMember(db, run.id, me.id, {
    appealStatus: "pending",
    appealNote: appeal.note,
    appealTipCents: appeal.tipCents,
    appealedAt: now,
  });
  const runner = (await listCrewMembers(db, run.id)).find((m) => m.role === "runner");
  if (runner) await notify([{ crewMemberId: runner.id, userId: runner.userId }], appealReceived(run.title, run.shortCode), db);
}

/** Runner: accept an appeal. They're back on the run, paying up front, with their pre-tip. */
export async function acceptAppeal(code: string, token: unknown, memberId: unknown, now = new Date()): Promise<void> {
  const db = getDb();
  const { run } = await authorise(db, code, token, "accept_appeal", now);
  const member = await crewMemberOn(db, run, memberId, "declined");
  if (member.appealStatus !== "pending") throw new RunError("nothing_to_do", "There's no appeal to accept.");
  await updateCrewMember(db, run.id, member.id, { status: "joined", payFirst: true, warningAck: true, appealStatus: "accepted" });
  await upsertPayment(db, run.id, member.id, { runnerTipCents: member.appealTipCents ?? 0 });
}

/**
 * Payment-history warning: for each account holder on this run, how many runs in the
 * same squad, picked up 7–60 days ago, still have money owed to that runner. Clears as
 * soon as they pay (or the runner waives it). Squad runs only, so it stays among people
 * who know each other.
 */
export async function unpaidRunCounts(db: Queryable, run: Run, userIds: string[], now = new Date()): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (!run.squadId || userIds.length === 0) return counts;
  const { from, to } = warningWindow(now);
  const pastRuns = await db
    .select()
    .from(runs)
    .where(and(eq(runs.squadId, run.squadId), gte(runs.pickedUpAt, from), lte(runs.pickedUpAt, to)))
    .limit(60);
  if (pastRuns.length === 0) return counts;
  const states = new Map<string, Awaited<ReturnType<typeof moneyState>>>();
  for (const userId of userIds) {
    let n = 0;
    const memberships = (await listMembershipsForUser(db, userId)).filter(
      (m) => m.role === "crew" && m.status === "joined" && pastRuns.some((r) => r.id === m.runId),
    );
    for (const m of memberships) {
      const past = pastRuns.find((r) => r.id === m.runId)!;
      let state = states.get(past.id);
      if (!state) {
        state = await moneyState(db, past);
        states.set(past.id, state);
      }
      const hasItems = (state.itemsByMember.get(m.id)?.length ?? 0) > 0;
      if (hasItems && !state.moneyOf(m.id).done) n++;
    }
    if (n > 0) counts.set(userId, n);
  }
  return counts;
}

