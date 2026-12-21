import { test } from "node:test";
import assert from "node:assert/strict";
import { BOMB_CAPACITY, createSim, stepSim } from "./sim.ts";
import { FREEZE_TICKS, dropGift } from "./gifts.ts";
import { launchOrnament } from "./barrage.ts";
import { getLasers, spawnLaser } from "./laser.ts";
import { spawnEnemyShot } from "./enemy-shots.ts";
import { setCanvasSize } from "./types.ts";

function fly() {
  setCanvasSize(1280, 720);
  return createSim({} as HTMLImageElement, 3);
}
const input = () => ({ keys: new Set<string>(), fireRequested: false });
const red = { kind: "red" as const, x: 660, y: 300, dx: -3, dy: 0 };

test("a laser can chain across incoming bombs and destroy a supply reindeer once", () => {
  const s = fly();
  s.sectorFrame = 239;
  stepSim(s, input());
  const deer = s.denver.units[0];
  deer.x = 980;
  launchOrnament(s.ornaments, red);
  launchOrnament(s.ornaments, { ...red, x: 850 });
  spawnLaser(red.x - 5, red.y);
  stepSim(s, input());
  assert.equal(s.interceptions, 2);
  assert.equal(s.bestVolley, 2);
  assert.equal(s.state.kills, 3);
  assert.equal(s.gifts[0].kind, "gold");
  assert.equal(s.denver.units.length, 0);
});

test("a full bomb rack takes a spare first and a launched blast catches enemy bombs", () => {
  const s = fly();
  dropGift(s.gifts, "gold", s.player.x, s.player.y, 1280, 720);
  stepSim(s, input());
  assert.equal(s.reserveTicks, 900);
  stepSim(s, { ...input(), bombRequested: true });
  assert.equal(s.reserveTicks, 0);
  assert.equal(s.bombCharge, BOMB_CAPACITY);
  launchOrnament(s.ornaments, { ...red, x: s.player.x + 180, y: s.player.y });
  stepSim(s, { ...input(), bombRequested: true });
  for (let i = 0; i < 14; i++) stepSim(s, input());
  assert.equal(s.interceptions, 1);
  assert.equal(s.state.lives, 8);
});

test("freeze suspends enemy shots and the wave clock for exactly four seconds while the pilot fires", () => {
  const s = fly();
  s.sectorFrame = 59;
  dropGift(s.gifts, "freeze", s.player.x, s.player.y, 1280, 720);
  launchOrnament(s.ornaments, red);
  spawnEnemyShot(s.player.x + 60, s.player.y, -1, 0);
  for (let i = 0; i < FREEZE_TICKS; i++) stepSim(s, { ...input(), fireRequested: true });
  assert.equal(s.state.lives, 8);
  assert.equal(s.sectorFrame, 59);
  assert.equal(s.ornaments[0].age, 0);
  assert.ok(getLasers().length);
  stepSim(s, input());
  assert.equal(s.denver.units.length, 3);
  assert.equal(s.ornaments[0].age, 1);
  for (let i = 0; i < 12; i++) stepSim(s, input());
  assert.equal(s.state.lives, 7);
});

test("Krampus takes extra damage from an interception, then falls silent for a seven-second finale", () => {
  const s = fly();
  s.sectorFrame = 5399;
  for (let tick = 0; tick < 125; tick++) stepSim(s, input());
  const b = s.boss!;
  assert.equal(b.variant, "krampus");
  const [core, top, bottom] = b.parts;
  const shell = { ...red, x: top.x - 90, y: top.y };
  launchOrnament(s.ornaments, shell);
  spawnLaser(shell.x, shell.y);
  stepSim(s, input());
  assert.equal(top.hp, top.maxHp - 18);
  assert.equal(core.hp, core.maxHp);
  top.hp = bottom.hp = 0;
  core.hp = 1;
  s.freezeTicks = 120;
  launchOrnament(s.ornaments, red);
  spawnLaser(core.x, core.y);
  spawnLaser(core.x, core.y);
  stepSim(s, input());
  assert.ok(s.stageCleared);
  assert.equal(s.ornaments.length, 0);
  assert.equal(s.freezeTicks, 0);
  for (let tick = 0; tick < 419; tick++) stepSim(s, input());
  assert.equal(s.state.gameOver, false);
  stepSim(s, input());
  assert.equal(s.state.gameOver, true);
});

test("the seeded Denver pilot replays the entire route and all three boss phases", async () => {
  const { runScene } = await import("./stress.ts");
  const { krampusPhase } = await import("./krampus.ts");
  const seen = new Set<number>();
  let rescued = false;
  const options = { scene: "sector3" as const, seed: 1, ticks: 10800, immortal: true };
  const result = runScene({
    ...options,
    onTick(sim) {
      if (sim.boss) seen.add(krampusPhase(sim.boss));
      rescued = sim.stageCleared && sim.state.gameOver && sim.interceptions > 0;
    },
  });
  assert.ok(rescued);
  assert.deepEqual([...seen], [1, 2, 3]);
  assert.equal(runScene(options).digest, result.digest);
});
