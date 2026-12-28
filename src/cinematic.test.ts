import { test } from "node:test";
import assert from "node:assert/strict";
import { airportCuts, closureMs, filmFrame, pullbackMs, stops, victoryFilm } from "./cinematic.ts";
import { route } from "./campaign.ts";
import { journey, stopPoint } from "./colorado-view.ts";

const opening = { kind: "opening", level: 1 } as const;

test("the prologue ends on the pilot’s mission and pulls back without revealing the Titan", () => {
  const scenes = new Set<number>();
  for (let elapsed = 0; elapsed <= 41_000; elapsed += 100) {
    const frame = filmFrame(opening, elapsed);
    assert.ok(typeof frame.shot === "number");
    assert.doesNotMatch(frame.caption, /Titan|Flatiron/);
    scenes.add(frame.shot);
    if (frame.zoom) {
      assert.equal(frame.shot, 3);
      assert.equal(frame.t, 1);
      assert.equal(frame.caption, "Beat the bosses.\nSeal the sky.");
    }
  }
  assert.deepEqual([...scenes], [0, 1, 2, 3]);
});

test("the score cues the eye, portal, laser charge and return to the map at 41 seconds", () => {
  const at = (ms: number) => filmFrame(opening, ms);
  assert.match(at(3749).caption, /Airport/);
  assert.equal(at(3750).caption, "Blucifer awakens.");
  assert.equal(airportCuts.impact, 7520);
  assert.equal(Math.round(at(7520).t * airportCuts.fleet), 7520);
  assert.equal(at(7520).caption, "His red eyes tear open a portal between worlds.");
  assert.equal(at(11_200).shot, 1);
  assert.equal(at(11_200).caption, "From the depths, his armies emerge with one purpose...");
  assert.equal(at(16_200).caption, "Destroy Colorado.");
  assert.equal(at(19_200).caption, "Eight more portals rip open across the Rockies.");
  assert.equal(at(23_600).caption, "Nine bosses hold the sky open.");
  assert.equal(at(28_400).caption, "You’re Colorado’s last hope.");
  assert.equal(at(33_200).caption, "Beat the bosses.");
  assert.equal(at(36_400).caption, "Beat the bosses.\nSeal the sky.");
  assert.equal(at(39_850).zoom, 0);
  assert.ok(at(39_851).zoom > 0);
  assert.equal(at(41_000).zoom, 1);
});

test("each caption allows at least half a second per word without restarting the shot", () => {
  let start = 0;
  let previous = filmFrame(opening, 0);
  for (let ms = 50; ms <= 39_850; ms += 50) {
    const frame = filmFrame(opening, ms);
    if (frame.shot === previous.shot) assert.ok(frame.t >= previous.t);
    if (frame.caption !== previous.caption || ms === 39_850) {
      const words = previous.caption.split(/\s+/).length;
      assert.ok(ms - start >= words * 500, previous.caption);
      start = ms;
    }
    previous = frame;
  }
});

test("starting the Flatirons plays both Titan captions and skips the replay’s map pullback", () => {
  const film = { kind: "launch", level: 1 } as const;
  const first = filmFrame(film, 0);
  assert.equal(first.shot, null);
  assert.equal(first.caption, "The Flatiron Titan rises from the peaks.");
  assert.equal(filmFrame(film, 3449).caption, first.caption);
  assert.equal(filmFrame(film, 3450).caption, "Defeat it to close the portal.");
  assert.equal(filmFrame(film, 6650).t, 1);
  assert.equal(filmFrame(film, 6700).zoom, 0);
  assert.ok(filmFrame({ kind: "preview", level: 1 }, 6700).zoom > 0);
});

test("reduced motion holds a representative frame for each caption on the same clock", () => {
  let previous = filmFrame(opening, 0, true);
  for (let ms = 0; ms < 41_000; ms += 50) {
    const still = filmFrame(opening, ms, true);
    assert.equal(still.caption, filmFrame(opening, ms).caption);
    assert.ok(still.t >= 0 && still.t <= 1);
    if (previous.caption === still.caption) assert.equal(still.t, previous.t);
    previous = still;
  }
});

test("every level opens with its own attack and only a scene preview returns to the map", () => {
  for (const level of route) {
    const launch = { kind: "launch", level } as const;
    const preview = { kind: "preview", level } as const;
    const first = filmFrame(launch, 0);
    const duration = level === 1 ? 6650 : 4200;
    assert.equal(first.shot, null);
    assert.equal(first.t, 0);
    assert.ok(stops[level].encounter.startsWith(first.caption));
    assert.deepEqual(filmFrame(preview, 0), first);
    assert.equal(filmFrame(launch, duration).t, 1);
    assert.equal(filmFrame(launch, duration + pullbackMs).zoom, 0);
    const mid = filmFrame(preview, duration + pullbackMs / 2);
    assert.equal(mid.t, 1);
    assert.equal(mid.zoom, 0.5);
    assert.equal(filmFrame(preview, duration + pullbackMs).zoom, 1);
  }
});

test("each flight starts at the completed stop and follows the road to the next portal", () => {
  for (const [i, level] of route.slice(1).entries()) {
    const path = journey(route[i], level);
    assert.deepEqual(path[0], stopPoint(route[i]));
    assert.deepEqual(path.at(-1), stopPoint(level));
    assert.deepEqual(path.toReversed(), journey(level, route[i]));
  }
});

test("the eruption and sunrise already close their portals in gameplay", () => {
  assert.equal(victoryFilm(1), null);
  assert.equal(victoryFilm(9), null);
});

test("a victory holds the cleared stop all the way back to the map", () => {
  for (const level of route.slice(1, -1)) {
    const film = victoryFilm(level);
    assert.ok(film);
    const closing = filmFrame(film, 0);
    assert.equal(closing.shot, "closure");
    assert.equal(closing.sector, level);
    assert.equal(closing.t, 0);
    assert.ok(closing.caption.split(" ").length <= 5);
    assert.equal(filmFrame(film, closureMs / 2).t, 0.5);
    assert.equal(filmFrame(film, 0, true).t, 1);
    for (const zoom of [0, 0.5, 1]) {
      assert.deepEqual(filmFrame(film, closureMs + zoom * pullbackMs), { ...closing, t: 1, zoom });
    }
  }
});
