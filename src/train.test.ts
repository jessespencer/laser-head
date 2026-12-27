import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createSim,
  retryLevel,
  startNextLevel,
  stepSim,
  BOMB_CAPACITY,
  FUSE_TICKS,
  type Sim,
  type SimInput,
} from "./sim.ts";
import { flightPosition, wingCount, wingPosition } from "./formations.ts";
import { ENEMY_TYPES } from "./types.ts";
import { enemyShotCount } from "./enemy-shots.ts";
import { getLasers, getUltraLasers } from "./laser.ts";
import { setCanvasSize } from "./types.ts";
import { driveScene, runScene } from "./stress.ts";
import {
  ARRIVAL, CAR_BONUS, CHASE, DEPART, SLIDE, TUNNEL,
  shortTunnels, detach, phantom, upperRail, track, scale,
  fullThrottle, gapWidth, jumpCue, railDistance,
} from "./train.ts";

const input = (...keys: string[]): SimInput => ({ keys: new Set(keys), fireRequested: false });

function ride(frame = 0) {
  setCanvasSize(1280, 720);
  const sim = createSim({} as HTMLImageElement, 4);
  sim.sectorFrame = frame;
  sim.train.route = frame;
  if (frame >= DEPART) sim.train.speed = 3;
  return sim;
}

function advance(s: Sim, ticks: number, controls = input()) {
  for (let i = 0; i < ticks && !s.state.gameOver; i++) stepSim(s, controls);
}

test("the Union Station intermission keeps the pilot and score and waits for explicit boarding", () => {
  const portrait = {} as HTMLImageElement;
  const eyes = [{ x: -0.08, y: 0.1 }, { x: 0.21, y: -0.02 }] as const;
  const s = createSim(portrait, 3, eyes);
  s.waitingForNextLevel = s.stageCleared = true;
  s.state.score = 13600;
  s.sectorFrame = 7206;
  s.state.lives = 4;
  s.reserveTicks = 90;
  s.bombCharge = 1;
  advance(s, 80, input(" "));
  assert.equal(s.sectorFrame, 7206);
  startNextLevel(s);
  assert.equal(s.sectorFrame, 0);
  assert.equal(s.sector, 4);
  assert.equal(s.player.image, portrait);
  assert.deepEqual(s.player.eyeOffsets, eyes);
  assert.equal(s.state.score, 13600);
  assert.equal(s.train.stationTick, 7206);
  assert.equal(s.state.lives, 6);
  assert.equal(s.bombCharge, BOMB_CAPACITY);
  assert.equal(s.reserveTicks, 0);
  assert.equal(s.stageCleared, false);
  assert.equal(s.boss, null);
  assert.equal(s.train.cars.length, 3);
  advance(s, 12, input(" "));
  startNextLevel(s);
  assert.equal(s.sectorFrame, 12);
});

test("boarding consumes one-shot inputs and pausing stops movement and attacks", () => {
  const s = ride();
  const controls = { ...input(), jumpRequested: true, bombRequested: true, fireRequested: true };
  advance(s, DEPART + 1, controls);
  assert.equal(s.train.jump, 0);
  assert.equal(s.train.rounds.length, 0);
  assert.equal(s.bomb, null);
  assert.equal(getLasers().length, 0);
  s.state.paused = true;
  const frozen = structuredClone(s);
  advance(s, 90, input("d", " "));
  assert.deepEqual(s, frozen);
});

test("holding Up extends the leap and Down ducks after landing", () => {
  const up = ride(DEPART);
  advance(up, 18, { ...input("arrowup"), jumpRequested: true });
  assert.ok(up.train.height > 90);
  advance(up, 60, input("arrowup"));
  assert.equal(up.train.jump, 0);
  stepSim(up, input("arrowdown"));
  assert.equal(up.train.duck, true);
});

test("the Phantom stays on the upper rail through the final charge", () => {
  for (const [w, h] of [[1280, 720], [520, 926], [1040, 480]]) {
    const t = ride(CHASE).train;
    setCanvasSize(w, h);
    for (const phase of [1, 2, 3]) {
      t.phase = phase;
      for (let age = 0; age <= 900; age += 10) {
        t.phaseAge = age;
        t.distance += 30;
        const b = phantom(t);
        assert.ok(Math.abs(b.y + 64 * scale() - upperRail(t)) < 0.01);
        assert.ok(upperRail(t) < track(t, b.x) - 70 * scale());
        assert.ok(b.y - 34 * scale() > 105);
      }
    }
  }
});

