import { playSound } from "./audio";
import { spawnBlastRing, spawnExplosion, spawnSparks, triggerShake } from "./effects";
import { getLasers, getUltraLasers } from "./laser";
import { easeBetween, shotHits } from "./motion";
import { CANVAS_W as W, CANVAS_H as H, PLAYER_HURT_FRACTION, type Player } from "./types";

export type HorsePose = {
  x: number; ground: number; scale: number; tick: number;
  phase: 1 | 2 | 3; run: number; stomp: number; charge: number;
  hit: number; sleeping: boolean; armor: number;
};
type Point = { x: number; y: number };
type Beam = { angle: number; warning: number; life: number; sweep: number };
export const MUSTANG_HP = 360;
export const CHARGE_HP = 234;
export const DUEL_HP = 108;
export const EJECT = 48;
export const DUEL = 144;
export const BEAM_RADIUS = 11;
const chargeStart = 125;
export const runway = () => Math.round(H * 0.86);

export function horseEye(p: HorsePose) {
  return { x: p.x - (100 + 80 * p.run) * p.scale, y: p.ground - (340 - 150 * p.run) * p.scale };
}

export function createBlucifer(phase: HorsePose["phase"] = 1, previous?: HorsePose) {
  const pose: HorsePose = {
    x: 0, ground: runway(), scale: 1, tick: 0, phase, run: 0, stomp: 0, charge: 0,
    hit: 0, sleeping: false, armor: phase === 1 ? 2 : 0,
  };
  return {
    pose, age: 0, hp: phase === 1 ? MUSTANG_HP : phase === 2 ? CHARGE_HP : DUEL_HP,
    entry: previous && { x: previous.x, run: previous.run },
    stun: 0, motion: 0, beams: [] as Beam[], waves: [] as Point[], wreck: { x: 0, y: 0 },
  };
}
export type Mustang = ReturnType<typeof createBlucifer>;
const clamp = (t: number) => Math.min(1, Math.max(0, t));
export const ejecting = (b: Mustang) => b.pose.phase === 3 && b.age < DUEL;

// All distances are relative to the rear hooves. The eye, armour and beam
// roots use the same moving anchors as the sprite on every screen size.
export function hoof(b: Mustang) {
  return horseHoof(b.pose, b.pose.armor === 2);
}

export function horseHoof(p: HorsePose, front: boolean) {
  const { x, ground, scale, run } = p;
  return {
    x: x - scale * (front ? 128 + run * 65 : 76 + run * 47),
    y: ground - scale * (front ? 170 : 131) * (1 - run),
  };
}

export function updatePose(b: Mustang) {
  const { pose: p, age } = b;
  const s = p.scale = Math.min(H / 680, W / 500, 1.8);
  p.x = W - Math.min(W * 0.22, 185 * s + W * 0.08);
  p.ground = runway();
  p.run = p.stomp = 0;
  if (p.phase === 1) {
    const slam = age % 260 - 199;
    p.stomp = p.run = clamp(1 + Math.min(slam / 22, (12 - slam) / 31));
    p.x += (1 - clamp(age / 72)) ** 2 * (W - p.x + 210 * s);
  } else if (p.phase === 2) {
    // Gather, gallop through the pilot's lane, then circle back from the right.
    const t = age % 340;
    p.run = clamp(Math.min((t - chargeStart) / 47, (315 - t) / 55));
    const travel = W + 210 * s;
    if (t >= 170 && t < 254) p.x -= travel * (t - 170) / 84;
    if (t >= 254) p.x += (1 - clamp((t - 254) / 72)) * (W - p.x + 230 * s);
  } else if (age >= DUEL) {
    p.run = 0.45 * (1 - Math.cos(b.motion / 26));
  }
  // A final hit can land mid-stomp or mid-gallop. Rear up from that pose
  // before the first attack in the next phase.
  const settle = p.phase === 2 ? 16 : 32;
  if (b.entry && age < settle) {
    const weight = 1 - easeBetween(age, 0, settle);
    p.x += (b.entry.x - p.x) * weight;
    p.run = b.entry.run * weight;
  }
}

function fire(b: Mustang, angle: number, warning: number, life = 16, sweep = 0) {
  b.beams.push({ angle, warning, life, sweep });
  playSound("incoming");
}

