import { test } from "node:test";
import assert from "node:assert/strict";
import { createSim, stepSim, startNextLevel, bombReady, BOMB_CAPACITY, FINALE_TICKS, MAX_HEARTS } from "./sim.ts";
import { createRiver, DAM, TROUT, parts, unit, riverPoint, submerged, encounter } from "./river-route.ts";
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
test("a broken cannon stays silent and a water blast cannot skip the final shot", () => {
  const sim = start(),
    r = (sim.river = createRiver(DAM));
  r.boss!.hp[0] = 0;
  for (let i = 0; i < 80; i++) stepSim(sim, input());
  assert.equal(r.units.filter((u) => u.kind === "shot").length, 1);
  r.boss = encounter("engine");
  r.boss.hp[0] = 1;
  stepSim(sim, { ...input(), bombRequested: true });
  assert.equal(r.boss.hp[0], 1);
  assert.ok(!sim.stageCleared);
});

test("a normal run beats Troutzilla, destroys all four gunboat phases and lands the final waterfall", () => {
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
    for (let i = 0; i < 10000 && !sim.state.gameOver; i++) {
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
    assert.deepEqual([...phases], ["trout", "guns", "mill", "dam", "engine"]);
    assert.ok(sim.stageCleared && sim.state.gameOver && sim.state.lives > 0);
    assert.ok(jumped && !r.air && r.falls === 5);
    assert.equal(sim.state.score, wonAt);
    assert.ok(r.gold >= 6);
  }
});
