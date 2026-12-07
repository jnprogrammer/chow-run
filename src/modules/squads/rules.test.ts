import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanSquadName, INVITE_ALPHABET, newInviteCode, normaliseInviteCode } from "./rules.ts";

test("invite codes are 8 easy-to-read characters", () => {
  for (let i = 0; i < 300; i++) {
    const code = newInviteCode();
    assert.equal(code.length, 8);
    for (const ch of code) assert.ok(INVITE_ALPHABET.includes(ch));
  }
  assert.equal(normaliseInviteCode(" abcd-2345 "), "ABCD2345");
  assert.equal(normaliseInviteCode("short"), null);
  assert.equal(normaliseInviteCode(12345678), null);
});

test("squad names are required and short", () => {
  assert.equal(cleanSquadName("  Second   squad "), "Second squad");
  assert.throws(() => cleanSquadName(""));
  assert.throws(() => cleanSquadName("x".repeat(41)));
});
