import { CANVAS_H as H, CANVAS_W as W } from "./types";
import type { Flight } from "./formations";
import type { Sim, SimInput } from "./sim";

export const DEPART = 240,
  HILLS = 1800,
  CLIMB = 3300,
  SLIDE = 4800,
  TUNNEL = 6500;
export const CHASE = TUNNEL + 1800,
  ARRIVAL = 510,
  CAR_BONUS = 2500;
export const carNames = ["PASSENGERS", "DINER", "SKIS"];
export type Actions = {
  stepWeapons(sim: Sim, input: SimInput, firing: boolean, activate: boolean): void;
  stepBomb(sim: Sim, activate: boolean): void;
  damagePlayer(sim: Sim): void;
  recordKill(sim: Sim, score: number, count: number): void;
  offerHeart(sim: Sim, p: Point): void;
  chargeBomb(sim: Sim, amount: number): void;
};
export type Point = { x: number; y: number };
export type Enemy =
  "scout" | "drone" | "vent" | "turret" | "cart" | "coal" | "claw" | "wheel" | "furnace" | "core";
export type Target = Point & { kind: Enemy; flight?: Flight; age: number; hp: number; max: number; hit: number; lane: number };
export type Obstacle =
  | "pine"
  | "barricade"
  | "gap"
  | "bridge"
  | "goat"
  | "eagle"
  | "icicle"
  | "boarder"
  | "drift"
  | "sled"
  | "bandit"
  | "rock"
  | "crossing"
  | "ice"
  | "leap";
// Route coordinates are ticks at cruising speed. A faster train reaches the same
// rail sooner, while falling rocks and cross traffic run on real time.
const stops: [number, Obstacle][] = [
  [550, "pine"],
  [780, "gap"],
  [995, "icicle"],
  [1220, "goat"],
  [1460, "barricade"],
  [1680, "crossing"],
  [1910, "rock"],
  [2110, "eagle"],
  [2310, "bandit"],
  [2510, "boarder"],
  [2710, "drift"],
  [2910, "gap"],
  [3110, "sled"],
  [3340, "bridge"],
  [3520, "ice"],
  [3690, "crossing"],
  [3880, "icicle"],
  [4060, "rock"],
  [4230, "goat"],
  [4400, "bridge"],
  [4620, "bandit"],
  [4980, "drift"],
  [5150, "barricade"],
  [5300, "eagle"],
  [5450, "boarder"],
  [5600, "gap"],
  [5750, "sled"],
  [5900, "icicle"],
  [6050, "drift"],
  [6210, "bridge"],
  [6410, "leap"],
];
export function createTrain() {
  return {
    cars: carNames.map((_, i) => ({ hp: 3, flash: 0, offset: 80 * (i + 1), lost: 0, height: 0 })),
    route: 0,
    stationTick: 0,
    distance: 0,
    speed: 0,
    cab: 0.375,
    height: 0,
    vy: 0,
    jump: 0,
    boost: false,
    duck: false,
    sparks: 0,
    trail: [] as { d: number; y: number }[],
    hazards: stops.map(([at, kind]) => ({ at, kind, age: 0, cleared: false, broken: false, brokenAt: 0 })),
    steam: 100,
    whistle: 0,
    charge: 0,
    shock: 0,
    hook: 0,
    ice: 0,
    pressure: 0,
    slide: false,
    takeoff: null as Point | null,
    detached: false,
    targets: [] as Target[],
    phase: 0,
    phaseAge: 0,
    phaseMax: 0,
    aim: null as number | null,
    finish: 0,
    bonus: 0,
    burst: null as (Point & { age: number }) | null,
  };
}
export type Train = ReturnType<typeof createTrain>;
export type Hazard = Train["hazards"][number];
export const gapWidth = (kind: Obstacle) =>
  kind === "leap" ? 166 : kind === "bridge" ? 92 : kind === "gap" ? 60 : 0;
export const railDistance = (t: Train, h: Hazard) => (h.at - t.route) * 3;
export const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
export const mix = (a: number, b: number, t: number) => a + (b - a) * clamp(t);
export const scale = () => Math.min(W / 830, H / 505, 2.2);
export const platformY = () => H * (W < H ? 0.74 : 0.805) - scale() * 36;
export function track(t: Train, x: number) {
  const z = t.distance + x / scale();
  return (
    H * (W < H ? 0.74 : 0.805) +
    scale() * clamp(t.distance / 700) * (Math.sin(z / 225) * 15 + Math.sin(z / 480) * 17)
  );
}
export function carriage(t: Train, i: number) {
  const car = t.cars[i],
    x = t.cab * W - car.offset * scale();
  return { x, y: track(t, x) - (40 + car.height) * scale() };
}
// The upper track rises and falls independently. Both the bridge and
// the Phantom's wheel rims use this height throughout the encounter.
export function upperRail(t: Train) {
  return Math.max(105 + 155 * scale(), H * 0.47 + 14 * scale() * Math.sin(t.distance / 340));
}

export function phantom(t: Train) {
  const s = scale(), side = W * 0.76;
  const x = t.phase === 3
    ? mix(side, W * t.cab + 110 * s, t.phaseAge / 900)
    : mix(W + 150 * s, side, t.phase === 1 ? t.phaseAge / 85 : 1);
  return { x, y: upperRail(t) - 64 * s };
}
export const PHANTOM_CYCLE = 140;
export const phantomCharging = (t: Train) => t.aim !== null && t.phaseAge % PHANTOM_CYCLE < 90;
const wheelFan = [-0.19, 0, 0.19];
const coreFan = [-0.36, -0.18, 0, 0.18, 0.36];
export const phantomFan = (t: Train) => t.phase === 3 ? coreFan : wheelFan;
export const bossPart = (u: Target) => u.kind === "wheel" || u.kind === "core" || u.kind === "furnace";
export function exposed(t: Train, u: Target) {
  return u.x > 0 && u.x < W && (u.kind !== "furnace" || t.phaseAge % 180 >= 65);
}
export function notice(sim: Sim, text: string, at: Point) {
  sim.chainNotices.push({ x: at.x, y: at.y, life: 65, text });
}
