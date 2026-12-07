import { test } from "node:test";
import assert from "node:assert/strict";
import { canNudge, cleanAppeal, paysFirst, warningLabel, warningWindow } from "./conflict-rules.ts";

const now = new Date("2026-12-07T12:00:00Z");

test("warnings state facts, never labels", () => {
  assert.equal(warningLabel(0), null);
  assert.equal(warningLabel(1), "1 unpaid run in the last 60 days");
  assert.equal(warningLabel(2), "2 unpaid runs in the last 60 days");
});

test("only runs picked up 7 to 60 days ago can count", () => {
  const { from, to } = warningWindow(now);
  assert.equal(from.toISOString(), "2026-10-08T12:00:00.000Z");
  assert.equal(to.toISOString(), "2026-11-30T12:00:00.000Z");
});

test("one nudge a day at most", () => {
  assert.equal(canNudge(null, now), true);
  assert.equal(canNudge(new Date(now.getTime() - 23 * 3_600_000), now), false);
  assert.equal(canNudge(new Date(now.getTime() - 24 * 3_600_000), now), true);
});

test("who pays first", () => {
  const base = { payMode: "pay_after" as const, payFirstGuests: false, memberPayFirst: false, isGuest: true };
  assert.equal(paysFirst({ ...base, payMode: "pay_first" }), true);
  assert.equal(paysFirst(base), false);
  assert.equal(paysFirst({ ...base, memberPayFirst: true }), true);
  assert.equal(paysFirst({ ...base, payFirstGuests: true }), true);
  assert.equal(paysFirst({ ...base, payFirstGuests: true, isGuest: false }), false);
});

test("appeals: short note, optional pre-tip", () => {
  assert.deepEqual(cleanAppeal(" Paying up front + $3 for your trouble ", "3"), { note: "Paying up front + $3 for your trouble", tipCents: 300 });
  assert.deepEqual(cleanAppeal("", ""), { note: null, tipCents: 0 });
  assert.throws(() => cleanAppeal("x".repeat(141), ""));
  assert.throws(() => cleanAppeal("hi", "500"));
});
