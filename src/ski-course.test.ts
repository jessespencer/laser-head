import { test } from "node:test";
import assert from "node:assert/strict";
import { createSki } from "./ski-route.ts";
import { buildCourse, skiMotion, chooseLine, launch } from "./ski-course.ts";

test("cruising covers 84 trail units per second and a tuck picks up speed within a quarter second", () => {
  const s = createSki();
  for (let i = 0; i < 60; i++) skiMotion(s, 0, 0);
  assert.ok(Math.abs(s.distance - 84) < 0.001);
  for (let i = 0; i < 15; i++) skiMotion(s, 0, 1);
  assert.ok(s.speed > 1.95);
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
  assert.equal(a.x, 1);
  assert.equal(b.x, -1);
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

test("the marked shortcut adds hazards and rewards then rejoins the main trail", () => {
  const s = createSki();
  s.gates = buildCourse();
  const len = s.gates.length;
  s.x = -0.1;
  chooseLine(s, 1150);
  assert.equal(s.gates.length, len);
  s.x = 0.1;
  chooseLine(s, 1150);
  assert.equal(s.gates.length, len + 6);
  s.distance = 2010;
  skiMotion(s, 0, 0);
  assert.equal(s.hard, false);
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
