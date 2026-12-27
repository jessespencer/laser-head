import { test } from "node:test";
import assert from "node:assert/strict";
import { createSim, stepSim, startNextLevel, bombReady, BOMB_CAPACITY, FINALE_TICKS, MAX_HEARTS } from "./sim.ts";
import {
  createRiver, RIFTMAW, TROUT, BOSS_Z, LOCK_TICKS, parts, unit, riverPoint, submerged, eyeOpen,
} from "./river-route.ts";
import { setCanvasSize } from "./types.ts";

const start = () => createSim({} as HTMLImageElement, 7);
const input = (...keys: string[]) => ({ keys: new Set(keys), fireRequested: false });

test("the Maroon Bells finale waits for confirmation and carries score, portrait and repairs to the river", () => {
  const sim = createSim({} as HTMLImageElement, 6);
  const image = sim.player.image;
  sim.state.score = 21000;
  sim.state.lives = 3;
  sim.bombCharge = 0;
  sim.aspen.finish = FINALE_TICKS - 1;
  sim.stageCleared = true;
  stepSim(sim, input());
  assert.ok(sim.waitingForNextLevel);
  startNextLevel(sim);
  assert.equal(sim.sector, 7);
  assert.equal(sim.state.score, 21000);
  assert.equal(sim.state.lives, 5);
  assert.equal(sim.player.image, image);
  assert.equal(sim.bombCharge, BOMB_CAPACITY);
  assert.equal(sim.aspen.finish, 0);
  assert.equal(sim.sectorFrame, 0);
  assert.equal(sim.waitingForNextLevel, false);
  assert.ok(!sim.stageCleared);
  stepSim(sim, input());
  assert.ok(sim.river.distance > 0);
});

test("touch steers, paddles and fires, pause freezes the raft and a blast clears incoming logs once", () => {
  const sim = start(),
    r = sim.river;
  const drag = { ...input(), target: riverPoint(0.6, 90) };
  sim.state.paused = true;
  stepSim(sim, drag);
  assert.equal(r.frame, 0);
  sim.state.paused = false;
  stepSim(sim, drag);
  assert.ok(r.x > 0 && r.speed > 1 && r.shots.length);
  r.units.push(unit("log", 0, 20));
  const press = { ...input(), bombRequested: true };
  stepSim(sim, press);
  assert.ok(!bombReady(sim));
  assert.equal(sim.state.kills, 1);
  stepSim(sim, press);
  assert.equal(r.bomb, 35);
});

test("falls and standing waves launch the raft over rocks and leave it vulnerable after landing", () => {
  for (const kind of ["wave", "falls"] as const) {
    const sim = start(),
      r = sim.river;
    r.units.push(unit(kind, 0, 1), unit("rock", 0, 4));
    for (let i = 0; i < 6; i++) stepSim(sim, input());
    assert.ok(r.air);
    assert.equal(sim.state.lives, MAX_HEARTS);
    while (r.air) stepSim(sim, input());
    assert.ok(r.splash);
    r.units.push(unit("rock", r.x, 1));
    stepSim(sim, input());
    assert.equal(sim.state.lives, MAX_HEARTS - 1);
  }
});

test("overlapping raider hulls ram once, including sideswipes after crossing the raft centre", () => {
  for (const [w, h] of [[1280, 720], [520, 1126]]) {
    setCanvasSize(w, h);
    for (const kind of ["kayak", "ski", "pirate"] as const) {
      const sim = start(), r = sim.river;
      const raider = unit(kind, kind === "pirate" ? 0.18 : 0.1, -1);
      r.units.push(raider);
      stepSim(sim, input());
      assert.equal(sim.state.lives, MAX_HEARTS - 1);
      assert.ok(!r.units.includes(raider) && r.splash && r.vx < 0 && sim.damageImmunity);
      assert.match(r.message, /RAMMED/);
      r.units.push(unit(kind, 0, 1));
      stepSim(sim, input());
      assert.equal(sim.state.lives, MAX_HEARTS - 1);
    }
  }
});

test("an airborne raft clears a pirate and a paddle graze misses the hull", () => {
  setCanvasSize(1280, 720);
  const sim = start(), r = sim.river;
  r.units.push(unit("pirate", 0.25, 1));
  stepSim(sim, input());
  assert.equal(sim.state.lives, MAX_HEARTS);
  r.air = r.airtime = 50;
  r.units.push(unit("pirate", 0, 1));
  for (let i = 0; i < 51; i++) stepSim(sim, input());
  assert.equal(sim.state.lives, MAX_HEARTS);
});

test("Troutzilla follows the last fish without waiting for the raft to cross empty water", () => {
  const sim = start(), r = sim.river = createRiver(1849);
  stepSim(sim, input());
  assert.equal(r.boss, null);
  assert.ok(r.units.some(u => u.kind === "fish"));
  stepSim(sim, input());
  assert.equal(r.boss?.phase, "trout");
  assert.ok(submerged(r.boss!));
  assert.equal(r.scroll, 1851);
  assert.equal(r.distance, TROUT);
});

test("blasting the final fish leaves time to collect the cooler before Troutzilla surfaces", () => {
  const sim = start(), r = sim.river = createRiver(1778);
  sim.state.lives = 4;
  stepSim(sim, { ...input(), bombRequested: true });
  assert.deepEqual(r.units.map(u => u.kind), ["cooler"]);
  stepSim(sim, input());
  assert.equal(sim.state.lives, 6);
  assert.equal(r.boss, null);
  stepSim(sim, input());
  assert.equal(r.boss?.phase, "trout");
  assert.equal(r.units.length, 0);
});

