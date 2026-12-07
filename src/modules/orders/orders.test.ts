import { test } from "node:test";
import assert from "node:assert/strict";
import { consolidate, groupLabel, variantLabel, countOrders, ordersLabel, type ItemForList } from "./consolidate.ts";
import { parseOrderItem, parsePriceToCents, parseQty } from "./validate.ts";

const item = (over: Partial<ItemForList>): ItemForList => ({
  itemName: "#2 combo",
  options: "large",
  notes: null,
  backupChoice: null,
  qty: 1,
  who: "Jo",
  ...over,
});

test("same item and options are grouped, whatever the case or spacing", () => {
  const groups = consolidate([
    item({ who: "Jo" }),
    item({ itemName: "#2  Combo", options: "Large", who: "MK" }),
    item({ itemName: "#2 combo", options: "Large", notes: "no pickles", who: "TS" }),
  ]);
  assert.equal(groups.length, 1);
  assert.equal(groups[0]!.qty, 3);
  assert.equal(groupLabel(groups[0]!), "3× #2 combo (large)");
  assert.equal(groups[0]!.variants.length, 2);
  assert.deepEqual(groups[0]!.variants[0], { notes: null, backupChoice: null, qty: 2, who: ["Jo", "MK"] });
  assert.equal(variantLabel(groups[0]!, groups[0]!.variants[1]!), "1× #2 combo (large), no pickles");
});

test("different options are different groups, biggest first", () => {
  const groups = consolidate([
    item({ options: "medium" }),
    item({ itemName: "McFlurry", options: null, qty: 2, backupChoice: "sundae" }),
    item({ options: "large", qty: 3 }),
  ]);
  assert.deepEqual(groups.map(groupLabel), ["3× #2 combo (large)", "2× McFlurry", "1× #2 combo (medium)"]);
  assert.equal(groups[1]!.variants[0]!.backupChoice, "sundae");
});

test("plain variant comes first even if added later", () => {
  const [group] = consolidate([item({ notes: "no onions", who: "A" }), item({ who: "B" })]);
  assert.equal(group!.variants[0]!.notes, null);
});

test("orders are counted per crew member with items, never people", () => {
  assert.equal(countOrders([2, 0, 1, 5]), 3);
  assert.equal(ordersLabel(1), "1 order");
  assert.equal(ordersLabel(3), "3 orders");
});

test("prices parse to cents", () => {
  assert.equal(parsePriceToCents("4.99"), 499);
  assert.equal(parsePriceToCents("$12"), 1200);
  assert.equal(parsePriceToCents("3.5"), 350);
  assert.equal(parsePriceToCents(""), null);
  assert.throws(() => parsePriceToCents("4.999"), /4.99/);
  assert.throws(() => parsePriceToCents("-1"), /4.99/);
});

test("quantity is a small whole number", () => {
  assert.equal(parseQty(""), 1);
  assert.equal(parseQty("3"), 3);
  assert.throws(() => parseQty("0"));
  assert.throws(() => parseQty("21"));
  assert.throws(() => parseQty("1.5"));
});

test("order items are validated with the brief's limits", () => {
  const ok = parseOrderItem({ itemName: " Big Mac ", notes: "no onions", qty: "2", price: "5.69" });
  assert.deepEqual(ok, { itemName: "Big Mac", options: null, notes: "no onions", backupChoice: null, qty: 2, priceCents: 569 });
  assert.throws(() => parseOrderItem({ itemName: "" }), /Item is required/);
  assert.throws(() => parseOrderItem({ itemName: "x".repeat(81) }), /80 characters/);
  assert.throws(() => parseOrderItem({ itemName: "Fries", notes: "x".repeat(141) }), /140 characters/);
});
