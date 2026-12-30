import {
  CHARGE_HP, DUEL_HP, DUEL, EJECT, createBlucifer, stepBlucifer, horseEye, hoof, horseHits,
  hitHoof, hitMustangLasers, ejecting, runway, updatePose, type Mustang,
} from "./blucifer";
import { playSound } from "./audio";
import { spawnBlastRing, spawnBombExplosion, spawnExplosion, triggerShake } from "./effects";
import { clearEnemyShots, clearShotsInRadius, enemyShotHits, spawnWingShot, updateEnemyShots } from "./enemy-shots";
import { wingCount, wingPosition, type Wing } from "./formations";
import { clearLasers, clearUltraLasers, getLasers, getUltraLasers } from "./laser";
import { easeBetween, rememberPosition, shotHits } from "./motion";
import { updatePlayer } from "./player";
import { clearPowerUp, tryDropPowerUp } from "./powerup";
import { BLAST_TICKS, BOMB_CAPACITY, FINALE_TICKS, type Sim, type SimInput } from "./sim";
import { CANVAS_H as H, CANVAS_W as W, PLAYER_HURT_FRACTION, PLAYER_SPEED, PLAYER_SIZE, type Player } from "./types";

export { runway };
export const BOARD = 25 * 60;
export const BOARDING = BOARD - 120;
export const TAKEOFF = BOARD + 240;
export const UNDERGROUND = 55 * 60;
export const EXIT = 90 * 60;
export const BLACKOUT = 104 * 60;
export const MUSTANG = 110 * 60;
export const RELOAD = 42;
const WARNING = 42;
const RADIUS = 76;
const spacing = 112;

type Point = { x: number; y: number };
type Actions = {
  stepWeapons(sim: Sim, input: SimInput, firing: boolean, activate: boolean): void;
  recordKill(sim: Sim, points: number, count: number): void;
  offerHeart(sim: Sim, p: Point, guaranteed?: boolean): void;
  chargeBomb(sim: Sim, amount: number): void;
  damagePlayer(sim: Sim): void;
};
type Cart = "tug" | "gun" | "case";
export type GroundUnit = Point & {
  kind: Cart;
  age: number;
  charge: number;
  aim: number;
};
type RaiderKind = "lizard" | "gargoyle" | "drone" | "eye" | "ufo";
type Raider = Point & { kind: RaiderKind; wing: Wing; lane: number; age: number; charge: number; hp: number; hit: number };
type Bag = Point & { vx: number; vy: number };
type Drop = Point & { start: number; duration: number; age: number };

export function createAirport() {
  return {
    boss: null as Mustang | null, finish: 0, from: { x: 0, y: 0 },
    bank: 0, reload: 0, destroyed: 0, bestBlast: 0,
    carts: [] as GroundUnit[], raiders: [] as Raider[], bags: [] as Bag[], drops: [] as Drop[],
  };
}
export type Airport = ReturnType<typeof createAirport>;

export function onPlane(sim: Sim) {
  return sim.sectorFrame >= BOARD && sim.airport.boss?.pose.phase !== 3;
}
// Pickup-only bounds relative to the seat, in the jet sprite's 3x scale.
// Allow for banking without making collectibles depend on reduced motion.
export function planeTouchesPickup(sim: Sim, item: Point, radius: number) {
  if (sim.sector !== 9 || !onPlane(sim)) return false;
  const x = item.x - sim.player.x;
  const y = item.y - sim.player.y;
  const overlaps = (left: number, top: number, right: number, bottom: number) =>
    x >= left - radius && x <= right + radius && y >= top - radius && y <= bottom + radius;
  return overlaps(-108, 3, 78, 49) || overlaps(-108, -30, -57, 12) || overlaps(-87, 36, 0, 66);
}

export function autopilot(sim: Sim) {
  return (sim.sectorFrame >= BOARDING && sim.sectorFrame < TAKEOFF) ||
    !!(sim.airport.boss && ejecting(sim.airport.boss));
}
const speed = () => (W + 140) / 310;
const coastTicks = 90;
export function airportScroll(frame: number) {
  const tick = Math.max(0, Math.min(frame, BLACKOUT) - BOARD);
  if (tick < 240) return speed() * (tick * tick / 480);
  // Keep pace with the carts, then brake evenly as the runway lights go out.
  const coast = Math.min(coastTicks, Math.max(0, frame - BLACKOUT));
  return speed() * (tick - 120 + coast * (1 - coast / (2 * coastTicks)));
}

