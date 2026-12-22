import { test } from "node:test";
import assert from "node:assert/strict";
import { BRAKE, CRUISE, EXPERT_BOOST, TUCK, createSki, PURSUIT, SECTION, type SkiKind } from "./ski-route.ts";
import { stepRaiders } from "./ski-raiders.ts";

function ride(speed: number, hard: boolean) {
  const s = createSki();
  const spawns: SkiKind[] = [];
  s.speed = speed;
  while (s.distance < PURSUIT) {
    s.distance += speed * (s.hard ? EXPERT_BOOST : 1);
    s.hard = hard && ((s.distance >= 1150 && s.distance < 2010) || (s.distance >= 3120 && s.distance < 3980));
    s.stage = Math.floor(s.distance / SECTION);
    stepRaiders(s);
    for (const u of s.units) if (u.age === 1) spawns.push(u.kind);
  }
  assert.equal(s.units.length, 0, "the approach clears before the Yeti arrives");
  return spawns;
}

test("the same six raiders and their attacks appear at braking and tuck speeds", () => {
  const counts = (speed: number, hard: boolean) => ride(speed, hard).sort();
  assert.deepEqual(counts(BRAKE, false), counts(TUCK, false));
  assert.deepEqual(counts(BRAKE, true), counts(TUCK, true));
  const run = ride(CRUISE, false);
  for (const kind of [
    "snowboarder",
    "snowman",
    "patrol",
    "goblin",
    "snowcat",
    "goat",
    "dynamite",
    "wall",
    "snowball",
  ] as const) {
    assert.ok(run.includes(kind), kind);
  }
  assert.equal(run.filter((k) => k === "dynamite").length, 2 * run.filter((k) => k === "goblin").length);
  assert.ok(ride(CRUISE, true).length > run.length);
});

test("snowballs aim when thrown and cannot follow a last-second carve", () => {
  const s = createSki();
  s.distance = 395;
  s.speed = 1;
  s.x = -0.6;
  for (let i = 0; i < 60; i++) stepRaiders(s);
  const ball = s.units.find((u) => u.kind === "snowball")!;
  assert.ok(ball);
  s.x = 0.9;
  for (let i = 0; i < 60; i++) stepRaiders(s);
  assert.equal(ball.x, -0.6);
  assert.ok(ball.z > 0 && ball.z < 32);
  for (let i = 0; i < 130; i++) stepRaiders(s);
  assert.equal(s.units.length, 0);
});

test("patrol overtakes from outside the track, commits to a lane and brakes", () => {
  const s = createSki();
  s.distance = 1860;
  s.speed = 1;
  s.x = 0.1;
  stepRaiders(s);
  const patrol = s.units[0];
  assert.equal(patrol.kind, "patrol");
  assert.ok(patrol.x < -1 && patrol.z > 0);
  for (let i = 1; i < 72; i++) stepRaiders(s);
  assert.ok(patrol.z > 100);
  s.x = -0.9;
  for (let i = 0; i < 119; i++) stepRaiders(s);
  assert.ok(patrol.z < 5 && Math.abs(patrol.x - 0.1) < 0.01);
});

test("the first pack enters within a second and overlapping attacks stay within six visible threats", () => {
  const s = createSki();
  let crowded = 0;
  for (let tick = 1; tick * CRUISE < PURSUIT; tick++) {
    s.distance = tick * CRUISE;
    s.stage = Math.floor(s.distance / SECTION);
    stepRaiders(s);
    const onSlope = s.units.filter((u) => u.z > 0 && u.z <= 230);
    if (tick === 60) {
      assert.deepEqual(onSlope.map((u) => u.kind), ["snowman", "snowboarder", "snowball"]);
      assert.ok(onSlope[0].x < 0 && onSlope[1].x > 0);
    }
    if (onSlope.length >= 2) crowded++;
    assert.ok(onSlope.length <= 6);
  }
  assert.ok(crowded > (PURSUIT / CRUISE) * 0.7);
});

test("a checkpoint enters its own wave without replaying earlier packs", () => {
  for (const [index, expected] of [
    [1, ["goblin", "patrol"]],
    [2, ["snowcat", "patrol"]],
    [3, ["snowboarder", "goat"]],
  ] as const) {
    const s = createSki();
    s.stage = index;
    s.distance = SECTION * index + TUCK;
    stepRaiders(s);
    assert.deepEqual(s.units.map((u) => u.kind), expected);
    assert.ok(s.nextSpawn > s.distance);
  }
});
