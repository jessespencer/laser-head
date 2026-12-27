import { CANVAS_H as H, CANVAS_W as W } from "./types";
import type { Flight, Wing } from "./formations";
import type { Sim, SimInput } from "./sim";

export const DEPART = 240,
  HILLS = 1800,
  CLIMB = 3300,
  SLIDE = 4800,
  TUNNEL = 8200;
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
export type Target = Point & {
  kind: Enemy; age: number; hp: number; max: number; hit: number; lane: number;
  flight?: Flight; wing?: Wing; charge?: number;
};
export type Obstacle =
  | "pine" | "cart" | "drift" | "waterfall" | "snowball"
  | "gap" | "bridge" | "leap" | "icicle" | "lift" | "ice"
  | "sentry" | "barricade";

export const fullThrottle = [70, 85, 100, 140] as const;
export const smashable = (k: Obstacle) =>
  k === "pine" || k === "cart" || k === "waterfall" || k === "drift";
export const duckUnder = (k: Obstacle) => k === "icicle" || k === "lift";
export const rollOver = (k: Obstacle) => k === "gap" || k === "bridge";
export const railTarget = (k: Obstacle) => k === "sentry" || k === "barricade";
export const WEAPON_RANGE = 480;
export const smashSpeed = (k: Obstacle) => k === "waterfall" ? 6 : 4;
export const downhill = SLIDE - 350;
export const slides = [SLIDE, SLIDE + 680, SLIDE + 1810, TUNNEL - 420];
export const swellSpan = 210;
export const slideSurging = (t: Train) => t.wave > 0 && t.route < slides[t.wave] + swellSpan;
// These are stretches of the regular track. Only Moffat starts a flight.
export const shortTunnels = [
  { entrance: 1510, exit: 1860 },
  { entrance: 3500, exit: 3890 },
];
// Route coordinates are ticks at cruising speed.
const stops: [number, Obstacle][] = [
  [550, "pine"],
  [780, "gap"],
  [995, "icicle"],
  [1220, "cart"],
  [1460, "waterfall"],
  [1660, "sentry"],
  [1910, "snowball"],
  [2140, "gap"],
  [2220, "lift"],
  [2510, "drift"],
  [2650, "barricade"],
  [2810, "bridge"],
  [2890, "icicle"],
  [3110, "pine"],
  [3400, "ice"],
  [3700, "icicle"],
  [3910, "pine"],
  [4060, "leap"],
  [4280, "cart"],
  [4470, "sentry"],
  [4660, "drift"],
  [5040, "pine"],
  [5380, "lift"],
  [5620, "barricade"],
  [5820, "bridge"],
  [5900, "icicle"],
  [6030, "pine"], // Recover a gear after a bad landing before the canyon.
  [6170, "leap"],
  [6380, "waterfall"],
  [6660, "gap"],
  [6740, "icicle"],
  [6880, "sentry"],
  [7100, "cart"],
  [7420, "bridge"],
  [7500, "lift"],
  [7720, "drift"],
  [TUNNEL - 160, "leap"],
];
export function createTrain() {
  const hazards = stops.map(([at, kind]) => ({ at, kind, age: 0, cleared: false, broken: false, brokenAt: 0 }));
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
    jumpSpeed: 0,
    boost: false,
    duck: false,
    sparks: 0,
    cannon: 0,
    rounds: [] as { d: number; height: number }[],
    trail: [] as { d: number; y: number }[],
    hazards,
    fall: null as (typeof hazards)[number] | null,
    steam: 100,
    whistle: 0,
    charge: 0,
    shock: 0,
    gear: 0,
    overdrive: 0,
    surge: 0,
    ice: 0,
    pressure: 0,
    slide: false,
    wave: 0,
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
  kind === "leap" ? 360 : kind === "bridge" ? 156 : kind === "gap" ? 60 : 0;
// Give the pilot 18 ticks to react before reaching the near lip.
export const jumpCue = (speed: number) => gapWidth("leap") / 2 + 18 * speed;
export const railDistance = (t: Train, h: Hazard) => (h.at - t.route) * 3;
export const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
export const mix = (a: number, b: number, t: number) => a + (b - a) * clamp(t);
export const scale = (t?: Train) => Math.min(W / 830, H / 505, 2.2) * (1 - (t?.overdrive ?? 0) * 0.14);
export const platformY = () => H * (W < H ? 0.74 : 0.805) - scale() * 36;
export function track(t: Train, x: number) {
  const s = scale(t);
  const z = t.distance + x / s;
  const base = H * (W < H ? 0.74 : 0.805);
  const wobble = clamp(t.distance / 700) * (Math.sin(z / 225) * 15 + Math.sin(z / 480) * 17);
  if (t.route >= TUNNEL) return base + s * wobble;

  // Keep the long grades anchored to the same rail as the obstacles. Leave
  // headroom below the dips, easing back to the old profile at Moffat.
  const offset = (x - W * t.cab) / s;
  const along = t.route * 3 + offset;
  const hills = clamp((t.route - DEPART) / 370) * clamp((TUNNEL - t.route) / 300);
  const roll = 32 * Math.sin(along / 305) + 15 * Math.sin(along / 157) - 21;
  const descent = clamp((t.route - downhill) / 130) * clamp((SLIDE + 340 - t.route) / 180);
  return base + s * (wobble + hills * roll + descent * clamp(offset * 0.13, -55, 38));
}
export function carriage(t: Train, i: number) {
  const car = t.cars[i],
    x = t.cab * W - car.offset * scale(t);
  return { x, y: track(t, x) - (40 + car.height) * scale(t) };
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
export const PHANTOM_CYCLE = 126;
export const phantomCharging = (t: Train) => t.aim !== null && t.phaseAge % PHANTOM_CYCLE < 90;
const wheelFan = [-0.19, 0, 0.19];
const furnaceFan = [-0.42, -0.21, 0, 0.21, 0.42];
const coreFan = [-0.57, -0.38, -0.19, 0, 0.19, 0.38, 0.57];
export const phantomFan = (t: Train) => t.phase === 3 ? coreFan : t.phase === 2 ? furnaceFan : wheelFan;
export const bossPart = (u: Target) => u.kind === "wheel" || u.kind === "core" || u.kind === "furnace";
export function exposed(t: Train, u: Target) {
  return u.x > 0 && u.x < W && (u.kind !== "furnace" || t.phaseAge % 180 >= 65);
}
export function notice(sim: Sim, text: string, at: Point) {
  sim.chainNotices.push({ x: at.x, y: at.y, life: 65, text });
}