export const parkedJet = () => ({ x: Math.max(132, W * 0.16), y: runway() - 65 });

function positionPlane(p: Player, tick: number) {
  const seat = parkedJet();
  p.width = p.height = 64;
  p.x = seat.x + (W * 0.27 - seat.x) * easeBetween(tick, 0, 240);
  p.y = seat.y + (H * 0.4 - seat.y) * easeBetween(tick, 120, 240);
}

function fallTime(y: number) {
  // The lower the pass, the less time the column has to roll under the jet.
  return Math.ceil(Math.sqrt(Math.max(1, runway() - 28 - y - 45) * 2.4));
}

function inRange(u: GroundUnit, x: number) {
  return Math.abs(u.x - x) <= RADIUS + 26;
}

function dropHeight(start: number, progress: number) {
  return start + (runway() - 28 - start) * progress ** 2;
}

function reachesHoof(b: Mustang, x: number, y: number, landed: boolean) {
  const at = hoof(b);
  return Math.abs(at.x - x) <= RADIUS && (landed || y >= at.y - 22);
}

// Blucifer can run through a vertical drop before it lands. Advance only
// the pose, never the live AI, to mark the same contact the bomb will use.
function interceptsHoof(b: Mustang, p: Player) {
  const future = { ...b, pose: { ...b.pose } };
  const duration = fallTime(p.y);
  for (let t = 1; t <= duration; t++) {
    future.age = b.age + t;
    updatePose(future);
    if (reachesHoof(future, p.x, dropHeight(p.y + 45, t / duration), t === duration)) return true;
  }
  return false;
}

// The sight is painted on the moving surface, not directly under the cockpit.
// Offset by the exact distance the target will travel before impact.
export function dropSight(airport: Airport, player: Player) {
  const b = airport.boss;
  if (b) return { x: player.x, locked: b.pose.phase !== 3 && interceptsHoof(b, player) };
  const ticks = fallTime(player.y);
  const x = player.x + speed() * ticks;
  return { x, locked: airport.carts.some(u => inRange(u, x)) };
}

// Successive baggage trains introduce the flashing gun and the volatile red
// case separately. The long trains can be cleared with a single chain blast.
const convoys: [number, ...Cart[]][] = [
  [245, "tug"], [388, "tug", "tug"], [555, "gun"], [685, "tug", "gun"],
  [870, "gun", "case", "tug"], [1090, "tug", "case", "gun"], [1280, "gun", "gun"],
  [1440, "gun", "case", "tug", "case", "tug"], [1710, "tug", "gun"], [1845, "gun", "tug"],
  [2020, "gun", "case", "gun", "case", "gun"], [2290, "tug", "tug", "gun"],
  [2460, "gun", "case", "tug"], [2640, "gun", "gun", "tug"],
  [2820, "gun", "case", "gun", "case", "tug"], [3090, "gun", "tug"], [3210, "tug", "gun"],
  [3380, "gun", "case", "gun", "case", "gun"], [3645, "gun", "case", "tug", "gun"],
  [3900, "gun", "case", "gun"], [4120, "tug", "gun", "case", "gun"],
  [4310, "gun", "case", "gun", "case", "gun"],
];
const flights: [number, Wing["shape"], number, RaiderKind?][] = [
  [-1390, "arrow", 0.46, "lizard"], [-1170, "pincer", 0.55, "gargoyle"],
  [-938, "ranks", 0.31, "lizard"], [-723, "arrow", 0.66, "gargoyle"],
  [-522, "pincer", 0.5, "lizard"], [-372, "ranks", 0.39, "gargoyle"],
  [480, "arrow", 0.4], [795, "ranks", 0.65], [1150, "pincer", 0.37],
  [1510, "arrow", 0.6], [1770, "pincer", 0.5], [2120, "ranks", 0.35],
  [2440, "arrow", 0.42, "eye"], [2730, "ranks", 0.55, "eye"], [3010, "pincer", 0.35, "eye"],
  [3210, "arrow", 0.3], [3490, "pincer", 0.48], [3770, "ranks", 0.52],
  [3960, "arrow", 0.33, "ufo"], [4140, "pincer", 0.45, "ufo"], [4370, "arrow", 0.6, "ufo"],
];

