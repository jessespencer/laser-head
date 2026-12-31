import { test } from "node:test";
import assert from "node:assert/strict";
import { airportCheckpoint, airportStops, autopilot, MUSTANG, onPlane } from "./airport.ts";
import { BEAM_RADIUS, CHARGE_HP, DUEL, DUEL_HP, EJECT, MUSTANG_HP, horseEye, horseHits } from "./blucifer.ts";
import { getLasers, spawnLaser } from "./laser.ts";
import { BLAST_TICKS, bombReady, createSim, FINALE_TICKS, stepSim, type Sim, type SimInput } from "./sim.ts";
import { PLAYER_HURT_FRACTION, PLAYER_SIZE, setCanvasSize } from "./types.ts";

function advance(s: Sim, frames = 1, input: Partial<SimInput> = {}) {
  for (let i = 0; i < frames; i++) stepSim(s, { keys: new Set(), fireRequested: false, ...input });
}

function start(stop: "Blucifer" | "Charge" | "Duel") {
  setCanvasSize(1280, 720);
  const s = createSim({} as HTMLImageElement, 9);
  airportCheckpoint(s, airportStops.indexOf(stop));
  if (stop === "Blucifer") advance(s, 72); // Let the statue enter the runway.
  return { s, b: s.airport.boss!, p: s.player };
}

function shoot(s: Sim, belowEye = 0) {
  const eye = horseEye(s.airport.boss!.pose);
  s.player.x = eye.x - 120;
  s.player.y = eye.y + belowEye;
  advance(s, 1, { fireRequested: true });
  assert.equal(getLasers().length, 2);
  advance(s, belowEye ? 12 : 5);
}

test("Blucifer replaces any pending runway drop with a ready missile", () => {
  setCanvasSize(1280, 720);
  const s = createSim({} as HTMLImageElement, 9);
  s.sectorFrame = MUSTANG - 2;
  advance(s, 1, { bombRequested: true });
  assert.equal(s.airport.drops.length, 1);
  advance(s, 1, { bombRequested: true });
  assert.equal(s.airport.drops.length, 0);
  assert.ok(s.bomb?.fuse);
});

function fireMissile(s: Sim) {
  const b = s.airport.boss!;
  const eye = horseEye(b.pose);
  s.player.x = eye.x - 180;
  s.player.y = eye.y;
  assert.ok(bombReady(s));
  advance(s, 1, { bombRequested: true });
  assert.equal(s.airport.drops.length, 0);
  const x = s.bomb!.x;
  advance(s);
  assert.ok(s.bomb!.x > x);
  advance(s, 1, { bombRequested: true });
  for (let i = 0; i < BLAST_TICKS && s.bomb && !s.bomb.hit.has(b); i++) advance(s);
}

test("missiles alone break both gold hooves and start the charge", () => {
  const { s, b } = start("Blucifer");
  for (let i = 1; i <= 14; i++) {
    s.damageImmunity = 100;
    advance(s, s.airport.reload);
    fireMissile(s);
    assert.equal(b.hp, MUSTANG_HP - i * 9);
    if (i < 14) assert.equal(b.pose.armor, i < 7 ? 2 : 1);
  }
  assert.equal(s.airport.boss!.pose.phase, 2);
  assert.equal(s.airport.boss!.pose.armor, 0);
  assert.ok(onPlane(s) && bombReady(s));
});

test("airborne lasers chip the body, but a volley to the eye deals double damage", () => {
  for (const stop of ["Blucifer", "Charge"] as const) {
    const { s, b } = start(stop);
    const before = b.hp;
    shoot(s, 140);
    assert.equal(before - b.hp, 0.5);
    shoot(s);
    assert.equal(before - b.hp, 1.5);
  }
  const { s, b } = start("Duel");
  shoot(s, 140);
  assert.equal(b.hp, DUEL_HP);
});

test("a pilot can strip the armor and reach ejection using only normal lasers", () => {
  const { s, b } = start("Blucifer");
  let lostPlate = false;
  for (let i = 0; i < 90 * 60 && !s.state.gameOver && onPlane(s); i++) {
    const boss = s.airport.boss!;
    if (boss.pose.armor === 1) lostPlate = true;
    // Drag to track the eye, changing lanes for the beam and flying over the charge.
    const beam = boss.beams.find(beam => beam.warning < 18);
    let y = horseEye(boss.pose).y;
    if (boss.pose.run > 0.6) y = 133;
    else if (beam) y += beam.angle === Math.PI ? -80 : 80;
    advance(s, 1, { target: { x: 750, y } });
  }
  assert.ok(lostPlate);
  assert.equal(b.hp, CHARGE_HP);
  assert.ok(autopilot(s) && !s.state.gameOver && !s.state.peakTier);
  assert.equal(s.airport.boss!.hp, DUEL_HP);
});

