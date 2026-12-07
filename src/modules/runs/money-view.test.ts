import { test } from "node:test";
import assert from "node:assert/strict";
import { buildMoneyView, type MoneyData } from "./money-view.ts";
import type { CostedItem } from "../payments/index.ts";

const it = (priceCents: number | null, extra: Partial<CostedItem> = {}): CostedItem => ({
  qty: 1,
  priceCents,
  pickupStatus: "pending",
  substitutePriceCents: null,
  ...extra,
});
const person = (id: string, role: "runner" | "crew", displayName: string) => ({ id, role, displayName, initials: displayName.slice(0, 2).toUpperCase(), avatarSeed: "0".repeat(18) });

const base: MoneyData = {
  title: "McDonald's · Oct 31",
  payMode: "pay_first",
  estTaxBps: 800,
  receipt: null,
  members: [person("r", "runner", "Rae"), person("a", "crew", "Alpha"), person("b", "crew", "Bravo")],
  itemsByMember: new Map([
    ["r", [it(500)]],
    ["a", [it(1000)]],
    ["b", [it(1249)]],
  ]),
  payments: [
    { crewMemberId: "a", runnerTipCents: 200, status: "sent", prepaidCents: 1280, method: "venmo", settlementStatus: "open", settlementMethod: null },
  ],
  handles: [
    { crewMemberId: "r", method: "venmo", handle: "rae" },
    { crewMemberId: "a", method: "cashapp", handle: "$alpha" },
  ],
};

test("crew see their own money and the runner's pay buttons, nothing else", () => {
  const view = buildMoneyView(base, "b");
  assert.equal(view.board, null);
  assert.ok(view.mine);
  assert.equal(view.mine.estimateCents, 1249 + 100); // 8% of 12.49 rounds up to 1.00
  assert.equal(view.mine.payNowReason, "prepay");
  assert.deepEqual(view.mine.payOptions.map((o) => o.method), ["venmo", "cash"]);
  assert.deepEqual(view.runnerHandles, [{ method: "venmo", handle: "rae" }]);
  const json = JSON.stringify(view);
  assert.ok(!json.includes("Alpha"), "no other crew names");
  assert.ok(!json.includes("$alpha"), "no other crew handles");
  assert.ok(!json.includes("1280"), "no other crew payments");
});

test("someone who already sent their prepayment has nothing to pay now", () => {
  const view = buildMoneyView(base, "a");
  assert.equal(view.mine?.prepayStatus, "sent");
  assert.equal(view.mine?.payNowCents, null);
  assert.deepEqual(view.mine?.myHandles, [{ method: "cashapp", handle: "$alpha" }]);
});

test("the runner sees every payment and who hasn't paid", () => {
  const view = buildMoneyView(base, "r");
  assert.equal(view.mine, null);
  assert.ok(view.board);
  assert.deepEqual(view.board.rows.map((r) => [r.displayName, r.prepayStatus, r.tipCents]), [
    ["Alpha", "sent", 200],
    ["Bravo", "owed", 0],
  ]);
  assert.equal(view.board.unpaidOrders, 1);
  assert.equal(view.board.collectedCents, 1280);
  assert.equal(view.board.allSettled, false);
});

test("after the receipt: shares, top-ups and refunds", () => {
  const receipt = { subtotalCents: 2749, taxCents: 220, restaurantTipCents: 0 };
  const view = buildMoneyView({ ...base, receipt }, "r");
  const board = view.board!;
  const shares = board.rows.map((r) => r.shareCents!);
  assert.equal(shares.reduce((a, b) => a + b, 0) + board.runnerShareCents!, 2969);
  const alpha = board.rows[0]!;
  // Alpha prepaid 12.80 (10.00 + 0.80 tax + 2.00 tip); real share + tip decides the gap.
  assert.equal(alpha.dueCents, alpha.shareCents! + 200);
  assert.ok(alpha.settlement);
  const bravo = buildMoneyView({ ...base, receipt }, "b").mine!;
  assert.equal(bravo.payNowReason, "top_up"); // never prepaid, so owes the whole share
  assert.equal(bravo.payNowCents, bravo.shareCents);
});

test("pay-after runs: nothing to prepay, everything after the receipt", () => {
  const view = buildMoneyView({ ...base, payMode: "pay_after", payments: [] }, "b");
  assert.equal(view.mine?.payNowCents, null);
  assert.equal(view.board, null);
  const runner = buildMoneyView({ ...base, payMode: "pay_after", payments: [] }, "r");
  assert.equal(runner.board?.unpaidOrders, 0);
});

test("refund buttons go to the crew member's own handles", () => {
  const receipt = { subtotalCents: 2000, taxCents: 0, restaurantTipCents: 0 }; // cheaper than the menu prices
  const view = buildMoneyView({ ...base, receipt, payments: [{ ...base.payments[0]!, status: "confirmed" }] }, "r");
  const alpha = view.board!.rows[0]!;
  assert.equal(alpha.settlement?.kind, "refund");
  assert.deepEqual(alpha.refundOptions.map((o) => o.method), ["cashapp", "cash"]);
});

test("pay-after runs: people asked to pay first get the prepay flow", () => {
  const data = {
    ...base,
    payMode: "pay_after" as const,
    payments: [],
    members: base.members.map((m) => (m.id === "b" ? { ...m, payFirst: true } : { ...m, payFirst: false })),
  };
  const bravo = buildMoneyView(data, "b").mine!;
  assert.equal(bravo.payFirst, true);
  assert.equal(bravo.payNowReason, "prepay");
  const alpha = buildMoneyView(data, "a").mine!;
  assert.equal(alpha.payFirst, false);
  assert.equal(alpha.payNowCents, null);
  const board = buildMoneyView(data, "r").board!;
  assert.equal(board.unpaidOrders, 1);
  assert.deepEqual(board.rows.map((r) => [r.displayName, r.owesNow]), [["Alpha", false], ["Bravo", true]]);
});