function spawn(a: Airport, tick: number) {
  for (const train of convoys) {
    if (train[0] !== tick) continue;
    const [, ...carts] = train;
    carts.forEach((kind, i) => a.carts.push({
      kind, x: W + 48 + i * spacing, y: runway(), age: 0, charge: 0, aim: 0,
    }));
  }
  for (const [start, shape, lane, kind = "drone"] of flights) {
    if (start !== tick) continue;
    wing(a, shape, lane, kind);
  }
}

function wing(a: Airport, shape: Wing["shape"], lane: number, kind: RaiderKind) {
  // On wide phones the flight corridor is only about two jet heights.
  const trim = kind === "ufo" && H < 540 ? 2 : 0;
  const count = kind === "eye" ? 1 : wingCount(shape) - trim;
  for (let slot = 0; slot < count; slot++) {
    a.raiders.push({ kind, wing: { shape, slot }, lane, x: W + 48, y: H / 2, age: 0, charge: 0,
      hp: kind === "eye" ? 7 : 2, hit: 0 });
  }
}

export const muzzleY = (u: GroundUnit) => u.y - 57;

function attack(a: Airport, u: GroundUnit, p: Player) {
  const beat = u.age - 25;
  if (beat < 0 || beat > WARNING) {
    u.charge = 0;
    return;
  }
  // Lock the bearing at the beginning of the warning. The dotted line travels
  // with the shooter but never re-aims at a pilot who has dodged.
  const y = muzzleY(u);
  if (beat === 0) u.aim = Math.atan2(p.y - y, p.x - u.x);
  u.charge = (beat + 1) / (WARNING + 1);
  if (beat !== WARNING) return;
  const velocity = Math.min(11, Math.max(6, H / 100, W / 175));
  a.bags.push({ x: u.x, y, vx: Math.cos(u.aim) * velocity, vy: Math.sin(u.aim) * velocity });
  playSound("incoming");
}

function advance(a: Airport, p: Player) {
  for (const u of a.carts) {
    rememberPosition(u);
    u.x -= speed();
    u.y = runway();
    if (u.x < W - 32) u.age++;
    if (u.kind === "gun") attack(a, u, p);
  }
  for (const r of a.raiders) {
    rememberPosition(r);
    if (r.hit) r.hit--;
    if (r.kind === "eye") {
      r.x = W + 42 - ++r.age * (W + 100) / 260;
      r.y = 120 + r.lane * (runway() - 245);
      r.charge = Math.min(1, r.age / 111);
      if (r.age === 111) {
        wing(a, r.wing.shape, r.lane, "ufo");
        playSound("warning");
      }
      continue;
    }
    const pos = wingPosition(r.wing, ++r.age, r.lane, W, runway() - 95);
    r.x = pos.x;
    r.y = pos.y;
    r.charge = pos.charge;
    if (pos.fire) spawnWingShot(r.x, r.y, 6);
  }
  for (const bag of a.bags) {
    rememberPosition(bag);
    bag.x += bag.vx;
    bag.y += bag.vy;
  }
  a.bags = a.bags.filter(b => b.x > -24 && b.x < W + 24 && b.y > 52 && b.y < H + 24);
  a.raiders = a.raiders.filter(r => r.x > -40);
  a.carts = a.carts.filter(u => u.x > -55);
}

function impact(sim: Sim, actions: Actions, x: number) {
  const a = sim.airport;
  const y = runway() - 28;
  const b = a.boss;
  if (b && b.pose.phase !== 3 && Math.abs(hoof(b).x - x) <= RADIUS) {
    hitHoof(b);
    playSound("bomb");
    triggerShake(6);
    return;
  }
  const before = sim.state.score;
  const hit = new Set(a.carts.filter(u => inRange(u, x) && u.x < W + 40));
  // A red case sets off its neighbours, including the next case in a train.
  for (const cart of hit) {
    if (cart.kind === "case") {
      for (const other of a.carts) if (Math.abs(other.x - cart.x) <= spacing * 2 + 1) hit.add(other);
    }
    spawnExplosion(cart.x, y, "#ffcb53");
    if (cart.kind === "case") spawnBlastRing(cart.x, y, spacing * 2);
    const pickup = { x: Math.min(W - 40, Math.max(125, cart.x + 64)), y: runway() - 170 };
    actions.offerHeart(sim, pickup);
    if (cart.kind === "gun") tryDropPowerUp(pickup.x, pickup.y, sim.state.difficulty, "tank", sim.state.peakTier);
  }
  if (hit.size) {
    a.carts = a.carts.filter(u => !hit.has(u));
    actions.recordKill(sim, hit.size * 300 + (hit.size - 1) * 150, hit.size);
    a.destroyed += hit.size;
    a.bestBlast = Math.max(a.bestBlast, hit.size);
    const label = hit.size > 1 ? "CHAIN X" + hit.size + " " : "";
    sim.chainNotices.push({ x, y: y - 50, life: 68, text: label + "+" + (sim.state.score - before) });
  }
  clearShotsInRadius(x, y, RADIUS);
  a.bags = a.bags.filter(b => Math.hypot(b.x - x, b.y - y) > RADIUS);
  spawnBlastRing(x, y, RADIUS);
  if (hit.size) {
    spawnBombExplosion(x, y);
    triggerShake(7);
    playSound("bomb");
  } else {
    spawnExplosion(x, y, "#ffad58");
    playSound("land");
  }
}

