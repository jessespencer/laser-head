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
