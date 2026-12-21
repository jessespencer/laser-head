import { test } from "node:test";
import assert from "node:assert/strict";
import { type Gift, collectGifts, dropGift } from "./gifts.ts";

test("reindeer rewards stay reachable and can be picked up together", () => {
  const gifts: Gift[] = [];
  dropGift(gifts, "gold", 500, 20, 520, 800);
  dropGift(gifts, "freeze", 530, 20, 520, 800);
  assert.deepEqual(collectGifts(gifts, { x: 470, y: 130 }, 520).sort(), ["freeze", "gold"]);
  assert.equal(gifts.length, 0);
});

test("uncollected gifts leave after nine seconds", () => {
  const gifts: Gift[] = [];
  dropGift(gifts, "gold", 500, 100, 520, 800);
  for (let i = 0; i < 540; i++) collectGifts(gifts, { x: 250, y: 540 }, 520);
  assert.equal(gifts.length, 0);
});