function stepDrops(sim: Sim, actions: Actions, activate: boolean) {
  const { airport: a, player: p } = sim;
  for (let i = a.drops.length - 1; i >= 0; i--) {
    const d = a.drops[i];
    rememberPosition(d);
    d.y = dropHeight(d.start, ++d.age / d.duration);
    if (d.age < d.duration && !(a.boss && reachesHoof(a.boss, d.x, d.y, false))) continue;
    a.drops.splice(i, 1);
    impact(sim, actions, d.x);
  }
  const duration = a.boss?.pose.phase === 1 ? 78 : RELOAD;
  if (a.reload) a.reload--;
  if (activate && !a.reload) {
    const start = p.y + 45;
    a.drops.push({ x: p.x, y: start, start, age: 0, duration: fallTime(p.y) });
    a.reload = duration;
    playSound("drop");
  }
  sim.bombCharge = BOMB_CAPACITY * (1 - a.reload / duration);
}

function airCombat(sim: Sim, actions: Actions) {
  const { airport: a, player: p } = sim;
  const bomb = sim.bomb;
  if (bomb && bomb.age > 0 && bomb.age <= BLAST_TICKS) {
    for (const r of a.raiders) {
      if (r.x < W + 20 && Math.hypot(r.x - bomb.x, r.y - bomb.y) < bomb.radius + 22) {
        r.hp = 0;
        spawnExplosion(r.x, r.y, "#66faff");
        actions.recordKill(sim, 200, 1);
        actions.offerHeart(sim, r);
      }
    }
    const b = a.boss;
    if (b && !bomb.hit.has(b)) {
      const eye = horseEye(b.pose);
      if (Math.hypot(eye.x - bomb.x, eye.y - bomb.y) <= bomb.radius + 30) {
        b.hp = Math.max(1, b.hp - 8);
        b.beams.length = 0;
        b.pose.hit = 7;
        bomb.hit.add(b);
      }
    }
  }
  for (const shots of [getLasers(), getUltraLasers()]) {
    for (let i = shots.length - 1; i >= 0; i--) {
      const ray = shots[i];
      const index = a.bags.findIndex(b => shotHits(ray, b, 17, 14));
      if (index >= 0) {
        const [bag] = a.bags.splice(index, 1);
        spawnExplosion(bag.x, bag.y, "#ffca33");
        actions.recordKill(sim, 100, 1);
      } else {
        const r = a.raiders.find(r => r.hp && shotHits(ray, r, 21, 19));
        if (!r) continue;
        r.hit = 4;
        if (--r.hp) playSound("hit");
        else {
          if (r.kind === "eye") {
            sim.chainNotices.push({ x: r.x, y: r.y, text: r.age < 111 ? "WAVE BLOCKED" : "+500", life: 75 });
            spawnBlastRing(r.x, r.y, 90);
          }
          actions.recordKill(sim, r.kind === "eye" ? 500 : 200, 1);
          actions.offerHeart(sim, r);
          spawnExplosion(r.x, r.y, "#97faff");
        }
      }
      shots.splice(i, 1);
    }
  }
  if (!sim.damageImmunity) {
    const half = p.width * PLAYER_HURT_FRACTION;
    const bag = a.bags.findIndex(b => shotHits(b, p, half + 12, half + 10));
    const raider = a.raiders.find(r => r.hp && shotHits(r, p, half + 15, half + 15));
    if (bag >= 0) a.bags.splice(bag, 1);
    else if (raider) raider.hp = 0;
    if (bag >= 0 || raider || enemyShotHits(p) || (a.boss && horseHits(a.boss, p))) actions.damagePlayer(sim);
  }
  a.raiders = a.raiders.filter(r => r.hp);
}

