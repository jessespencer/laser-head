import { test } from "node:test";
import assert from "node:assert/strict";
import { BOSS_HEALTH, createSki, YETI_Z, type SkiKind } from "./ski-route.ts";
import { stepRaiders } from "./ski-raiders.ts";
import { stepPursuit } from "./ski-pursuit.ts";

function attacks(hp: number) {
  const s = createSki();
  s.stage = 4;
  s.bossHp = hp;
  const launches: SkiKind[] = [];
  for (let tick = 1; tick <= 360; tick++) {
    s.bossFrame = tick;
    stepRaiders(s);
    const windup = s.attack;
    stepPursuit(s);
    assert.ok(Math.abs(s.bossX) <= 0.68);
    for (const u of s.units) {
      if (u.age) {
        assert.ok(u.z < YETI_Z);
        continue;
      }
      assert.equal(u.z, YETI_Z);
      launches.push(u.kind);
      if (u.kind === "snowball") {
        assert.equal(windup, "throw");
        assert.equal(u.x, s.bossX);
      }
      if (u.kind === "wave") assert.ok(s.attack === "stomp" || s.attack === "rage");
    }
  }
  return launches;
}

test("the Yeti winds up every snowball throw and adds a second pitch and avalanche at low health", () => {
  assert.deepEqual(attacks(BOSS_HEALTH), ["snowball", "wave", "wave", "snowball", "snowball", "snowball"]);
  assert.deepEqual(attacks(10), ["snowball", "snowball", "wave", "wave", "wave", "wave", "snowball", "snowball", "snowball"]);
  assert.deepEqual(attacks(0), []);
});

test("the follow-up aims again without redirecting the first snowball", () => {
  const s = createSki();
  s.stage = 4;
  s.bossHp = 10;
  s.x = -0.55;
  for (s.bossFrame = 30; s.bossFrame <= 102; s.bossFrame++) {
    if (s.bossFrame === 71) s.x = 0.6;
    stepRaiders(s);
    stepPursuit(s);
  }
  assert.deepEqual(s.units.map(u => u.origin), [-0.55, 0.6]);
  for (let i = 0; i < 10; i++) stepRaiders(s);
  assert.equal(s.units[0].x, -0.55);
});
