import { test } from "node:test";
import assert from "node:assert/strict";
import { createSim, startNextLevel, stepSim, BOMB_CAPACITY } from "./sim.ts";
import { BRAKE, CRUISE, PURSUIT, forks, project } from "./ski-route.ts";
import { launch } from "./ski-raiders.ts";

const start = () => createSim({} as HTMLImageElement, 5);
const input = (...keys: string[]) => ({ keys: new Set(keys), fireRequested: false });
test("skiing respects pause and spends a snowbomb only once", () => {
  const sim = start();
  sim.state.paused = true;
  const action = { ...input("w"), bombRequested: true };
  launch(sim.ski, "snowball", 0, 54);
  stepSim(sim, action);
  assert.equal(sim.ski.frame, 0);
  sim.state.paused = false;
  stepSim(sim, action);
  assert.equal(sim.ski.units.length, 0);
  assert.equal(sim.state.kills, 1);
  assert.ok(sim.bombCharge < BOMB_CAPACITY);
  stepSim(sim, action);
  assert.equal(sim.ski.bomb, 34);
});
test("following either star line leads to a Scenic jump or double points on Expert", () => {
  for (const fork of forks) {
    for (const side of [-1, 1]) {
      const sim = start(), s = sim.ski;
      s.distance = fork - 20;
      s.nextSpawn = PURSUIT; // Isolate gate rewards from combat.
      while (s.distance < fork + 270 && s.frame < 240) {
        const gate = s.gates.find(g => g.x * side > 0 && (g.kind === "star" || g.kind === "ramp"));
        const dx = (gate?.x ?? side * 0.8) - (s.x + s.vx * 1.6);
        stepSim(sim, Math.abs(dx) < 0.02 ? input() : input(dx > 0 ? "d" : "a"));
      }
      assert.equal(s.hard, side > 0);
      assert.ok(s.stars >= 4);
      assert.equal(sim.state.score, s.stars * (side > 0 ? 500 : 250));
      assert.equal(s.air > 0, side < 0);
    }
  }
});

test("a ramp leaves time to clear a rolling obstacle and lands with a single impact", () => {
  const sim = start(), s = sim.ski;
  s.distance = 384;
  stepSim(sim, input());
  assert.equal(s.air, 98);
  for (let i = 0; i < 48; i++) stepSim(sim, input());
  launch(s, "snowball", 0, 5);
  const lives = sim.state.lives;
  stepSim(sim, input());
  assert.equal(s.lift, 1);
  assert.equal(sim.state.lives, lives);
  for (let i = 0; i < 49; i++) stepSim(sim, input());
  assert.equal(s.air, 0);
  assert.equal(s.lift, 0);
  assert.equal(s.landing, 14);
  for (let i = 0; i < 14; i++) stepSim(sim, input());
  assert.equal(s.landing, 0);
});

test("a snowbomb clearing the last pack brings in the Yeti even at full brake", () => {
  const sim = start(), s = sim.ski;
  s.distance = 5129;
  s.speed = BRAKE;
  stepSim(sim, input("w"));
  assert.equal(s.stage, 3);
  stepSim(sim, input("w"));
  assert.ok(s.units.some(u => u.kind === "snowman"));
  stepSim(sim, { ...input("w"), bombRequested: true });
  assert.equal(s.units.length, 0);
  stepSim(sim, input("w"));
  assert.equal(s.bossFrame, 1);
  for (let i = 0; i < 75; i++) stepSim(sim, input("w"));
  assert.ok(s.distance < PURSUIT);
  assert.equal(s.stage, 4);
  assert.ok(s.units.some(u => u.kind === "snowball"));
});

test("the Yeti waits for the last terrain park landing after an early clear", () => {
  const sim = start(), s = sim.ski;
  s.distance = 5130;
  s.air = s.airTime = 8;
  stepSim(sim, { ...input(), bombRequested: true });
  while (s.air) {
    assert.equal(s.stage, 3);
    stepSim(sim, input());
  }
  stepSim(sim, input());
  assert.equal(s.bossFrame, 1);
});