test("Up jumps the engine, then each coach, without shooting", () => {
  const s = ride(DEPART);
  const controls = { ...input("arrowup"), jumpRequested: true };
  advance(s, 24, controls);
  assert.ok(s.train.height > 90);
  assert.equal(s.train.cars[0].height, 0);
  assert.equal(s.train.steam, 70);
  assert.equal(s.train.rounds.length, 0);
  advance(s, 20, controls);
  assert.ok(s.train.cars[0].height > 0);
  assert.equal(s.train.cars[1].height, 0);
  advance(s, 100, controls);
  assert.equal(s.train.height, 0);
  assert.ok(s.train.cars.every((c) => c.height === 0));
  assert.equal(getLasers().length + getUltraLasers().length, 0);
  assert.equal(s.player.firing, false);
});

test("a tap uses less steam, and even an empty boiler permits a basic hop", () => {
  const s = ride(DEPART);
  stepSim(s, { ...input(), jumpRequested: true });
  assert.equal(s.train.steam, 85);
  advance(s, 45);
  assert.equal(s.train.jump, 0);
  s.train.steam = 0;
  advance(s, 14, { ...input(), jumpRequested: true });
  assert.ok(s.train.height > 35);
  assert.equal(s.train.steam, 0);
});

test("Space and held touch fire repeat the cannon without starting or extending a jump", () => {
  for (const controls of [input(" "), { ...input(), fireHeld: true }]) {
    const s = ride(DEPART);
    stepSim(s, controls);
    assert.equal(s.train.rounds.length, 1);
    assert.equal(s.train.cannon, 12);
    assert.equal(s.train.jump, 0);
    advance(s, 11, { ...controls, jumpRequested: true });
    assert.equal(s.train.cannon, 1);
    stepSim(s, controls);
    assert.equal(s.train.cannon, 12);
    assert.equal(s.train.steam, 85);
    assert.equal(s.bomb, null);
    assert.equal(getLasers().length, 0);
  }
});

test("a quick cannon tap breaks the tunnel sentry and is consumed once", () => {
  const s = ride(1560);
  const controls = { ...input(), fireRequested: true };
  advance(s, 45, controls);
  assert.equal(controls.fireRequested, false);
  assert.equal(s.train.cannon, 0);
  assert.ok(s.train.hazards.find(h => h.kind === "sentry")?.broken);
  assert.equal(s.state.kills, 1);
  assert.equal(s.state.lives, 8);
});

test("a cannon round can hit a visible sentry before its warning on a wide screen", () => {
  const s = ride(1435);
  setCanvasSize(1680, 720);
  const sentry = s.train.hazards.find(h => h.kind === "sentry")!;
  s.train.hazards = [sentry];
  advance(s, 28, { ...input(), fireRequested: true });
  assert.ok(sentry.broken);
  assert.equal(s.state.kills, 1);
  assert.equal(s.train.rounds.length, 0);
});

test("a barricade supplies a missing bomb and a single launch clears it", () => {
  const s = ride(2550);
  s.bombCharge = 0;
  stepSim(s, input());
  assert.equal(s.bombCharge, BOMB_CAPACITY);
  advance(s, 2, { ...input(), bombRequested: true });
  assert.equal(s.bombCharge, 0);
  advance(s, 78);
  assert.ok(s.train.hazards.find(h => h.kind === "barricade")?.broken);
  assert.ok(s.bombCharge < BOMB_CAPACITY);
  assert.equal(s.state.kills, 1);
  assert.equal(s.state.lives, 8);
});

test("a bomb still fading on approach cannot block the barricade refill", () => {
  const s = ride(2470);
  const gate = s.train.hazards.find(h => h.kind === "barricade")!;
  s.train.hazards = [gate];
  stepSim(s, { ...input(), bombRequested: true });
  stepSim(s, { ...input(), bombRequested: true });
  advance(s, 40);
  assert.equal(gate.cleared, false);
  assert.equal(s.bombCharge, BOMB_CAPACITY);
  advance(s, 50, { ...input(), bombRequested: true });
  assert.ok(gate.broken);
  assert.equal(s.state.kills, 1);
});