export function stepBlucifer(b: Mustang, p: Player) {
  const pose = b.pose;
  if (pose.hit) pose.hit--;
  if (b.stun) b.stun--;
  b.age++;
  pose.tick++;
  // Settle on a lane before marking a shot. A warning stays put until the
  // pulse fires, even while the mane and legs continue to animate.
  if (pose.phase === 3 && b.age > DUEL && !b.beams.length) b.motion++;
  updatePose(b);
  const eye = horseEye(pose);
  const aimed = Math.atan2(p.y - eye.y, p.x - eye.x);
  const { age, beams } = b;
  if (pose.phase === 1) {
    const t = age % 260;
    if (t === 74) fire(b, Math.PI, 38, 22);
    if (t === 127) fire(b, aimed, 34);
    if (t === 199) {
      const at = hoof(b);
      b.waves.push(at);
      spawnBlastRing(at.x, at.y, 120);
      triggerShake(12);
      playSound("rumble");
    }
  } else if (pose.phase === 2 && !b.stun) {
    const t = age % 340;
    if (t === 18) fire(b, aimed - 0.24, 32, 43, 0.012);
    if (t === 99) fire(b, aimed, 29);
    if (t === 144) playSound("neigh");
  } else if (pose.phase === 3) {
    if (age <= EJECT) {
      // Keep the scripted warning on the jet's impact point as the eye rises.
      const angle = Math.atan2(b.wreck.y - eye.y, b.wreck.x - eye.x);
      if (age === 1) fire(b, angle, EJECT, 12);
      else if (beams[0]) beams[0].angle = angle;
    }
    if (age >= DUEL) {
      const t = (age - DUEL) % 224;
      if (t === 30 || t === 92) fire(b, aimed, 27, 17, t === 30 ? 0.003 : -0.003);
      if (t === 147) {
        // A narrow fork: leave both lines before the two pulses land.
        fire(b, aimed - 0.085, 36, 23);
        fire(b, aimed + 0.085, 36, 23);
      }
    }
  }
  pose.charge = 0;
  for (const beam of beams) {
    if (beam.warning) {
      pose.charge = Math.max(pose.charge, clamp(1 - beam.warning / 45));
      if (!--beam.warning) playSound("beam");
    } else {
      beam.life--;
      beam.angle += beam.sweep;
    }
  }
  b.beams = beams.filter(v => v.life > 0);
  for (const wave of b.waves) {
    wave.x -= Math.max(7, W / 110);
    wave.y = Math.max(H * 0.54, wave.y - H / 105);
  }
  b.waves = b.waves.filter(wave => wave.x > -40);
}

export function horseHits(b: Mustang, p: Player) {
  const half = p.width * PLAYER_HURT_FRACTION;
  const eye = horseEye(b.pose);
  for (const beam of b.beams) {
    if (beam.warning) continue;
    const dx = p.x - eye.x, dy = p.y - eye.y;
    const cos = Math.cos(beam.angle), sin = Math.sin(beam.angle);
    if (dx * cos + dy * sin >= -half && Math.abs(dx * sin - dy * cos) <= half + BEAM_RADIUS) return true;
  }
  if (b.waves.some(w => Math.abs(w.x - p.x) < half + 12 && p.y + half > w.y)) return true;
  const { run, phase, x, scale } = b.pose;
  // A stomp carried over from phase one isn't a charge.
  return phase === 2 && b.age >= chargeStart && !b.stun && run > 0.85 && p.x > eye.x - half &&
    p.x < x + 54 * scale && p.y + half > eye.y - 25 * scale;
}

// Carry damage from both weapons into the same armor and phase thresholds.
// Clamp even a combined hit so it can't skip the charge or the ejection.
function damageMustang(b: Mustang, damage: number) {
  const phase = b.pose.phase;
  const floor = phase === 1 ? CHARGE_HP : phase === 2 ? DUEL_HP : 0;
  b.hp = Math.max(floor, b.hp - damage);
  if (phase === 1 && b.hp <= (MUSTANG_HP + CHARGE_HP) / 2) b.pose.armor = 1;
}

export function hitMissile(b: Mustang, at: { x: number; y: number }) {
  damageMustang(b, 9);
  if (b.pose.phase === 2) {
    b.stun = 18;
    b.beams.length = 0;
  }
  b.pose.hit = 6;
  spawnBlastRing(at.x, at.y, 82);
  spawnExplosion(at.x, at.y, "#7cf7ff");
}

// Anchor the broad targets to the moving joints of the pixel sprite. Leave
// clear air beneath the horse and between the legs when it gallops.
export function horseJoints(p: HorsePose) {
  const { x, ground, run, scale } = p;
  return {
    shoulder: { x: x - (60 + 52 * run) * scale, y: ground - (220 - 92 * run) * scale },
    hip: { x: x + 20 * scale, y: ground - (136 - 8 * run) * scale },
  };
}

export function hitMustangLasers(b: Mustang) {
  const pose = b.pose;
  const duel = pose.phase === 3;
  const eye = horseEye(pose);
  const s = pose.scale;
  const size = Math.max(29, 31 * s);
  const { shoulder, hip } = horseJoints(pose);
  const neck = { x: (eye.x + shoulder.x) / 2 + 16 * s, y: (eye.y + shoulder.y) / 2 };
  const ribs = { x: (shoulder.x + hip.x) / 2, y: (shoulder.y + hip.y) / 2 };
  const before = b.hp;
  for (const shots of [getLasers(), getUltraLasers()]) {
    for (let i = shots.length - 1; i >= 0; i--) {
      const ray = shots[i];
      const critical = shotHits(ray, eye, size, size);
      const body = !duel && (
        shotHits(ray, neck, 38 * s, 46 * s) ||
        shotHits(ray, shoulder, 44 * s, 44 * s) ||
        shotHits(ray, ribs, 55 * s, 40 * s) ||
        shotHits(ray, hip, 45 * s, 43 * s)
      );
      if (!critical && !body) continue;
      shots.splice(i, 1);
      damageMustang(b, critical ? (duel || b.stun ? 1 : 0.5) : 0.25);
      // Keep the red eye and its beam warning readable under sustained fire.
      if (critical) spawnSparks(eye.x, eye.y, duel ? "#66ccff" : "#ffdc64", 5);
      else spawnSparks(ray.x, ray.y, "#93faff", 4);
    }
  }
  if (b.hp < before) {
    pose.hit = Math.max(3, pose.hit);
    playSound("hit");
  }
  return before - b.hp;
}
