import { test } from "node:test";
import assert from "node:assert/strict";
import { damageBossPart } from "./boss.ts";
import { createKrampus, krampusPhase, stepKrampus } from "./krampus.ts";

const player = { x: 200, y: 270 };
const create = () => createKrampus(1280, 720);
const step = (b: ReturnType<typeof create>) => stepKrampus(b, player, 1280, 720);

test("Krampus's engines have distinct firing windows and stop firing when broken", () => {
  const b = create();
  const [core, top, bottom] = b.parts;
  assert.equal(krampusPhase(b), 1);
  b.tick = 119;
  step(b);
  assert.equal(top.charging, true);
  assert.equal(bottom.charging, false);
  const shots = Array.from({ length: 40 }, () => step(b)).flatMap(a => a.shots);
  assert.equal(shots.length, 2);
  assert.ok(shots.every(s => s.dy === top.aimY && s.dx === top.aimX));
  damageBossPart(b, top, 32);
  assert.equal(damageBossPart(b, core, 50), "shield");
  const turn = Array.from({ length: 240 }, () => step(b));
  assert.equal(turn.flatMap(a => a.bombs).length, 3);
  assert.equal(turn.flatMap(a => a.shots).length, 4);
});

test("engine hitboxes stay in the corridor at the smallest landscape and portrait sizes", () => {
  for (const [w, h] of [[520, 1080], [900, 480], [1440, 800]]) {
    const b = createKrampus(w, h);
    for (let i = 0; i < 750; i++) {
      const attacks = stepKrampus(b, player, w, h);
      if (b.tick < 120) {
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
