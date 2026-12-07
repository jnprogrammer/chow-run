import { test } from "node:test";
import assert from "node:assert/strict";
import { splitReceipt, amountToSend, upfrontEstimate, settle } from "./split.ts";
import { payAction } from "./links.ts";
import { formatUsd, toDecimalString } from "./money.ts";

test("pay-first estimate is items + estimated tax (rounded up) + tip", () => {
  assert.equal(upfrontEstimate(1000, 800, 0), 1080);
  assert.equal(upfrontEstimate(999, 825, 200), 999 + 83 + 200); // 82.4175 rounds up to 83
  assert.equal(upfrontEstimate(0, 800, 300), 300);
  assert.throws(() => upfrontEstimate(1000, -1, 0));
  assert.throws(() => upfrontEstimate(1000, 800.5, 0));
});

test("settling compares prepaid with real share + tip", () => {
  assert.deepEqual(settle(1280, 1080, 200), { kind: "even" });
  assert.deepEqual(settle(1280, 1105, 200), { kind: "top_up", cents: 25 });
  assert.deepEqual(settle(1280, 1037, 200), { kind: "refund", cents: 43 });
});

test("pay-first end to end: estimates, receipt, and settlements balance out", () => {
  const items = { a: 899, b: 1249, c: 650 };
  const tips = { a: 200, b: 0, c: 100 };
  const prepaid = Object.fromEntries(
    Object.entries(items).map(([id, cents]) => [id, upfrontEstimate(cents, 800, tips[id as keyof typeof tips])]),
  );
  const shares = splitReceipt({ itemsCents: items, taxCents: 207, restaurantTipCents: 0 });
  let runnerNet = 0; // what the runner ends up with beyond the receipt
  for (const id of Object.keys(items)) {
    const s = settle(prepaid[id]!, shares[id]!, tips[id as keyof typeof tips]);
    const adjustment = s.kind === "top_up" ? s.cents : s.kind === "refund" ? -s.cents : 0;
    runnerNet += prepaid[id]! + adjustment;
  }
  assert.equal(runnerNet, 899 + 1249 + 650 + 207 + 300); // receipt total + tips, to the cent
});

test("money formats cents", () => {
  assert.equal(toDecimalString(1250), "12.50");
  assert.equal(toDecimalString(5), "0.05");
  assert.equal(formatUsd(100), "$1.00");
  assert.throws(() => toDecimalString(1.5));
  assert.throws(() => toDecimalString(-1));
});

test("split adds tax and tip in proportion and matches the receipt exactly", () => {
  const items = { a: 1000, b: 2000, c: 700 };
  const shares = splitReceipt({ itemsCents: items, taxCents: 296, restaurantTipCents: 0 });
  const total = Object.values(shares).reduce((x, y) => x + y, 0);
  assert.equal(total, 3700 + 296);
  // b ordered twice as much as a, so pays ~twice the tax
  assert.ok(shares.b! - 2000 >= 2 * (shares.a! - 1000) - 1);
});

test("split rounding never loses or invents a cent", () => {
  for (let tax = 0; tax < 200; tax++) {
    const shares = splitReceipt({ itemsCents: { a: 333, b: 333, c: 334 }, taxCents: tax, restaurantTipCents: 7 });
    const total = Object.values(shares).reduce((x, y) => x + y, 0);
    assert.equal(total, 1000 + tax + 7);
  }
});

test("split with no prices entered divides extras evenly", () => {
  const shares = splitReceipt({ itemsCents: { a: 0, b: 0, c: 0 }, taxCents: 100, restaurantTipCents: 0 });
  assert.deepEqual(Object.values(shares).sort(), [33, 33, 34]);
});

test("split of an empty crew is empty", () => {
  assert.deepEqual(splitReceipt({ itemsCents: {}, taxCents: 0, restaurantTipCents: 0 }), {});
});

test("runner tip is added on top; the runner owes nothing", () => {
  assert.equal(amountToSend(1200, 200, false), 1400);
  assert.equal(amountToSend(1200, 0, true), 0);
});

test("venmo link fills amount and note", () => {
  const action = payAction("venmo", "@sgt-jones", 1450, "McDonald's · Oct 31");
  assert.equal(action.kind, "open");
  if (action.kind === "open") {
    const url = new URL(action.url);
    assert.equal(url.origin + url.pathname, "https://venmo.com/sgt-jones");
    assert.equal(url.searchParams.get("txn"), "pay");
    assert.equal(url.searchParams.get("amount"), "14.50");
    assert.equal(url.searchParams.get("note"), "McDonald's · Oct 31");
  }
});

test("cash app and paypal links fill the amount", () => {
  assert.deepEqual(payAction("cashapp", "$runner1", 999), { kind: "open", url: "https://cash.app/$runner1/9.99" });
  assert.deepEqual(payAction("paypal", "paypal.me/runner1", 1000), { kind: "open", url: "https://paypal.me/runner1/10.00" });
});

test("zelle shows what to copy; cash is in person", () => {
  assert.deepEqual(payAction("zelle", " runner@example.com ", 1234), { kind: "copy", recipient: "runner@example.com", amount: "12.34" });
  assert.deepEqual(payAction("cash", "", 500), { kind: "in_person" });
});

test("handles with odd characters are rejected", () => {
  assert.throws(() => payAction("venmo", "bad/../user", 100));
  assert.throws(() => payAction("cashapp", "$a b", 100));
});
