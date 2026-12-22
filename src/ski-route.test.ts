import { test } from "node:test";
import assert from "node:assert/strict";
import { createSki, project } from "./ski-route.ts";
import { setCanvasSize } from "./types.ts";

test("parallel downhill lanes stay aligned across every run, including the Yeti fight", () => {
  for (const [width, height] of [
    [1280, 720],
    [520, 1100],
    [1800, 480],
  ]) {
    setCanvasSize(width, height);
    const s = createSki();
    for (const lane of [-1, 0, 1]) {
      const feet = project(s, lane, 0);
      assert.ok(feet.x > 0 && feet.x < width && feet.y < height * 0.4);
      for (s.stage = 0; s.stage <= 4; s.stage++) {
        s.x = -lane;
        s.distance += 1350;
        const ahead = project(s, lane, 230);
        assert.equal(ahead.x, feet.x);
        assert.equal(ahead.half, feet.half);
        assert.ok(Math.abs(ahead.y - height) < 0.001);
        assert.ok(project(s, lane, 90).y < project(s, lane, 200).y);
        assert.ok(project(s, lane, -10).y < feet.y);
      }
    }
  }
});
