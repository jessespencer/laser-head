import { test } from "node:test";
import assert from "node:assert/strict";
import { holidayBursts, HOLIDAY_TICKS } from "./effects.ts";
import { BOMB_CAPACITY, FUSE_TICKS, KRAMPUS_TICK, createSim, stepSim } from "./sim.ts";
import { dropGift } from "./gifts.ts";
import { launchOrnament } from "./barrage.ts";
import { getLasers, spawnLaser } from "./laser.ts";
import { enemyShotCount, spawnEnemyShot } from "./enemy-shots.ts";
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
  assert.deepEqual(holidayBursts().map(b => b.count), [12, 6]);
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
  assert.deepEqual(holidayBursts().map(b => b.count), [24, 12]);
  assert.equal(s.state.lives, 8);
});

test("only Denver smart bombs scatter holiday debris, once at detonation", () => {
  for (const sector of [1, 2, 3] as const) {
    const s = createSim({} as HTMLImageElement, sector);
    stepSim(s, { ...input(), bombRequested: true });
    for (let i = 1; i < FUSE_TICKS; i++) stepSim(s, input());
    assert.equal(holidayBursts().length, 0);
    stepSim(s, input());
    assert.equal(holidayBursts().length, sector === 3 ? 1 : 0);
    if (sector !== 3) continue;
    const [burst] = holidayBursts();
    assert.equal(burst.x, s.bomb!.x);
    assert.equal(burst.y, s.bomb!.y);
    assert.deepEqual(s.gifts, []);
    s.state.paused = true;
    stepSim(s, input());
    assert.equal(burst.age, 1);
    s.state.paused = false;
    for (let i = 1; i < HOLIDAY_TICKS; i++) stepSim(s, input());
    assert.equal(holidayBursts().length, 0);
  }
});

test("spread pickups keep waves, enemy shots and the player moving together", () => {
  const s = fly();
  s.sectorFrame = 59;
  dropGift(s.gifts, "spread", s.player.x, s.player.y, 1280, 720);
  launchOrnament(s.ornaments, red);
  spawnEnemyShot(s.player.x + 60, s.player.y, -1, 0);
  stepSim(s, { ...input(), fireRequested: true });
  assert.equal(s.spreadTimer, 600);
  assert.equal(getLasers().length, 4);
  assert.equal(s.sectorFrame, 60);
  assert.equal(s.denver.units.length, 3);
  assert.equal(s.ornaments[0].age, 1);
  for (let i = 0; i < 12; i++) stepSim(s, input());
  assert.equal(s.state.lives, 7);
});

test("a points gift leaves health alone and a repair restores just one heart", () => {
  const s = fly();
  s.state.lives = 3;
  dropGift(s.gifts, "points", s.player.x, s.player.y, 1280, 720);
  stepSim(s, input());
  assert.equal(s.state.score, 500);
  assert.equal(s.state.lives, 3);
  assert.equal(s.chainNotices.at(-1)?.text, "+500");
  dropGift(s.gifts, "heart", s.player.x, s.player.y, 1280, 720);
  stepSim(s, input());
  assert.equal(s.state.lives, 4);
  assert.equal(s.chainNotices.at(-1)?.text, "+1 HEART");
});

test("Krampus sweeps the street at Union Station even with a wave still alive", () => {
  const s = fly();
  s.sectorFrame = 79 * 60 - 1;
  while (s.sectorFrame < 82.5 * 60 - 1) stepSim(s, input());
  assert.equal(s.boss, null);
  const units = s.denver.units;
  assert.ok(units.length > 0);
  const points = units.reduce((total, u) => total + u.maxHp * 50, 0);
  const kills = units.length;
  launchOrnament(s.ornaments, red);
  spawnEnemyShot(660, 300, -1, 0);
  dropGift(s.gifts, "gold", 880, 200, 1280, 720);
  stepSim(s, input());
  assert.equal(s.boss?.variant, "krampus");
  assert.equal(s.denver.units.length + s.ornaments.length + enemyShotCount(), 0);
  assert.equal(s.state.score, points);
  assert.equal(s.state.kills, kills);
  assert.equal(s.state.combo, 1);
  assert.equal(s.gifts.length, 1);
});

test("on an empty street Krampus arrives on time and warns before the first volley", () => {
  const s = fly();
  s.sectorFrame = KRAMPUS_TICK - 1;
  for (let i = 0; i < 60; i++) stepSim(s, input());
  assert.ok(s.boss?.parts[1].charging);
  assert.equal(s.state.score, 0);
  assert.equal(s.state.combo, 0);
  for (let i = 0; i < 29; i++) stepSim(s, input());
  assert.equal(enemyShotCount(), 0);
  stepSim(s, input());
  assert.equal(enemyShotCount(), 3);
});

test("Krampus takes extra damage from an interception, then falls silent for a seven-second finale", () => {
  const s = fly();
  s.sectorFrame = KRAMPUS_TICK - 1;
  for (let tick = 0; tick < 60; tick++) stepSim(s, input());
  const b = s.boss!;
  assert.equal(b.variant, "krampus");
  const [core, top, bottom] = b.parts;
  const shell = { ...red, x: top.x - 90, y: top.y };
  launchOrnament(s.ornaments, shell);
  spawnLaser(shell.x, shell.y);
  stepSim(s, input());
  assert.equal(top.hp, top.maxHp - 7);
  assert.equal(core.hp, core.maxHp);
  top.hp = bottom.hp = 0;
  core.hp = 1;
  launchOrnament(s.ornaments, red);
  spawnLaser(core.x, core.y);
  spawnLaser(core.x, core.y);
  stepSim(s, input());
  assert.ok(s.stageCleared);
  assert.equal(s.ornaments.length, 0);
  for (let tick = 0; tick < 419; tick++) stepSim(s, input());
  assert.equal(s.state.gameOver, false);
  stepSim(s, input());
  assert.equal(s.state.gameOver, false);
  assert.equal(s.waitingForNextLevel, true);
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
      rescued = sim.stageCleared && sim.waitingForNextLevel && sim.interceptions > 0;
    },
  });
  assert.ok(rescued);
  assert.deepEqual([...seen], [1, 2, 3]);
  assert.equal(runScene(options).digest, result.digest);
});
