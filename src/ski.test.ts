import { test } from "node:test";
import assert from "node:assert/strict";
import { createSim, stepSim, BOMB_CAPACITY } from "./sim.ts";
import { PURSUIT } from "./ski-route.ts";
import { launch } from "./ski-raiders.ts";

const start = () => createSim({} as HTMLImageElement, 5);
const input = (...keys: string[]) => ({ keys: new Set(keys), fireRequested: false });
test("skiing respects pause and spends a snowbomb only once", () => {
  const sim = start();
  sim.state.paused = true;
  const action = { ...input("w"), bombRequested: true };
  launch(sim.ski, "log", 0, 54);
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
test("the final jump repeats until the skier fires through the center lane", () => {
  const sim = start(),
    s = sim.ski;
  s.distance = PURSUIT;
  s.bossHp = 0;
  for (let i = 0; i < 300; i++) stepSim(sim, input());
  assert.equal(sim.stageCleared, false);
  assert.equal(s.gates[0].kind, "kicker");
  for (let i = 0; i < 200; i++) stepSim(sim, input(" "));
  assert.ok(sim.stageCleared);
  const score = sim.state.score;
  for (let i = 0; i < 300 && !sim.state.gameOver; i++) stepSim(sim, input(" "));
  assert.ok(sim.state.gameOver);
  assert.equal(sim.state.score, score);
  assert.equal(s.lift, 0);
  assert.equal(s.air, 0);
  assert.equal(sim.player.firing, false);
});