test("wrong weapons, overdrive, a whistle blast and jumping cannot bypass a sentry or barricade", () => {
  for (const at of [1660, 2650]) {
    const s = ride(at - 70);
    s.train.gear = 3;
    s.train.speed = 140 / 15;
    s.train.shock = 26;
    const controls = input("d", "arrowup");
    if (at === 2650) controls.keys.add(" ");
    stepSim(s, { ...controls, jumpRequested: true, bombRequested: at === 1660 });
    // Detonate immediately so the wrong weapon still hits the sentry in time.
    advance(s, 29, { ...controls, bombRequested: at === 1660 });
    assert.equal(s.state.lives, 7);
    assert.equal(s.state.kills, 0);
    assert.ok(s.train.gear < 3);
  }
});

test("a ski bomb launches, bursts early, scatters gear and consumes the charge", () => {
  const s = ride(DEPART);
  stepSim(s, { ...input(), bombRequested: true });
  assert.equal(s.bomb?.fuse, FUSE_TICKS);
  assert.equal(s.bombCharge, 0);
  stepSim(s, { ...input(), bombRequested: true });
  assert.equal(s.bomb?.fuse, 0);
  assert.equal(s.train.burst?.age, 0);
  advance(s, 60);
  assert.equal(s.train.burst, null);
});

test("a bomb clears timber before the locomotive reaches it", () => {
  const s = ride(450);
  stepSim(s, { ...input(), bombRequested: true });
  advance(s, 105);
  assert.ok(s.train.hazards[0].broken);
  assert.equal(s.state.lives, 8);
  assert.equal(s.state.kills, 1);
});

test("a single X lobs a bomb and blasts the frozen waterfall at different speeds and sizes", () => {
  for (const [w, h] of [[1280, 720], [520, 926], [1040, 480]]) {
    for (const key of ["arrowleft", "", "arrowright"]) {
      const s = ride(1360);
      setCanvasSize(w, h);
      const ice = s.train.hazards.find(h => h.kind === "waterfall")!;
      stepSim(s, { ...input(key), bombRequested: true });
      const y = s.bomb!.y;
      advance(s, 6, input(key));
      assert.ok(s.bomb!.y < y);
      advance(s, 68, input(key));
      assert.ok(ice.broken && ice.cleared);
      assert.ok(s.bombCharge < BOMB_CAPACITY);
      assert.equal(s.state.kills, 1);
      assert.equal(s.state.lives, 8);
    }
  }
});

test("a frozen waterfall can be jumped on an empty charge, but a whistle cannot clear it", () => {
  for (const jump of [false, true]) {
    const s = ride(1442);
    s.bombCharge = 0;
    s.train.shock = 24;
    advance(s, 22, { ...input(), jumpRequested: jump });
    assert.equal(s.state.lives, jump ? 8 : 7);
    assert.equal(s.state.kills, 0);
  }
});

test("dragging and holding the touch controls drive the train without firing", () => {
  const s = ride(DEPART);
  stepSim(s, input());
  const control = { ...input(), target: { x: 90, y: 40 } };
  advance(s, 30, control);
  assert.ok(s.train.duck);
  assert.ok(s.train.speed > 4);
  advance(s, 20, { ...control, jumpHeld: true, jumpRequested: true });
  assert.ok(s.train.height > 90);
  assert.equal(s.train.steam, 70);
  assert.equal(s.train.rounds.length, 0);
  assert.equal(getLasers().length, 0);
});

test("both short tunnels keep the cab controls through the hills and hanging ice", () => {
  for (const { entrance, exit } of shortTunnels) {
    const s = ride(entrance - 1);
    const t = s.train;
    t.gear = 3;
    t.speed = 140 / 15;
    const drag = { x: 80, y: 0 };
    const control = { ...input(), target: drag, fireHeld: true };
    const ice = t.hazards.find(h => h.kind === "icicle" && h.at > entrance && h.at < exit);
    for (let i = 0; i < 180 && t.route < exit; i++) {
      drag.y = ice && Math.abs(t.route - ice.at) < 40 ? 45 : 0;
      stepSim(s, control);
      assert.equal(t.duck, drag.y > 0);
      assert.equal(t.detached, false);
    }
    assert.ok(t.route >= exit);
    assert.equal(s.state.lives, 8);
    assert.equal(Math.round(t.speed * 15), 140);
    assert.equal(control.target, drag);
  }
});

