import { test } from "node:test";
import assert from "node:assert/strict";
import { createSim, stepSim, FINALE_TICKS } from "./sim.ts";
import { APPROACH_TICKS, DESCENT_TICKS, LAKE_DEADLINE, SENTINEL_TICK } from "./aspen.ts";
import { LAST_SPAWN } from "./aspen-waves.ts";
import { getLasers, getUltraLasers, spawnLaser } from "./laser.ts";
import { enemyShotCount, spawnEnemyShot } from "./enemy-shots.ts";
import { setCanvasSize } from "./types.ts";

const input = (...keys: string[]) => ({ keys: new Set(keys), fireRequested: false });
const flight = () => {
  setCanvasSize(1280, 720);
  return createSim({} as HTMLImageElement, 6);
};

test("Aspen uses the same eye offsets, steering speed and plasma cooldown as Flatirons", () => {
  function fly(sector: 1 | 6) {
    const s = createSim({} as HTMLImageElement, sector, [{ x: -0.2, y: -0.07 }, { x: 0.23, y: 0.03 }]);
    s.state.powerTier = "plasma";
    s.state.powerTimer = 12;
    for (let i = 0; i < 24; i++) stepSim(s, input(" ", "arrowright", "arrowup"));
    return structuredClone([s.player, getLasers(), getUltraLasers(), s.shotCooldown]);
  }
  assert.deepEqual(fly(6), fly(1));
});

test("one laser chains across the first cluster, earns bonuses and destroys a formation", () => {
  const s = flight();
  for (let i = 0; i < 140; i++) stepSim(s, input());
  const gem = s.aspen.crystals[0];
  spawnLaser(gem.x - 25, gem.y);
  for (let i = 0; i < 20; i++) stepSim(s, input());
  assert.equal(s.aspen.shattered, 3);
  assert.equal(s.aspen.bestCascade, 3);
  assert.ok(s.state.kills > 1 && s.state.score > 600);
  assert.equal(s.state.lives, 8);
});

test("a bomb can trigger a crystal chain and cannot hit a twin twice", () => {
  const s = flight();
  for (let i = 0; i < 170; i++) stepSim(s, input());
  stepSim(s, { ...input(), bombRequested: true });
  for (let i = 0; i < 55; i++) stepSim(s, input());
  assert.ok(s.aspen.shattered > 0);
  s.sectorFrame = SENTINEL_TICK - 1;
  for (let i = 0; i < 95; i++) stepSim(s, input());
  const red = s.aspen.twins!.bodies[0];
  s.player.y = red.y;
  s.bombCharge = 8;
  stepSim(s, { ...input(), bombRequested: true });
  for (let i = 0; i < 48; i++) stepSim(s, input());
  assert.equal(red.hp, red.maxHp - 12);
});

test("clearing the hunter starts a quiet descent, then one shootable wave before the twins", () => {
  const s = flight();
  s.sectorFrame = LAST_SPAWN - 2;
  stepSim(s, input());
  assert.equal(s.aspen.twins, null);
  stepSim(s, input());
  assert.equal(s.aspen.units[0].kind, "hunter");
  assert.equal(s.aspen.twins, null);
  s.aspen.units.length = 0;
  spawnEnemyShot(s.player.x, s.player.y, 0, 0);
  const y = s.player.y;
  stepSim(s, input("arrowup", " "));
  assert.ok(s.player.y < y && getLasers().length);
  assert.equal(s.state.lives, 8);
  assert.equal(enemyShotCount(), 0);
  assert.equal(s.aspen.lakeAt, LAST_SPAWN + 1);
  for (let i = 1; i < DESCENT_TICKS; i++) {
    stepSim(s, input());
    assert.equal(s.aspen.units.length, 0);
    assert.equal(s.aspen.crystals.length, 0);
    assert.equal(enemyShotCount(), 0);
    assert.equal(s.aspen.twins, null);
  }
  const wave: string[] = [];
  for (let i = DESCENT_TICKS; i < APPROACH_TICKS; i++) {
    stepSim(s, input());
    assert.equal(s.aspen.twins, null);
    for (const u of s.aspen.units) {
      if (u.age === 1) wave.push(u.kind);
      if (u.age === 45) {
        for (let shot = 0; shot < u.hp; shot++) spawnLaser(u.x - 25, u.y);
      }
    }
  }
  assert.deepEqual(wave, ["scout", "scout", "drone", "drone", "scout", "scout"]);
  assert.equal(s.state.kills, wave.length);
  assert.equal(s.aspen.units.length, 0);
  stepSim(s, input());
  assert.equal(s.aspen.twins?.age, 1);
  for (let i = 0; i < 23; i++) stepSim(s, input());
  const red = s.aspen.twins!.bodies[0];
  spawnLaser(red.x - 25, red.y);
  stepSim(s, input());
  assert.ok(red.hp < red.maxHp);
  assert.equal(enemyShotCount(), 0);
  s.state.paused = true;
  const frozen = structuredClone(s);
  stepSim(s, input(" "));
  assert.deepEqual(s, frozen);
});

test("a lingering hunter and its shots clear before the lake even at the deadline", () => {
  const s = flight();
  s.sectorFrame = LAST_SPAWN - 1;
  stepSim(s, input());
  assert.equal(s.aspen.units[0].kind, "hunter");
  s.sectorFrame = LAKE_DEADLINE - 1;
  spawnEnemyShot(s.player.x, s.player.y, 0, 0);
  stepSim(s, input());
  assert.equal(s.aspen.units.length, 0);
  assert.equal(enemyShotCount(), 0);
  assert.equal(s.aspen.twins, null);
  for (let i = 0; i < APPROACH_TICKS; i++) stepSim(s, input());
  assert.equal(s.sectorFrame, SENTINEL_TICK);
  assert.equal(s.aspen.units.length, 0);
  assert.equal(s.aspen.twins?.age, 1);
});

test("the last hit clears combat and holds the aurora for the entire finale", () => {
  const s = flight();
  s.sectorFrame = SENTINEL_TICK - 1;
  stepSim(s, input());
  const b = s.aspen.twins!;
  b.bodies[0].hp = 0;
  b.phase = 3;
  b.age = 50;
  const core = b.bodies[1];
  core.x = 910;
  core.y = 340;
  core.hp = 1;
  spawnLaser(890, 340);
  stepSim(s, input());
  assert.ok(s.stageCleared && b.dead);
  assert.equal(getLasers().length, 0);
  const score = s.state.score;
  for (let i = 1; i < FINALE_TICKS; i++) {
    assert.equal(s.state.gameOver, false);
    assert.equal(s.waitingForNextLevel, false);
    stepSim(s, input(" "));
  }
  assert.equal(s.state.gameOver, false);
  assert.equal(s.waitingForNextLevel, true);
  assert.equal(s.state.score, score);
  assert.equal(s.aspen.finish, FINALE_TICKS);
});
