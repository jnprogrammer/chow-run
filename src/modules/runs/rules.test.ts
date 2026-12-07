import { test } from "node:test";
import assert from "node:assert/strict";
import { denialFor, effectiveStatus, extendedCutoff, minutesLeft, parseCutoffMinutes, cutoffFromNow } from "./rules.ts";

const now = new Date("2026-10-31T17:00:00Z");
const min = (n: number) => new Date(now.getTime() + n * 60_000);

test("an open run locks itself once the cutoff passes", () => {
  assert.equal(effectiveStatus({ status: "open", cutoffAt: min(1) }, now), "open");
  assert.equal(effectiveStatus({ status: "open", cutoffAt: min(0) }, now), "locked");
  assert.equal(effectiveStatus({ status: "open", cutoffAt: min(-5) }, now), "locked");
  assert.equal(effectiveStatus({ status: "locked", cutoffAt: min(30) }, now), "locked");
});

test("extending counts from the cutoff, or from now if it already passed", () => {
  assert.deepEqual(extendedCutoff(min(5), now), min(15));
  assert.deepEqual(extendedCutoff(min(-5), now), min(10));
});

test("minutes left rounds up and stops at zero", () => {
  assert.equal(minutesLeft(new Date(now.getTime() + 61_000), now), 2);
  assert.equal(minutesLeft(min(-3), now), 0);
  assert.equal(minutesLeft(null, now), null);
});

test("cutoff minutes are checked", () => {
  assert.equal(parseCutoffMinutes("30"), 30);
  assert.deepEqual(cutoffFromNow(15, now), min(15));
  for (const bad of ["0", "-5", "abc", "721", "1.5", ""]) assert.throws(() => parseCutoffMinutes(bad));
});

test("crew can only order while the run is open", () => {
  assert.equal(denialFor("order", "crew", "open"), null);
  assert.equal(denialFor("order", "crew", "locked"), "run_locked");
  assert.equal(denialFor("order", null, "open"), "not_on_run");
});

test("only the runner can lock or extend", () => {
  assert.equal(denialFor("lock", "runner", "open"), null);
  assert.equal(denialFor("extend", "runner", "open"), null);
  assert.equal(denialFor("lock", "crew", "open"), "runner_only");
  assert.equal(denialFor("extend", "crew", "open"), "runner_only");
  assert.equal(denialFor("lock", null, "open"), "not_on_run");
});

test("joining is for newcomers to an open run", () => {
  assert.equal(denialFor("join", null, "open"), null);
  assert.equal(denialFor("join", null, "locked"), "run_locked");
  assert.equal(denialFor("join", "crew", "open"), "already_joined");
});

test("money moves happen at the right stage, by the right person", () => {
  assert.equal(denialFor("tip", "crew", "open"), null);
  assert.equal(denialFor("tip", "runner", "open"), "crew_only");
  assert.equal(denialFor("tip", "crew", "picked_up"), "wrong_stage");
  assert.equal(denialFor("prepay", "crew", "locked"), null);
  assert.equal(denialFor("confirm", "crew", "open"), "runner_only");
  assert.equal(denialFor("confirm", "runner", "picked_up"), null);
  assert.equal(denialFor("pickup", "runner", "open"), "wrong_stage");
  assert.equal(denialFor("pickup", "runner", "locked"), null);
  assert.equal(denialFor("receipt", "runner", "locked"), null);
  assert.equal(denialFor("receipt", "crew", "locked"), "runner_only");
  assert.equal(denialFor("settle", "crew", "picked_up"), null);
  assert.equal(denialFor("settle", "crew", "locked"), "wrong_stage");
  assert.equal(denialFor("settle_runner", "runner", "picked_up"), null);
  assert.equal(denialFor("close", "runner", "closed"), "wrong_stage");
  assert.equal(denialFor("handles", null, "open"), "not_on_run");
  assert.equal(denialFor("handles", "crew", "closed"), "wrong_stage");
});

test("conflict tools are the runner's, at the right stage", () => {
  assert.equal(denialFor("nudge", "runner", "picked_up"), null);
  assert.equal(denialFor("nudge", "crew", "open"), "runner_only");
  assert.equal(denialFor("decline", "runner", "open"), null);
  assert.equal(denialFor("decline", "runner", "picked_up"), "wrong_stage");
  assert.equal(denialFor("accept_appeal", "runner", "locked"), "wrong_stage");
  assert.equal(denialFor("member_pay_first", "runner", "locked"), null);
});
