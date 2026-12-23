import { test } from "node:test";
import assert from "node:assert/strict";
import { setCanvasSize } from "./types.ts";
import { clearEnemyShots, enemyShotCount } from "./enemy-shots.ts";
import { createSentinels, stepSentinels, hitSentinel, type Sentinels } from "./sentinels.ts";

function advance(b: Sentinels, count: number) {
  for (let i = 0; i < count; i++) stepSentinels(b, { x: 90, y: 420 });
}

test("both guardians trade lanes inside the playfield, clear of the HUD", () => {
  for (const [w, h] of [[520, 926], [1280, 720], [1060, 480]]) {
    setCanvasSize(w, h);
    const b = createSentinels();
    advance(b, 90);
    const [red, blue] = b.bodies;
    assert.ok(red.y < blue.y);
    for (let i = 0; i < 280; i++) {
      stepSentinels(b, { x: 80, y: 300 });
      for (const p of b.bodies) {
        assert.ok(p.x + p.half < w && p.y + p.half < h && p.y - p.half > 105);
      }
      assert.ok(Math.hypot(red.x - blue.x, red.y - blue.y) > red.half + blue.half);
    }
    assert.ok(red.y > blue.y);
    clearEnemyShots();
  }
});

test("the lance locks during warning, then fires three times before the blue fan", () => {
  setCanvasSize(1280, 720);
  clearEnemyShots();
  const b = createSentinels();
  const [red, blue] = b.bodies;
  advance(b, 90);
  assert.ok(red.charging);
  const aim = red.aim;
  for (let i = 0; i < 29; i++) stepSentinels(b, { x: 500, y: 60 });
  assert.equal(red.aim, aim);
  assert.equal(enemyShotCount(), 0);
  advance(b, 15);
  assert.equal(enemyShotCount(), 3);
  advance(b, 16);
  assert.ok(blue.charging);
  advance(b, 30);
  assert.equal(enemyShotCount(), 8);
  clearEnemyShots();
});

for (const i of [0, 1]) {
  test(`with ${i ? "azure" : "crimson"} surviving, damage persists and both attacks pass to the core`, () => {
    setCanvasSize(1280, 720);
    const b = createSentinels();
    const survivor = b.bodies[i], fallen = b.bodies[1 - i];
    assert.equal(hitSentinel(b, fallen, 999), false);
    advance(b, 160);
    hitSentinel(b, survivor, 10);
    hitSentinel(b, fallen, fallen.hp);
    assert.equal(b.phase, 2);
    assert.equal(enemyShotCount(), 0);
    assert.equal(survivor.hp, survivor.maxHp - 10);
    assert.equal(hitSentinel(b, survivor, 999), false);
    advance(b, 42);
    assert.equal(survivor.fan.length, i ? 5 : 3);
    advance(b, 162);
    assert.equal(survivor.fan.length, i ? 3 : 5);
    assert.ok(hitSentinel(b, survivor, 999));
    assert.equal(b.phase, 3);
    assert.ok(survivor.hp > 0);
    advance(b, 42);
    assert.equal(survivor.fan.length, i ? 7 : 3);
    advance(b, 124);
    assert.equal(survivor.fan.length, i ? 3 : 7);
    assert.ok(hitSentinel(b, survivor, 999));
    assert.ok(b.dead);
    advance(b, 120);
    assert.equal(enemyShotCount(), 0);
    assert.equal(hitSentinel(b, survivor, 999), false);
  });
}
