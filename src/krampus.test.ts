import { test } from "node:test";
import assert from "node:assert/strict";
import { damageBossPart } from "./boss.ts";
import { chainSwing, createKrampus, krampusPhase, stepKrampus, KRAMPUS_ENTRY_TICKS, MIDNIGHT_HP } from "./krampus.ts";

const player = { x: 200, y: 270 };
const create = () => createKrampus(1280, 720);
const step = (b: ReturnType<typeof create>) => stepKrampus(b, player, 1280, 720);

test("Krampus's engines have distinct firing windows and stop firing when broken", () => {
  const b = create();
  const [core, top, bottom] = b.parts;
  assert.equal(krampusPhase(b), 1);
  b.tick = KRAMPUS_ENTRY_TICKS - 1;
  step(b);
  assert.equal(top.charging, true);
  assert.equal(bottom.charging, false);
  const shots = Array.from({ length: 40 }, () => step(b)).flatMap(a => a.shots);
  assert.equal(shots.length, 6);
  assert.deepEqual(shots.slice(0, 3).map(s => [s.dx, s.dy]), shots.slice(3).map(s => [s.dx, s.dy]));
  assert.equal(shots[1].dx, top.aimX);
  assert.equal(shots[1].dy, top.aimY);
  damageBossPart(b, top, top.maxHp);
  assert.equal(damageBossPart(b, core, 50), "shield");
  const turn = Array.from({ length: 240 }, () => step(b));
  assert.equal(turn.flatMap(a => a.bombs).length, 3);
  assert.equal(turn.flatMap(a => a.shots).length, 12);
});

test("engine hitboxes stay in the corridor at the smallest landscape and portrait sizes", () => {
  for (const [w, h] of [[520, 1080], [900, 480], [1440, 800]]) {
    const b = createKrampus(w, h);
    for (let i = 0; i < 750; i++) {
      const attacks = stepKrampus(b, player, w, h);
      if (b.tick < KRAMPUS_ENTRY_TICKS) {
        assert.equal(attacks.shots.length + attacks.bombs.length, 0);
        continue;
      }
      for (const p of b.parts) {
        assert.ok(p.y - p.half > 106 && p.y + p.half < h);
        assert.ok(p.x - p.half > 0 && p.x + p.half < w);
      }
    }
  }
});

function exposed() {
  const b = create();
  b.tick = 235;
  damageBossPart(b, b.parts[1], b.parts[1].maxHp);
  damageBossPart(b, b.parts[2], b.parts[2].maxHp);
  return b;
}

test("breaking both engines starts a fresh homing and reindeer cycle", () => {
  const b = exposed();
  assert.equal(krampusPhase(b), 2);
  const cycle = Array.from({ length: 330 }, () => step(b));
  assert.equal(cycle[60].reindeer, true);
  assert.equal(cycle.filter(a => a.reindeer).length, 1);
  assert.equal(cycle.flatMap(a => a.shots).length, 9);
  assert.deepEqual(cycle.flatMap(a => a.bombs.map(bomb => bomb.kind)), ["homing", "homing", "homing"]);
  assert.equal(cycle.slice(0, 60).flatMap(a => a.bombs).length, 0);
  assert.equal(damageBossPart(b, b.parts[0], 1), "hit");
});

test("the chain warns for 54 ticks, locks direction and strikes only once per sweep", () => {
  for (const dodge of [true, false]) {
    const b = exposed();
    for (let i = 0; i <= 194; i++) step(b);
    const start = chainSwing(b)!;
    const target = dodge ? { x: player.x, y: player.y + 180 } : player;
    for (let i = 0; i < 53; i++) {
      assert.equal(stepKrampus(b, target, 1280, 720).chainHit, false);
      assert.deepEqual(chainSwing(b), start);
    }
    const sweep = Array.from({ length: 43 }, () => stepKrampus(b, target, 1280, 720));
    assert.equal(sweep.filter(a => a.chainHit).length, dodge ? 0 : 1);
    step(b);
    assert.equal(chainSwing(b), null);
  }
});

test("midnight interrupts an active chain and alternates split and ice barrages", () => {
  const b = exposed();
  for (let i = 0; i <= 249; i++) step(b);
  assert.equal(chainSwing(b)?.warning, false);
  damageBossPart(b, b.parts[0], b.parts[0].maxHp - MIDNIGHT_HP);
  assert.equal(krampusPhase(b), 3);
  const sequence = Array.from({ length: 360 }, () => step(b));
  assert.equal(chainSwing(b), null);
  assert.ok(sequence.every(a => !a.chainHit && !a.reindeer));
  assert.ok(sequence.slice(0, 54).every(a => !a.shots.length));
  for (const i of [54, 62, 70]) assert.equal(sequence[i].shots.length, 5);
  for (const { dx, dy } of sequence.flatMap(a => a.shots)) {
    assert.ok(Math.abs(Math.hypot(dx, dy) - 1) < 0.0001);
  }
  assert.deepEqual(sequence.flatMap(a => a.bombs.map(p => p.kind)), ["split", "red", "red", "ice", "red", "red"]);
});

test("destroyed Krampus stops attacking for all seven seconds of the city finale", () => {
  const b = exposed();
  damageBossPart(b, b.parts[0], b.parts[0].maxHp);
  assert.ok(b.dead);
  for (let i = 0; i < 420; i++) {
    assert.deepEqual(step(b), { shots: [], bombs: [], reindeer: false, chainHit: false });
  }
  assert.equal(b.deathTicks, 420);
});