test("the eye beam warns without hurting, then hits only in its forward lane", () => {
  const { s, b, p } = start("Blucifer");
  const lives = s.state.lives, eye = horseEye(b.pose);
  p.y = eye.y;
  advance(s, 2);
  const beam = b.beams[0];
  assert.ok(beam.warning > 1);
  advance(s, beam.warning - 1);
  assert.equal(s.state.lives, lives);
  p.x = eye.x + 100;
  advance(s);
  assert.equal(beam.warning, 0);
  assert.equal(s.state.lives, lives);
  p.x = eye.x - 100;
  p.y = eye.y + BEAM_RADIUS + p.width * PLAYER_HURT_FRACTION + 1;
  advance(s);
  assert.equal(s.state.lives, lives);
  p.y = eye.y;
  advance(s);
  assert.equal(s.state.lives, lives - 1);
});

test("a missile blast interrupts the charge and briefly doubles laser damage to the eye", () => {
  const { s, b } = start("Charge");
  shoot(s);
  assert.equal(b.hp, CHARGE_HP - 1);
  fireMissile(s);
  assert.ok(b.stun > 0);
  assert.equal(b.beams.length, 0);
  const after = b.hp;
  assert.equal(after, CHARGE_HP - 1 - 9);
  shoot(s);
  assert.equal(b.hp, after - 2);
  advance(s, b.stun);
  const recovered = b.hp;
  shoot(s);
  assert.equal(b.hp, recovered - 1);
});

test("a low pass collides with the gallop while a high pass clears it", () => {
  const { s, b, p } = start("Charge");
  b.age = 169;
  const lives = s.state.lives;
  p.x = b.pose.x - 100;
  p.y = 140;
  advance(s);
  assert.equal(s.state.lives, lives);
  p.y = horseEye(b.pose).y;
  advance(s);
  assert.equal(s.state.lives, lives - 1);
});

test("a laser ending a stomp or gallop preserves the pose and the ejection beam tracks the jet", () => {
  for (const stop of ["Blucifer", "Charge"] as const) {
    const { s, b, p } = start(stop);
    p.y = 133;
    b.age = 194;
    b.hp = (stop === "Blucifer" ? CHARGE_HP : DUEL_HP) + 0.25;
    advance(s);
    const eye = horseEye(b.pose);
    spawnLaser(eye.x - 20, eye.y);
    advance(s);
    const next = s.airport.boss!;
    assert.equal(next.pose.phase, b.pose.phase + 1);
    assert.ok(b.pose.run > 0.7);
    assert.deepEqual(horseEye(next.pose), horseEye(b.pose));
    if (next.pose.phase === 2) {
      assert.ok(next.pose.run > 0.85);
      assert.equal(horseHits(next, { ...p, ...horseEye(next.pose) }), false);
    }
    advance(s, 10);
    assert.ok(next.pose.run > 0 && next.pose.run < b.pose.run);
    if (next.pose.phase === 3) {
      const risingEye = horseEye(next.pose);
      assert.equal(next.beams[0].angle, Math.atan2(next.wreck.y - risingEye.y, next.wreck.x - risingEye.x));
      advance(s, EJECT - 10);
      const origin = horseEye(next.pose);
      assert.equal(next.beams[0].angle, Math.atan2(p.y - origin.y, p.x - origin.x));
      assert.equal(next.beams[0].warning, 0);
    }
  }
});

test("the last plane hit ejects the pilot safely and restores normal controls", () => {
  const { s, b, p } = start("Charge");
  b.hp = DUEL_HP + 1;
  fireMissile(s);
  const duel = s.airport.boss!;
  assert.equal(duel.pose.phase, 3);
  assert.ok(autopilot(s) && !bombReady(s));
  const lives = s.state.lives;
  const input = { keys: new Set(["d", " "]), bombRequested: true };
  advance(s, EJECT, input);
  assert.equal(duel.beams[0].warning, 0);
  assert.equal(p.x, duel.wreck.x);
  advance(s, DUEL - EJECT, input);
  assert.equal(s.state.lives, lives);
  assert.equal(duel.hp, DUEL_HP);
  assert.equal(s.bomb, null);
  assert.equal(getLasers().length, 0);
  assert.ok(!autopilot(s) && !onPlane(s) && bombReady(s));
  assert.equal(p.width, PLAYER_SIZE);
  const x = p.x;
  advance(s, 1, input);
  assert.ok(p.x > x && getLasers().length && s.bomb);
});

test("a smart bomb cannot land the killing blow, but an eye shot ends the campaign", () => {
  const { s, b, p } = start("Duel");
  b.hp = 4;
  const eye = horseEye(b.pose);
  p.x = eye.x - 120;
  p.y = eye.y;
  advance(s, 2, { bombRequested: true }); // Launch, then detonate.
  advance(s, 5);
  assert.equal(b.hp, 1);
  assert.ok(!s.stageCleared);
  shoot(s);
  assert.equal(b.hp, 0);
  assert.ok(s.stageCleared && !s.state.gameOver);
  assert.equal(s.state.kills, 1);
  advance(s, FINALE_TICKS);
  assert.ok(s.state.gameOver && !s.waitingForNextLevel);
  assert.equal(s.state.kills, 1);
});
