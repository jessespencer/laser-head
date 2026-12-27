import type { GiftKind } from "./gifts";
import { wingCount, wingPosition, type Wing } from "./formations";
import { rememberPosition } from "./motion";

// The sixth block is centered halfway through its 15-second chapter.
export const UNION_STATION_TICK = 5.5 * 15 * 60;
export const CLIMB_TICK = 54 * 60;
export const DESCEND_TICK = 72 * 60;

// Leave the street behind, hold above Lincoln Street, and touch down in
// time to see the station before Krampus arrives.
export function denverAltitude(tick: number) {
  const t = Math.max(0, Math.min(1, (tick - CLIMB_TICK) / 360, (DESCEND_TICK + 450 - tick) / 450));
  return t * t * (3 - 2 * t);
}
export function streetDrop(w: number, h: number, altitude: number) {
  return altitude * 202 * Math.min(4, h / 320, w / 250);
}

type Point = { x: number; y: number };
type Shot = Point & { dx: number; dy: number; wing?: boolean };
type Bomb = Shot & { kind: "red" | "split" | "homing" | "ice" | "mortar" | "present" };
type Volley = { shots: Shot[]; bombs: Bomb[] };

const armor = {
  bat: [2, 18],
  nutcracker: [8, 26],
  mortar: [8, 26],
  sleigh: [10, 30],
  tank: [14, 30],
  reindeer: [5, 27],
  guard: [3, 24],
  depot: [5, 26],
  factory: [10, 28],
  fuel: [2, 19],
  generator: [4, 24],
  launcher: [8, 25],
};

export type DenverUnit = Point & {
  kind: keyof typeof armor;
  reward?: GiftKind;
  hp: number;
  maxHp: number;
  half: number;
  age: number;
  lane: number;
  charge: number;
  aim: { dx: number; dy: number };
  clock: number;
  source?: DenverUnit;
  disabled?: boolean;
  wing?: Wing;
};

export interface Denver {
  units: DenverUnit[];
  previousPilot?: Point;
}

export function createDenver(): Denver {
  return { units: [] };
}

function add(d: Denver, kind: DenverUnit["kind"], x: number, lane: number, h: number) {
  const [hp, half] = armor[kind];
  const u: DenverUnit = { kind, x, y: lane * h, lane, half, hp, maxHp: hp, age: 0, charge: 0, clock: 0, aim: { dx: -1, dy: 0 } };
  d.units.push(u);
  return u;
}

export function hitDenverUnit(d: Denver, u: DenverUnit, damage: number) {
  if (u.hp <= 0 || (u.source && !u.disabled)) return false;
  u.hp = Math.max(0, u.hp - damage);
  if (u.hp === 0 && u.kind === "generator") disableBank(d, u);
  return true;
}

function disableBank(d: Denver, source: DenverUnit) {
  for (const gun of d.units) {
    if (gun.source === source) {
      gun.disabled = true;
      gun.charge = 0;
    }
  }
}

function direction(from: Point, to: Point) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const distance = Math.hypot(dx, dy);
  return distance ? { dx: dx / distance, dy: dy / distance } : { dx: -1, dy: 0 };
}

// These fly in from outside the buildings. Start with single targets, then
// stagger pairs close enough to catch both with one intercepted blast.
const ornaments = new Map<number, Bomb["kind"]>([
  [2, "red"], [5, "red"], [10, "red"], [11, "red"], [16, "red"],
  [19, "split"], [26, "red"], [30, "split"], [39, "red"], [40, "red"],
  [47, "split"], [52, "ice"], [57, "ice"], [63, "homing"], [68, "red"],
  [74, "homing"], [77, "ice"], [81, "split"],
]);

const cargo = new Map<number, GiftKind>([
  [4, "gold"], [12, "spread"], [22, "gold"], [34, "spread"], [46, "gold"],
  [56, "spread"], [64, "gold"], [73, "spread"], [78, "gold"],
]);

const depots = new Map<number, GiftKind>([
  [7, "points"], [29, "heart"], [40, "points"], [52, "heart"],
]);

