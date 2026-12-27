import { test } from "node:test";
import assert from "node:assert/strict";
import { breakAspenUnit, cableOffsets, cableY, LAST_SPAWN, stepAspenWaves, type AspenUnit } from "./aspen-waves.ts";
import { clearEnemyShots, enemyShotCount } from "./enemy-shots.ts";
import { setCanvasSize } from "./types.ts";

const player = { x: 160, y: 315 };

test("the upper Aspen cable rises first, stays attached to armed cars and leaves last", () => {
  for (const [w, h] of [[520, 926], [1280, 720], [1920, 480]]) {
    setCanvasSize(w, h);
    const units: AspenUnit[] = [];
    let last = cableOffsets(1000, false);
    const order: string[] = [];
    for (let tick = 1001; tick <= 3600; tick++) {
      stepAspenWaves(units, tick, player);
      const lift = cableOffsets(tick, false);
      assert.ok(lift.lower > lift.upper + h * 0.15);
      for (const key of ["upper", "lower"] as const) {
        assert.ok(Math.abs(lift[key] - last[key]) < h * 0.003);
        if ((lift[key] + cableY(w) < h) !== (last[key] + cableY(w) < h)) order.push(key);
      }
      for (const u of units) {
        if (u.kind !== "gondola" || u.x < 0 || u.x > w) continue;
        assert.equal(lift.upper, 0);
        assert.equal(cableOffsets(tick, true).upper, 0);
        assert.equal(u.y, cableY(u.x) + 31);
      }
      last = lift;
    }
    assert.deepEqual(order, ["upper", "lower", "lower", "upper"]);
    clearEnemyShots();
  }
});

test("Aspen wings warn together, hold their lanes for half a second and fire once", () => {
  setCanvasSize(1280, 720);
  for (const [wave, size, guns] of [[3, 7, 2], [4, 8, 2], [5, 9, 3]]) {
    const units: AspenUnit[] = [];
    const start = 60 + 360 * wave;
    clearEnemyShots();
    for (let beat = 0; beat < 54; beat++) stepAspenWaves(units, start + beat, player);
    assert.equal(units.length, size);
    const lanes = units.filter(u => u.aim !== null).map(u => u.y);
    assert.equal(lanes.length, guns);
    for (let beat = 54; beat < 83; beat++) {
      stepAspenWaves(units, start + beat, player);
      assert.deepEqual(units.filter(u => u.aim !== null).map(u => u.y), lanes);
      assert.equal(enemyShotCount(), 0);
    }
    for (let beat = 83; beat < 125; beat++) stepAspenWaves(units, start + beat, player);
    assert.equal(enemyShotCount(), guns);
    clearEnemyShots();
  }
});

test("Aspen mixes seven enemies with Flatirons formations and stops spawning after the final hunter", () => {
  for (const [w, h] of [[1280, 720], [520, 926], [1040, 480]]) {
    setCanvasSize(w, h);
    const units: AspenUnit[] = [];
    const kinds = new Set<string>();
    const paths = new Set<string>();
    let total = 0, classic = 0;
    for (let tick = 1; tick <= 110 * 60; tick++) {
      stepAspenWaves(units, tick, player);
      for (const u of units) {
        assert.ok(u.y > 60 && u.y < h);
        if (u.age !== 1) continue;
        assert.ok(tick <= LAST_SPAWN);
        total++;
        if (u.kind === "scout" || u.kind === "drone") classic++;
        if (u.flight) paths.add(u.flight.pattern);
        kinds.add(u.kind);
      }
    }
    assert.equal(kinds.size, 7);
    assert.deepEqual([...paths], ["swoop", "split", "dive"]);
    assert.ok(classic / total >= 0.65 && classic / total < 0.8);
    assert.equal(units.length, 0);
  }
});

function encounter(wave: number) {
  setCanvasSize(1280, 720);
  clearEnemyShots();
  const units: AspenUnit[] = [];
  stepAspenWaves(units, 60 + 360 * wave + 125, player);
  return units;
}

test("only shattered ice mines emit six projectiles", () => {
  const owl = encounter(0)[0], mine = encounter(1)[0];
  breakAspenUnit(owl);
  assert.equal(enemyShotCount(), 0);
  breakAspenUnit(mine);
  assert.equal(enemyShotCount(), 6);
});

test("the hunter locks a bearing before its three-way spread", () => {
  const units = encounter(2);
  const hunter = units[0];
  for (let i = 1; i < 24; i++) stepAspenWaves(units, 6200, player);
  assert.notEqual(hunter.aim, null);
  const locked = hunter.aim;
  assert.equal(enemyShotCount(), 0);
  for (let i = 0; i < 20; i++) stepAspenWaves(units, 6200, { x: 125, y: 620 });
  assert.equal(hunter.aim, locked);
  stepAspenWaves(units, 6200, player);
  assert.equal(enemyShotCount(), 3);
});

test("the cannon shell bursts at the warned position even if the player moves", () => {
  const units = encounter(9);
  const cannon = units[0];
  for (let i = 1; i < 55; i++) stepAspenWaves(units, 6200, player);
  assert.deepEqual(cannon.lock, player);
  for (let i = 55; i < 90; i++) stepAspenWaves(units, 6200, { x: 825, y: 100 });
  const shell = cannon.shell!;
  assert.equal(enemyShotCount(), 0);
  for (let i = shell.fuse; i > 0; i--) stepAspenWaves(units, 6200, player);
  assert.ok(Math.hypot(shell.x - player.x, shell.y - player.y) < 0.001);
  assert.equal(enemyShotCount(), 5);
});
