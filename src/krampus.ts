import { bossPhase, createBoss, type Boss } from "./boss";

type Point = { x: number; y: number };
type Shot = Point & { dx: number; dy: number };
type Parcel = Shot & { kind: "red" | "split" | "homing" | "ice" | "present" };
type Attacks = { shots: Shot[]; bombs: Parcel[]; reindeer: boolean; chainHit: boolean };

export const MIDNIGHT_HP = 72;
export const KRAMPUS_ENTRY_TICKS = 60;

export function createKrampus(w: number, h: number): Boss {
  const b = createBoss(w, h);
  b.variant = "krampus";
  b.x = w + 64 * b.scale;
  for (const p of b.parts) p.hp = p.maxHp = p.kind === "core" ? 168 : 44;
  return b;
}

export function krampusPhase(b: Boss): 1 | 2 | 3 {
  if (bossPhase(b)) return 1;
  return b.parts[0].hp > MIDNIGHT_HP ? 2 : 3;
}

function aim(source: Point, target: Point) {
  const x = target.x - source.x, y = target.y - source.y;
  const length = Math.hypot(x, y) || 1;
  return { dx: x / length, dy: y / length };
}

// Use the same bearings for the warning dots and every shot in the burst.
const engineFan = [-0.16, 0, 0.16];
const coreFan = [-0.22, 0, 0.22];
const midnightFan = [-0.38, -0.19, 0, 0.19, 0.38];
export function krampusFan(phase: number) {
  return phase === 3 ? midnightFan : phase === 2 ? coreFan : engineFan;
}

function fireFan(attacks: Attacks, source: Boss["parts"][number], angles: number[]) {
  for (const a of angles) {
    attacks.shots.push({
      x: source.x, y: source.y,
      dx: source.aimX * Math.cos(a) - source.aimY * Math.sin(a),
      dy: source.aimX * Math.sin(a) + source.aimY * Math.cos(a),
    });
  }
}

// Independent cannons. Each engine locks its bearing, lights up for half
// a second, then fires twice along that same bearing before disengaging.
function sleigh(b: Boss, player: Point, attacks: Attacks) {
  const age = b.tick - KRAMPUS_ENTRY_TICKS;
  for (let i = 1; i <= 2; i++) {
    const p = b.parts[i];
    if (p.hp <= 0) continue;
    const t = (age + (i - 1) * 60) % 120;
    if (t === 0) {
      const { dx, dy } = aim(p, player);
      p.aimX = dx;
      p.aimY = dy;
    }
    p.charging = t < 30;
    if (t === 30 || t === 38) fireFan(attacks, p, engineFan);
  }

  // A rack ejects three presents in a row. Each has its own intercept window.
  const rack = age % 240;
  if (rack === 60 || rack === 85 || rack === 110) {
    attacks.bombs.push({
      x: b.x - 60 * b.scale, y: b.y + 45 * b.scale,
      dx: -3.1, dy: (rack - 85) / 28, kind: "present",
    });
  }
}

const windup = 54, sweep = 42;
function grip(b: Boss) {
  return { x: b.x - 68 * b.scale, y: b.y + 32 * b.scale };
}

// The tell shows both boundaries. A fixed grip and bearing mean a dodge
// during the windup actually stays safe for the entire swing.
export function chainSwing(b: Boss) {
  const arm = b.chain;
  if (!arm || b.dead) return null;
  const progress = Math.max(0, arm.age - windup) / sweep;
  const angle = arm.angle + arm.arc * (progress * 2 - 1);
  return { ...grip(b), angle, reach: arm.reach, warning: arm.age < windup };
}

