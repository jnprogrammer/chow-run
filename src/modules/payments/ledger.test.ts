import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applySettleMove,
  formatTaxPercent,
  itemCost,
  itemsCost,
  memberMoney,
  parseReceipt,
  parseTaxPercent,
  parseTip,
  sharesFromReceipt,
  splitByWeight,
  type CostedItem,
  type MemberMoneyInput,
} from "./ledger.ts";
import { parseDollars } from "./money.ts";

const item = (priceCents: number | null, qty = 1, extra: Partial<CostedItem> = {}): CostedItem => ({
  qty,
  priceCents,
  pickupStatus: "pending",
  substitutePriceCents: null,
  ...extra,
});

test("dollar amounts parse to cents", () => {
  assert.equal(parseDollars("4.99"), 499);
  assert.equal(parseDollars("$4.5"), 450);
  assert.equal(parseDollars("12"), 1200);
  assert.equal(parseDollars(""), null);
  assert.throws(() => parseDollars("4.999"));
  assert.throws(() => parseDollars("abc"));
  assert.throws(() => parseDollars("200", 10_000));
});

test("item cost follows pickup: unavailable is free, substitutions can change the price", () => {
  assert.deepEqual(itemCost(item(500, 2)), { cents: 1000, priced: true });
  assert.deepEqual(itemCost(item(500, 2, { pickupStatus: "unavailable" })), { cents: 0, priced: true });
  assert.deepEqual(itemCost(item(500, 1, { pickupStatus: "substituted", substitutePriceCents: 350 })), { cents: 350, priced: true });
  assert.deepEqual(itemCost(item(500, 1, { pickupStatus: "substituted" })), { cents: 500, priced: true });
  assert.deepEqual(itemCost(item(null)), { cents: 0, priced: false });
  assert.deepEqual(itemsCost([item(500), item(null)]), { cents: 500, missingPrices: true });
});

test("split by weight is exact and fair", () => {
  for (let total = 0; total < 500; total += 7) {
    const parts = splitByWeight({ a: 333, b: 333, c: 334 }, total);
    assert.equal(Object.values(parts).reduce((x, y) => x + y, 0), total);
  }
  assert.deepEqual(splitByWeight({ a: 0, b: 0 }, 101), { a: 51, b: 50 });
  assert.deepEqual(splitByWeight({}, 100), {});
  const shares = splitByWeight({ a: 1000, b: 3000 }, 4400);
  assert.deepEqual(shares, { a: 1100, b: 3300 });
});

test("receipt shares cover the whole receipt, even when menu prices were off", () => {
  const receipt = { subtotalCents: 2150, taxCents: 172, restaurantTipCents: 0 };
  const shares = sharesFromReceipt({ a: [item(899)], b: [item(1249)], runner: [item(0)] }, receipt);
  assert.equal(Object.values(shares).reduce((x, y) => x + y, 0), 2322);
  assert.equal(shares.runner, 0);
  assert.ok(shares.b! > shares.a!);
});

test("receipt input is checked", () => {
  assert.deepEqual(parseReceipt({ subtotal: "21.50", tax: "1.72", tip: "" }), {
    subtotalCents: 2150,
    taxCents: 172,
    restaurantTipCents: 0,
  });
  assert.throws(() => parseReceipt({ subtotal: "", tax: "1" }), /subtotal/);
  assert.throws(() => parseReceipt({ subtotal: "abc" }));
});

test("tips and tax percent parse", () => {
  assert.equal(parseTip(""), 0);
  assert.equal(parseTip("2"), 200);
  assert.throws(() => parseTip("101"));
  assert.equal(parseTaxPercent("8.25"), 825);
  assert.equal(parseTaxPercent("8%"), 800);
  assert.equal(parseTaxPercent(""), null);
  assert.throws(() => parseTaxPercent("21"));
  assert.equal(formatTaxPercent(825), "8.25");
  assert.equal(formatTaxPercent(800), "8");
});

