import { test } from "node:test";
import assert from "node:assert/strict";
import { runTitle, canFindIt } from "./title.ts";
import { findItUrl, platformFromUserAgent } from "./find-it.ts";
import { newShortCode, normaliseCode, CODE_ALPHABET } from "./code.ts";

const oct31 = new Date("2026-10-31T17:00:00Z");

test("title is restaurant + date", () => {
  assert.equal(runTitle({ restaurantName: "McDonald's", date: oct31, timeZone: "America/New_York" }), "McDonald's · Oct 31");
});

test("a nickname replaces the restaurant name", () => {
  assert.equal(
    runTitle({ restaurantName: "Rosa's Taqueria", nickname: "Taco spot", date: oct31, timeZone: "America/New_York" }),
    "Taco spot · Oct 31",
  );
});

test("title falls back when nothing is given", () => {
  assert.equal(runTitle({ date: oct31, timeZone: "UTC" }), "Chow run · Oct 31");
});

test("Find it is hidden without a restaurant name", () => {
  assert.equal(canFindIt("  "), false);
  assert.equal(canFindIt(null), false);
  assert.equal(canFindIt("Chick-fil-A"), true);
});

test("Find it sends the name only, per platform", () => {
  assert.equal(findItUrl("Chick-fil-A", "ios"), "https://maps.apple.com/?q=Chick-fil-A");
  assert.equal(findItUrl("McDonald's", "android"), "geo:0,0?q=McDonald's");
  assert.equal(findItUrl("Taco Bell", "other"), "https://www.google.com/maps/search/?api=1&query=Taco%20Bell");
});

test("platform detection", () => {
  assert.equal(platformFromUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)"), "ios");
  assert.equal(platformFromUserAgent("Mozilla/5.0 (Linux; Android 15)"), "android");
  assert.equal(platformFromUserAgent("Mozilla/5.0 (Macintosh)"), "other");
});

test("join codes are short and easy to read aloud", () => {
  for (let i = 0; i < 500; i++) {
    const code = newShortCode();
    assert.equal(code.length, 6);
    for (const ch of code) assert.ok(CODE_ALPHABET.includes(ch));
  }
  assert.equal(normaliseCode(" k7q-f3m "), "K7QF3M");
});
