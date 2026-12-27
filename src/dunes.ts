import { playSound } from "./audio";
import { bossPhase, createBoss, type Boss } from "./boss";
import { spawnAttackTank, spawnMine, spawnWave } from "./enemies";
import { wingCount, wingPosition, type Wing } from "./formations";
import { rememberPosition, shotHits } from "./motion";
import { spawnWingShot } from "./enemy-shots";
import { CANVAS_W as W, CANVAS_H as H, PLAYER_HURT_FRACTION, type Player } from "./types";

export const WYRM_TICK = 72 * 60;
export const WYRM_ENTRY = 96;
type Kind = "weed" | "devil" | "scarab";
export type DuneUnit = {
  kind: Kind;
  x: number;
  y: number;
  age: number;
  lane: number;
  half: number;
  hp: number;
  hit: number;
  charge: number;
  wing?: Wing;
};

type Gate = { x: number; y: number; half: number; passed: boolean };
export function createDunes() {
  return { units: [] as DuneUnit[], gate: null as Gate | null, cleared: 0,
    gust: 0, warning: 0, storm: 0, drift: 0, weeds: 0, devils: 0 };
}
export type Dunes = ReturnType<typeof createDunes>;

// Each pass drops into a trough before climbing above the crest again.
// The last, longer climb opens the view of the mountain range for the boss.
export function altitude(tick: number) {
  const pass = (1 - Math.cos(tick * Math.PI / 540)) / 2;
  const rise = Math.max(0, Math.min(1, (tick - WYRM_TICK + 450) / 450));
  return pass * (1 - rise) + rise * 0.72;
}

export function duneChapter(tick: number) {
  if (tick < 1080) return "SAN LUIS VALLEY";
  if (tick < SLALOM) return "MEDANO PASS";
  if (tick < 3240) return "STAR DUNE";
  return "HIGH DUNE";
}

// Keep the scarabs out of the slalom. Shooting a safe path through a
// formation and flying through a gap in the sand are separate challenges.
const route: [number, Wing["shape"] | "weed" | "devil", number][] = [
  [120, "weed", 0.64], [215, "weed", 0.44], [330, "arrow", 0.36],
  [520, "devil", 0.62], [745, "weed", 0.43], [902, "ranks", 0.58],
  [1190, "weed", 0.77], [1310, "devil", 0.3], [1430, "pincer", 0.5],
  [1640, "weed", 0.48], [1700, "weed", 0.74], [1960, "devil", 0.62],
  [2410, "weed", 0.56], [2640, "weed", 0.36], [2860, "devil", 0.35],
  [3060, "ranks", 0.58], [3280, "devil", 0.7], [3500, "pincer", 0.47],
  [3660, "weed", 0.51], [3720, "weed", 0.76], [3800, "devil", 0.3],
  [3900, "ranks", 0.65], [4090, "arrow", 0.39],
];

// Use the Flatirons encounters themselves so mines chain, tanks track the
// pilot and the shooters drop the same weapon upgrades as in sector 01.
const flights = new Map([
  [155, 1], [650, 2], [1090, 3], [1340, 1], [1670, 5], [1880, 4],
  [3230, 5], [3590, 6], [3950, 4],
]);
function raiders(tick: number) {
  const wave = flights.get(tick);
  // Give a wave about the same screen time on phone and desktop.
  const pace = Math.max(0.78, (W + 100) / 1140);
  if (wave) spawnWave(wave, pace);
  if (tick === 765 || tick === 1560 || tick === 3330 || tick === 3940) spawnAttackTank(pace);
  if (tick === 980 || tick === 1480 || tick === 3170 || tick === 3790) spawnMine(3);
}

export const SLALOM = 2160;
const gateLanes = [0.35, 0.67, 0.31, 0.63];
export const GATE_COUNT = gateLanes.length;
const gateInterval = 240;
export const SLALOM_END = SLALOM + GATE_COUNT * gateInterval;

