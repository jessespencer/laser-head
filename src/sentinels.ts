import { playSound } from "./audio";
import { spawnBombExplosion, spawnBlastRing, triggerShake } from "./effects";
import { clearEnemyShots, spawnEnemyShot } from "./enemy-shots";
import { rememberPosition } from "./motion";
import { CANVAS_W as W, CANVAS_H as H } from "./types";

type Point = { x: number; y: number };
export type Sentinel = Point & {
  kind: "crimson" | "azure";
  hp: number;
  maxHp: number;
  half: number;
  flash: number;
  aim: number;
  charging: boolean;
  fan: number[];
};
export type Sentinels = {
  bodies: Sentinel[];
  phase: 1 | 2 | 3;
  tick: number;
  age: number;
  dead: boolean;
};

export function createSentinels(): Sentinels {
  const bodies = (["crimson", "azure"] as const).map((kind, i) => ({
    kind, hp: 68, maxHp: 68, x: W + 110, y: H * (i ? 0.72 : 0.32),
    half: 0, flash: 0, aim: Math.PI, charging: false, fan: [],
  }));
  return { bodies, phase: 1, tick: 0, age: 0, dead: false };
}

const lance = [0], trident = [-0.13, 0, 0.13];
const spread = [-0.42, -0.21, 0, 0.21, 0.42];
const shards = [-0.57, -0.38, -0.19, 0, 0.19, 0.38, 0.57];

function attack(b: Sentinels, body: Sentinel, player: Point) {
  const twins = b.phase === 1;
  const core = b.phase === 3;
  const red = body.kind === "crimson";
  const elapsed = b.age - (twins ? red ? 90 : 150 : 42);
  if (elapsed < 0) return;
  // After absorption every third volley uses the fallen twin's weapon.
  const cycle = twins ? 108 : core ? 58 : 81;
  const focus = twins || Math.floor(elapsed / cycle) % 3 !== 2 ? red : !red;
  const beat = elapsed % cycle;
  if (!beat) {
    body.aim = Math.atan2(player.y - body.y, player.x - body.x);
    body.fan = focus ? twins ? lance : trident : core ? shards : spread;
  }
  body.charging = beat < 30;
  if (beat !== 30 && !(focus && (beat === 37 || beat === 44)) && !(core && beat === 40)) return;
  const speed = Math.max(6, Math.min(24, W / 80)) * (focus ? 1 : 0.66);
  for (const offset of body.fan) {
    const angle = body.aim + offset;
    spawnEnemyShot(body.x, body.y, Math.cos(angle), Math.sin(angle), speed);
  }
}

export function stepSentinels(b: Sentinels, player: Point) {
  if (b.dead) return;
  b.tick++;
  b.age++;
  const field = H - 106;
  const center = 106 + field * 0.5;
  const twins = b.phase === 1;
  const radius = Math.min(51, W * 0.071, field * 0.085);
  for (const body of b.bodies) {
    if (!body.hp) continue;
    rememberPosition(body);
    if (body.flash) body.flash--;
    const side = body.kind === "crimson" ? -1 : 1;
    if (twins) {
      // Travel around opposite sides of an ellipse when swapping lanes.
      const turn = Math.max(0, b.age - 190) / 310;
      const angle = Math.PI * (Math.floor(turn) + Math.min(1, (turn % 1) * 2.8));
      const lane = side * Math.cos(angle) * 0.225;
      const hover = 0.06 * Math.sin(b.age * 0.021 + side);
      body.half = radius;
      body.x += (W * (0.78 + side * Math.sin(angle) * 0.107) - body.x) * 0.09;
      body.y += (center + field * (lane + hover) - body.y) * 0.09;
    } else {
      // Lasers travel at a fixed speed. Limit how far the core can move
      // during the extra flight time on a wide monitor.
      const pace = Math.min(1, 1280 * 720 / (W * H));
      const arc = Math.sin(b.age * (b.phase === 2 ? 0.013 : 0.017) * pace);
      body.half += (radius * (b.phase === 2 ? 1.36 : 1.1) - body.half) * 0.1;
      body.x += (W * (0.77 + 0.03 * Math.sin(b.age / 47)) - body.x) * 0.08;
      body.y += (center + side * field * 0.23 * arc - body.y) * 0.08;
    }
    attack(b, body, player);
  }
}

export function hitSentinel(b: Sentinels, body: Sentinel, damage: number) {
  if (b.dead || !body.hp || damage <= 0 || b.age < (b.phase === 1 ? 24 : 42)) return false;
  body.flash = 4;
  body.hp = Math.max(0, body.hp - damage);
  if (body.hp > 0) {
    playSound("hit");
    return true;
  }
  clearEnemyShots();
  spawnBombExplosion(body.x, body.y);
  spawnBlastRing(body.x, body.y, body.half * (b.phase === 3 ? 8 : 4));
  playSound(b.phase === 3 ? "eruption" : "blast");
  triggerShake(b.phase === 3 ? 28 : 14);
  for (const other of b.bodies) other.charging = false;
  b.age = 0;
  if (b.phase === 1) {
    b.phase = 2;
    const survivor = b.bodies.find(other => other !== body)!;
    // Reward damage dealt to both twins before one falls.
    survivor.maxHp += 60;
    survivor.hp += 60;
  } else if (b.phase === 2) {
    b.phase = 3;
    body.hp = body.maxHp = 88;
  } else b.dead = true;
  return true;
}