function swing(b: Boss, target: Point, w: number, h: number, cycle: number) {
  if (cycle === 194) {
    const hand = grip(b);
    const x = target.x - hand.x, y = target.y - hand.y;
    b.chain = {
      angle: Math.atan2(y, x),
      arc: Math.min(0.48, 88 / Math.max(1, Math.hypot(x, y))),
      reach: Math.hypot(w, h),
      age: 0,
      hit: false,
    };
  } else if (b.chain && ++b.chain.age > windup + sweep) {
    b.chain = undefined;
  }
  const chain = chainSwing(b);
  if (!chain || chain.warning || !b.chain || b.chain.hit) return false;
  const x = target.x - chain.x, y = target.y - chain.y;
  const dx = Math.cos(chain.angle), dy = Math.sin(chain.angle);
  const travel = Math.min(chain.reach, Math.max(0, x * dx + y * dy));
  b.chain.hit = Math.hypot(x - travel * dx, y - travel * dy) <= 22;
  return b.chain.hit;
}

function freeFlight(b: Boss, player: Point, w: number, h: number, attacks: Attacks) {
  b.coreStart ??= b.tick;
  const age = b.tick - b.coreStart;
  const core = b.parts[0];
  // A brief separation beat lets the last engine explosion clear the pilot.
  const cycle = age % 330;
  attacks.chainHit = swing(b, player, w, h, cycle);
  if (cycle === 60) attacks.reindeer = true;
  const salvo = cycle % 110;
  if (salvo === 30) {
    const { dx, dy } = aim(core, player);
    core.aimX = dx;
    core.aimY = dy;
  }
  core.charging = salvo >= 30 && salvo < 60;
  if (salvo === 60) {
    fireFan(attacks, core, coreFan);
    attacks.bombs.push({
      x: core.x, y: core.y, dx: core.aimX * 3.4, dy: core.aimY * 3.4, kind: "homing",
    });
  }
}

function meltdown(b: Boss, player: Point, attacks: Attacks) {
  b.midnight ??= b.tick;
  b.chain = undefined;
  const age = b.tick - b.midnight;
  const core = b.parts[0];
  const t = age % 158;
  const round = Math.floor(age / 158);
  if (t === 24) {
    const { dx, dy } = aim(core, player);
    core.aimX = dx;
    core.aimY = dy;
  }
  core.charging = t >= 24 && t < 54;
  if (t === 54 || t === 62 || t === 70) fireFan(attacks, core, midnightFan);
  // Leave an opening between fans. Intercepting close to the reactor
  // can chain through the next parcel while it's still in the rack.
  if (t === 90 || t === 110 || t === 130) {
    const { dx, dy } = aim(core, player);
    const kind = t === 90 ? (round % 2 ? "ice" : "split") : "red";
    attacks.bombs.push({ x: b.x, y: b.y, dx: dx * 4.2, dy: dy * 4.2, kind });
  }
}

export function stepKrampus(b: Boss, player: Point, w: number, h: number): Attacks {
  const attacks: Attacks = { shots: [], bombs: [], reindeer: false, chainHit: false };
  if (b.dead) {
    b.deathTicks++;
    return attacks;
  }
  b.tick++;
  b.scale = Math.min(1.3, (h - 100) / 580, w / 920);
  const phase = krampusPhase(b);
  if (!b.chain) {
    b.x += (w * 0.78 - b.x) * 0.04;
    const hover = Math.sin(Math.max(0, b.tick - KRAMPUS_ENTRY_TICKS) * 0.012) * Math.min(220, (h - 110) * 0.2);
    b.y += ((h + 90) / 2 + hover - b.y) * 0.1;
  }
  b.parts.forEach((p, i) => {
    p.x = b.x - (i ? 136 : 0) * b.scale;
    p.y = b.y + (i === 1 ? -94 : i === 2 ? 94 : 0) * b.scale;
    p.half = (i ? 32 : 36) * b.scale;
    p.charging = false;
  });
  if (b.tick < KRAMPUS_ENTRY_TICKS) return attacks;
  if (phase === 1) sleigh(b, player, attacks);
  else if (phase === 2) freeFlight(b, player, w, h, attacks);
  else meltdown(b, player, attacks);
  return attacks;
}