function clearField(sim: Sim) {
  const a = sim.airport;
  for (const r of a.raiders) spawnExplosion(r.x, r.y, "#94faff");
  a.raiders.length = a.bags.length = a.carts.length = a.drops.length = 0;
  a.bank = a.reload = 0;
  sim.bomb = sim.heart = null;
  sim.bombCharge = BOMB_CAPACITY;
  sim.player.firing = false;
  sim.player.glowIntensity = 0;
  sim.shotCooldown = sim.flash = 0;
  clearEnemyShots();
  clearLasers();
  clearUltraLasers();
  clearPowerUp();
}

function board(sim: Sim) {
  const { airport: a, player: p, sectorFrame: tick } = sim;
  rememberPosition(p);
  if (tick === BOARDING) {
    clearField(sim);
    a.from = { x: p.x, y: p.y };
  }
  if (tick === BOARD + 32) playSound("rumble", 0.6);
  if (tick === BOARD + 110) playSound("boost", 2);
  if (tick >= BOARD) return positionPlane(p, tick - BOARD);

  // Lead the glass when starting near the far wall. Keep the original
  // glide shallow unless we need extra lift to clear the sill.
  const seat = parkedJet();
  const glide = easeBetween(tick, BOARDING, BOARD);
  const t = glide + (a.from.x / W) * glide * (1 - glide);
  const lift = Math.max(28, (a.from.y + seat.y) / 2 - H * 0.64);
  p.x = a.from.x + (seat.x - a.from.x) * t;
  p.y = a.from.y + (seat.y - a.from.y) * t - 4 * lift * t * (1 - t);
  p.width = p.height = PLAYER_SIZE + (64 - PLAYER_SIZE) * t;
}

function eject(sim: Sim, b: Mustang, actions: Actions) {
  const p = sim.player;
  rememberPosition(p);
  const { age, wreck } = b;
  if (age <= EJECT) {
    // Pull clear of the statue so the strike reads even after a point-blank drop.
    const t = (1 - age / EJECT) ** 2;
    p.x = wreck.x + (sim.airport.from.x - wreck.x) * t;
    p.y = wreck.y + (sim.airport.from.y - wreck.y) * t;
    if (age < EJECT) return;
  }
  if (age === EJECT) {
    triggerShake(22);
    spawnBombExplosion(wreck.x, wreck.y);
    spawnBlastRing(wreck.x, wreck.y, 180);
    playSound("blast");
    playSound("boost");
  }
  const t = Math.min(1, (age - EJECT) / (DUEL - EJECT));
  if (t < 0.65 && age % 6 === 0)
    spawnExplosion(wreck.x + t * 170, wreck.y + t * t * H * 1.6, "#ff943b");
  const landing = Math.max(136, H * 0.42);
  p.x = wreck.x + (W * 0.19 - wreck.x) * (1 - (1 - t) ** 2);
  p.y = Math.max(120, wreck.y + (landing - wreck.y) * t - Math.sin(t * Math.PI) * H * 0.29);
  p.width = p.height = 64 + (PLAYER_SIZE - 64) * Math.min(1, t * 2);
  if (age === DUEL) {
    sim.damageImmunity = 70;
    actions.offerHeart(sim, p, true);
  }
}

function finish(sim: Sim, b: Mustang) {
  const { airport: a, player: p } = sim;
  const t = ++a.finish;
  if (t < 100 && t % 10 === 1) {
    const x = b.pose.x + Math.cos(t) * b.pose.scale * 96;
    const y = runway() - b.pose.scale * (50 + 3 * t);
    spawnExplosion(x, y, "#46cbff");
    spawnBlastRing(x, y, t * 2);
    if (t % 30 === 1) playSound("blast");
  }
  if (t === 100) playSound("victory");
  rememberPosition(p);
  p.x = a.from.x + (W + 115 - a.from.x) * Math.min(1, t / 358) ** 2;
  p.y = a.from.y + (H * 0.37 - a.from.y) * Math.min(1, t / 105) + 11 * Math.sin(t / 35);
  if (t >= FINALE_TICKS) sim.state.gameOver = true;
}

