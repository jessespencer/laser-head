import { getPowerUp, tryDropPowerUp } from "./powerup.ts";
import { seedRandom, unseedRandom } from "./rng.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BLACKOUT, BOARDING, BOARD, MUSTANG, TAKEOFF, UNDERGROUND, RELOAD,
  airportCheckpoint, airportScroll, dropSight, onPlane, parkedJet,
} from "./airport.ts";
import { bombReady, createSim, retryLevel, startNextLevel, stepSim, type Sim } from "./sim.ts";
import { PLAYER_SIZE, setCanvasSize } from "./types.ts";

function start() {
  setCanvasSize(1280, 720);
  return createSim({} as HTMLImageElement, 9);
}

function advance(s: Sim, ticks: number, bomb = false) {
  const input = { keys: new Set<string>(), fireRequested: false, bombRequested: bomb };
  for (let i = 0; i < ticks; i++) stepSim(s, input);
}

test("Next level carries the Sand Dunes score and pilot to the terminal, including after retry", () => {
  const s = createSim({} as HTMLImageElement, 8, [{ x: 0, y: -0.1 }, { x: 0.17, y: 0 }]);
  s.stageCleared = s.waitingForNextLevel = true;
  s.state.lives = 4;
  s.state.score = 12300;
  startNextLevel(s);
  assert.equal(s.sector, 9);
  assert.equal(s.state.lives, 6);
  assert.equal(s.state.score, 12300);
  assert.equal(s.sectorFrame, 0);
  airportCheckpoint(s, 7);
  s.state.gameOver = true;
  s.state.score += 400;
  const retry = retryLevel(s);
  assert.equal(retry.sector, 9);
  assert.equal(retry.player.eyeOffsets, s.player.eyeOffsets);
  assert.equal(retry.player.width, PLAYER_SIZE);
  assert.equal(retry.airport.boss, null);
  assert.equal(retry.state.score, 12300);
  assert.equal(retry.attempts, s.attempts - 1);
});

test("boarding glides straight into the cockpit and returns control after takeoff on wide and tall screens", () => {
  for (const [w, h] of [[1280, 720], [520, 1126]]) {
    setCanvasSize(w, h);
    const jet = parkedJet();
    for (const [x, y] of [[60, h / 2], [jet.x, 130], [w - 60, h * 0.75]]) {
      const s = createSim({} as HTMLImageElement, 9);
      const p = s.player;
      s.sectorFrame = BOARDING - 1;
      s.state.lives = 4;
      p.x = x;
      p.y = y;
      const right = { keys: new Set(["d"]), fireRequested: false };
      stepSim(s, right);
      assert.deepEqual([p.x, p.y], [x, y]);
      let travel = 0;
      for (let tick = BOARDING; tick < BOARD; tick++) {
        if (tick === BOARD - 1) assert.ok(Math.hypot(p.x - jet.x, p.y - jet.y) < 2, "no snap into the seat");
        const prevX = p.x;
        stepSim(s, right);
        travel += Math.abs(p.x - prevX);
      }
      assert.ok(Math.abs(travel - Math.abs(x - jet.x)) < 1e-6, "pilot must not double back");
      assert.deepEqual({ x: p.x, y: p.y }, jet);
      advance(s, TAKEOFF - BOARD);
      const airborneX = p.x;
      stepSim(s, right);
      assert.ok(onPlane(s) && p.x > airborneX);
      assert.equal(s.state.lives, 4);
    }
  }
});

test("boarding retires a live smart bomb and takeoff unlocks the jet's recharging drops", () => {
  const s = start();
  s.sectorFrame = BOARD - 125;
  advance(s, 1, true);
  assert.ok(s.bomb && !onPlane(s));
  advance(s, 4);
  assert.equal(s.bomb, null);
  assert.ok(!bombReady(s));
  advance(s, TAKEOFF - s.sectorFrame);
  assert.ok(bombReady(s) && onPlane(s));
  advance(s, 1, true);
  assert.equal(s.airport.drops.length, 1);
  assert.equal(s.bomb, null);
  advance(s, RELOAD - 1);
  assert.ok(!bombReady(s));
  advance(s, 1);
  assert.ok(bombReady(s));
});

test("the runway sight accounts for fall time and a red case chains through the entire train", () => {
  for (const altitude of [150, 420]) {
    const s = start();
    airportCheckpoint(s, 2);
    s.player.y = altitude;
    let fired = false;
    for (let frame = 0; frame < 380; frame++) {
      const sight = dropSight(s.airport, s.player);
      const red = s.airport.carts.find(u => u.kind === "case");
      if (red && sight.locked && Math.abs(red.x - sight.x) < 4) {
        advance(s, 45, true);
        fired = true;
        break;
      }
      advance(s, 1);
    }
    assert.ok(fired);
    assert.equal(s.airport.bestBlast, 3);
    assert.equal(s.airport.destroyed, 3);
    assert.equal(s.state.kills, 3);
  }
});

test("the runway scroll slows to a stop over the first 90 ticks of blackout", () => {
  for (const [w, h] of [[1280, 720], [520, 1126]]) {
    setCanvasSize(w, h);
    const cruise = airportScroll(BLACKOUT) - airportScroll(BLACKOUT - 1);
    let previous = cruise;
    for (let t = BLACKOUT + 1; t <= BLACKOUT + 90; t++) {
      const distance = airportScroll(t) - airportScroll(t - 1);
      assert.ok(distance > 0 && distance < previous);
      previous = distance;
    }
    const stopped = airportScroll(BLACKOUT + 90);
    assert.ok(Math.abs(stopped - airportScroll(BLACKOUT) - 45 * cruise) < 1e-8);
    assert.equal(airportScroll(MUSTANG), stopped);
  }
});

test("destroying the pyramid before it powers up prevents its UFO formation", () => {
  for (const fire of [true, false]) {
    const s = start();
    s.sectorFrame = UNDERGROUND + 639;
    advance(s, 1);
    const eye = s.airport.raiders[0];
    assert.equal(eye.kind, "eye");
    s.player.y = eye.y;
    const input = { keys: new Set(fire ? [" "] : []), fireRequested: false };
    for (let i = 0; i < 112; i++) stepSim(s, input);
    assert.equal(s.airport.raiders.some(u => u.kind === "ufo"), !fire);
    assert.equal(s.airport.raiders.includes(eye), !fire);
  }
});

test("the jet collects hearts and cores from nose to tail only while boarded", () => {
  seedRandom(42);
  try {
    for (const [dx, dy] of [[75, 30], [-100, -20], [-80, 56], [0, -25], [145, 30]]) {
      const s = start();
      s.sectorFrame = TAKEOFF - 1;
      advance(s, 1);
      s.state.lives = 2;
      const x = s.player.x + dx, y = s.player.y + dy;
      s.heart = { x, y, life: 100 };
      for (let i = 0; i < 50 && !getPowerUp(); i++) tryDropPowerUp(x, y, 5, "tank", null);
      assert.ok(getPowerUp());
      advance(s, 1);
      const caught = dx !== 145;
      assert.equal(s.state.lives, caught ? 3 : 2);
      assert.equal(!!s.state.powerTier, caught);
    }
    const s = start();
    s.state.lives = 2;
    s.heart = { x: s.player.x + 78, y: s.player.y + 30, life: 100 };
    advance(s, 1);
    assert.ok(s.heart);
  } finally {
    unseedRandom();
  }
});
