import { test } from "node:test";
import assert from "node:assert/strict";
import { createSki, HORIZON, project, SIGHT } from "./ski-route.ts";
import { setCanvasSize } from "./types.ts";

test("both edges of a ski run converge at the horizon at any aspect ratio", () => {
  for (const [width, height] of [
    [1280, 720],
    [520, 1100],
    [1800, 480],
  ]) {
    setCanvasSize(width, height);
    const s = createSki();
    for (const lane of [-1, 0, 1]) {
      s.x = lane;
      s.distance = 1220;
      const feet = project(s, lane, 0);
      assert.ok(feet.x > 0 && feet.x < width);
      assert.equal(feet.scale, 1);
      assert.equal(project(s, lane, SIGHT).y, height * HORIZON);
      assert.equal(project(s, lane, SIGHT).x, project(s, 0, SIGHT).x);
      assert.ok(project(s, lane, 90).scale > project(s, lane, 200).scale);
    }
  }
});
