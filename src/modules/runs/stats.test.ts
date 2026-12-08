import { test } from "node:test";
import assert from "node:assert/strict";
import { tallyRunners } from "./stats.ts";

test("runners are tallied by account, or by name for guests", () => {
  const t = tallyRunners([
    { userId: "a", displayName: "Rae" },
    { userId: "a", displayName: "Rae R" },
    { userId: null, displayName: "Sam" },
    { userId: null, displayName: "sam " },
    { userId: "b", displayName: "Alpha" },
    { userId: "a", displayName: "Rae" },
  ]);
  assert.deepEqual(t, [
    { displayName: "Rae", runs: 3 },
    { displayName: "Sam", runs: 2 },
    { displayName: "Alpha", runs: 1 },
  ]);
  assert.equal(tallyRunners([{ userId: "x", displayName: "X" }, { userId: "y", displayName: "Y" }], 1).length, 1);
});
