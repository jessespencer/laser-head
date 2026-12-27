import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createDenver, spawnReindeer, hitDenverUnit, stepDenver, denverAltitude, CLIMB_TICK, DESCEND_TICK,
  UNION_STATION_TICK,
} from "./denver.ts";

const pilot = { x: 75, y: 240 };
test("Denver climbs past the rooftops, trades batteries for squadrons and lands before Union Station", () => {
  const d = createDenver();
  const flights = new Set<string>();
  for (let tick = 1; tick <= UNION_STATION_TICK; tick++) {
    stepDenver(d, pilot, 1280, 720, tick);
    const altitude = denverAltitude(tick);
    assert.ok(altitude >= 0 && altitude <= 1);
    assert.ok(Math.abs(altitude - denverAltitude(tick - 1)) < 0.005);
    if (tick <= CLIMB_TICK || tick >= UNION_STATION_TICK - 120) assert.equal(altitude, 0);
    if (tick >= 60 * 60 && tick <= DESCEND_TICK) {
      assert.equal(altitude, 1);
      for (const u of d.units) {
        if (u.x > 0) assert.ok(u.wing || u.kind === "reindeer");
        if (u.wing) flights.add(u.wing.shape);
      }
    }
  }
  assert.deepEqual(flights, new Set(["pincer", "ranks", "arrow"]));
});

test("destroying a gunner opens a gap in a synchronized three-row volley", () => {
  for (const [w, h] of [[520, 926], [1040, 480], [1280, 720]]) {
    const d = createDenver();
    const start = 61 * 60;
    for (let i = 0; i < 54; i++) stepDenver(d, pilot, w, h, start + i);
    const row = d.units.filter(u => u.charge);
    assert.equal(d.units.length, 9);
    assert.equal(row.length, 3);
    const lanes = row.map(u => u.y);
    hitDenverUnit(d, row[1], 2);
    for (let i = 54; i < 83; i++) {
      assert.equal(stepDenver(d, pilot, w, h, start + i).shots.length, 0);
      assert.deepEqual(d.units.filter(u => u.charge).map(u => u.y), [lanes[0], lanes[2]]);
    }
    const { shots } = stepDenver(d, pilot, w, h, start + 83);
    assert.deepEqual(shots.map(s => s.y), [lanes[0], lanes[2]]);
    assert.ok(shots.every(s => s.dx === -1 && s.dy === 0));
  }
});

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

test("the first bomber drops three visible bombs even in the narrow flight corridor", () => {
  const d = createDenver();
  const drops = [];
  for (let t = 900; t < 1080; t++) {
    const { bombs } = stepDenver(d, pilot, 520, 480, t);
    drops.push(...bombs.filter((b) => b.x <= 520));
  }
  assert.equal(drops.length, 3);
  assert(drops.every((b) => b.dy > 0 && b.x > pilot.x));
});

test("supply reindeer carry bomb and spread supplies while Krampus guards carry no gifts", () => {
  const rewards = [4, 12, 22, 34, 46, 56, 64, 73, 78].map((second) => {
    const d = createDenver();
    stepDenver(d, pilot, 520, 480, second * 60);
    return d.units.find((u) => u.kind === "reindeer")?.reward;
  });
  assert.deepEqual(rewards, ["gold", "spread", "gold", "spread", "gold", "spread", "gold", "spread", "gold"]);
  const d = createDenver();
  spawnReindeer(d, 520, 480);
  stepDenver(d, pilot, 520, 480, 5600);
  assert.equal(d.units.length, 2);
  assert(d.units.every((u) => u.kind === "guard" && !u.reward));
});

test("a nutcracker keeps its lock through a full three-round burst", () => {
  const d = createDenver();
  const shots = [];
  let warnings = 0;
  for (let t = 540; t < 660; t++) {
    const player = warnings ? { x: 500, y: 475 } : pilot;
    shots.push(...stepDenver(d, player, 520, 480, t).shots);
    if (d.units[0].charge) warnings++;
  }
  assert.equal(warnings, 38);
  assert.equal(shots.length, 3);
  assert(shots.every((s) => s.dy < 0 && s.dx === shots[0].dx));
});

test("snowball mortars lob a shot over the corridor toward the predicted intercept", () => {
  const d = createDenver();
  const launches = [];
  for (let tick = 31 * 60; tick < 33 * 60; tick++) {
    launches.push(...stepDenver(d, pilot, 520, 480, tick).bombs);
  }
  const shot = launches.find((b) => b.kind === "mortar")!;
  assert(shot.dy < 0);
  const ticks = (pilot.x - shot.x) / shot.dx;
  assert(Math.abs(shot.y + ticks * shot.dy + 0.065 * ticks * (ticks + 1) / 2 - pilot.y) < 1);
});

