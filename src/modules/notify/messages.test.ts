import { test } from "node:test";
import assert from "node:assert/strict";
import { cutoffSoon, foodsHere, isSafeUrl, reminder, runStarted, runTime } from "./messages.ts";

test("alerts say only what the run title already says", () => {
  const m = runStarted("Rae", "Chipotle · Dec 7", "K7QF3M", "cutoff 12:30");
  assert.equal(m.title, "Rae started a run");
  assert.equal(m.body, "Chipotle · Dec 7 · cutoff 12:30. Tap to add your order.");
  assert.equal(m.url, "/r/K7QF3M");
  assert.equal(cutoffSoon("Chipotle · Dec 7", "K7QF3M", 10).title, "Cutoff in 10 min");
  assert.equal(foodsHere("Chipotle · Dec 7", "K7QF3M", 1240).body, "Chipotle · Dec 7. You owe the runner $12.40.");
  assert.equal(foodsHere("Chipotle · Dec 7", "K7QF3M", 0).body, "Chipotle · Dec 7. Come grab it.");
  assert.equal(reminder("Chipotle · Dec 7", "K7QF3M", 500).body, "Your share for Chipotle · Dec 7 is $5.00.");
});

test("alerts only ever open pages on Chow Run", () => {
  assert.ok(isSafeUrl("/r/K7QF3M"));
  assert.ok(!isSafeUrl("https://evil.example"));
  assert.ok(!isSafeUrl("//evil.example"));
});

test("regular-run alert opens Start a run, filled in", () => {
  const m = runTime("Taco Bell", "Second squad", "6f1c0c8e-0000-4000-8000-000000000000");
  assert.equal(m.title, "Taco Bell time?");
  assert.equal(m.url, "/new?squad=6f1c0c8e-0000-4000-8000-000000000000&restaurant=Taco+Bell");
  assert.ok(isSafeUrl(m.url));
});
