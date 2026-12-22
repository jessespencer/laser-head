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
    stepPursuit(s);
    assert.ok(Math.abs(s.bossX) <= 0.68);
    for (const u of s.units) {
      if (u.age) {
        assert.ok(u.z < YETI_Z);
        continue;
      }
      assert.equal(u.z, YETI_Z);
      launches.push(u.kind);
      if (u.kind === "log") assert.equal(s.attack, "throw");
      if (u.kind === "wave") assert.ok(s.attack === "stomp" || s.attack === "rage");
    }
  }
  return launches;
}

test("the Yeti sends logs, stomps and a late avalanche uphill", () => {
  assert.deepEqual(attacks(BOSS_HEALTH), ["log", "wave", "wave", "log", "snowball", "snowball"]);
  assert.deepEqual(attacks(10), ["log", "wave", "wave", "wave", "wave", "snowball", "snowball", "snowball"]);
  assert.deepEqual(attacks(0), []);
});
