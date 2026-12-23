import { test } from "node:test";
import assert from "node:assert/strict";
import { createSki, forks, FORK_LENGTH, slopeAt } from "./ski-route.ts";
import { buildCourse, skiMotion, launch } from "./ski-course.ts";

test("cruising covers 93 trail units per second and a tuck picks up speed within a quarter second", () => {
  const s = createSki();
  for (let i = 0; i < 60; i++) skiMotion(s, 0, 0);
  assert.ok(Math.abs(s.distance - 93) < 0.001);
  for (let i = 0; i < 15; i++) skiMotion(s, 0, 1);
  assert.ok(s.speed > 2.15);
  for (let i = 0; i < 15; i++) skiMotion(s, 0, -1);
  assert.ok(s.speed < 0.85);
});

test("tucking gains distance, snowplowing buys time and carving stays on the trail", () => {
  const a = createSki(),
    b = createSki();
  for (let i = 0; i < 150; i++) {
    skiMotion(a, 1, 1);
    skiMotion(b, -1, -1);
  }
  assert.ok(a.distance > 2 * b.distance);
  assert.ok(a.x > 1.3 && b.x < -1.3);
  assert.equal(a.x, slopeAt(a.distance).outer);
  assert.equal(b.x, -slopeAt(b.distance).outer);
});

test("a ramp trick pays only on landing and only once", () => {
  const s = createSki();
  launch(s, 64);
  for (let i = 0; i < 63; i++) assert.equal(skiMotion(s, 1, 0), false);
  assert.equal(skiMotion(s, 0, 0), true);
  assert.equal(skiMotion(s, 0, 0), false);
  assert.equal(s.tricks, 1);
  assert.equal(s.lift, 0);
});

test("both forks separate the trails, allow carving within each and reopen the full slope", () => {
  for (const start of forks) {
    for (const side of [-1, 1]) {
      const s = createSki();
      s.distance = start - 30;
      while (s.distance < start + 290) skiMotion(s, side, 1);
      assert.ok(side * s.x > 3);
      const far = s.x;
      while (s.distance < start + FORK_LENGTH - 3) {
        skiMotion(s, -side, 1);
        assert.equal(s.hard, side > 0);
        assert.ok(side * s.x >= slopeAt(s.distance).inner && side * s.x > 0);
      }
      assert.ok(Math.abs(far - s.x) > 2);
      for (let i = 0; i < 45; i++) skiMotion(s, -side, 1);
      assert.equal(s.hard, false);
      assert.ok(side * s.x < -1);
    }
  }
});

test("each trail has its own reachable gates, with Scenic jumps and Expert moguls", () => {
  const gates = buildCourse();
  for (const gate of gates) {
    const { inner, outer } = slopeAt(gate.at);
    assert.ok(Math.abs(gate.x) + gate.width <= outer, JSON.stringify(gate));
    if (inner) assert.ok(Math.abs(gate.x) - gate.width >= inner, JSON.stringify(gate));
  }
  for (const start of forks) {
    const split = gates.filter(g => g.at > start && g.at < start + FORK_LENGTH);
    assert.ok(split.some(g => g.kind === "ramp" && g.x < -1));
    assert.ok(split.some(g => g.kind === "mogul" && g.x > 1));
    for (const side of [-1, 1]) assert.ok(split.some(g => g.kind === "star" && g.x * side > 2));
  }
});

test("releasing a carve grips the snow without stopping airborne momentum", () => {
  const run = createSki();
  for (let i = 0; i < 16; i++) skiMotion(run, 1, 0);
  const jump = { ...run };
  launch(jump, 68);
  const release = run.x;
  for (let i = 0; i < 20; i++) {
    skiMotion(run, 0, 0);
    skiMotion(jump, 0, 0);
  }
  assert.ok(run.x > release && run.x - release < 0.06);
  assert.ok(jump.x - release > 0.18);
});