test("mortars lead vertical movement at lock time even when the player has no velocity field", () => {
  function lock(dy: number) {
    const d = createDenver();
    for (let i = 0; i < 51; i++) stepDenver(d, { x: 75, y: 260 + (i - 50) * dy }, 520, 480, 31 * 60 + i);
    return d.units[0].aim.dy;
  }
  assert(lock(-2) < lock(0));
  assert(lock(2) > lock(0));
});

test("the tower launcher releases its wrapped missile along its sight line", () => {
  const d = createDenver();
  const launches = [];
  for (let tick = 2670; tick < 2800; tick++) launches.push(...stepDenver(d, pilot, 520, 480, tick).bombs);
  const missile = launches.find((b) => b.kind === "present")!;
  assert(missile.dx < 0 && missile.dy < 0);
});

test("frost tanks withstand a bomb hit and fire a splitting shell", () => {
  const d = createDenver();
  stepDenver(d, pilot, 520, 480, 2190);
  const tank = d.units[0];
  assert.equal(tank.kind, "tank");
  hitDenverUnit(d, tank, 12);
  assert(tank.hp > 0);
  const launches = [];
  for (let t = 2191; t < 2290; t++) launches.push(...stepDenver(d, pilot, 520, 480, t).bombs);
  assert.equal(launches[0].kind, "split");
});

test("fuel flanks each bomb plant and sits inside a single counterblast", () => {
  const d = createDenver();
  stepDenver(d, pilot, 520, 480, 17 * 60);
  assert.deepEqual(d.units.map((u) => u.kind), ["fuel", "factory", "fuel"]);
  const [left, plant, right] = d.units;
  assert(plant.x - left.x < 110 && right.x - plant.x < 110);
  const launches = [];
  for (let tick = 1021; tick < 1180; tick++) launches.push(...stepDenver(d, pilot, 520, 480, tick).bombs);
  assert(launches.some((b) => b.kind === "red" && b.y === plant.y));
});

test("destroying a generator drops both shields and cancels attacks already charging", () => {
  const d = createDenver();
  for (let t = 1500; t < 1590; t++) stepDenver(d, pilot, 520, 480, t);
  const [source, gun, launcher] = d.units;
  assert(gun.charge > 0);
  assert.equal(hitDenverUnit(d, gun, 99), false);
  assert.equal(hitDenverUnit(d, launcher, 99), false);
  hitDenverUnit(d, source, 4);
  assert.equal(gun.charge, 0);
  assert(gun.disabled && launcher.disabled);
  for (let t = 1590; t < 1680; t++) {
    const volley = stepDenver(d, pilot, 520, 480, t);
    assert.equal(volley.shots.length + volley.bombs.length, 0);
  }
  assert.equal(hitDenverUnit(d, gun, 8), true);
});

test("only two of the four armored depots offer repairs", () => {
  const d = createDenver();
  const rewards = [];
  for (let tick = 1; tick < UNION_STATION_TICK; tick++) {
    stepDenver(d, pilot, 520, 480, tick);
    for (const u of d.units) {
      if (u.kind !== "depot" || u.age !== 1) continue;
      assert(u.hp > 1);
      rewards.push(u.reward);
    }
  }
  assert.deepEqual(rewards, ["points", "heart", "points", "heart"]);
});

test("street waves stop at Union Station while Krampus's escorts keep moving", () => {
  const d = createDenver();
  spawnReindeer(d, 520, 480);
  const guards = [...d.units];
  for (let tick = UNION_STATION_TICK; tick <= 90 * 60; tick++) {
    const volley = stepDenver(d, pilot, 520, 480, tick);
    assert.equal(volley.bombs.length, 0);
    assert(d.units.every(u => guards.includes(u)));
  }
  assert.equal(d.units.length, 0);
});

test("rooftop batteries stay separated even if the pilot leaves every building standing", () => {
  for (const w of [520, 830, 1280]) {
    const d = createDenver();
    for (let t = 1; t <= 5400; t++) {
      stepDenver(d, pilot, w, 480, t);
      const roofs = d.units.filter((u) => !["bat", "sleigh", "reindeer"].includes(u.kind));
      for (const [i, u] of roofs.entries()) {
        if (u.x < 0 || u.x > w) continue;
        for (const other of roofs.slice(i + 1)) {
          assert(Math.abs(u.x - other.x) >= 66 || Math.abs(u.y - other.y) >= 56,
            `${u.kind} overlaps ${other.kind} at tick ${t}, width ${w}`);
        }
      }
    }
  }
});