const base: MemberMoneyInput = {
  items: [item(1000)],
  estTaxBps: 800,
  tipCents: 200,
  prepayStatus: "owed",
  prepaidCents: 0,
  shareCents: null,
  settlementStatus: "open",
};

test("before the receipt: an estimate only when every item has a price", () => {
  assert.equal(memberMoney(base).estimateCents, 1000 + 80 + 200);
  assert.equal(memberMoney({ ...base, items: [item(1000), item(null)] }).estimateCents, null);
  assert.equal(memberMoney({ ...base, items: [] }).estimateCents, null);
  assert.equal(memberMoney(base).settlement, null);
  assert.equal(memberMoney(base).done, false);
});

test("pay-first: prepaid amount is settled against the real share", () => {
  const paid = { ...base, prepayStatus: "confirmed" as const, prepaidCents: 1280 };
  assert.deepEqual(memberMoney({ ...paid, shareCents: 1080 }).settlement, { kind: "even" });
  assert.equal(memberMoney({ ...paid, shareCents: 1080 }).done, true);
  assert.deepEqual(memberMoney({ ...paid, shareCents: 1105 }).settlement, { kind: "top_up", cents: 25 });
  assert.deepEqual(memberMoney({ ...paid, shareCents: 1037 }).settlement, { kind: "refund", cents: 43 });
});

test("pay-after (or never prepaid): the whole amount is a top-up", () => {
  const m = memberMoney({ ...base, shareCents: 1080 });
  assert.deepEqual(m.settlement, { kind: "top_up", cents: 1280 });
  assert.equal(m.dueCents, 1280);
});

test("only the person owed money can waive it", () => {
  const topUp = memberMoney({ ...base, prepayStatus: "confirmed", prepaidCents: 1280, shareCents: 1105 });
  assert.equal(applySettleMove("topup_waived", "runner", topUp), "waived");
  assert.equal(applySettleMove("topup_waived", "crew", topUp), null);
  assert.equal(applySettleMove("topup_sent", "crew", topUp), "sent");
  assert.equal(applySettleMove("refund_kept", "crew", topUp), null);

  const refund = memberMoney({ ...base, prepayStatus: "confirmed", prepaidCents: 1280, shareCents: 1037 });
  assert.equal(applySettleMove("refund_kept", "crew", refund), "waived");
  assert.equal(applySettleMove("refund_kept", "runner", refund), null);
  assert.equal(applySettleMove("refund_sent", "runner", refund), "sent");
  const sent = memberMoney({ ...base, prepayStatus: "confirmed", prepaidCents: 1280, shareCents: 1037, settlementStatus: "sent" });
  assert.equal(applySettleMove("refund_sent", "runner", sent), null);
  assert.equal(applySettleMove("refund_received", "crew", sent), "settled");
});

test("pay handles are checked and turned into buttons", async () => {
  const { cleanPayHandle, payOptions } = await import("./handles.ts");
  assert.equal(cleanPayHandle("venmo", " @rae-r "), "@rae-r");
  assert.equal(cleanPayHandle("zelle", "rae@example.com"), "rae@example.com");
  assert.equal(cleanPayHandle("zelle", "(555) 123-4567"), "(555) 123-4567");
  assert.equal(cleanPayHandle("cashapp", ""), null);
  assert.throws(() => cleanPayHandle("zelle", "not a contact"));
  assert.throws(() => cleanPayHandle("venmo", "bad/../user"));
  assert.throws(() => cleanPayHandle("cash", "x"));

  const options = payOptions([{ method: "venmo", handle: "rae" }, { method: "zelle", handle: "rae@example.com" }], 1280, "McDonald's · Oct 31");
  assert.deepEqual(options.map((o) => o.method), ["venmo", "zelle", "cash"]);
  assert.equal(options[1]!.action.kind, "copy");
  assert.equal(options[2]!.action.kind, "in_person");
});
