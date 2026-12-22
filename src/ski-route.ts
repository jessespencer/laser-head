import { CANVAS_W as W, CANVAS_H as H } from "./types";

export const SECTION = 1350,
  PURSUIT = SECTION * 4,
  SIGHT = 265;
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
    forkEnd: 0,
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

// Positive z is downhill. The skier stays in the upper part of the screen
// while the snow travels upward. Every lane is parallel at every distance.
export function project(_s: Ski, lane: number, z: number) {
  const half = Math.min(W * 0.4, H * 0.72);
  const start = Math.max(188, H * 0.3);
  return { x: W / 2 + lane * half, y: start + ((H - start) * z) / 230, half };
}
