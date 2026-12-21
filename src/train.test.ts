import { test } from "node:test";
import assert from "node:assert/strict";
import { createSim, startNextLevel, stepSim, BOMB_CAPACITY, FUSE_TICKS, type Sim, type SimInput } from "./sim.ts";
import { setCanvasSize } from "./types.ts";
import { runScene } from "./stress.ts";
import { ARRIVAL, CAR_BONUS, CHASE, DEPART, SLIDE, TUNNEL, scale, track } from "./train.ts";

const input = (...keys: string[]): SimInput => ({ keys: new Set(keys), fireRequested: false });

function ride(frame = 0) {
  setCanvasSize(1280, 720);
  const sim = createSim({} as HTMLImageElement, 4);
  sim.sectorFrame = frame;
  return sim;
}

function advance(s: Sim, ticks: number, controls = input()) {
  for (let i = 0; i < ticks && !s.state.gameOver; i++) stepSim(s, controls);
}

test("the Union Station intermission keeps the pilot and score and waits for explicit boarding", () => {
  const portrait = {} as HTMLImageElement;
  const s = createSim(portrait, 3, false);
  s.waitingForNextLevel = s.stageCleared = true;
  s.state.score = 13600;
  s.state.lives = 4;
  s.reserveTicks = 90;
  s.bombCharge = 1;
  advance(s, 80, input(" "));
  assert.equal(s.sectorFrame, 0);
  startNextLevel(s);
  assert.equal(s.sector, 4);
  assert.equal(s.player.image, portrait);
  assert.equal(s.state.score, 13600);
  assert.equal(s.state.lives, 6);
  assert.equal(s.bombCharge, BOMB_CAPACITY);
  assert.equal(s.reserveTicks, 0);
  assert.equal(s.stageCleared, false);
  assert.equal(s.boss, null);
  assert.equal(s.train.cars.length, 3);
  advance(s, 12, input(" "));
  startNextLevel(s);
  assert.equal(s.sectorFrame, 12);
});

test("boarding consumes one-shot inputs and pausing stops movement and attacks", () => {
  const s = ride();
  const controls = { ...input(), jumpRequested: true, bombRequested: true, fireRequested: true };
  advance(s, DEPART + 1, controls);
  assert.equal(s.train.jump, 0);
  assert.equal(s.bomb, null);
  assert.equal(s.train.targets[0].kind, "bandit");
  s.state.paused = true;
  const frozen = structuredClone(s);
  advance(s, 90, input("d", " "));
  assert.deepEqual(s, frozen);
});

test("jumping allows free flight before the head returns to the cab on a cooldown", () => {
  const s = ride();
  advance(s, DEPART);
  stepSim(s, { ...input("w"), jumpRequested: true });
  advance(s, 38, input("w", "d"));
  assert.ok(s.player.y < 300);
  assert.ok(s.player.x > 600);
  advance(s, 110);
  assert.equal(s.train.jump, 0);
  assert.equal(s.player.x, s.train.cab * 1280);
  const seat = track(s.train, s.player.x) - 64 * scale();
  assert.ok(Math.abs(s.player.y - seat) < 0.01);
  stepSim(s, { ...input(), jumpRequested: true });
  assert.equal(s.train.jump, 0);
});

test("a ski bomb launches, bursts early, scatters gear and consumes the charge", () => {
  const s = ride(DEPART);
  stepSim(s, { ...input(), bombRequested: true });
  assert.equal(s.bomb?.fuse, FUSE_TICKS);
  assert.equal(s.bombCharge, 0);
  stepSim(s, { ...input(), bombRequested: true });
  assert.equal(s.bomb?.fuse, 0);
  assert.equal(s.train.burst?.age, 0);
  advance(s, 60);
  assert.equal(s.train.burst, null);
});

test("a third whistle scares away a mountain goat", () => {
  const s = ride(1293);
  for (let i = 0; i < 3; i++) {
    stepSim(s, { ...input(), whistleRequested: true });
    advance(s, 18);
  }
  assert.equal(s.train.targets.some(u => u.kind === "goat"), false);
  assert.ok(s.chainNotices.some(n => n.text === "SPOOKED!"));
});

test("the warning gives the driver time to rise or duck before steam hits", () => {
  for (const [frame, key] of [[815, "w"], [1290, "s"]] as const) {
    const s = ride(frame - 1);
    advance(s, 95);
    assert.equal(s.state.lives, 8);
    advance(s, 1);
    assert.equal(s.state.lives, 7);
    const safe = ride(frame - 1);
    advance(safe, 96, input(key));
    assert.equal(safe.state.lives, 8);
  }
});

test("accelerating escapes the avalanche and tunnel entry clears surface threats", () => {
  const s = ride(SLIDE - 1);
  advance(s, 150, input("a"));
  const pressure = s.train.pressure;
  assert.ok(pressure > 0.4);
  advance(s, 300, input("d", " "));
  assert.ok(s.train.pressure < pressure);
  s.sectorFrame = TUNNEL - 1;
  stepSim(s, input());
  assert.equal(s.train.targets.length, 0);
});

test("losing a coach leaves the surviving cars coupled and the engine playable", () => {
  const s = ride(375);
  s.train.cars[0].hp = 1;
  advance(s, 275);
  assert.equal(s.train.cars[0].hp, 0);
  assert.ok(s.train.cars[0].lost > 0);
  assert.ok(s.train.cars[1].offset < 160);
  assert.equal(s.state.gameOver, false);
});

test("the head-on collision ends a run when time expires before the core breaks", () => {
  const s = ride(CHASE - 1);
  stepSim(s, input());
  s.train.phase = 3;
  s.train.phaseAge = 899;
  s.train.targets[0].kind = "core";
  stepSim(s, input());
  assert.equal(s.stageCleared, false);
  assert.equal(s.state.gameOver, true);
  assert.equal(s.state.lives, 0);
});

test("the full ride beats all three Phantom phases and pays the arrival bonus exactly once", () => {
  for (const [width, height] of [[1280, 720], [520, 926]]) {
    const phases = new Set<number>();
    let bonus = 0;
    let arrivalScore = 0;
    let finish = 0;
    const opts = { scene: "sector4" as const, ticks: 10800, seed: 8, width, height };
    const result = runScene({
      ...opts,
      onTick(s) {
        if (s.train.phase) phases.add(s.train.phase);
        if (!s.stageCleared) return;
        if (!arrivalScore) arrivalScore = s.state.score;
        assert.equal(s.state.score, arrivalScore);
        bonus = s.train.bonus;
        assert.equal(bonus, s.train.cars.filter(c => c.hp).length * CAR_BONUS);
        finish = s.train.finish;
      },
    });
    assert.deepEqual([...phases], [1, 2, 3]);
    assert.equal(finish, ARRIVAL);
    assert.ok(bonus > 0);
    assert.ok(result.gameOver && result.lives > 0);
    assert.equal(result.digest, runScene(opts).digest);
  }
});
