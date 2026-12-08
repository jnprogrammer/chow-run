import { test } from "node:test";
import assert from "node:assert/strict";
import { buildRunView, type RunData } from "./view.ts";

const now = new Date("2026-10-31T17:00:00Z");
const item = (id: string, crewMemberId: string, itemName: string) => ({
  id, crewMemberId, itemName, options: null, notes: null, backupChoice: null, qty: 1, priceCents: null,
});

const data: RunData = {
  run: { shortCode: "K7QF3M", title: "McDonald's · Oct 31", restaurantName: "McDonald's", status: "open", cutoffAt: new Date("2026-10-31T17:20:00Z") },
  members: [
    { id: "r", role: "runner", displayName: "Runner", avatarSeed: "0".repeat(18) },
    { id: "a", role: "crew", displayName: "Alpha", avatarSeed: "1".repeat(18) },
    { id: "b", role: "crew", displayName: "Bravo", avatarSeed: "2".repeat(18) },
    { id: "c", role: "crew", displayName: "Charlie", avatarSeed: "3".repeat(18) },
    { id: "d", role: "crew", displayName: "Declined", avatarSeed: "4".repeat(18), status: "declined" },
  ],
  items: [item("1", "a", "Big Mac"), item("2", "a", "Fries"), item("3", "b", "Big Mac"), item("4", "d", "Secret")],
};

test("the runner sees everyone's orders, grouped", () => {
  const view = buildRunView(data, "r", now, "other");
  assert.equal(view.viewer?.role, "runner");
  assert.ok(view.board);
  assert.equal(view.board.groups[0]!.label, "2× Big Mac");
  assert.equal(view.board.groups[0]!.variants[0]!.label, "2× Big Mac");
  assert.deepEqual(view.board.groups[0]!.variants[0]!.who, ["Alpha", "Bravo"]);
  assert.equal(view.board.members.find((m) => m.id === "a")!.items.length, 2);
});

test("crew see their own orders only, plus the count", () => {
  const view = buildRunView(data, "b", now, "other");
  assert.equal(view.board, null);
  assert.deepEqual(view.myItems.map((i) => i.itemName), ["Big Mac"]);
  assert.equal(view.orderCount, 2);
  assert.equal(view.orderCountLabel, "2 orders");
  assert.equal(view.viewer?.initials, "BR");
  const json = JSON.stringify(view);
  assert.ok(!json.includes("Alpha"), "no other names leak");
  assert.ok(!json.includes("Fries"), "no other items leak");
});

test("someone not on the run sees only the title and count", () => {
  const view = buildRunView(data, null, now, "other");
  assert.equal(view.viewer, null);
  assert.deepEqual(view.myItems, []);
  assert.equal(view.board, null);
  assert.equal(view.title, "McDonald's · Oct 31");
});

test("declined people are left out entirely", () => {
  const view = buildRunView(data, "r", now, "other");
  assert.ok(!JSON.stringify(view).includes("Secret"));
  assert.equal(view.orderCount, 2);
  assert.equal(buildRunView(data, "d", now, "other").viewer, null);
});

test("status reflects the cutoff, and Find it hides without a restaurant name", () => {
  const late = new Date("2026-10-31T17:30:00Z");
  assert.equal(buildRunView(data, "a", late, "ios").status, "locked");
  assert.equal(buildRunView(data, "a", now, "ios").findItUrl, "https://maps.apple.com/?q=McDonald's");
  const nick = { ...data, run: { ...data.run, restaurantName: null } };
  assert.equal(buildRunView(nick, "a", now, "ios").findItUrl, null);
});

test("preferences reach the runner only", () => {
  const withPrefs = { ...data, preferences: new Map([["a", ["Allergy: peanuts"]]]) };
  const runner = buildRunView(withPrefs, "r", now, "other");
  assert.deepEqual(runner.board!.members.find((m) => m.id === "a")!.preferences, ["Allergy: peanuts"]);
  const crew = buildRunView(withPrefs, "b", now, "other");
  assert.ok(!JSON.stringify(crew).includes("peanuts"));
});

test("a usual can be saved only when signed in with items", () => {
  const account = { displayName: "Alpha", avatarSeed: "1".repeat(18) };
  assert.equal(buildRunView(data, "a", now, "other", { account, usual: null }).canSaveUsual, true);
  assert.equal(buildRunView(data, "a", now, "other").canSaveUsual, false, "guests can't");
  assert.equal(buildRunView(data, "c", now, "other", { account, usual: null }).canSaveUsual, false, "no items yet");
});