function stepGate(d: Dunes, tick: number, player: Player) {
  const n = Math.floor((tick - SLALOM) / gateInterval);
  if (n < 0 || n >= GATE_COUNT) return;
  const age = (tick - SLALOM) % gateInterval;
  if (age === 0) d.gate = { x: W, y: 0, half: 0, passed: false };
  const gate = d.gate;
  if (!gate) return;
  // Form on the horizon first so a pilot at the leading edge can react.
  rememberPosition(gate);
  gate.x = W - (W + 64) * Math.max(0, age - 36) / 165;
  gate.half = Math.max(100, Math.min(152, (H - 100) * 0.19));
  gate.y = 106 + (H - 160) * gateLanes[n];
  if (gate.x < -60) d.gate = null;
  if (gate.passed || age < 36) return;
  const reach = 28 + player.width * 0.35;
  if (gate.x > player.x + reach) return;
  if (gate.x < player.x - reach) {
    gate.passed = true;
    d.cleared++;
    return "clear";
  }
  if (Math.abs(player.y - gate.y) + player.height * 0.35 > gate.half) {
    d.gate = null;
    return "hit";
  }
}

function add(d: Dunes, kind: Kind, lane: number, wing?: Wing) {
  const half = kind === "devil" ? 25 : kind === "weed" ? 27 : 19;
  const hp = kind === "devil" ? 7 : 2;
  d.units.push({ kind, wing, x: W + 56, y: H * lane, lane, half, hp, age: 0, charge: 0, hit: 0 });
}

// [onset, duration, direction]. Each slalom gust blows toward the next
// opening, then eases while the player threads the gap.
const fronts: [number, number, number][] = [
  [700, 202, -1], [1180, 155, 1], [1460, 138, -1], [1780, 202, 1],
  ...gateLanes.map((lane, i): [number, number, number] =>
    [SLALOM + i * gateInterval + 28, 128, lane < 0.5 ? -1 : 1]),
  [3380, 185, -1], [3730, 160, 1], [4050, 166, -1],
];
function weather(d: Dunes, tick: number, boss: Boss | null) {
  d.gust = d.warning = d.storm = 0;
  const front = boss
    ? [170, 136, Math.floor(boss.tick / 372) % 2 ? 1 : -1]
    : fronts.find(([start, length]) => tick >= start - 72 && tick < start + length);
  if (!front) return;
  const [start, duration, direction] = front;
  const elapsed = (boss ? boss.tick % 372 : tick) - start;
  if (elapsed < -72 || elapsed >= duration) return;
  d.storm = Math.min(1, 1 + elapsed / 72, (duration - elapsed) / 34);
  if (elapsed < 0) d.warning = direction;
  else {
    // Fast leading gust, short lull, then a second shove.
    const lull = Math.max(0, 1 - Math.abs(elapsed - 82) / 19);
    d.gust = direction * Math.min(d.storm, (elapsed + 1) / 20) * (1 - 0.42 * lull);
  }
  if (elapsed === -40 || elapsed === 0 || elapsed === 82) playSound("wind", elapsed < 0 ? 0.42 : 1);
}

export function stepDunes(d: Dunes, tick: number, player: Player, boss: Boss | null, dragging: boolean) {
  weather(d, tick, boss);
  if (!boss) {
    raiders(tick);
    for (const [start, kind, lane] of route) {
      if (tick !== start) continue;
      if (kind === "weed" || kind === "devil") add(d, kind, lane);
      else for (let slot = 0; slot < wingCount(kind); slot++) add(d, "scarab", lane, { shape: kind, slot });
    }
  } else if (!bossPhase(boss) && boss.tick % 372 === 122) {
    add(d, "devil", player.y < H * 0.5 ? 0.35 : 0.65);
  }

  let dx = -Math.abs(d.gust) * 2.4, dy = d.gust * (boss ? 5.2 : 6.8);
  for (const u of d.units) {
    rememberPosition(u);
    u.age++;
    if (u.hit) u.hit--;
    if (u.wing) {
      const pos = wingPosition(u.wing, u.age, u.lane, W, H);
      u.x = pos.x;
      u.y = pos.y;
      u.charge = pos.charge;
      if (pos.fire) spawnWingShot(u.x, u.y, 6);
    } else if (u.kind === "weed") {
      u.x -= (W + 120) / 175 * (1 + 0.32 * Math.abs(d.gust));
      const bounce = Math.abs(Math.sin(u.age / 27));
      u.y = H * (u.lane + 0.15 - bounce * 0.28 + d.gust * 0.1);
    } else {
      u.x -= (W + 128) / 276;
      u.y = H * (u.lane + Math.sin(u.age / 42) * 0.1);
      const x = u.x - player.x, y = u.y - player.y;
      const distance = Math.hypot(x, y);
      const pull = Math.max(0, 1 - distance / 210) * 5 / Math.max(1, distance);
      dx += x * pull;
      dy += y * pull;
    }
    u.y = Math.max(118, Math.min(H - 48, u.y));
  }
  d.units = d.units.filter(u => u.x > -80);
  // Drag steering otherwise snaps back to a fixed screen target every tick.
  // Let a sustained gust move that target, easing back when the wind drops.
  const maxDrift = Math.min(238, H * 0.29);
  d.drift = dragging ? Math.max(-maxDrift, Math.min(maxDrift, d.drift * 0.975 + dy)) : 0;
  player.x = Math.max(player.width / 2, Math.min(W - player.width / 2, player.x + dx));
  player.y = Math.max(65 + player.height / 2, Math.min(H - player.height / 2, player.y + dy));
  if (!boss) return stepGate(d, tick, player);
}

