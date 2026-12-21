import { test } from "node:test";
import assert from "node:assert/strict";
import { trimPortrait } from "./portrait-mask.ts";

const size = 44;
function alpha(col: number, row: number) {
  return (row * size + col) * 4 + 3;
}

test("rounding the jaw at its highest setting preserves the crown and both eye targets", () => {
  const data = new Uint8ClampedArray(size * size * 4).fill(255);
  data[alpha(21, 19)] = 0;
  const original = data.slice(0, size * 22 * 4);
  trimPortrait(data, size, { chin: 65, roundness: 100 });
  assert.deepEqual(data.slice(0, original.length), original);
  for (const col of [16, 27]) assert.equal(data[alpha(col, 22)], 255);
});

test("rounded cuts trim shoulders symmetrically while keeping the chin and existing transparency", () => {
  const data = new Uint8ClampedArray(size * size * 4).fill(255);
  data[alpha(20, 29)] = 0;
  trimPortrait(data, size, { chin: 84, roundness: 90 });
  for (const col of [6, 37]) assert.equal(data[alpha(col, 33)], 0);
  assert.equal(data[alpha(20, 29)], 0);
  assert.equal(data[alpha(21, 36)], 255);
  assert.equal(data[alpha(21, 37)], 0);
});

test("a straight cut can also keep the entire original silhouette", () => {
  const data = new Uint8ClampedArray(size * size * 4).fill(255);
  trimPortrait(data, size, { chin: 100, roundness: 0 });
  assert.ok(data.every((value) => value === 255));
  trimPortrait(data, size, { chin: 75, roundness: 0 });
  for (const col of [0, 22, 43]) {
    assert.equal(data[alpha(col, 32)], 255);
    assert.equal(data[alpha(col, 33)], 0);
  }
});

test("manual fallback rounds the background above the eyes and can be turned off", () => {
  const data = new Uint8ClampedArray(size * size * 4).fill(255);
  trimPortrait(data, size, { chin: 100, roundness: 0, manual: true });
  assert.ok(data.every((value) => value === 255));
  trimPortrait(data, size, { chin: 84, roundness: 90, manual: true });
  assert.equal(data[alpha(4, 4)], 0);
  assert.equal(data[alpha(22, 4)], 255);
  assert.equal(data[alpha(16, 22)], 255);
  assert.equal(data[alpha(27, 22)], 255);
});