test("Troutzilla must surface before the raft can damage it", () => {
  const sim = start(),
    r = (sim.river = createRiver(TROUT));
  assert.ok(submerged(r.boss!));
  const hp = r.boss!.hp[0];
  stepSim(sim, { ...input(), bombRequested: true });
  for (let i = 0; i < 45; i++) stepSim(sim, input(" "));
  assert.equal(r.boss!.hp[0], hp);
  for (let i = 0; i < 65; i++) stepSim(sim, { ...input(), target: riverPoint(r.boss!.x, 0) });
  assert.ok(r.boss!.hp[0] < hp);
});

test("Troutzilla's hurt box fits its smaller silhouette in both orientations", () => {
  for (const [w, h] of [[1280, 720], [520, 1126]]) {
    setCanvasSize(w, h);
    const sim = start(), r = (sim.river = createRiver(TROUT)), b = r.boss!;
    b.age = 75;
    stepSim(sim, input());
    const hp = b.hp[0];
    r.shots.push({ x: b.x + 0.28, z: BOSS_Z - 1, vx: 0 });
    stepSim(sim, input());
    assert.equal(b.hp[0], hp);
    r.shots.push({ x: b.x - 0.15, z: BOSS_Z - 1, vx: 0 });
    stepSim(sim, input());
    assert.equal(b.hp[0], hp - 1);
  }
});

test("Riftmaw's fins shield the eye, break independently and preserve the same boss and attack clock", () => {
  const sim = start(), r = (sim.river = createRiver(RIFTMAW)), b = r.boss!;
  const eye = b.hp[2];
  r.shots.push({ x: b.x, z: BOSS_Z - 1, vx: 0 });
  stepSim(sim, { ...input(), bombRequested: true });
  assert.equal(b.hp[2], eye);
  b.hp[0] = 1;
  b.hp[1] = 1;
  for (let i = 0; i < 2; i++) {
    const age = b.age;
    r.shots.push({ x: parts(b)[i].x, z: BOSS_Z - 1, vx: 0 });
    stepSim(sim, input());
    assert.equal(r.boss, b);
    assert.equal(b.age, age + 1);
    assert.equal(b.hp[i], 0);
    assert.equal(eyeOpen(b), i === 1);
  }
  b.hp[2] = 1;
  sim.bombCharge = BOMB_CAPACITY;
  r.bomb = 0;
  stepSim(sim, { ...input(), bombRequested: true });
  assert.equal(b.hp[2], 1);
  assert.ok(!sim.stageCleared);
});

test("plasma follows the locked lane, broken fins stop firing and the exposed eye adds a fan and wake", () => {
  const sim = start(), r = (sim.river = createRiver(RIFTMAW)), b = r.boss!;
  b.hp[0] = 0;
  const wait = b.untilShot - LOCK_TICKS;
  for (let i = 0; i < wait; i++) stepSim(sim, input());
  const locked = b.target;
  for (let i = 0; i < LOCK_TICKS; i++) stepSim(sim, input("d"));
  assert.notEqual(r.x, locked);
  assert.deepEqual(r.units.map(u => u.kind), ["plasma"]);
  const shot = r.units[0];
  assert.ok(Math.abs(shot.x + shot.vx * shot.z / shot.speed - locked) < 0.001);
  b.hp[1] = 0;
  const next = b.untilShot;
  for (let i = 0; i < next; i++) stepSim(sim, { ...input(), target: riverPoint(0, 0) });
  assert.deepEqual(r.units.filter(u => u.z > 0).map(u => u.kind), ["plasma", "plasma", "plasma", "surge"]);
  const cadence = b.untilShot;
  b.hp[2] = 1;
  for (let i = 0; i < cadence; i++) stepSim(sim, input());
  const wakes = r.units.filter(u => u.kind === "surge" && u.age === 1);
  assert.equal(wakes.length, 2);
  const lanes = wakes.map(u => u.x + u.vx * u.z / u.speed);
  assert.ok(lanes[0] < -0.23 && lanes[1] > 0.23);
  assert.ok(b.untilShot < cadence);
});

test("a normal run beats both bosses, lands the final waterfall and waits for the next level", () => {
  for (const [w, h] of [
    [1280, 720],
    [520, 1126],
  ]) {
    setCanvasSize(w, h);
    const sim = start(),
      r = sim.river,
      phases = new Set<string>();
    let jumped = false,
      wonAt = 0;
    for (let i = 0; i < 10000 && !sim.state.gameOver && !sim.waitingForNextLevel; i++) {
      const b = r.boss;
      const prize = r.units.find(
        (u) => u.z >= 0 && (u.kind === "gold" || u.kind === "cooler" || u.kind === "barrel"),
      );
      const aim = b ? parts(b).find((p) => p.hp)?.x : prize?.x;
      if (b) phases.add(b.phase);
      stepSim(sim, {
        ...input(" "),
        target: riverPoint(aim ?? 0, 0),
        bombRequested: !!b && !submerged(b) && bombReady(sim),
      });
      if (r.finish === 1) wonAt = sim.state.score;
      if (r.finish && r.air) jumped = true;
    }
    assert.deepEqual([...phases], ["trout", "riftmaw"]);
    assert.ok(sim.stageCleared && sim.waitingForNextLevel && !sim.state.gameOver && sim.state.lives > 0);
    assert.ok(jumped && !r.air && r.falls === 5);
    assert.equal(sim.state.score, wonAt);
    assert.ok(r.gold >= 6);
    startNextLevel(sim);
    assert.equal(sim.sector, 8);
    assert.equal(sim.state.score, wonAt);
    assert.equal(sim.river.finish, 0);
    assert.equal(sim.sectorFrame, 0);
    assert.ok(!sim.waitingForNextLevel && !sim.stageCleared);
  }
});
