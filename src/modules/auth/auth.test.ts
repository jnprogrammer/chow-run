import { test } from "node:test";
import assert from "node:assert/strict";
import { normaliseEmail, signInEmail } from "./rules.ts";
import { safeNextPath } from "./next-path.ts";
import { hashToken, isWellFormedToken, newToken } from "../../lib/token.ts";

test("emails are trimmed and lower-cased; any address works", () => {
  assert.equal(normaliseEmail("  Jo.Rivera@Gmail.com "), "jo.rivera@gmail.com");
  assert.equal(normaliseEmail("someone@example.org"), "someone@example.org");
  for (const bad of ["", "jo", "jo@", "@gmail.com", "jo @gmail.com", `${"x".repeat(250)}@a.com`]) {
    assert.throws(() => normaliseEmail(bad));
  }
});

test("the sign-in email holds the link and nothing about any run", () => {
  const { subject, text } = signInEmail("https://chow.example/signin/verify?token=abc");
  assert.match(subject, /sign-in link/);
  assert.match(text, /https:\/\/chow\.example\/signin\/verify\?token=abc/);
  assert.match(text, /expires in 15 minutes/);
});

test("sign-in tokens are random and only their hash is kept", () => {
  const t = newToken();
  assert.ok(isWellFormedToken(t));
  assert.notEqual(t, newToken());
  assert.match(hashToken(t), /^[0-9a-f]{64}$/);
});

test("after sign-in we only ever go to a path on this site", () => {
  assert.equal(safeNextPath("/r/K7QF3M"), "/r/K7QF3M");
  assert.equal(safeNextPath("/account?welcome=1"), "/account?welcome=1");
  for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "", null, "r/K7QF3M"]) {
    assert.equal(safeNextPath(bad), "/");
  }
});
