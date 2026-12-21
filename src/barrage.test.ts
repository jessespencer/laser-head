import { test } from "node:test";
import assert from "node:assert/strict";
import { launchOrnament, advanceOrnaments, ICE_RELEASE, type Launch, type Ornament } from "./barrage.ts";

const launch = (kind: Launch["kind"], x = 850) => ({ x, kind, y: 300, dx: -4, dy: 0 });
function fly(kind: Launch["kind"], ticks: number) {
  const flight: Ornament[] = [];
  launchOrnament(flight, launch(kind));
  for (let i = 0; i < ticks; i++) advanceOrnaments(flight, { x: 90, y: 500 }, 1000, 600);
  return flight;
}

test("orange ornaments open into three diverging shells only once", () => {
  const fan = fly("split", 100);
  assert.equal(fan.length, 3);
  assert.ok(fan[0].y > fan[1].y && fan[1].y > fan[2].y);
  assert.ok(fan.every(b => b.small && b.kind === "red"));
});

test("ice stops in flight before one acceleration and mortars fall", () => {
  assert.equal(fly("ice", 25)[0].x, fly("ice", ICE_RELEASE - 1)[0].x);
  assert.equal(fly("ice", 90)[0].dx, -8.6);
  assert.ok(fly("mortar", 24)[0].dy > 1);
});

test("missile presents unwrap and turn toward the pilot, then commit", () => {
  assert.equal(fly("present", 30)[0].kind, "present");
  const b = fly("present", 48)[0];
  assert.equal(b.kind, "homing");
  assert.ok(b.dy > 0);
  assert.equal(fly("homing", 160)[0].dy, fly("homing", 170)[0].dy);
});
