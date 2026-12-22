import type { Sim, SimInput } from "./sim";
import { CANVAS_W as W, CANVAS_H as H } from "./types";
import { rememberPosition, shotHits } from "./motion";
import { updatePlayer } from "./player";
import { clearLasers, clearUltraLasers, getLasers, getUltraLasers } from "./laser";
import { clearEnemyShots, enemyShotHits, spawnEnemyShot, updateEnemyShots } from "./enemy-shots";
import { clearPowerUp, tryDropPowerUp } from "./powerup";
import { spawnExplosion, spawnBombExplosion, spawnBlastRing, triggerShake } from "./effects";
import { playSound } from "./audio";
import {
  CHASE,
  TUNNEL,
  CAR_BONUS,
  phantom,
  phantomFan,
  PHANTOM_CYCLE,
  scale,
  exposed,
  bossPart,
  track,
  type Enemy,
  type Target,
  type Train,
  type Actions,
} from "./train-route";

function add(t: Train, kind: Enemy, lane: number, hp = 1, offset = 0) {
  const x = W + 36 + offset * scale(),
    y = H * lane;
  t.targets.push({ kind, lane, x, y, age: 0, hp, max: hp, hit: 0 });
}
function phase(t: Train, n: number) {
  t.phase = n;
  t.phaseAge = 0;
  t.aim = null;
  t.targets = [];
  clearEnemyShots();
  playSound("warning");
  if (n === 1) {
    add(t, "wheel", -1, 28);
    add(t, "wheel", 1, 28);
  } else if (n === 2) add(t, "furnace", 0, 62);
  else add(t, "core", 0, 88);
  t.phaseMax = t.targets.reduce((sum, part) => sum + part.max, 0);
}
function wave(t: Train) {
  const age = t.route - TUNNEL;
  if (t.route >= CHASE) {
    phase(t, 1);
    return;
  }
  if (age % 300 === 50) {
    for (let i = 0; i < 3; i++) add(t, "bat", 0.28 + i * 0.12, 1, i * 62);
  }
  if (age % 300 === 155) add(t, "drone", age % 600 < 300 ? 0.59 : 0.32, 3);
  if (age % 600 === 255) {
    add(t, "cart", 0.73, 4);
    add(t, "coal", 0.73, 1, 65);
    add(t, "coal", 0.73, 1, 130);
  }
  if (age % 600 === 365) add(t, "vent", 0.72, 3);
  if (age % 600 === 475) add(t, "turret", 0.24, 4);
}

function move(t: Train, u: Target) {
  const s = scale(),
    age = ++u.age;
  rememberPosition(u);
  if (u.hit) u.hit--;
  if (bossPart(u)) {
    const b = phantom(t);
    u.x = b.x + (u.kind === "wheel" ? u.lane * 62 - 26 : 0) * s;
    u.y = b.y + (u.kind === "wheel" ? 34 : -10) * s;
    return;
  }
  u.x -= W / (u.kind === "bat" ? 170 : u.kind === "claw" ? 128 : 235);
  switch (u.kind) {
    case "claw":
      u.y = H * (u.lane + 0.16 * Math.sin(age / 27));
      break;
    case "bat":
      u.y = H * (u.lane + 0.11 * Math.sin(age / 17));
      break;
    case "drone":
      u.y = H * (u.lane + 0.12 * Math.sin(age / 31));
      break;
    case "coal":
    case "cart":
    case "vent":
      u.y = track(t, u.x) - 22 * s;
      break;
  }
  if ((u.kind === "drone" || u.kind === "turret") && age % 75 === 52) {
    for (const dy of u.kind === "drone" ? [0] : [0, 0.24, 0.48]) spawnEnemyShot(u.x, u.y, -1, dy, W / 165);
  }
  if (u.kind === "vent" && u.age === 85) playSound("steam");
  if (u.x < -45 * s) u.hp = 0;
}
export function venting(u: Target) {
  return u.kind === "vent" && u.age >= 85 && u.age < 150;
}
function hit(sim: Sim, u: Target, damage: number, a: Actions) {
  u.hit = 5;
  u.hp = Math.max(0, u.hp - damage);
  if (u.hp) {
    playSound("hit");
    return;
  }
  const t = sim.train;
  spawnExplosion(u.x, u.y, "#ffba51");
  a.recordKill(sim, (bossPart(u) ? 1000 : 200) * (t.cars[0].hp ? 1.5 : 1), 1);
  if (!bossPart(u)) {
    a.offerHeart(sim, u);
    tryDropPowerUp(u.x, u.y, Math.max(3, sim.state.difficulty), "tank", sim.state.peakTier);
  }
  if (u.kind === "coal") {
    spawnBombExplosion(u.x, u.y);
    spawnBlastRing(u.x, u.y, 135 * scale());
    playSound("blast");
    triggerShake(6);
    for (const other of t.targets) {
      if (other.hp && !bossPart(other) && Math.hypot(u.x - other.x, u.y - other.y) < 135 * scale())
        hit(sim, other, 10, a);
    }
  }
}
function victory(sim: Sim) {
  const t = sim.train;
  t.bonus = CAR_BONUS * t.cars.filter((c) => c.hp).length;
  sim.state.score += 5000 + t.bonus;
  sim.stageCleared = true;
  sim.bomb = null;
  sim.heart = null;
  sim.spreadTimer = 0;
  sim.state.powerTier = null;
  sim.state.powerTimer = 0;
  clearLasers();
  clearUltraLasers();
  clearEnemyShots();
  clearPowerUp();
  t.finish = 1;
  t.targets = [];
  t.detached = false;
  playSound("eruption");
}

