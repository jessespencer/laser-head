import { rememberPosition } from "./motion";

type Point = { x: number; y: number };
type Shot = Point & { dx: number; dy: number };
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
  reward?: "gold" | "freeze" | "spread" | "heart";
  hp: number;
  maxHp: number;
  half: number;
  age: number;
  lane: number;
};

export interface Denver {
  units: DenverUnit[];
}

export function createDenver(): Denver {
  return { units: [] };
}

function add(d: Denver, kind: DenverUnit["kind"], x: number, lane: number, h: number) {
  const [hp, half] = armor[kind];
  const u: DenverUnit = { kind, x, y: lane * h, lane, half, hp, maxHp: hp, age: 0 };
  d.units.push(u);
  return u;
}

export function hitDenverUnit(_d: Denver, u: DenverUnit, damage: number) {
  if (u.hp <= 0) return false;
  u.hp = Math.max(0, u.hp - damage);
  return true;
}

function spawnWave(d: Denver, w: number, h: number, tick: number) {
  if ([1, 8, 14, 24, 35, 48, 60, 71, 79, 83].includes(tick / 60)) {
    const lane = tick % 120 === 0 ? 0.58 : 0.4;
    add(d, "bat", w + 32, lane, h);
    add(d, "bat", w + 106, lane - 0.12, h);
    add(d, "bat", w + 106, lane + 0.12, h);
  }
}

export function stepDenver(d: Denver, _player: Point, w: number, h: number, tick: number): Volley {
  const volley: Volley = { shots: [], bombs: [] };
  spawnWave(d, w, h, tick);
  for (const u of d.units) {
    if (u.hp <= 0) continue;
    rememberPosition(u);
    u.age++;
    u.x -= Math.max(3, w / 300);
    u.y = u.lane * h + 24 * Math.sin(u.age / 26);
  }
  d.units = d.units.filter((u) => u.hp > 0 && u.x > -70);
  return volley;
}