export function duneContact(d: Dunes, player: Player) {
  const i = d.units.findIndex(u => shotHits(player, u, u.half + player.width * PLAYER_HURT_FRACTION,
    u.half + player.height * PLAYER_HURT_FRACTION));
  if (i < 0) return false;
  d.units.splice(i, 1);
  return true;
}

export function createWyrm(w: number, h: number) {
  const b = createBoss(w, h);
  b.variant = "wyrm";
  b.x = w * 0.79;
  b.y = h + 240;
  for (const p of b.parts) p.hp = p.maxHp = p.kind === "core" ? 114 : 38;
  return b;
}

export function wyrmFan(core: boolean) {
  return core ? [-0.44, -0.22, 0, 0.22, 0.44] : [-0.13, 0, 0.13];
}

// The two fangs alternately light up. Once they break the head lunges
// farther forward and the eye takes over, with a fresh tell on exposure.
export function stepWyrm(b: Boss, player: Player, w: number, h: number) {
  const shots: { x: number; y: number; dx: number; dy: number }[] = [];
  if (b.dead) {
    b.deathTicks++;
    return shots;
  }
  b.tick++;
  const t = Math.max(0, b.tick - WYRM_ENTRY);
  const locked = bossPhase(b) > 0;
  if (!locked) b.coreStart ??= b.tick;
  const rise = Math.max(0, 1 - b.tick / WYRM_ENTRY) ** 2;
  const lunge = locked ? 0 : Math.min(1, (b.tick - b.coreStart!) / 60);
  b.scale = Math.min(1.15, (h - 110) / 480, w / 820);
  b.x = w * (0.77 + Math.sin(t / 65) * 0.045 - lunge * (0.08 + 0.1 * Math.sin(t / 42)));
  // Cap travel in long portrait corridors to keep a fang within reach
  // during the fixed flight time of an eye laser.
  const travel = Math.min(126 * b.scale, (h - 70) * 0.19);
  b.y = 70 + (h - 70) * 0.5 + Math.sin(t / 62) * travel + rise * h;
  b.parts.forEach((p, i) => {
    const core = i === 0;
    p.half = (core ? 37 : 25) * b.scale;
    p.x = b.x - (core ? 0 : 54 + Math.sin(t / 24) * 14) * b.scale;
    p.y = b.y + (i === 1 ? -1 : core ? 0 : 1) * (90 + Math.cos(t / 24) * 13) * b.scale;
    p.charging = false;
    if (!p.hp || b.tick < WYRM_ENTRY || (locked && core)) return;
    const beat = core ? (b.tick - b.coreStart!) % 86 : (t + (i === 1 ? 0 : 64)) % 128;
    if (beat === 0) {
      const theta = Math.atan2(player.y - p.y, player.x - p.x);
      p.aimX = Math.cos(theta);
      p.aimY = Math.sin(theta);
    }
    p.charging = beat < 36;
    if (beat === 36 || (core && beat === 43)) {
      for (const a of wyrmFan(core))
        shots.push({ x: p.x, y: p.y, dx: p.aimX * Math.cos(a) - p.aimY * Math.sin(a),
          dy: p.aimX * Math.sin(a) + p.aimY * Math.cos(a) });
    }
  });
  return shots;
}