test("coasting gains speed on descents and loses speed on climbs", () => {
  const { entrance, exit } = shortTunnels[0];
  const s = ride(entrance);
  const t = s.train;
  t.distance = t.route * 3;
  const speeds = [];
  for (let i = 0; i < 500 && t.route < exit; i++) {
    stepSim(s, input(" "));
    speeds.push(t.speed);
  }
  assert.ok(Math.min(...speeds) < 3);
  assert.ok(Math.max(...speeds) > 3);
});

test("a charged whistle fires the steam blast and temporarily unlocks full speed", () => {
  const s = ride(DEPART);
  const control = { ...input("d"), whistleHeld: true, whistleRequested: true };
  advance(s, 31, control);
  assert.equal(s.train.steam, 40);
  assert.ok(s.train.shock);
  advance(s, 55, control);
  assert.equal(Math.round(s.train.speed * 15), 140);
  assert.equal(s.train.overdrive, 1);
  advance(s, 70, control);
  assert.equal(s.train.surge, 0);
});

test("smashing timber, rolling over the first gap and ducking ice unlock overdrive", () => {
  const s = ride(DEPART);
  const t = s.train;
  const throttle = input("d");
  while (t.route < 620) stepSim(s, throttle);
  assert.equal(t.gear, 1);
  assert.equal(Math.round(t.speed * 15), 85);
  assert.ok(t.hazards[0].broken);
  advance(s, 140, throttle);
  assert.equal(t.gear, 2);
  assert.equal(Math.round(t.speed * 15), 100);
  advance(s, 110, input("d", "s"));
  assert.equal(t.gear, 3);
  assert.equal(t.overdrive, 1);
  assert.equal(Math.round(t.speed * 15), 140);
  advance(s, 80, { ...input("d", "w"), whistleRequested: true });
  assert.equal(Math.round(t.speed * 15), 165);
  assert.equal(s.state.lives, 8);
});

test("the final avalanche surge closes in at top speed and a clean leap saves every coach", () => {
  const s = ride();
  const controls = input();
  const t = s.train;
  let peak = 0;
  for (let tick = 0; tick < 4000 && !t.detached; tick++) {
    driveScene("sector4", s, controls, tick, false);
    stepSim(s, controls);
    if (t.wave === 3) peak = Math.max(peak, t.pressure);
  }
  assert.ok(peak > 0.8);
  assert.ok(t.detached);
  assert.ok(t.cars.every(car => car.hp === 3));
  assert.equal(s.state.lives, 8);
  assert.equal(t.speed, 3);
  assert.equal(t.overdrive, 0);
  assert.equal(t.surge, 0);
});

test("after missing the lift a whistle surge can save the rear car from the next wave", () => {
  for (const recover of [false, true]) {
    const s = ride(SLIDE);
    const t = s.train;
    t.gear = 3;
    t.speed = 140 / 15;
    const throttle = input("d");
    while (t.route < 5380) stepSim(s, throttle);
    assert.equal(t.gear, 1);
    assert.equal(t.speed, 3);
    advance(s, 60, { ...input("d"), whistleRequested: recover, whistleHeld: recover });
    advance(s, 85, { ...input("d"), bombRequested: true });
    assert.equal(s.state.lives, 7);
    assert.equal(t.cars[2].hp, recover ? 3 : 0);
  }
});

test("small gaps and bridges roll under the train without a jump and pay once at the far edge", () => {
  for (const { at, kind } of ride().train.hazards.filter(h => h.kind === "gap" || h.kind === "bridge")) {
    for (const controls of [input("a"), input(), input("d")]) {
      const s = ride(at - gapWidth(kind) / 6 - 3);
      const t = s.train, h = t.hazards.find(h => h.at === at)!;
      t.steam = 0;
      for (let tick = 0; tick < 150 && !h.cleared; tick++) {
        assert.equal(s.state.score, 0);
        stepSim(s, controls);
        assert.equal(t.jump, 0);
        assert.equal(t.height, 0);
      }
      assert.ok(h.cleared && railDistance(t, h) < 0);
      advance(s, 5, controls);
      assert.equal(s.state.gameOver, false);
      assert.equal(t.fall, null);
      assert.equal(s.state.lives, 8);
      assert.equal(s.state.score, 200);
      assert.equal(t.gear, 1);
    }
  }
});

