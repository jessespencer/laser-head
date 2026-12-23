import { test } from "node:test";
import assert from "node:assert/strict";
import { isSceneName, runScene, sceneSector } from "./stress.ts";

test("the ski benchmark completes both shortcuts and defeats the Yeti in midair on ordinary lives", () => {
  assert.ok(isSceneName("sector5"));
  assert.equal(sceneSector("sector5"), 5);
  for (const [width, height] of [[1280, 720], [520, 926]]) {
    const options = { scene: "sector5" as const, seed: 1, width, height, ticks: 180 * 60, immortal: false };
    let hard = false, shortcuts = 0, tricks = 0, bossShot = false, finalJump = false, crash = false;
    const stages = new Set<number>();
    const result = runScene({
      ...options,
      onTick({ ski: s, stageCleared }) {
        stages.add(s.stage);
        if (!hard && s.hard) shortcuts++;
        hard = s.hard;
        tricks = s.tricks;
        if (s.stage === 4 && s.bossHp > 0 && s.shots.some(shot => shot.z > 0)) bossShot = true;
        if (s.bossHp === 0 && s.air && s.shots.some(shot => shot.lift > 0)) finalJump = true;
        if (stageCleared && s.finish === 1 && s.attack === "crash" && s.air) crash = true;
      },
    });
    assert.deepEqual([...stages], [0, 1, 2, 3, 4]);
    assert.equal(shortcuts, 2);
    assert.ok(tricks > 0);
    assert.ok(bossShot && finalJump && crash);
    assert.ok(!result.gameOver && result.lives > 0 && result.ticksRun < options.ticks);
    assert.ok(result.peak.enemies && result.peak.lasers && result.peak.enemyShots);
    assert.equal(result.digest, runScene(options).digest);
  }
});
