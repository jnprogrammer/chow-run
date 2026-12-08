import { test } from "node:test";
import assert from "node:assert/strict";
import { menuLabel, rankMenu } from "./rules.ts";
import { restaurantLabel } from "./rules.ts";

const e = (itemName: string, times: number, day: number) => ({
  itemName,
  options: "",
  priceCents: 499,
  timesOrdered: times,
  lastOrderedAt: new Date(`2026-12-0${day}T12:00:00Z`),
});

test("most-ordered first, then most recent", () => {
  const ranked = rankMenu([e("Fries", 1, 5), e("#2 combo", 4, 1), e("McFlurry", 1, 7), e("Big Mac", 4, 3)]);
  assert.deepEqual(ranked.map((r) => r.itemName), ["Big Mac", "#2 combo", "McFlurry", "Fries"]);
  assert.equal(rankMenu([e("a", 1, 1), e("b", 1, 2)], 1).length, 1);
});

test("menu labels", () => {
  assert.equal(menuLabel({ itemName: "#2 combo", options: "large", priceCents: 1049 }), "#2 combo (large) · $10.49");
  assert.equal(menuLabel({ itemName: "Fries", options: "", priceCents: null }), "Fries");
});

test("restaurant keys read nicely", () => {
  assert.equal(restaurantLabel("taco bell"), "Taco Bell");
  assert.equal(restaurantLabel("mcdonalds"), "Mcdonalds");
});
