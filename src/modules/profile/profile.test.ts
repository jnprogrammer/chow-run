import { test } from "node:test";
import assert from "node:assert/strict";
import { restaurantKey, parseUsualItems, cleanRestaurantName, MAX_USUAL_ITEMS } from "./usual.ts";
import { parsePreference } from "./preferences.ts";

test("restaurant names match loosely", () => {
  const key = restaurantKey("Chick-fil-A");
  assert.equal(key, "chickfila");
  for (const name of ["chick fil a", "ChickFilA", "  CHICK-FIL-A  ", "Chick‑fil‑A"]) assert.equal(restaurantKey(name), key);
  assert.equal(restaurantKey("McDonald's"), restaurantKey("mcdonalds"));
  assert.equal(restaurantKey("Café Rio"), restaurantKey("cafe rio"));
  assert.notEqual(restaurantKey("Taco Bell"), restaurantKey("Taco Cabana"));
  assert.equal(restaurantKey("  "), null);
  assert.equal(restaurantKey(null), null);
});

test("restaurant names need something to match on", () => {
  assert.equal(cleanRestaurantName(" Chick-fil-A "), "Chick-fil-A");
  assert.throws(() => cleanRestaurantName("!!!"), /letter or number/);
  assert.throws(() => cleanRestaurantName(""), /required/);
});

test("saved items use the same rules as ordering", () => {
  const items = parseUsualItems([
    { itemName: "Spicy deluxe", options: "meal, large", notes: "no pickles", qty: 1, priceCents: 1099 },
    { itemName: "Lemonade", price: "2.50" },
  ]);
  assert.deepEqual(items[0], { itemName: "Spicy deluxe", options: "meal, large", notes: "no pickles", backupChoice: null, qty: 1, priceCents: 1099 });
  assert.equal(items[1]!.priceCents, 250);
  assert.equal(items[1]!.qty, 1);
  assert.throws(() => parseUsualItems([]), /at least one item/);
  assert.throws(() => parseUsualItems("nope"), /at least one item/);
  assert.throws(() => parseUsualItems([{ itemName: "" }]), /Item is required/);
  assert.throws(() => parseUsualItems(Array.from({ length: MAX_USUAL_ITEMS + 1 }, () => ({ itemName: "x" }))), /up to/);
});

test("preferences are one of three kinds", () => {
  assert.deepEqual(parsePreference("allergy", " peanuts "), { kind: "allergy", value: "peanuts" });
  assert.throws(() => parsePreference("rank", "E-4"), /allergy, avoid or substitute/);
  assert.throws(() => parsePreference("avoid", ""), /required/);
});