test("the final jump repeats until the skier fires through the center lane", () => {
  const sim = start(),
    s = sim.ski;
  s.distance = PURSUIT;
  s.bossHp = 0;
  for (let i = 0; i < 300 && !s.air; i++) stepSim(sim, input());
  assert.equal(s.air, 132);
  while (s.air && s.frame < 400) stepSim(sim, input());
  assert.equal(sim.stageCleared, false);
  assert.equal(s.gates[0].kind, "kicker");
  for (let i = 0; i < 200; i++) stepSim(sim, input(" "));
  assert.ok(sim.stageCleared);
  const score = sim.state.score;
  for (let i = 0; i < 300; i++) stepSim(sim, input(" "));
  assert.equal(sim.state.gameOver, false);
  assert.ok(sim.waitingForNextLevel);
  assert.equal(s.finish, 290);
  assert.equal(sim.state.score, score);
  assert.equal(s.lift, 0);
  assert.equal(s.air, 0);
  assert.equal(sim.player.firing, false);
  const pilot = sim.player.image;
  sim.state.lives = 3;
  startNextLevel(sim);
  assert.equal(sim.sector, 6);
  assert.equal(sim.ski.stage, 0);
  assert.equal(sim.state.score, score);
  assert.equal(sim.player.image, pilot);
  assert.equal(sim.state.lives, 5);
  assert.equal(sim.bombCharge, BOMB_CAPACITY);
  assert.equal(sim.sectorFrame, 0);
  assert.equal(sim.stageCleared, false);
  assert.equal(sim.waitingForNextLevel, false);
});

test("Down and S accelerate downhill while Up and W brake", () => {
  for (const key of ["arrowdown", "s", "arrowup", "w"]) {
    const sim = start();
    stepSim(sim, input(key));
    if (key === "arrowdown" || key === "s") assert.ok(sim.ski.speed > CRUISE, key);
    else assert.ok(sim.ski.speed < CRUISE, key);
  }
});

test("touch fires at cruise, dragging diagonally down carves and tucks, and dragging up brakes", () => {
  const sim = start();
  const { x, y } = project(sim.ski, 0, 0);
  const action = { ...input(), target: { x, y } };
  stepSim(sim, action);
  assert.equal(sim.ski.x, 0);
  assert.equal(sim.ski.speed, CRUISE);
  assert.ok(sim.ski.shots.length);
  action.target = { x: x + 110, y: y + 140 };
  for (let i = 0; i < 12; i++) stepSim(sim, action);
  assert.ok(sim.ski.x > 0.2 && sim.ski.speed > 1.8);
  action.target.y = y - 140;
  for (let i = 0; i < 12; i++) stepSim(sim, action);
  assert.ok(sim.ski.speed < 1);
  stepSim(sim, input());
  assert.equal(sim.player.firing, false);
});

test("a cluster of hits costs one heart and the sixth star restores it", () => {
  const sim = start();
  const lives = sim.state.lives;
  for (let i = 0; i < 2; i++) {
    launch(sim.ski, "snowball", 0, 5);
    stepSim(sim, input());
  }
  assert.equal(sim.state.lives, lives - 1);
  sim.ski.gates = Array.from({ length: 12 }, (_, i) => ({
    kind: "star", at: i + 3, x: 0, width: 0.2,
  }));
  while (sim.ski.stars < 5 && sim.ski.frame < 20) stepSim(sim, input());
  assert.equal(sim.ski.stars, 5);
  assert.equal(sim.state.lives, lives - 1);
  for (let i = 0; i < 20; i++) stepSim(sim, input());
  assert.equal(sim.ski.stars, 12);
  assert.equal(sim.state.lives, lives);
  assert.equal(sim.state.score, 3000);
});

test("a snowbomb can weaken the Yeti but the last hit requires a laser", () => {
  const sim = start();
  const s = sim.ski;
  s.distance = PURSUIT;
  s.bossHp = 4;
  for (let i = 0; i < 15; i++) stepSim(sim, input());
  assert.equal(s.stage, 4);
  stepSim(sim, { ...input(), bombRequested: true });
  assert.equal(s.bossHp, 1);
  assert.equal(sim.bombCharge, 0);
  assert.equal(sim.stageCleared, false);
  s.x = s.bossX;
  for (let i = 0; i < 16; i++) stepSim(sim, input(" "));
  assert.equal(s.bossHp, 0);
  assert.equal(sim.stageCleared, false);
  assert.equal(s.gates[0].kind, "kicker");
});
