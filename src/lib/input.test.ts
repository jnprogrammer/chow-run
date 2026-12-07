import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanText, requireText, InputError } from "./input.ts";

test("text is trimmed and whitespace collapsed", () => {
  assert.equal(cleanText("n", "  no   onions \n please ", { label: "Notes", max: 140 }), "no onions please");
});

test("empty optional text becomes null", () => {
  assert.equal(cleanText("n", "   ", { label: "Notes", max: 140 }), null);
  assert.equal(cleanText("n", undefined, { label: "Notes", max: 140 }), null);
});

test("required and oversize text are rejected with a friendly message", () => {
  assert.throws(() => requireText("name", " ", { label: "Name", max: 40 }), (e: unknown) => {
    return e instanceof InputError && e.field === "name" && e.message === "Name is required.";
  });
  assert.throws(() => requireText("name", "x".repeat(41), { label: "Name", max: 40 }), /40 characters or fewer/);
  assert.equal(requireText("name", "x".repeat(40), { label: "Name", max: 40 }).length, 40);
});

test("emoji count as one character each", () => {
  assert.equal(requireText("name", "🌮".repeat(40), { label: "Name", max: 40 }), "🌮".repeat(40));
});
