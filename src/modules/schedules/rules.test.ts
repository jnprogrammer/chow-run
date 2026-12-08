import { test } from "node:test";
import assert from "node:assert/strict";
import { daysToMask, describeSchedule, isDue, lastSlot, localToUtc, maskToDays, parseClock, utcToLocal } from "./rules.ts";

test("days round-trip through the mask", () => {
  assert.equal(daysToMask([0, 2, 6]), 0b1000101);
  assert.deepEqual(maskToDays(0b1000101), [0, 2, 6]);
  assert.equal(daysToMask([7, -1, 1.5]), 0);
});

test("local time converts to UTC and back, moving the day when needed", () => {
  // UTC−5 (offset 300): Tuesday 11:30 PM local is Wednesday 4:30 AM UTC.
  const utc = localToUtc([2], 23 * 60 + 30, 300);
  assert.deepEqual(maskToDays(utc.days), [3]);
  assert.equal(utc.minuteUtc, 4 * 60 + 30);
  assert.deepEqual(utcToLocal(utc.days, utc.minuteUtc, 300), { days: [2], minute: 23 * 60 + 30 });
  // UTC+9 (offset −540): Sunday 6 AM local is Saturday 9 PM UTC.
  const east = localToUtc([0], 6 * 60, -540);
  assert.deepEqual(maskToDays(east.days), [6]);
  assert.equal(east.minuteUtc, 21 * 60);
  assert.deepEqual(utcToLocal(east.days, east.minuteUtc, -540), { days: [0], minute: 6 * 60 });
});

test("clock text", () => {
  assert.equal(parseClock("11:30"), 690);
  assert.equal(parseClock("7:05"), 425);
  assert.equal(parseClock("24:00"), null);
  assert.equal(parseClock("noon"), null);
  assert.equal(describeSchedule([2], 690), "Tue · 11:30 AM");
  assert.equal(describeSchedule([1, 2, 3, 4, 5], 0), "Weekdays · 12:00 AM");
  assert.equal(describeSchedule([0, 1, 2, 3, 4, 5, 6], 13 * 60), "Every day · 1:00 PM");
});

test("due once per slot, only near the time", () => {
  const tue = daysToMask([2]);
  const at = (iso: string) => new Date(iso);
  // 2026-12-08 is a Tuesday.
  assert.equal(isDue({ days: tue, minuteUtc: 690, lastPromptedAt: null }, at("2026-12-08T11:29:00Z")), null);
  assert.deepEqual(isDue({ days: tue, minuteUtc: 690, lastPromptedAt: null }, at("2026-12-08T11:31:00Z")), at("2026-12-08T11:30:00Z"));
  assert.equal(isDue({ days: tue, minuteUtc: 690, lastPromptedAt: at("2026-12-08T11:30:30Z") }, at("2026-12-08T11:40:00Z")), null);
  assert.equal(isDue({ days: tue, minuteUtc: 690, lastPromptedAt: null }, at("2026-12-08T12:31:00Z")), null);
  // Last week's prompt doesn't block this week's.
  assert.ok(isDue({ days: tue, minuteUtc: 690, lastPromptedAt: at("2026-12-01T11:30:00Z") }, at("2026-12-08T11:35:00Z")));
  // A late-night slot is still found just after midnight.
  assert.deepEqual(lastSlot(tue, 23 * 60 + 50, at("2026-12-09T00:10:00Z")), at("2026-12-08T23:50:00Z"));
  assert.equal(lastSlot(daysToMask([4]), 600, at("2026-12-08T12:00:00Z")), null);
});
