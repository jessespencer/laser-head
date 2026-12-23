import { CANVAS_H as H, CANVAS_W as W, ENEMY_TYPES } from "./types";
import { flightPosition, type Flight } from "./formations";
import { spawnEnemyShot } from "./enemy-shots";
import { rememberPosition } from "./motion";
import { spawnBlastRing } from "./effects";

const stats = {
  scout: ENEMY_TYPES.scout,
  drone: ENEMY_TYPES.drone,
  hunter: ENEMY_TYPES.tank,
  mine: ENEMY_TYPES.bomb,
  owl: { hp: 2, size: 46 },
  gondola: { hp: 4, size: 52 },
  cannon: { hp: 5, size: 52 },
};

type Point = { x: number; y: number };
export type AspenUnit = Point & {
  kind: keyof typeof stats;
  hp: number;
  maxHp: number;
  half: number;
  age: number;
  hit: number;
  lane: number;
  aim: number | null;
  flight?: Flight;
  lock?: Point;
  shell?: Point & { dx: number; dy: number; fuse: number };
};

function unit(kind: AspenUnit["kind"], lane: number): AspenUnit {
  const { size, hp } = stats[kind];
  return {
    kind, hp, maxHp: hp, half: size / 2, age: 0, hit: 0,
    x: W + 70, y: H * lane, lane, aim: null,
  };
}

// Six-second phrases pair one Flatirons formation with a different obstacle.
// The cable cars give way to emplacements as the valley narrows.
const obstacles = [
  "owl", "mine", "hunter", "owl", "gondola", "gondola", "hunter", "gondola",
  "owl", "cannon", "mine", "cannon", "hunter",
] as const;
export const FINAL_WAVE = 60 + (obstacles.length - 1) * 360;
const OBSTACLE_BEAT = 125;
export const LAST_SPAWN = FINAL_WAVE + OBSTACLE_BEAT;
const lanes = [0.37, 0.53, 0.44, 0.65, 0.51];

function spawn(units: AspenUnit[], tick: number) {
  if (tick < 60 || tick > LAST_SPAWN) return;
  const wave = Math.floor((tick - 60) / 360), beat = (tick - 60) % 360;
  const pattern = (["swoop", "split", "dive"] as const)[wave % 3];
  const count = 5 + Math.floor(wave / 7);
  const lane = lanes[wave % lanes.length];
  if (beat % 12 === 0 && beat < count * 12) {
    const slot = beat / 12;
    const enemy = unit(pattern === "split" || slot % 4 === 2 ? "drone" : "scout", lane);
    const speed = Math.max(5.5, Math.min(10, W / 176)) + wave * 0.09;
    enemy.flight = { pattern, slot, count, speed, age: 0, lane };
    units.push(enemy);
  }
  const kind = obstacles[wave];
  if (beat === OBSTACLE_BEAT) {
    units.push(unit(kind, lane < 0.5 ? 0.68 : 0.34));
  }
  if (beat === 194 && (kind === "owl" || kind === "mine")) units.push(unit(kind, lane));
  if (beat === 242) units.push(unit(wave % 2 ? "owl" : "mine", lane));
  if (beat === 276 && wave >= 7) units.push(unit("scout", 1 - lane));
}

function shoot(p: Point, angle: number, speed: number) {
  spawnEnemyShot(p.x, p.y, Math.cos(angle), Math.sin(angle), speed);
}
function burst(p: Point, count: number, offset: number) {
  const speed = Math.min(7, Math.max(4, W / 180));
  for (let i = 0; i < count; i++) shoot(p, offset + i * Math.PI * 2 / count, speed);
}
export function breakAspenUnit(u: AspenUnit) {
  if (u.kind === "mine") burst(u, 6, Math.PI / 6);
}

