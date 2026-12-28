import { test } from "node:test";
import assert from "node:assert/strict";
import { campaign, collection, recordWin, route } from "./campaign.ts";

test("each consecutive clear opens exactly one stop and keeps replays available", () => {
  for (let count = 0; count <= route.length; count++) {
    const map = campaign((1 << count) - 1);
    assert.equal(map.cleared, count);
    assert.equal(map.destination, Math.min(count + 1, 9));
    assert.deepEqual(route.filter(map.canPlay), route.slice(0, count + 1));
  }
});

test("old out-of-order accessories never open a route across a missing win", () => {
  assert.equal(campaign(0b111111110).destination, 1);
  assert.equal(campaign(0b000011101).destination, 2);
  assert.equal(campaign(0b000011111).destination, 6);
});

test("playtest and duplicate wins do not write progress, blocked storage keeps session wins", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  let value = "-1";
  let writes = 0;
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: () => value,
    setItem(key: string, mask: string) {
      assert.equal(key, "laserhead.accessories");
      writes++;
      value = mask;
    },
  } });
  try {
    assert.equal(collection(), 0);
    assert.equal(recordWin(3, true), false);
    assert.equal(writes, 0);
    assert.equal(recordWin(1, false), true);
    assert.equal(recordWin(1, false), false);
    assert.equal(writes, 1);
    assert.equal(value, "1");
    Object.defineProperty(globalThis, "localStorage", { get() { throw new Error("blocked"); } });
    assert.equal(recordWin(2, false), true);
    assert.equal(campaign(collection()).destination, 3);
  } finally {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else Reflect.deleteProperty(globalThis, "localStorage");
  }
});