export function stepTunnel(sim: Sim, input: SimInput, a: Actions, launch: boolean) {
  const { train: t, player: p, state } = sim;
  t.route++;
  const firing = input.keys.has(" ") || !!input.target;
  updatePlayer(p, input.keys, firing, input.target);
  a.stepWeapons(sim, input, firing, launch);
  if (!t.phase) wave(t);
  if (t.phase) {
    const age = ++t.phaseAge,
      b = phantom(t);
    if (t.phase === 2 && age % 100 === 25) add(t, "claw", age % 200 < 100 ? 0.42 : 0.62, 3);
    // Show the bearing for half a second. Both volleys keep that direction.
    const beat = age % PHANTOM_CYCLE;
    if (beat === 60) t.aim = Math.atan2(p.y - b.y, p.x - b.x);
    if (t.aim !== null && (beat === 90 || beat === 98)) {
      for (const angle of phantomFan(t)) {
        const a = t.aim + angle;
        spawnEnemyShot(b.x, b.y, Math.cos(a), Math.sin(a), W / 92);
      }
      if (beat === 98) t.aim = null;
    }
  }
  updateEnemyShots();
  if (!sim.damageImmunity && enemyShotHits(p)) a.damagePlayer(sim);
  const bomb = sim.bomb;
  for (const u of t.targets) {
    if (!u.hp) continue;
    move(t, u);
    if (!u.hp || !exposed(t, u)) continue;
    const r = scale() * (u.kind === "wheel" ? 17 : bossPart(u) ? 23 : 21);
    if (
      bomb &&
      bomb.age > 0 &&
      bomb.age <= 26 &&
      !bomb.hit.has(u) &&
      Math.hypot(u.x - bomb.x, u.y - bomb.y) <= bomb.radius + r
    ) {
      bomb.hit.add(u);
      hit(sim, u, 12, a);
    }
    for (const shots of [getLasers(), getUltraLasers()]) {
      for (let i = shots.length - 1; i >= 0 && u.hp; i--) {
        if (!shotHits(shots[i], u, r, r)) continue;
        shots.splice(i, 1);
        hit(sim, u, 1, a);
      }
    }
    if (!u.hp || sim.damageImmunity) continue;
    const plume = venting(u) && p.y < u.y && p.y > u.y - 220 * scale();
    if (Math.abs(p.x - u.x) < r + p.width * 0.25 && (plume || Math.abs(p.y - u.y) < r + p.height * 0.25)) {
      a.damagePlayer(sim);
      if (!bossPart(u) && u.kind !== "vent") u.hp = 0;
    }
  }
  t.targets = t.targets.filter((u) => u.hp);
  if (!t.phase || state.gameOver) return;
  if (!t.targets.some(bossPart)) {
    if (t.phase === 3) victory(sim);
    else phase(t, t.phase + 1);
  } else if (t.phase === 3 && t.phaseAge >= 900) {
    spawnBombExplosion(p.x, p.y);
    playSound("blast");
    state.lives = 0;
    state.gameOver = true;
  }
}