function changePhase(sim: Sim, b: Mustang, actions: Actions) {
  const { airport: a, player: p } = sim;
  if (b.hp === 0) {
    clearField(sim);
    a.from = { x: p.x, y: p.y };
    b.beams.length = 0;
    b.pose.hit = 0;
    actions.recordKill(sim, 15000, 1);
    sim.stageCleared = true;
    triggerShake(25);
    spawnBlastRing(b.pose.x, runway() - 155, W);
    finish(sim, b);
  } else if (b.pose.phase === 1 && b.hp === CHARGE_HP) {
    clearField(sim);
    a.boss = createBlucifer(2, b.pose);
    updatePose(a.boss);
    actions.offerHeart(sim, p, true);
    playSound("neigh");
  } else if (b.pose.phase === 2 && b.hp === DUEL_HP) {
    clearField(sim);
    a.boss = createBlucifer(3, b.pose);
    a.from = { x: p.x, y: p.y };
    a.boss.wreck = { x: W * 0.28, y: H * 0.49 };
    updatePose(a.boss);
    playSound("warning");
  }
}

export function stepAirport(sim: Sim, input: SimInput, activate: boolean, actions: Actions) {
  const { airport: a, player: p, sectorFrame: tick } = sim;
  if (a.boss && sim.stageCleared) return finish(sim, a.boss);
  if (tick >= BOARDING && tick <= TAKEOFF) {
    board(sim);
    input.fireRequested = false;
    return;
  }
  if (tick === UNDERGROUND || tick === EXIT) playSound("tunnel");
  if (tick === EXIT) actions.offerHeart(sim, p, true);
  if (tick === BLACKOUT) {
    clearField(sim);
    playSound("rumble");
    actions.offerHeart(sim, p, true);
  }
  if (tick === MUSTANG - 112) playSound("neigh");
  if (tick === MUSTANG) a.boss = createBlucifer();
  const b = a.boss;
  if (b) {
    const cutscene = ejecting(b);
    stepBlucifer(b, p);
    if (cutscene) {
      input.fireRequested = false;
      return eject(sim, b, actions);
    }
    if (b.pose.phase === 2 && !b.stun && b.age % 340 === 11) wing(a, "pincer", 0.52, "ufo");
  }
  const plane = onPlane(sim);
  const firing = input.keys.has(" ") || !!input.target;
  const y = p.y;
  updatePlayer(p, input.keys, firing, input.target);
  if (plane) {
    p.y = Math.max(133, Math.min(runway() - 145, p.y));
    const margin = b ? 88 : Math.max(80, 42 + fallTime(p.y) * speed());
    p.x = Math.max(110, Math.min(W - margin, p.x));
    a.bank += (Math.max(-1, Math.min(1, (p.y - y) / PLAYER_SPEED)) - a.bank) * 0.18;
  } else {
    p.y = Math.max(125, Math.min(runway() - 48, p.y));
    if (b) p.x = Math.min(p.x, horseEye(b.pose).x - 90);
  }
  if (!b) spawn(a, tick - BOARD);
  advance(a, p);
  updateEnemyShots();
  actions.stepWeapons(sim, input, firing, !plane && activate);
  if (plane) stepDrops(sim, actions, activate);
  airCombat(sim, actions);
  if (!b || sim.state.gameOver) return;
  const hits = hitMustangLasers(b);
  if (hits && !plane) actions.chargeBomb(sim, hits / 3);
  changePhase(sim, b, actions);
}

// The dev shortcuts enter via the same paths as an uninterrupted run.
export const airportStops = ["Terminal", "Takeoff", "Baggage train", "Tunnel", "Lab", "Blackout",
  "Blucifer", "Charge", "Ejection", "Duel", "Sunrise"];
export const airportKeys = "123456789kl";
export function airportCheckpoint(sim: Sim, index: number) {
  sim.sectorFrame = [0, BOARDING - 1, BOARD + 859, UNDERGROUND - 90, UNDERGROUND + 650, BLACKOUT - 60][index] ?? MUSTANG - 1;
  if (index < 2) return;
  positionPlane(sim.player, 240);
  if (index < 7) return;
  sim.sectorFrame = MUSTANG + 1;
  const b = sim.airport.boss = createBlucifer(index === 7 ? 2 : 3);
  sim.airport.from = { x: sim.player.x, y: sim.player.y };
  b.wreck = { x: W * 0.28, y: H * 0.49 };
  if (index >= 9) {
    b.age = DUEL;
    sim.player.width = sim.player.height = PLAYER_SIZE;
    if (index === 10) {
      b.hp = 0;
      sim.stageCleared = true;
    }
  }
  updatePose(b);
}
