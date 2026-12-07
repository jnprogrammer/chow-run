import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanPreference, restaurantKey } from "./rules.ts";

test("restaurant names match however they're typed", () => {
  assert.equal(restaurantKey("McDonald's"), "mcdonalds");
  assert.equal(restaurantKey("mcdonalds "), "mcdonalds");
  assert.equal(restaurantKey("MCDONALD’S"), "mcdonalds");
  assert.equal(restaurantKey("Chick-fil-A"), "chick fil a");
  assert.equal(restaurantKey("Café Río"), "cafe rio");
  assert.equal(restaurantKey(""), null);
  assert.equal(restaurantKey(null), null);
});

test("preferences are checked", () => {
  assert.deepEqual(cleanPreference("allergy", " peanuts "), { kind: "allergy", value: "peanuts" });
  assert.throws(() => cleanPreference("ranks", "x"));
  assert.throws(() => cleanPreference("avoid", ""));
  assert.throws(() => cleanPreference("avoid", "x".repeat(61)));
});
