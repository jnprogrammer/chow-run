import { test } from "node:test";
import assert from "node:assert/strict";
import { identicon, identiconSvg, newAvatarSeed } from "./identicon.ts";
import { initials } from "./initials.ts";

test("same seed gives the same icon", () => {
  assert.deepEqual(identicon("abc123"), identicon("abc123"));
  assert.equal(identiconSvg("abc123"), identiconSvg("abc123"));
});

test("icons are left-right symmetric and never empty", () => {
  for (let i = 0; i < 200; i++) {
    const { grid } = identicon(newAvatarSeed());
    assert.equal(grid.length, 5);
    for (const row of grid) assert.deepEqual(row, [...row].reverse());
    assert.ok(grid.flat().some(Boolean));
  }
});

test("random seeds look different", () => {
  const svgs = new Set(Array.from({ length: 50 }, () => identiconSvg(newAvatarSeed())));
  assert.ok(svgs.size > 45);
});

test("seeds are random hex, not derived from anything personal", () => {
  const seed = newAvatarSeed();
  assert.match(seed, /^[0-9a-f]{18}$/);
  assert.notEqual(seed, newAvatarSeed());
});

test("initials", () => {
  assert.equal(initials("Jo Rivera"), "JR");
  assert.equal(initials("mk"), "MK");
  assert.equal(initials("Big Tony Smith"), "BT");
  assert.equal(initials("  "), "");
});
