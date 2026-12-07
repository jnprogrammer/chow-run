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

test("someone taken off the run sees a notice, not the board", () => {
  const view = buildRunView(data, "d", now, "other");
  assert.equal(view.viewer, null);
  assert.equal(view.viewerNotice, "declined");
  assert.equal(view.board, null);
  // They still see their own order (for an appeal), but nobody else's.
  assert.deepEqual(view.myItems.map((i) => i.itemName), ["Secret"]);
  assert.equal(view.appeal?.status, "none");
  assert.ok(!JSON.stringify(view).includes("Alpha"));
});

test("payment warnings and appeals reach the runner only", () => {
  const conflict: RunData = {
    ...data,
    run: { ...data.run, payMode: "pay_after", payFirstGuests: true },
    members: data.members.map((m) =>
      m.id === "a"
        ? { ...m, unpaidRuns: 2, isGuest: false }
        : m.id === "d"
          ? { ...m, appeal: { status: "pending" as const, note: "Paying up front + $3", tipCents: 300 } }
          : m,
    ),
  };
  const runner = buildRunView(conflict, "r", now, "other");
  const alpha = runner.board!.members.find((m) => m.id === "a")!;
  assert.equal(alpha.warning, "2 unpaid runs in the last 60 days");
  assert.equal(alpha.payFirst, false); // has an account, so "guests pay first" doesn't apply
  assert.equal(runner.board!.members.find((m) => m.id === "b")!.payFirst, true); // a guest
  assert.equal(runner.board!.appeals.length, 1);
  assert.equal(runner.board!.appeals[0]!.note, "Paying up front + $3");
  assert.equal(runner.board!.appeals[0]!.tipCents, 300);

  const crew = JSON.stringify(buildRunView(conflict, "b", now, "other"));
  assert.ok(!crew.includes("unpaid runs"));
  assert.ok(!crew.includes("Paying up front"));

  const acked = buildRunView(
    { ...conflict, members: conflict.members.map((m) => (m.id === "a" ? { ...m, warningAck: true } : m)) },
    "r",
    now,
    "other",
  );
  assert.equal(acked.board!.members.find((m) => m.id === "a")!.warning, null);
});

test("every viewer gets a money view, private to them", () => {
  const runner = buildRunView(data, "r", now, "other");
  assert.ok(runner.money.board);
  assert.equal(runner.money.mine, null);
  const crew = buildRunView(data, "b", now, "other");
  assert.equal(crew.money.board, null);
  assert.ok(crew.money.mine);
  assert.equal(crew.myItems[0]!.pickupStatus, "pending");
});

test("preferences reach the runner's board and nobody else", () => {
  const withPrefs: RunData = {
    ...data,
    members: data.members.map((m) => (m.id === "a" ? { ...m, preferences: [{ kind: "allergy" as const, value: "peanuts" }] } : m)),
  };
  const runner = buildRunView(withPrefs, "r", now, "other");
  assert.deepEqual(runner.board!.members.find((m) => m.id === "a")!.preferences, [{ kind: "allergy", value: "peanuts" }]);
  const crew = buildRunView(withPrefs, "b", now, "other");
  assert.ok(!JSON.stringify(crew).includes("peanuts"));
});

test("the squad menu is only shown to people on the run", () => {
  const withMenu: RunData = { ...data, menu: [{ itemName: "Burrito", options: "", priceCents: 1000 }] };
  assert.equal(buildRunView(withMenu, "b", now, "other").menu.length, 1);
  assert.equal(buildRunView(withMenu, null, now, "other").menu.length, 0);
  assert.equal(buildRunView(withMenu, "d", now, "other").menu.length, 0); // declined
});
