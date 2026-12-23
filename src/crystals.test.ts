import { test } from "node:test";
import assert from "node:assert/strict";
import { setCanvasSize } from "./types.ts";
import { advanceCrystals, ignite, seedCrystals, shedCrystal, type Crystal, type Shatter } from "./crystals.ts";

test("a single shot propagates through three linked crystals once in either array order", () => {
  for (const [w, h] of [[1280, 720], [520, 926]]) for (const reversed of [false, true]) {
    setCanvasSize(w, h);
    const field: Crystal[] = [], bursts: Shatter[] = [], hits: number[] = [];
    seedCrystals(field, 0);
    if (reversed) field.reverse();
    ignite(field[0]);
    for (let i = 0; i < 70; i++) {
      advanceCrystals(field, bursts, b => hits.push(b.depth));
      if (!i) {
        assert.deepEqual(hits, [1]);
        ignite(field[0]);
      }
    }
    assert.deepEqual(hits, [1, 2, 3]);
    assert.equal(field.length + bursts.length, 0);
  }
});

test("a core fragment out of reach does not chain and eventually leaves play", () => {
  setCanvasSize(1280, 720);
  const field: Crystal[] = [], hits: number[] = [];
  shedCrystal(field, {x: 400, y: 210}, -1);
  shedCrystal(field, {x: 1080, y: 470}, 1);
  ignite(field[0]);
  for (let i = 0; i < 240; i++) advanceCrystals(field, [], b => hits.push(b.depth));
  assert.deepEqual(hits, [1]);
  assert.equal(field.length, 0);
});
