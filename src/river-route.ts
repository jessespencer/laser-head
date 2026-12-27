import { CANVAS_W as W, CANVAS_H as H } from "./types";

export const TROUT = 1960,
  GORGE = 3350,
  RIFTMAW = 4090,
  BOSS_Z = 128,
  FINAL_FALL_Z = 166;
export const checkpoints = [0, 860, TROUT, 2730, GORGE, RIFTMAW];
export const clamp = (x: number, limit = 1) => Math.max(-limit, Math.min(limit, x));

export type Kind =
  | "gold"
  | "cooler"
  | "barrel"
  | "rock"
  | "whirlpool"
  | "log"
  | "wave"
  | "falls"
  | "fish"
  | "kayak"
  | "pirate"
  | "ski"
  | "golem"
  | "ram"
  | "riftling"
  | "turtle"
  | "plasma"
  | "surge"
  | "bridge"
  | "shadow"
  | "fork";
export type Unit = {
  kind: Kind;
  x: number;
  z: number;
  vx: number;
  speed: number;
  hp: number;
  age: number;
  hit: number;
  target: number;
  origin: number;
};
export const health = { trout: [40], riftmaw: [23, 23, 56] };
export const FIN_OFFSET = 26;
export const LOCK_TICKS = 34;
export function encounter(phase: keyof typeof health) {
  return { phase, hp: [...health[phase]], age: 0, x: 0, hit: 0, hitPart: 0, target: 0, untilShot: 68, volley: 0 };
}
export type Encounter = ReturnType<typeof encounter>;
export const eyeOpen = (b: Encounter) => b.phase === "riftmaw" && !b.hp[0] && !b.hp[1];
// Keep hit boxes on the actual sprites, including when portrait play is width-limited.
export const bossScale = (half: number) => Math.min(half / 77, H / 154);
export const raftScale = (half: number) => Math.min(half / 77, H / 184);
export const unitScale = (half: number) => Math.min(half / 83, H / 230);
export function parts(b: Encounter) {
  const { half } = riverPoint(0, 0);
  const pixel = bossScale(half) / half;
  if (b.phase === "trout") return [{ hp: b.hp[0], x: b.x, width: 18 * pixel }];
  return [
    { hp: b.hp[0], x: b.x - FIN_OFFSET * pixel, width: 11 * pixel },
    { hp: b.hp[1], x: b.x + FIN_OFFSET * pixel, width: 11 * pixel },
    { hp: eyeOpen(b) ? b.hp[2] : 0, x: b.x, width: 13 * pixel },
  ];
}
export const submerged = (b: Encounter) => b.phase === "trout" && b.age % 238 < 66;
export const scenery = new Set<Kind>([
  "shadow",
  "bridge",
  "fork",
  "falls",
  "wave",
  "gold",
  "barrel",
  "cooler",
]);
export const bank = new Set<Kind>(["golem", "ram", "riftling"]);
export function unit(kind: Kind, x: number, z: number, vx = 0, speed = 0): Unit {
  const hp = kind === "pirate" ? 5 : kind === "log" || kind === "kayak" || kind === "ski" ? 3 : 1;
  return { kind, x, z, vx, speed, age: 0, hp, hit: 0, target: x, origin: x };
}

// Distance in ticks at cruising speed. The last stretch of each reach is
// kept clear so the fight can begin without hazards left under the raft.
function course() {
  const route: { at: number; kind: Kind; x: number }[] = [];
  const add = (at: number, kind: Kind, x = 0) => route.push({ at, kind, x });
  const line = (at: number, from: number, to: number, count = 5) => {
    for (let i = 0; i < count; i++) add(at + i * 24, "gold", from + ((to - from) * i) / (count - 1));
  };
  line(95, 0, -0.5);
  add(172, "rock", 0.42);
  add(240, "riftling", 1);
  add(299, "fish", -0.56);
  line(345, -0.4, 0.55);
  add(376, "rock", -0.73);
  add(455, "kayak", 0.59);
  add(554, "wave", 0.2);
  add(590, "log", 0.2);
  add(670, "golem", -1);
  add(738, "barrel", -0.34);
  add(790, "shadow");
  add(855, "falls");
  add(983, "ram", 1);
  add(1010, "pirate", -0.52);
  add(1110, "fork");
  line(1120, -0.51, -0.74);
  line(1120, 0.51, 0.75);
  for (let i = 0; i < 6; i++) add(1135 + i * 38, "rock", Math.sin(i) * 0.06);
  add(1210, "fish", 0.6);
  add(1310, "turtle", 0.5);
  add(1390, "whirlpool", -0.4);
  line(1420, 0.7, 0.15);
  add(1460, "ski", -0.86);
  add(1540, "golem", 1);
  add(1600, "shadow");
  add(1650, "kayak", -0.4);
  add(1700, "kayak", 0.38);
  add(1780, "cooler", 0);
  add(1840, "fish", 0.62);
  add(1850, "fish", -0.62);
  add(2100, "rock", -0.58);
  line(2070, 0.33, -0.1);
  add(2200, "riftling", -1);
  add(2230, "pirate", 0.6);
  add(2310, "whirlpool", 0.15);
  add(2390, "ski", 0.85);
  add(2470, "turtle", -0.41);
  add(2490, "ram", -1);
  add(2550, "wave", -0.46);
  add(2582, "log", -0.48);
  add(2590, "rock", 0.63);
  add(2665, "barrel", 0.1);
  for (let i = 0; i < 3; i++) {
    const at = 2760 + i * 202,
      side = i === 1 ? -1 : 1;
    add(at, "falls");
    line(at + 12, -0.54 * side, 0.54 * side);
    add(at + 39, "rock", 0);
    // Leave the landing at the end of the gold trail clear of the pirate's hull.
    add(at + 109, "pirate", -side * 0.53);
    add(at + 159, "fish", side * 0.54);
  }
  add(3330, "cooler", 0);
  add(3420, "bridge");
  add(3510, "golem", -1);
  add(3540, "kayak", 0.65);
  add(3660, "whirlpool", -0.21);
  add(3730, "ski", -0.9);
  add(3800, "ram", 1);
  add(3810, "pirate", -0.68);
  line(3850, 0.53, 0.04);
  add(4000, "cooler", 0);
  return route.sort((a, b) => a.at - b.at);
}
export const route = course();

export function createRiver(distance = 0) {
  return {
    distance,
    scroll: distance,
    frame: 0,
    x: 0,
    vx: 0,
    speed: 1,
    air: 0,
    airtime: 1,
    splash: 0,
    gold: 0,
    falls: 0,
    bomb: 0,
    expert: false,
    finish: 0,
    notice: 0,
    message: "",
    units: [] as Unit[],
    shots: [] as { x: number; z: number; vx: number }[],
    next: route.filter((event) => event.at < distance).length,
    boss: distance === TROUT ? encounter("trout") : distance === RIFTMAW ? encounter("riftmaw") : null,
  };
}
export type River = ReturnType<typeof createRiver>;
export const lift = (r: River) => Math.sin((Math.PI * r.air) / r.airtime);
export const current = (at: number) => Math.sin(at / 95) * (at < 850 ? 0.0018 : 0.0055);

// Keep laser lanes straight. The channel bends beyond the playable edges.
export function riverPoint(x: number, z: number) {
  const half = Math.min(W * 0.371, H * 0.62);
  const top = Math.max(184, H * 0.3);
  return { x: W / 2 + x * half, y: top + (z * (H - top)) / 214, half };
}