test("driving off any canyon ends the attempt, even during hit immunity", () => {
  for (const h of ride().train.hazards.filter(h => h.kind === "leap")) {
    const s = ride(h.at - gapWidth(h.kind) / 6 - 3);
    s.damageImmunity = 45;
    advance(s, 30, input("s"));
    assert.equal(s.state.gameOver, true);
    assert.equal(s.state.lives, 0);
    assert.equal(s.train.fall?.at, h.at);
    assert.equal(s.train.fall?.cleared, false);
    assert.equal(s.train.height, 0);
    assert.equal(s.train.jump, 0);
    const retry = retryLevel(s);
    assert.equal(retry.attempts, s.attempts - 1);
    assert.equal(retry.train.fall, null);
  }
});

test("each canyon marker allows time to react at cruise and in every gear", () => {
  for (const { at } of ride().train.hazards.filter(h => h.kind === "leap")) {
    for (const mph of [0, ...fullThrottle, 165]) {
      for (const delay of [0, 12]) {
        const s = ride(at - 145);
        const t = s.train, h = t.hazards.find(h => h.at === at)!;
        t.hazards = [h];
        const controls = mph ? input("d") : input();
        t.gear = mph === 165 ? 3 : Math.max(0, fullThrottle.findIndex(speed => speed === mph));
        if (mph) t.speed = mph / 15;
        if (mph === 165) t.surge = 50;
        while (!s.state.gameOver && railDistance(t, h) > jumpCue(t.speed)) stepSim(s, controls);
        advance(s, delay, controls);
        controls.jumpRequested = true;
        controls.keys.add("arrowup");
        advance(s, 60, controls);
        assert.ok(h.cleared, `canyon ${at}, ${mph || "cruise"}, delay ${delay}`);
        assert.equal(s.state.lives, 8);
        assert.equal(t.fall, null);
        assert.equal(t.jumpSpeed, 0);
      }
    }
  }
});

test("a touch jump over a canyon keeps its thrust during a downward drag", () => {
  const s = ride(3985);
  advance(s, 60, { ...input(), target: { x: -1, y: 35 }, jumpRequested: true, jumpHeld: true });
  assert.equal(s.state.lives, 8);
  assert.ok(s.train.hazards.find(h => h.at === 4060)?.cleared);
});

test("at overdrive a tap lands before the low lift but the canyon requires a held jump", () => {
  for (const [at, hold, hearts] of [[2140, false, 8], [2140, true, 7], [4060, false, 0], [4060, true, 8]] as const) {
    const s = ride(at - 84);
    s.train.gear = 3;
    s.train.speed = 140 / 15;
    const controls = { ...input("d", "s"), jumpRequested: true, jumpHeld: hold };
    advance(s, 64, controls);
    assert.equal(s.state.lives, hearts);
    assert.equal(s.state.gameOver, hearts === 0);
    if (hearts === 0) {
      assert.equal(s.train.fall?.at, at);
      assert.ok(s.train.route > at, "the engine fell after clearing the near lip");
    }
  }
});

test("a rolling snowball hits at cruise and misses a braking or accelerating cab", () => {
  for (const key of ["", "a", "d"]) {
    const s = ride(1779);
    while (s.train.route < 1913) stepSim(s, input(key));
    assert.equal(s.state.lives, key ? 8 : 7);
  }
});

test("accelerating outruns the avalanche while braking loses the rear car first", () => {
  const fast = ride(SLIDE);
  advance(fast, 240, input("d"));
  const slow = ride(SLIDE);
  advance(slow, 240, input("a"));
  assert.ok(fast.train.route > slow.train.route);
  assert.deepEqual(
    fast.train.cars.map((c) => c.hp),
    [3, 3, 3],
  );
  assert.deepEqual(
    slow.train.cars.map((c) => c.hp),
    [3, 3, 0],
  );
  assert.equal(slow.state.gameOver, false);
});

test("W sounds the whistle and charges a blast without jumping or firing", () => {
  const s = ride(DEPART);
  advance(s, 31, { ...input("w"), whistleRequested: true });
  assert.ok(s.train.whistle && s.train.shock);
  assert.equal(s.train.jump, 0);
  assert.equal(s.train.rounds.length, 0);
  assert.equal(getLasers().length, 0);
});

