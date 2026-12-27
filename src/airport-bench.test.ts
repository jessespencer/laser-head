import { test } from "node:test";
import assert from "node:assert/strict";
import { BOARD, UNDERGROUND, EXIT } from "./airport.ts";
import { DUEL } from "./blucifer.ts";
import { FINALE_TICKS } from "./sim.ts";
import { isSceneName, runScene, sceneSector } from "./stress.ts";

test("Flight 2094 is beatable in one attempt from the terminal through the final duel", () => {
  assert.ok(isSceneName("sector9"));
  assert.equal(sceneSector("sector9"), 9);
  for (const [width, height] of [[1280, 720], [520, 1126], [1040, 480], [1920, 1080]]) {
    const options = { scene: "sector9" as const, seed: 1, ticks: 210 * 60, width, height, immortal: false };
    const phases = new Set<number>();
    let atTunnel = 0, charged = false, foughtOnFoot = false, won = false;
    const run = runScene({
      ...options,
      onTick({ sectorFrame, airport, stageCleared, state, waitingForNextLevel }) {
        if (sectorFrame === BOARD) assert.ok(state.kills > 0);
        if (sectorFrame === UNDERGROUND) atTunnel = airport.destroyed;
        if (sectorFrame === EXIT) assert.ok(atTunnel > 0 && airport.destroyed > atTunnel);
        const b = airport.boss;
        if (b) {
          phases.add(b.pose.phase);
          if (b.pose.phase === 2 && !b.stun && b.pose.run > 0.85 && b.pose.x < width / 2) charged = true;
          if (b.pose.phase === 3 && b.age > DUEL && b.beams.some(beam => !beam.warning)) foughtOnFoot = true;
        }
        if (state.gameOver) {
          won = stageCleared && !waitingForNextLevel && b?.hp === 0 && airport.finish === FINALE_TICKS;
          assert.ok(airport.bestBlast >= 3);
        }
      },
    });
    assert.ok(won && run.lives > 0, `failed at ${width}×${height} on tick ${run.ticksRun}`);
    assert.deepEqual([...phases], [1, 2, 3]);
    assert.ok(charged && foughtOnFoot);
    assert.ok(run.peak.enemies && run.peak.lasers && run.peak.enemyShots);
    assert.equal(run.digest, runScene(options).digest);
  }
});
