import { test } from "node:test";
import assert from "node:assert/strict";
import { runScene } from "./stress.ts";
import { FINALE_TICKS } from "./sim.ts";

test("a pilot on normal lives can complete Aspen through the aurora on wide and narrow screens", () => {
  for (const [width, height] of [[1280, 720], [520, 926], [1040, 480], [1920, 1080]]) {
    const options = { scene: "sector6" as const, seed: 1, ticks: 10800, width, height, immortal: false };
    const phases = new Set<number>();
    let cascade = 0, finish = 0;
    const run = runScene({
      ...options,
      onTick({ aspen }) {
        if (aspen.twins) phases.add(aspen.twins.phase);
        cascade = aspen.bestCascade;
        finish = aspen.finish;
      },
    });
    assert.deepEqual([...phases], [1, 2, 3]);
    assert.ok(cascade >= 3);
    assert.equal(finish, FINALE_TICKS);
    assert.ok(!run.gameOver && run.lives > 0 && run.ticksRun < options.ticks);
    assert.equal(run.digest, runScene(options).digest);
  }
});
