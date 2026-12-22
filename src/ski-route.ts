import { CANVAS_W as W, CANVAS_H as H } from "./types";

export const HORIZON = 0.3;
export const SECTION = 1350,
  PURSUIT = SECTION * 4,
  SIGHT = 360;
export const BOSS_HEALTH = 65,
  YETI_Z = 105;
export const trails = ["GREEN RUN", "BLUE CRUISER", "BLACK DIAMOND", "TERRAIN PARK", "YETI CHASE"];
export type SkiKind =
  | "snowboarder"
  | "snowman"
  | "patrol"
  | "goblin"
  | "snowcat"
  | "goat"
  | "snowball"
  | "dynamite"
  | "wall"
  | "log"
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
};
export type YetiAttack = "run" | "throw" | "stomp" | "rage" | "crash";
export type Gate = {
  kind: "tree" | "mogul" | "ramp" | "fork" | "star" | "kicker";
  x: number;
  at: number;
  width: number;
};
type Shot = { x: number; z: number; lift: number; reverse: boolean };

export function createSki() {
  return {
    frame: 0,
    distance: 0,
    speed: 1,
    x: 0,
    vx: 0,
    stage: 0,
    hard: false,
    forkEnd: 0,
    nextSpawn: 160,
    units: [] as SkiUnit[],
    shots: [] as Shot[],
    gates: [] as Gate[],
    air: 0,
    airTime: 0,
    lift: 0,
    spin: 0,
    tricks: 0,
    stars: 0,
    stumble: 0,
    bomb: 0,
    bossFrame: 0,
    bossHp: BOSS_HEALTH,
    bossX: 0,
    attack: "run" as YetiAttack,
    reverse: false,
    bossHit: 0,
    finish: 0,
    message: "",
    notice: 0,
  };
}
export type Ski = ReturnType<typeof createSki>;
export const bound = (x: number, min = -1, max = 1) => Math.max(min, Math.min(max, x));

// Lane and forward distance are world coordinates. Only the camera projects
// them onto the canvas, so portrait and landscape have identical collision rules.
export function project(s: Ski, lane: number, z: number) {
  const depth = bound(z, -25, SIGHT);
  const scale = (1 - depth / SIGHT) / (1 + depth / 91);
  const half = Math.min(W * 0.45, H * 0.97) * scale * (s.stage === 2 ? 0.86 : 1);
  const bend = Math.sin(s.distance / 335) * 0.095 + Math.sin(s.distance / 143) * 0.035;
  const center = W * (0.5 + bend * (1 - scale)) - s.x * half * 0.27;
  return { x: center + lane * half, y: H * (HORIZON + (0.84 - HORIZON) * scale), scale, half };
}
