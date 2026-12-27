import { test } from "node:test";
import assert from "node:assert/strict";
import { BRAKE, CRUISE, EXPERT_BOOST, TUCK, createSki, PURSUIT, SECTION, type SkiKind } from "./ski-route.ts";
import { stepRaiders, turretCharging } from "./ski-raiders.ts";

function ride(speed: number, hard: boolean) {
  const s = createSki();
  const spawns: SkiKind[] = [];
  s.speed = speed;
  while (s.distance < PURSUIT) {
    s.distance += speed * (s.hard ? EXPERT_BOOST : 1);
    s.hard = hard && ((s.distance >= 1150 && s.distance < 2010) || (s.distance >= 3120 && s.distance < 3980));
    s.stage = Math.floor(s.distance / SECTION);
    stepRaiders(s);
    const visible = s.units.filter((u) => u.z >= 0 && u.z <= 230);
    assert.ok(visible.length <= 5);
    assert.ok(visible.filter(u => !["bolt", "snowball", "dynamite", "wall"].includes(u.kind)).length <= 3);
    for (const u of s.units) if (u.age === 1) spawns.push(u.kind);
  }
  assert.equal(s.units.length, 0, "the approach clears before the Yeti arrives");
  return spawns;
}

test("the same eight raiders and their attacks appear at braking and tuck speeds", () => {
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
    "skier",
    "turret",
    "bolt",
    "dynamite",
    "wall",
    "snowball",
  ] as const) {
    assert.ok(run.includes(kind), kind);
  }
  const count = (kind: SkiKind) => run.filter((k) => k === kind).length;
  assert.equal(count("skier"), 4);
  assert.equal(count("turret"), 10);
  assert.equal(count("bolt"), 18);
  assert.equal(count("dynamite"), 2 * count("goblin") + count("skier"));
  assert.ok(ride(CRUISE, true).length > run.length);
});

test("skiers catch up from behind, pace the player, then cut ahead and drop a mine", () => {
  for (const start of [-1, 0, 1]) {
    const s = createSki();
    s.x = start;
    s.distance = 245;
    stepRaiders(s);
    const skier = s.units[0];
    assert.equal(skier.kind, "skier");
    assert.ok(skier.z < -40);
    const flank = skier.x;
    assert.ok(Math.abs(flank) < 1 && Math.abs(flank - s.x) > 0.4);
    for (let i = 2; i <= 68; i++) {
      stepRaiders(s);
      assert.equal(skier.x, flank);
      if (i >= 36) assert.ok(Math.abs(skier.z) <= 5);
    }
    s.x = start === 0 ? 1 : 0;
    for (let i = 69; i <= 120; i++) stepRaiders(s);
    const mine = s.units.find((u) => u.kind === "dynamite")!;
    assert.ok(skier.z > 100 && mine.z === skier.z);
    assert.equal(mine.x, start);
    for (let i = 0; i < 100; i++) stepRaiders(s);
    assert.equal(s.units.length, 0);
  }
});

test("turrets stay planted, warn before firing and aim at the original lane even at full speed", () => {
  const s = createSki();
  s.distance = 810;
  s.hard = true;
  s.speed = TUCK;
  s.x = -0.5;
  stepRaiders(s);
  const gun = s.units[0];
  assert.equal(gun.kind, "turret");
  assert.equal(turretCharging(gun), false);
  let warning = 0;
  for (let i = 2; i <= 34; i++) {
    const z = gun.z;
    stepRaiders(s);
    assert.ok(Math.abs(z - gun.z - TUCK * EXPERT_BOOST) < 1e-6);
    if (turretCharging(gun)) {
      assert.equal(gun.target, -0.5);
      s.x = 0.9;
      warning++;
    }
  }
  assert.equal(warning, 28);
  assert.equal(turretCharging(gun), false);
  const bolt = s.units.find((u) => u.kind === "bolt")!;
  assert.equal(bolt.x, gun.x);
  assert.equal(bolt.z, gun.z);
  for (let i = 0; i < 50 && bolt.z > 4; i++) stepRaiders(s);
  assert.ok(bolt.z >= 0 && bolt.z <= 4);
  assert.ok(Math.abs(bolt.x + 0.5) < 0.05);
});

test("destroying a charging turret prevents its shot", () => {
  const s = createSki();
  s.distance = 810;
  for (let i = 0; i < 10; i++) stepRaiders(s);
  assert.ok(turretCharging(s.units[0]));
  s.units[0].hp = 0;
  for (let i = 0; i < 32; i++) stepRaiders(s);
  assert.equal(s.units.length, 0);
});

test("blue and harder guns show a second lock before firing at the new lane", () => {
  const s = createSki();
  s.distance = 1500;
  s.speed = TUCK;
  s.hard = true;
  s.x = 0.4;
  const shots: number[] = [];
  let warning = 0;
  for (let tick = 1; tick <= 74; tick++) {
    if (tick === 35) s.x = -0.5;
    if (tick === 45) s.x = 0.8;
    stepRaiders(s);
    const gun = s.units[0];
    if (turretCharging(gun)) warning++;
    for (const u of s.units) {
      if (u.kind === "bolt" && !u.age) shots.push(u.origin);
      if (u.kind === "bolt" && u.z <= 4) assert.equal(u.x, u.origin);
    }
  }
  assert.equal(warning, 56);
  assert.deepEqual(shots, [0.4, -0.5]);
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

test("the opening gunner has the slope to itself and the run leaves space to carve", () => {
  const s = createSki();
  let crowded = 0;
  for (let tick = 1; tick * CRUISE < PURSUIT; tick++) {
    s.distance = tick * CRUISE;
    s.stage = Math.floor(s.distance / SECTION);
    stepRaiders(s);
    const onSlope = s.units.filter((u) => u.z > 0 && u.z <= 230);
    if (tick === 60) {
      assert.deepEqual(onSlope.map((u) => u.kind), ["snowman", "snowball"]);
    }
    if (onSlope.length >= 2) crowded++;
    assert.ok(onSlope.length <= 4);
  }
  assert.ok(crowded < (PURSUIT / CRUISE) * 0.55);
  assert.ok(crowded > (PURSUIT / CRUISE) * 0.4);
});

test("a checkpoint enters its own wave without replaying earlier packs", () => {
  for (const [index, expected] of [
    [1, ["goblin"]],
    [2, ["snowcat"]],
    [3, ["snowboarder"]],
  ] as const) {
    const s = createSki();
    s.stage = index;
    s.distance = SECTION * index + TUCK;
    stepRaiders(s);
    assert.deepEqual(s.units.map((u) => u.kind), expected);
    assert.ok(s.nextSpawn > s.distance);
  }
});