// Teach one shape at a time over the street. Above the towers whole
// squadrons relieve one another in alternating high and low lanes.
const squadrons = new Map<number, [Wing["shape"], number]>([
  [8, ["arrow", 0.38]], [21, ["pincer", 0.46]], [28, ["ranks", 0.33]],
  [35, ["arrow", 0.48]], [42, ["ranks", 0.31]], [48, ["pincer", 0.42]],
  [54, ["arrow", 0.43]], [58, ["pincer", 0.6]], [61, ["ranks", 0.33]],
  [64, ["ranks", 0.67]], [67, ["arrow", 0.32]], [70, ["pincer", 0.6]],
  [73, ["arrow", 0.39]],
]);

// Krampus's escort dives in from both sides of the sleigh. It carries
// neither a gift nor the mint-colored supply harness.
export function spawnReindeer(d: Denver, w: number, h: number) {
  add(d, "guard", w + 44, 0.33, h);
  add(d, "guard", w + 44, 0.68, h);
}

function spawnWave(d: Denver, w: number, h: number, tick: number) {
  const supply = depots.get(tick / 60);
  if (supply) add(d, "depot", w + 38, 0.76, h).reward = supply;
  if ([25, 41, 74.5].includes(tick / 60)) {
    // The low, exposed generator enters first. Both shielded guns sit
    // above it so a horizontal shot can always reach the power source.
    const source = add(d, "generator", w + 45, 0.82, h);
    add(d, "nutcracker", w + 118, 0.62, h).source = source;
    add(d, "launcher", w + 216, 0.7, h).source = source;
  }
  if ([17, 33, 49].includes(tick / 60)) {
    add(d, "fuel", w + 40, 0.74, h);
    add(d, "factory", w + 130, 0.74, h);
    add(d, "fuel", w + 220, 0.74, h);
  }
  if ([36.5, 79.25].includes(tick / 60)) add(d, "tank", w + 60, 0.81, h);
  if ([44.5, 81].includes(tick / 60)) add(d, "launcher", w + 48, 0.68, h);
  if ([31, 43.75, 77].includes(tick / 60)) add(d, "mortar", w + 48, 0.78, h);
  if ([9, 20, 38, 80].includes(tick / 60)) add(d, "nutcracker", w + 48, 0.74, h);
  const reward = cargo.get(tick / 60);
  if (reward) add(d, "reindeer", w + 46, tick % 180 ? 0.48 : 0.54, h).reward = reward;
  if ([15, 27, 47, 78].includes(tick / 60)) add(d, "sleigh", w + 60, 0.26, h);
  if ([1, 14, 24, 79].includes(tick / 60)) {
    const lane = tick % 120 === 0 ? 0.58 : 0.4;
    add(d, "bat", w + 32, lane, h);
    add(d, "bat", w + 106, lane - 0.12, h);
    add(d, "bat", w + 106, lane + 0.12, h);
  }
  const squadron = squadrons.get(tick / 60);
  if (squadron) {
    const [shape, lane] = squadron;
    for (let slot = 0; slot < wingCount(shape); slot++) {
      add(d, "bat", w + 45, lane, h).wing = { shape, slot };
    }
  }
}

// Compensate for travel during the warning. Lead a moving player, but leave
// enough headroom for the snowball to crest below the scoreboard.
function arc(u: DenverUnit, player: Point, last: Point, speed: number) {
  const lead = (delta: number) => Math.max(-100, Math.min(100, delta * 22));
  const x = player.x + lead(player.x - last.x) - (u.x - speed * 38);
  const y = Math.max(120, player.y + lead(player.y - last.y)) - u.y;
  const ticks = Math.max(70, Math.min(115, Math.abs(x) / 5));
  const bound = Math.sqrt(2 * 0.065 * (u.y - 106));
  return { dx: x / ticks, dy: Math.max(-bound, Math.min(-1, y / ticks - 0.065 * (ticks + 1) / 2)) };
}

