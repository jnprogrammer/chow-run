import { test } from "node:test";
import assert from "node:assert/strict";
import { newGuestToken, hashGuestToken, isWellFormedToken, runCookieName, codeFromCookieName } from "./token.ts";
import { cleanDisplayName, isValidAvatarSeed } from "./validate.ts";

test("guest tokens are long, random and URL-safe", () => {
  const tokens = new Set(Array.from({ length: 200 }, newGuestToken));
  assert.equal(tokens.size, 200);
  for (const t of tokens) {
    assert.ok(isWellFormedToken(t));
    assert.ok(Buffer.from(t, "base64url").length >= 16, "at least 128 bits");
  }
});

test("only the hash is stored, and it verifies the same token", () => {
  const token = newGuestToken();
  const hash = hashGuestToken(token);
  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.equal(hashGuestToken(token), hash);
  assert.notEqual(hashGuestToken(newGuestToken()), hash);
  assert.ok(!hash.includes(token));
});

test("malformed tokens are rejected before any lookup", () => {
  for (const bad of ["", "abc", "x".repeat(44), "a b".padEnd(43, "c"), null, 42]) {
    assert.equal(isWellFormedToken(bad), false);
  }
});

test("cookie names round-trip to join codes", () => {
  assert.equal(runCookieName("K7QF3M"), "cr_K7QF3M");
  assert.equal(codeFromCookieName("cr_K7QF3M"), "K7QF3M");
  assert.equal(codeFromCookieName("session"), null);
  assert.equal(codeFromCookieName("cr_../x"), null);
});

test("display names are checked", () => {
  assert.equal(cleanDisplayName("  Jo  "), "Jo");
  assert.throws(() => cleanDisplayName(""), /Name is required/);
  assert.throws(() => cleanDisplayName("x".repeat(41)), /40 characters/);
});

test("avatar seeds must look random", () => {
  assert.ok(isValidAvatarSeed("0123456789abcdef01"));
  assert.ok(!isValidAvatarSeed("jo@example.com"));
});
