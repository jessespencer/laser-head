import { test } from "node:test";
import assert from "node:assert/strict";
import { createSim, stepSim, bombReady, canRetryLevel, SPREAD_TICKS, type SimInput } from "./sim.ts";
import { altitude, createWyrm, stepWyrm, SLALOM, GATE_COUNT, WYRM_ENTRY, WYRM_TICK } from "./dunes.ts";
import { damageBossPart } from "./boss.ts";
import { getEnemies } from "./enemies.ts";
import { setCanvasSize } from "./types.ts";
import { driveScene, runScene } from "./stress.ts";
import { spawnLaser } from "./laser.ts";

const input = (): SimInput => ({ keys: new Set(), fireRequested: false });
function start(tick: number) {
  setCanvasSize(1280, 720);
  const s = createSim({} as HTMLImageElement, 8);
  s.sectorFrame = tick - 1;
  stepSim(s, input());
  return s;
}

test("tumbleweeds cost one heart on contact and cannot be scored after a collision", () => {
  const s = start(120), u = s.dunes.units[0];
  assert.equal(u.kind, "weed");
  u.x = s.player.x;
  s.player.y = u.y;
  stepSim(s, input());
  assert.equal(s.state.lives, 7);
  assert.equal(s.dunes.units.length, 0);
  assert.equal(s.state.score, 0);
});

test("a vortex pulls the pilot before contact and breaking its eye grants spread", () => {
  const s = start(520), u = s.dunes.units[0];
  u.x = s.player.x + 135;
  u.y = s.player.y = 450;
  const before = s.player.x;
  stepSim(s, input());
  assert.ok(s.player.x > before);
  assert.equal(s.state.lives, 8);
  for (let i = 0; i < 7; i++) spawnLaser(u.x - 15, u.y);
  stepSim(s, input());
  assert.equal(s.dunes.units.length, 0);
  assert.equal(s.dunes.devils, 1);
  assert.equal(s.spreadTimer, SPREAD_TICKS);
  assert.equal(s.state.kills, 1);
});

test("wind warns before lifting or dropping a pilot even when a drag is held still", () => {
  for (const [at, dir] of [[628, -1], [1708, 1]]) {
    const s = start(at);
    const y = s.player.y;
    const drag = { ...input(), target: { x: 120, y } };
    assert.equal(s.dunes.warning, dir);
    for (let i = 1; i < 72; i++) stepSim(s, drag);
    assert.equal(s.player.y, y);
    for (let i = 0; i < 60; i++) stepSim(s, drag);
    assert.equal(s.dunes.gust, dir);
    assert.ok((s.player.y - y) * dir > 160);
    assert.equal(drag.target.y, y);
  }
  assert.ok(altitude(540) > altitude(0) && altitude(540) > altitude(1080));
});

test("a pilot can countersteer even at the peak of both drafts", () => {
  for (const [at, key] of [[720, "s"], [1800, "w"]] as const) {
    const s = start(at);
    const dir = Math.sign(s.dunes.gust);
    const y = s.player.y;
    stepSim(s, input());
    assert.ok((s.player.y - y) * dir > 6);
    for (let i = 0; i < 4; i++) stepSim(s, { ...input(), keys: new Set([key]) });
    assert.ok((s.player.y - y) * dir < 0);
  }
});

test("the valley opens with scouts, then split drones and a dive backed by a shooter", () => {
  for (const [at, pattern, types] of [
    [155, "swoop", ["scout"]],
    [650, "split", ["drone", "scout"]],
    [1090, "dive", ["drone", "scout", "tank"]],
  ] as const) {
    start(at);
    assert.deepEqual(new Set(getEnemies().map(e => e.type)), new Set(types));
    assert.ok(getEnemies().every(e => e.flight?.pattern === pattern));
  }
});

