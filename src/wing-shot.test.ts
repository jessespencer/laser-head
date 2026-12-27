import { test } from "node:test";
import assert from "node:assert/strict";
import { clearShotsInRadius, enemyShotCount, enemyShotHits, spawnEnemyShot, spawnWingShot } from "./enemy-shots.ts";
import { createSim, stepSim, type Sim } from "./sim.ts";
import { TUNNEL } from "./train.ts";
import { MAX_ENEMY_SHOTS, setCanvasSize } from "./types.ts";

const tick = (s: Sim) => stepSim(s, { keys: new Set(), fireRequested: false });

test("the first Dunes arrow hits the brow on desktop and phone but leaves the low lane open", () => {
  for (const [w, h] of [[1920, 1080], [520, 1126]]) for (const dodge of [false, true]) {
    setCanvasSize(w, h);
    const s = createSim({} as HTMLImageElement, 8);
    s.sectorFrame = 329;
    while (s.sectorFrame < 412) tick(s);
    const guns = s.dunes.units.filter(u => u.charge);
    assert.equal(guns.length, 2);
    assert.equal(enemyShotCount(), 0);
    assert.equal(s.state.lives, 8);
    // On both screens the lower bolt crosses the top of the 112px portrait.
    assert.equal(Math.round(s.player.y - Math.max(...guns.map(u => u.y))), w === 520 ? 53 : 47);
    tick(s);
    assert.equal(enemyShotCount(), 2);
    if (dodge) s.player.y += 100;
    // Stop before the scarabs themselves arrive in the narrow corridor.
    while (enemyShotCount() && s.sectorFrame < 490) tick(s);
    assert.equal(s.state.lives, dodge ? 8 : 7);
    assert.equal(s.dunes.units.length, 7);
    assert.equal(enemyShotCount(), 0);
  }
});

test("rank volleys reach the pilot before the ships in Denver, Moffat and Aspen", () => {
  for (const [sector, start] of [[3, 61 * 60], [4, TUNNEL + 680], [6, 60 + 360 * 5]] as const) {
    for (const [width, height] of [[520, 926], [1920, 1080], [3840, 2160]]) {
      setCanvasSize(width, height);
      const s = createSim({} as HTMLImageElement, sector);
      s.sectorFrame = start - 1;
      if (sector === 4) {
        s.train.detached = true;
        s.train.route = start - 1;
      }
      for (let i = 0; i < 83; i++) tick(s);
      const units = sector === 3 ? s.denver.units : sector === 4 ? s.train.targets : s.aspen.units;
      const gunner = units.find(u => u.wing?.slot === 1)!;
      s.player.y = gunner.y + 42;
      assert.equal(enemyShotCount(), 0);
      tick(s);
      assert.equal(enemyShotCount(), 3);
      for (let i = 0; i < 88 && s.state.lives === 8; i++) tick(s);
      assert.equal(s.state.lives, 7, `sector ${sector} at ${width}px`);
      assert.ok(gunner.x > s.player.x + 64);
      assert.equal(enemyShotCount(), 2);
    }
  }
});

test("squadron darts share bomb clearing and the projectile cap without widening regular shots", () => {
  setCanvasSize(1280, 720);
  const { player } = createSim({} as HTMLImageElement);
  spawnEnemyShot(player.x, player.y - 45, -1, 0);
  spawnWingShot(player.x, player.y - 45, 6);
  assert.equal(enemyShotHits(player), true);
  assert.equal(enemyShotHits(player), false);
  for (let i = 0; i < MAX_ENEMY_SHOTS; i++) spawnWingShot(620, 320, 6);
  assert.equal(enemyShotCount(), MAX_ENEMY_SHOTS);
  clearShotsInRadius(620, 320, 50);
  assert.equal(enemyShotCount(), 1);
});