// The lift spans the whole ski hill, including the empty stretch between cars.
export const cableY = (x: number) => 77 + (H - 175) * 0.14 + (W - x) * Math.min(0.14, H * 0.22 / W);
export const spread = [-0.27, 0, 0.27];
const bearing = (u: Point, p: Point) => Math.atan2(p.y - u.y, p.x - u.x);
function move(u: AspenUnit, player: Point) {
  const age = ++u.age;
  if (u.hit) u.hit--;
  if (u.flight) {
    u.flight.age = age;
    const p = flightPosition(u.flight, W, H - 80, u.half + 9);
    u.x = p.x;
    u.y = 70 + p.y;
    return;
  }
  const speed = Math.max(4, Math.min(10, W / 140));
  switch (u.kind) {
    case "owl": {
      u.x -= Math.max(4, W / 168);
      const progress = Math.max(0, Math.min(1, 1 - u.x / W));
      u.y = 92 + (H - 150) * (0.12 + u.lane * Math.pow(Math.sin(Math.PI * progress), 2));
      break;
    }
    case "gondola":
      u.x -= (W + 140) / 315;
      u.y = cableY(u.x) + 31;
      if (age % 81 === 43) u.aim = Math.PI / 2 + 0.27;
      if (age % 81 === 66 && u.aim !== null) {
        shoot(u, u.aim, Math.max(4, Math.min(9, H / 110)));
        u.aim = null;
      }
      break;
    case "hunter":
      u.x += age <= 68 ? (W * 0.76 - u.x) / (69 - age) : age > 234 ? -speed : 0;
      u.y = H * u.lane + 16 * Math.sin(age * 0.042);
      if (age <= 234 && age % 52 === 24) u.aim = bearing(u, player);
      if (age % 52 === 45 && u.aim !== null) {
        for (const delta of spread) shoot(u, u.aim + delta, speed);
        u.aim = null;
      }
      break;
    case "cannon": {
      u.x -= (W + 140) / 330;
      u.y = H - Math.min(92, H * 0.15);
      const beat = age % 117;
      if (beat === 55 && age < 245) u.lock = { x: player.x, y: player.y };
      if (u.lock) u.aim = bearing(u, u.lock);
      if (beat === 90 && u.lock) {
        const dx = u.lock.x - u.x, dy = u.lock.y - u.y;
        const fuse = Math.max(18, Math.min(72, Math.round(Math.hypot(dx, dy) / speed)));
        u.shell = { x: u.x, y: u.y, dx: dx / fuse, dy: dy / fuse, fuse };
        u.lock = undefined;
        u.aim = null;
      }
      const shell = u.shell;
      if (shell) {
        rememberPosition(shell);
        shell.x += shell.dx;
        shell.y += shell.dy;
        if (--shell.fuse <= 0) {
          spawnBlastRing(shell.x, shell.y, 68);
          burst(shell, 5, Math.PI);
          u.shell = undefined;
        }
      }
      break;
    }
    default:
      u.x -= (W + 140) / (u.kind === "mine" ? 245 : 136);
      u.y = H * u.lane + Math.sin(age / 21) * 25;
  }
}

export function stepAspenWaves(units: AspenUnit[], tick: number, player: Point) {
  spawn(units, tick);
  moveUnits(units, player);
}

// One formation splits over the lake. Give every screen width the same
// crossing time and leave a short gap after the last pair passes.
const lakeCount = 6, stagger = 20, crossing = 160;
export const LAKE_WAVE_TICKS = (lakeCount - 1) * stagger + crossing + 10;

export function stepLakeWave(units: AspenUnit[], age: number, player: Point) {
  const slot = age / stagger;
  if (Number.isInteger(slot) && slot < lakeCount) {
    const enemy = unit(slot === 2 || slot === 3 ? "drone" : "scout", 0.48);
    enemy.flight = { pattern: "split", slot, count: lakeCount, speed: (W + 140) / crossing, age: 0, lane: enemy.lane };
    units.push(enemy);
  }
  moveUnits(units, player);
}

function moveUnits(units: AspenUnit[], player: Point) {
  for (let i = units.length - 1; i >= 0; i--) {
    const u = units[i];
    rememberPosition(u);
    move(u, player);
    if (u.x < -70) units.splice(i, 1);
  }
}
