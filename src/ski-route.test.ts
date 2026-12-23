import { test } from "node:test";
import assert from "node:assert/strict";
import { createSki, project, PURSUIT, slopeAt } from "./ski-route.ts";
import { setCanvasSize } from "./types.ts";

test("the camera follows both branches without shifting a laser off its firing line", () => {
  for (const [width, height] of [
    [1280, 720],
    [520, 1100],
    [1800, 480],
  ]) {
    setCanvasSize(width, height);
    const s = createSki();
    for (const at of [0, 1150, 1380, 2010, 3450, 3980, 5250, PURSUIT]) {
      s.distance = at;
      const { outer } = slopeAt(at);
      for (s.x of [-outer, outer]) {
        const feet = project(s, s.x, 0);
        const ahead = project(s, s.x, 230);
        assert.ok(feet.x > 0 && feet.x < width && feet.y < height * 0.4);
        assert.equal(ahead.x, feet.x);
        assert.equal(ahead.half, feet.half);
        assert.ok(Math.abs(ahead.y - height) < 0.001);
        assert.ok(project(s, s.x, -10).y < feet.y);
        const center = project(s, 0, 0);
        if (at === PURSUIT) assert.equal(center.x, width / 2);
        else assert.ok((center.x - width / 2) * s.x < 0);
      }
    }
  }
});