test("the pilot leaves the cab at the tunnel and flies without a button press", () => {
  const s = ride(TUNNEL - 2);
  const held = { ...input(), jumpHeld: true, fireHeld: true, target: { x: 480, y: 400 } };
  advance(s, 2, held);
  assert.equal(s.train.detached, true);
  assert.equal(held.target, undefined);
  assert.equal(held.fireHeld, false);
  assert.equal(s.train.route, TUNNEL);
  const start = s.player.y;
  advance(s, 8);
  assert.ok(s.player.y < start && s.player.y > 360);
  advance(s, 16);
  assert.equal(s.player.y, 360);
  assert.equal(getLasers().length, 0);
  advance(s, 30);
  assert.ok(s.train.targets.length > 0);
});

test("held Space switches to eye lasers at tunnel entry while held steering resets", () => {
  const s = ride(TUNNEL - 4);
  const held = input("arrowright", "arrowup", "w", " ");
  advance(s, 30, held);
  assert.ok(s.train.detached);
  assert.equal(s.player.x, 1280 * 0.23);
  assert.equal(s.player.y, 360);
  assert.equal(s.player.firing, true);
  assert.ok(getLasers().length > 0);
  assert.equal(s.train.rounds.length, 0);
});

test("steering and Space fire take over immediately during automatic launch", () => {
  const s = ride(TUNNEL - 2);
  advance(s, 2);
  const x = s.player.x;
  stepSim(s, input("arrowright", " "));
  assert.ok(s.player.x > x);
  assert.ok(getLasers().length);
  assert.equal(s.train.takeoff, null);
});

test("detached eyes match level one positions, rate, speed and powered shots", () => {
  setCanvasSize(1280, 720);
  function volley(level: 1 | 4, tier: Sim["state"]["powerTier"]) {
    const s = createSim({} as HTMLImageElement, level);
    if (level === 4) {
      s.train.route = TUNNEL;
      detach(s);
    }
    s.player.x = 215;
    s.player.y = 380;
    s.player.eyeOffsets = [{ x: -0.29, y: 0.12 }, { x: 0.18, y: -0.07 }];
    s.state.powerTier = tier;
    s.state.powerTimer = tier ? 60 : 0;
    s.spreadTimer = tier ? 30 : 0;
    advance(s, 17, input(" ", "w"));
    return structuredClone([getLasers(), getUltraLasers(), s.shotCooldown, s.player.glowIntensity]);
  }
  for (const tier of [null, "overdrive", "plasma"] as const) {
    const expected = volley(1, tier);
    assert.deepEqual(volley(4, tier), expected);
  }
});

test("the tunnel mixes Flatirons flights with five coordinated wings above the rail bed", () => {
  for (const [w, h] of [[1280, 720], [520, 926], [1040, 480]]) {
    const s = ride(TUNNEL);
    setCanvasSize(w, h);
    detach(s);
    const patterns = new Set<string>();
    const formations: string[] = [];
    for (let tick = 0; tick < CHASE - TUNNEL; tick++) {
      s.state.lives = 8;
      stepSim(s, input());
      for (const u of s.train.targets) {
        if (u.kind !== "scout" && u.kind !== "drone") continue;
        const def = ENEMY_TYPES[u.kind];
        if (u.wing) {
          if (u.age === 1 && !u.wing.slot) {
            formations.push(u.wing.shape);
            const row = s.train.targets.filter(v => v.wing && v.age === u.age);
            assert.equal(row.length, wingCount(u.wing.shape));
          }
          const p = wingPosition(u.wing, u.age, u.lane, w, h * 0.7);
          assert.equal(u.x, p.x);
          assert.equal(u.y, p.y);
          assert.equal(u.charge, p.charge);
          assert.ok(u.y >= 106 && u.y <= h * 0.7 - 36 + 1e-6);
          continue;
        }
        assert.ok(u.flight);
        const p = flightPosition(u.flight, w, h * 0.7 - 102, def.size);
        assert.equal(u.x, p.x);
        assert.equal(u.y, p.y + 102);
        assert.equal(u.max, def.hp);
        assert.ok(u.y >= 102 + def.size && u.y <= h * 0.7 - def.size);
        patterns.add(u.flight.pattern);
      }
    }
    assert.deepEqual([...patterns], ["swoop", "split", "dive"]);
    assert.deepEqual(formations, ["arrow", "ranks", "pincer", "arrow", "ranks"]);
  }
});

