import { test } from "node:test";
import assert from "node:assert/strict";
import { createDenver, hitDenverUnit, stepDenver } from "./denver.ts";

const pilot = { x: 75, y: 240 };
test("a frost bat wedge enters in three lanes and each bat scores only one kill", () => {
  const d = createDenver();
  stepDenver(d, pilot, 520, 480, 60);
  assert.equal(d.units.length, 3);
  assert.equal(new Set(d.units.map((u) => u.lane)).size, 3);
  const bat = d.units[0];
  assert.equal(hitDenverUnit(d, bat, 1), true);
  assert.equal(bat.hp, 1);
  assert.equal(hitDenverUnit(d, bat, 10), true);
  assert.equal(hitDenverUnit(d, bat, 1), false);
  stepDenver(d, pilot, 520, 480, 61);
  assert.equal(d.units.includes(bat), false);
});

test("ornaments teach interception before introducing split, ice and homing attacks", () => {
  const d = createDenver();
  const launches = [2, 19, 52, 63].map((time) => stepDenver(d, pilot, 520, 480, time * 60).bombs[0]);
  assert.deepEqual(launches.map((b) => b.kind), ["red", "split", "ice", "homing"]);
  for (const b of launches) {
    assert(b.dx < 0);
    assert(Math.abs(Math.hypot(b.dx, b.dy) - 3) < 1e-6);
  }
});