function battery(u: DenverUnit, player: Point, last: Point, w: number, h: number, drop: number, volley: Volley) {
  const speed = Math.max(1.8, w / 460) + (u.kind === "tank" ? 0.35 : 0);
  u.x -= speed;
  u.y = u.lane * h + drop;
  u.charge = 0;
  if (u.kind === "fuel" || u.kind === "generator" || u.kind === "depot" || u.disabled) return;
  // The last roofs dip out of view on the climb. On descent, wait for the
  // exposed generator to be reachable before its shielded guns can charge.
  if (u.x > w - 42 || u.x < 96 || (u.source ?? u).y > h - 45) return;
  const time = u.clock++ % 164;
  if (time === 0) u.aim = u.kind === "mortar" ? arc(u, player, last, speed) : direction(u, player);
  if (u.kind === "mortar" && time === 38) {
    volley.bombs.push({ x: u.x, y: u.y, ...u.aim, kind: "mortar" });
  }
  if (time < 38) u.charge = (time + 1) / 38;
  if (u.kind === "factory" && time === 38) {
    volley.bombs.push({ x: u.x, y: u.y, dx: 3 * u.aim.dx, dy: 3 * u.aim.dy, kind: "red" });
  }
  if (u.kind === "tank" && time === 38) {
    volley.bombs.push({ x: u.x, y: u.y, dx: 3.5 * u.aim.dx, dy: 3.5 * u.aim.dy, kind: "split" });
  }
  if (u.kind === "launcher" && time === 38) {
    volley.bombs.push({ x: u.x, y: u.y, dx: 3 * u.aim.dx, dy: 3 * u.aim.dy, kind: "present" });
  }
  if (u.kind === "nutcracker" && (time === 38 || time === 48 || time === 58)) {
    volley.shots.push({ x: u.x, y: u.y, ...u.aim });
  }
}

export function stepDenver(d: Denver, player: Point, w: number, h: number, tick: number): Volley {
  const volley: Volley = { shots: [], bombs: [] };
  const drop = streetDrop(w, h, denverAltitude(tick));
  if (tick < UNION_STATION_TICK) {
    spawnWave(d, w, h, tick);
    const kind = ornaments.get(tick / 60);
    if (kind) {
      const start = { x: w + 18, y: h * (Math.floor(tick / 120) % 2 ? 0.4 : 0.61) };
      const { dx, dy } = direction(start, player);
      volley.bombs.push({ ...start, dx: dx * 3, dy: dy * 3, kind });
    }
  }
  for (const u of d.units) {
    if (u.hp <= 0) continue;
    rememberPosition(u);
    u.age++;
    if (u.kind === "reindeer" || u.kind === "guard") {
      const guard = u.kind === "guard";
      u.x -= guard ? Math.max(3.5, w / 240) : Math.max(1.8, w / 430);
      const dive = guard ? (u.lane < 0.5 ? 1 : -1) * h * 0.19 : 38;
      u.y = u.lane * h + Math.sin(u.age / (guard ? 60 : 44)) * dive;
      continue;
    }
    if (u.kind === "sleigh") {
      u.x -= Math.max(2, w / 380);
      u.y = Math.max(136, u.lane * h) + 8 * Math.sin(u.age / 20);
      const drop = (u.age - 10) % 56;
      u.charge = u.age >= 40 && drop >= 30 && u.age < 178 ? (drop - 29) / 26 : 0;
      if (u.age >= 66 && u.age <= 178 && drop === 0 && u.x > 110) {
        volley.bombs.push({ x: u.x, y: u.y + 22, dx: -2.2, dy: 2.3, kind: "red" });
      }
      continue;
    }
    if (u.kind !== "bat") {
      battery(u, player, d.previousPilot ?? player, w, h, drop, volley);
      if (u.kind === "generator" && u.x < -u.half) disableBank(d, u);
      continue;
    }
    if (u.wing) {
      const p = wingPosition(u.wing, u.age, u.lane, w, h);
      u.x = p.x;
      u.y = p.y;
      u.charge = p.charge;
      if (p.fire) volley.shots.push({ x: u.x, y: u.y, dx: -1, dy: 0, wing: true });
    } else {
      u.x -= Math.max(3, w / 300);
      u.y = u.lane * h + 24 * Math.sin(u.age / 26);
    }
  }
  d.previousPilot = { x: player.x, y: player.y };
  d.units = d.units.filter((u) => u.hp > 0 && u.x > -70);
  return volley;
}