test("the two leading wingmen signal and release their lane shots together", () => {
  const s = ride(TUNNEL + 253);
  detach(s);
  advance(s, 54);
  assert.equal(s.train.targets.filter(u => u.charge).length, 2);
  advance(s, 29);
  assert.equal(enemyShotCount(), 0);
  advance(s, 1);
  assert.equal(enemyShotCount(), 2);
  assert.ok(!s.train.targets.some(u => u.charge));
});

test("a squadron above the firing lane is untouched even after the volley passes", () => {
  const s = ride(TUNNEL);
  detach(s);
  s.player.y = 620;
  advance(s, 90, input(" "));
  assert.equal(s.train.targets.length, 5);
  assert.equal(s.state.kills, 0);
  assert.ok(getLasers().some((l) => l.x > s.train.targets[0].x));
  assert.ok(getLasers().every((l) => l.vy === 0 && Math.abs(l.y - 620) === 5));
});

test("the Phantom locks the warning direction before releasing two spreads", () => {
  const s = ride(CHASE - 1);
  detach(s);
  advance(s, 59, input());
  assert.equal(s.train.aim, null);
  stepSim(s, input());
  const locked = s.train.aim;
  assert.notEqual(locked, null);
  advance(s, 29, input("w"));
  assert.equal(s.train.aim, locked);
  assert.equal(enemyShotCount(), 0);
  stepSim(s, input());
  assert.equal(enemyShotCount(), 3);
  advance(s, 8, input());
  assert.equal(enemyShotCount(), 6);
  assert.equal(s.train.aim, null);
});

test("each Phantom phase widens the double volley without shortening its warning", () => {
  for (const phase of [1, 2, 3]) {
    const s = ride(CHASE - 1);
    detach(s);
    stepSim(s, input());
    s.train.phase = phase;
    advance(s, 59);
    assert.notEqual(s.train.aim, null);
    advance(s, 29);
    assert.equal(enemyShotCount(), 0);
    advance(s, 9);
    assert.equal(enemyShotCount(), 2 * (phase * 2 + 1));
  }
});

test("the head-on collision ends a run when time expires before the core breaks", () => {
  const s = ride(CHASE - 1);
  detach(s);
  stepSim(s, input());
  s.train.phase = 3;
  s.train.phaseAge = 899;
  s.train.targets[0].kind = "core";
  stepSim(s, input());
  assert.equal(s.stageCleared, false);
  assert.equal(s.state.gameOver, true);
  assert.equal(s.state.lives, 0);
});

test("the full ride beats all three Phantom phases and pays the arrival bonus exactly once", () => {
  for (const [width, height] of [
    [1280, 720],
    [520, 926],
  ]) {
    const phases = new Set<number>();
    let bonus = 0;
    let arrivalScore = 0;
    let finish = 0;
    const opts = { scene: "sector4" as const, ticks: 10800, seed: 8, width, height, immortal: false };
    const result = runScene({
      ...opts,
      onTick(s) {
        if (s.train.phase) phases.add(s.train.phase);
        if (!s.stageCleared) return;
        if (!arrivalScore) arrivalScore = s.state.score;
        assert.equal(s.state.score, arrivalScore);
        bonus = s.train.bonus;
        assert.equal(bonus, s.train.cars.filter((c) => c.hp).length * CAR_BONUS);
        finish = s.train.finish;
      },
    });
    assert.deepEqual([...phases], [1, 2, 3]);
    assert.equal(finish, ARRIVAL);
    assert.ok(bonus > 0);
    assert.ok(!result.gameOver && result.lives > 0);
    assert.equal(result.digest, runScene(opts).digest);
  }
});

test("Winter Park waits for confirmation then carries the pilot and score onto the slopes", () => {
  const sim = ride();
  const image = sim.player.image;
  sim.train.finish = ARRIVAL - 1;
  sim.stageCleared = true;
  sim.state.lives = 4;
  sim.state.score = 10500;
  sim.bombCharge = 0;
  advance(sim, 90);
  assert.ok(sim.waitingForNextLevel);
  assert.equal(sim.train.finish, ARRIVAL);
  assert.equal(sim.sector, 4);
  startNextLevel(sim);
  assert.equal(sim.sector, 5);
  assert.equal(sim.state.score, 10500);
  assert.equal(sim.state.lives, 6);
  assert.equal(sim.bombCharge, BOMB_CAPACITY);
  assert.equal(sim.player.image, image);
  advance(sim, 12, input("w"));
  assert.ok(sim.ski.distance > 12);
});
