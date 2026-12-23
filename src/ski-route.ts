import { CANVAS_W as W, CANVAS_H as H } from "./types";

export const SECTION = 1350,
  PURSUIT = SECTION * 4,
  SIGHT = 265;
export const forks = [1150, 3120], FORK_LENGTH = 860;
// Trail distance per 60 Hz tick. A full brake still gives the same slow approach.
export const CRUISE = 1.55, TUCK = 2.3, BRAKE = 0.55, EXPERT_BOOST = 1.28;
export const BOSS_HEALTH = 108,
  YETI_Z = 151;
export const trails = ["GREEN RUN", "BLUE CRUISER", "BLACK DIAMOND", "TERRAIN PARK", "YETI RUN"];
export type SkiKind =
  | "skier"
  | "turret"
  | "bolt"
  | "snowboarder"
  | "snowman"
  | "patrol"
  | "goblin"
  | "snowcat"
  | "goat"
  | "snowball"
  | "dynamite"
  | "wall"
  | "wave";
export type SkiUnit = {
  kind: SkiKind;
  x: number;
  z: number;
  hp: number;
  age: number;
  hit: number;
  dir: number;
  origin: number;
  target?: number;
};
export type YetiAttack = "run" | "throw" | "stomp" | "rage" | "crash";
export type Gate = {
  kind: "tree" | "mogul" | "ramp" | "fork" | "star" | "kicker";
  x: number;
  at: number;
  width: number;
};
type Shot = { x: number; z: number; lift: number };

export function createSki() {
  return {
    frame: 0,
    distance: 0,
    speed: CRUISE,
    x: 0,
    vx: 0,
    stage: 0,
    hard: false,
    nextSpawn: 0,
    tracks: [] as { x: number; at: number; air: boolean }[],
    passed: [] as Gate[],
    units: [] as SkiUnit[],
    shots: [] as Shot[],
    gates: [] as Gate[],
    air: 0,
    airTime: 0,
    lift: 0,
    spin: 0,
    tricks: 0,
    stars: 0,
    landing: 0,
    stumble: 0,
    bomb: 0,
    bossFrame: 0,
    bossHp: BOSS_HEALTH,
    bossX: 0,
    attack: "run" as YetiAttack,
    bossHit: 0,
    finish: 0,
    message: "",
    notice: 0,
  };
}
export type Ski = ReturnType<typeof createSki>;
export const bound = (x: number, min = -1, max = 1) => Math.max(min, Math.min(max, x));

// Horizontal coordinates are fixed on the mountain. The open slope widens
// around a wooded island at each fork and narrows into the Yeti arena.
export function slopeAt(at: number) {
  const open = bound((PURSUIT - at) / 300, 0, 1);
  const width = 1 + open * (0.55 + 0.15 * Math.sin(at / 118));
  const fork = forks.find(start => at > start && at < start + FORK_LENGTH);
  if (!fork) return { inner: 0, outer: width };
  const d = at - fork;
  const t = Math.min(1, d / 235, (FORK_LENGTH - d) / 260);
  const split = t * t * (3 - 2 * t);
  const inner = split * (1.32 + 0.28 * Math.sin(d / 79));
  return { inner, outer: inner + width + split * 0.75 };
}

// Map a line relative to the middle of a trail into mountain coordinates.
export function trailCenter(at: number, expert: boolean) {
  const { inner, outer } = slopeAt(at);
  return inner ? (expert ? 1 : -1) * (inner + outer) / 2 : 0;
}

export function onTrail(s: Ski, gate: Gate) {
  return !slopeAt(gate.at).inner || (gate.x > 0) === s.hard;
}

// Follow long traverses while keeping some of the skier's movement on
// screen. Everything, including old tracks and fired shots, pans together.
export function project(s: Ski, lane: number, z: number) {
  const open = bound((PURSUIT - s.distance) / 300, 0, 1);
  const half = Math.min(W * (0.4 - 0.12 * open), H * (0.72 - 0.22 * open));
  const { inner, outer } = slopeAt(s.distance);
  const center = Math.sign(s.x) * (inner + outer) / 2 * Math.min(1, inner);
  const camera = open * (0.56 * s.x + 0.44 * center);
  const start = Math.max(188, H * 0.3);
  return { x: W / 2 + (lane - camera) * half, y: start + ((H - start) * z) / 230, half };
}