test("a Medano mine chain takes out scarabs as well as the other mines", () => {
  const s = start(902);
  while (s.sectorFrame < 980) stepSim(s, input());
  const wing = s.dunes.units.length;
  assert.equal(getEnemies().length, 3);
  // Line up the actual falling mines with the incoming scarabs.
  getEnemies().forEach((e, i) => {
    assert.equal(e.type, "bomb");
    e.x = 450 + i * 170;
    e.y = s.dunes.units[0].y;
    e.bombTargetY = undefined;
  });
  spawnLaser(435, getEnemies()[0].y);
  for (let i = 0; i < 43; i++) stepSim(s, input());
  assert.equal(getEnemies().length, 0);
  assert.ok(s.dunes.units.length < wing);
  assert.equal(s.state.kills, 3 + wing - s.dunes.units.length);
});

test("missing a sand gap breaks the column and costs one heart, even with the bomb running", () => {
  const s = start(SLALOM);
  for (let i = 1; i < 210; i++) stepSim(s, { ...input(), bombRequested: i === 157 || i === 165 });
  assert.equal(s.state.lives, 7);
  assert.equal(s.dunes.gate, null);
  assert.equal(s.dunes.cleared, 0);
  assert.equal(s.state.score, 0);
});

test("steering through all four sand gaps charges the bomb and repairs a heart", () => {
  const s = start(SLALOM);
  s.state.lives = 7;
  s.bombCharge = 0;
  const controls = input();
  for (let i = 0; i < 930; i++) {
    const { cleared } = s.dunes;
    const { score } = s.state;
    const charge = s.bombCharge;
    driveScene("sector8", s, controls, i, false);
    stepSim(s, controls);
    if (s.dunes.cleared > cleared) {
      assert.equal(s.bombCharge, charge + 1);
      assert.equal(s.state.score, score + 500);
      assert.equal(s.state.lives, s.dunes.cleared === GATE_COUNT ? 8 : 7);
    }
  }
  assert.equal(s.dunes.cleared, 4);
  assert.equal(s.dunes.gate, null);
});

test("a smart bomb disperses the dust devil only once", () => {
  const s = start(520);
  assert.ok(bombReady(s));
  s.dunes.units[0].x = 550;
  for (let i = 0; i < 58; i++) stepSim(s, { ...input(), bombRequested: i === 0 });
  assert.equal(s.dunes.devils, 1);
  assert.equal(s.state.kills, 1);
  assert.equal(s.bomb, null);
});

test("the Sandwyrm warns before firing and re-aims from its eye after both fangs break", () => {
  const s = start(1), b = createWyrm(1280, 720);
  const [core, first, second] = b.parts;
  const step = () => stepWyrm(b, s.player, 1280, 720);
  b.tick = WYRM_ENTRY - 1;
  for (let i = 0; i < 36; i++) {
    assert.deepEqual(step(), []);
    assert.ok(first.charging && !second.charging && !core.charging);
  }
  assert.equal(step().length, 3);
  damageBossPart(b, first, 50);
  assert.equal(damageBossPart(b, core, 200), "shield");
  damageBossPart(b, second, 50);
  for (let i = 0; i < 36; i++) {
    assert.deepEqual(step(), []);
    assert.ok(core.charging);
  }
  assert.equal(step().length, 5);
  assert.equal(damageBossPart(b, core, 200), "destroyed");
  assert.deepEqual(step(), []);
});

test("the final sector is beatable on one life with a deterministic campaign ending", () => {
  for (const [width, height] of [[1280, 720], [520, 1126], [1920, 1080]]) {
    const options = { scene: "sector8" as const, seed: 5, width, height, ticks: 8400 };
    let won = false;
    const result = runScene({ ...options, onTick(s) {
      if (s.sectorFrame === WYRM_TICK) {
        assert.equal(s.dunes.cleared, GATE_COUNT);
        assert.equal(getEnemies().length, 0);
        assert.equal(s.dunes.gate, null);
      }
      if (!s.state.gameOver) return;
      won = s.stageCleared && !s.waitingForNextLevel && !canRetryLevel(s);
      assert.ok(s.dunes.devils > 0 && s.dunes.weeds > 0 && !s.dunes.units.length);
    } });
    assert.ok(won && result.lives > 0, "failed at width " + width);
    assert.equal(result.digest, runScene(options).digest);
  }
});
