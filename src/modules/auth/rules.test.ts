import { test } from "node:test";
import assert from "node:assert/strict";
import { hashSecret, isWellFormedSecret, linkExpiry, newSecret, normaliseEmail, safeNextPath, signInEmail } from "./rules.ts";

test("secrets are random, URL-safe and stored only as hashes", () => {
  const a = newSecret();
  assert.ok(isWellFormedSecret(a));
  assert.notEqual(a, newSecret());
  assert.match(hashSecret(a), /^[0-9a-f]{64}$/);
  assert.notEqual(hashSecret(a), a);
  assert.equal(isWellFormedSecret("short"), false);
  assert.equal(isWellFormedSecret(42), false);
});

test("emails are normalised and checked", () => {
  assert.equal(normaliseEmail("  Rae.Runner@Example.COM "), "rae.runner@example.com");
  assert.equal(normaliseEmail("not an email"), null);
  assert.equal(normaliseEmail("a@b"), null);
  assert.equal(normaliseEmail(undefined), null);
});

test("links expire after 15 minutes", () => {
  const now = new Date("2026-12-07T05:00:00Z");
  assert.equal(linkExpiry(now).toISOString(), "2026-12-07T05:15:00.000Z");
});

test("only same-site paths are allowed after sign-in", () => {
  assert.equal(safeNextPath("/s/ABCD2345"), "/s/ABCD2345");
  assert.equal(safeNextPath("/me?welcome=1"), "/me?welcome=1");
  assert.equal(safeNextPath("https://evil.example"), "/");
  assert.equal(safeNextPath("//evil.example"), "/");
  assert.equal(safeNextPath("/\\evil.example"), "/");
  assert.equal(safeNextPath(undefined), "/");
});

test("the sign-in email is plain and says it works once", () => {
  const email = signInEmail("http://localhost:3000/auth/verify?token=abc");
  assert.match(email.text, /http:\/\/localhost:3000\/auth\/verify\?token=abc/);
  assert.match(email.text, /works once/);
});
