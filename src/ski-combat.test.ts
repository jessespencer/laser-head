import { test } from "node:test";
import assert from "node:assert/strict";
import { createSki, type SkiUnit } from "./ski-route.ts";
import { volley, collisions, snowbomb } from "./ski-combat.ts";
const target = (x: number, z: number): SkiUnit => ({
  kind: "snowball",
  x,
  z,
  hp: 1,
  dir: 1,
  age: 1,
  hit: 0,
  origin: x,
});

test("volleys keep their original lane and hit the nearest target even in reverse spawn order", () => {
  const s = createSki();
  s.units = [target(0.5, 6), target(0, 13), target(0, 8)];
  volley(s);
  s.x = 0.5;
  collisions(
    s,
    () => {},
    () => {},
  );
  assert.deepEqual(
    s.units.map((u) => u.hp),
    [1, 1, 0],
  );
});

test("the Yeti can be hit downhill at any point in its attack cycle, only in the firing lane", () => {
  const s = createSki();
  s.stage = 4;
  s.bossX = 0.6;
  let hits = 0;
  for (const tick of [20, 150, 420, 850]) {
    s.bossFrame = tick;
    s.x = -0.4;
    volley(s);
    s.x = 0.6;
    volley(s);
    for (let i = 0; i < 15; i++)
      collisions(
        s,
        () => {},
        () => hits++,
      );
  }
  assert.equal(hits, 4);
});

test("a shot released before takeoff cannot win the airborne finale", () => {
  const s = createSki();
  s.stage = 4;
  s.bossHp = 0;
  let hits = 0;
  volley(s);
  s.air = 80;
  s.lift = 0.5;
  for (let i = 0; i < 15; i++)
    collisions(
      s,
      () => {},
      () => hits++,
    );
  assert.equal(hits, 0);
  volley(s);
  for (let i = 0; i < 15; i++)
    collisions(
      s,
      () => {},
      () => hits++,
    );
  assert.equal(hits, 1);
});

test("the snowbomb clears nearby lanes within the visible slope", () => {
  const s = createSki();
  s.units = [target(-1, 35), target(1, 180), target(0, 290)];
  snowbomb(s, () => {});
  assert.deepEqual(
    s.units.map((u) => u.hp),
    [0, 0, 1],
  );
});
