import { test } from "node:test";
import assert from "node:assert/strict";
import { BOSS_HEALTH, createSki, type SkiKind } from "./ski-route.ts";
import { stepRaiders } from "./ski-raiders.ts";
import { stepPursuit } from "./ski-pursuit.ts";

function chase(hp: number) {
  const s = createSki();
  s.stage = 4;
  s.bossHp = hp;
  const launches: SkiKind[] = [];
  for (let i = 1; i < 540; i++) {
    s.bossFrame = i;
    const reverse = s.reverse;
    stepRaiders(s);
    stepPursuit(s);
    if (reverse !== s.reverse) assert.equal(s.units.length, 0, "clear attacks before turning");
    assert.equal(s.reverse, i >= 60 && i < 390);
    assert.ok(Math.abs(s.bossX) <= 0.65);
    for (const u of s.units) {
      if (u.age) continue;
      launches.push(u.kind);
      if (u.kind === "log") assert.equal(s.attack, "throw");
      if (u.kind === "wave") assert.ok(s.attack === "stomp" || s.attack === "rage");
      if (u.kind === "snowball") assert.equal(s.reverse, false);
    }
  }
  return launches;
}

test("the Yeti escalates from log throws and stomps into an avalanche", () => {
  assert.deepEqual(chase(BOSS_HEALTH), ["log", "wave", "snowball", "snowball"]);
  assert.deepEqual(chase(40), ["log", "wave", "log", "snowball", "snowball"]);
  assert.deepEqual(chase(10), ["log", "wave", "wave", "wave", "snowball", "snowball", "snowball"]);
});

test("a defeated Yeti never launches another volley", () => {
  const s = createSki();
  s.bossHp = 0;
  s.bossFrame = 121;
  stepPursuit(s);
  assert.equal(s.units.length, 0);
});
