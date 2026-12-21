import test from "node:test";
import assert from "node:assert/strict";
import { maskPortrait } from "./head-mask.ts";

test("preserves hair, face, accessories and their source opacity but trims clothes and neck", () => {
  const rgba = new Uint8ClampedArray(24).fill(255);
  rgba[7] = 80;
  assert.equal(maskPortrait(rgba, Uint8Array.of(0, 1, 2, 3, 4, 5)), true);
  assert.deepEqual([...rgba.filter((_, i) => i % 4 === 3)], [0, 80, 0, 255, 0, 255]);
});

test("an invisible or missing face requires manual cropping", () => {
  assert.equal(maskPortrait(new Uint8ClampedArray(4), Uint8Array.of(3)), false);
  assert.equal(maskPortrait(new Uint8ClampedArray(4).fill(255), Uint8Array.of(1)), false);
  assert.throws(() => maskPortrait(new Uint8ClampedArray(4), new Uint8Array(2)), /size/);
});
