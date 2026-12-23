import { BOMB_CAPACITY, MAX_HEARTS, type Sim, type SimInput } from "./sim";
import { CANVAS_W as W, CANVAS_H as H, FIRE_RATE } from "./types";
import { playSound } from "./audio";
import { spawnBlastRing, spawnBombExplosion, spawnExplosion, triggerShake } from "./effects";
import {
  TROUT,
  DAM,
  BOSS_Z,
  bank,
  scenery,
  riverPoint,
  current,
  route,
  clamp,
  unit,
  encounter,
  parts,
  submerged,
  type Unit,
  type River,
  type Encounter,
  type Kind,
} from "./river-route";

type Actions = {
  damagePlayer(sim: Sim): void;
  recordKill(sim: Sim, points: number, count: number): void;
  chargeBomb(sim: Sim, amount: number): void;
};

function announce(r: River, text: string) {
  r.message = text;
  r.notice = 76;
}
function launch(r: River, duration: number) {
  r.air = r.airtime = duration;
  playSound("launch");
}

function steer(r: River, input: SimInput) {
  const { target, keys } = input;
  const pos = riverPoint(r.x, 0);
  const axis = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
  const turn = target
    ? clamp((target.x - pos.x) / (pos.half * 0.15))
    : axis("d", "arrowright") - axis("a", "arrowleft");
  const paddle = target
    ? clamp((target.y - pos.y) / Math.min(H * 0.12, 100))
    : axis("s", "arrowdown") - axis("w", "arrowup");
  r.speed += ((r.expert ? 1.37 : 1) + paddle * 0.42 - r.speed) * 0.085;
  r.vx += (turn * 0.029 - r.vx) * (r.air ? 0.11 : 0.22);
  let drift = r.boss || r.air ? 0 : current(r.scroll);
  for (const u of r.units) {
    if (u.kind === "whirlpool" && !r.air && Math.abs(u.z) < 80)
      drift += clamp((u.x - r.x) * 5) * Math.max(0, 1 - Math.abs(u.x - r.x)) * 0.021;
  }
  r.x = clamp(r.x + r.vx + drift, 0.9);
  r.scroll += r.speed;
}

function advance(r: River) {
  const end = r.distance < TROUT ? TROUT : DAM;
  r.distance += r.speed;
  // Wait for the last fish and the rescue cooler to pass, then skip only
  // empty water. The river keeps scrolling through the surfacing animation.
  const clearToTrout = end === TROUT && route[r.next]?.at >= TROUT && !r.units.some(u => u.z > 0);
  if (r.distance >= end || clearToTrout) {
    r.distance = end;
    r.boss = encounter(end === TROUT ? "trout" : "guns");
    r.units = [];
    r.shots = [];
    r.notice = 0;
    playSound("warning");
    return;
  }
  if (r.distance > 1380) r.expert = false;
  while (r.next < route.length && route[r.next].at < Math.min(end, r.distance + 239)) {
    const { kind, x, at } = route[r.next++];
    r.units.push(unit(kind, x, at - r.distance + r.speed));
  }
}

function fireAt(r: River, kind: Kind, x: number, z: number, target: number, frames: number) {
  r.units.push(unit(kind, x, z, (target - x) / frames, z / frames));
}

function attacks(r: River, b: Encounter) {
  b.age++;
  if (b.hit) b.hit--;
  const t = b.age;
  if (b.phase === "trout") {
    const cycle = t % 238;
    b.x = Math.sin(t * 0.018) * 0.57;
    if (cycle === 66) {
      playSound("land");
      triggerShake(5);
      for (const side of [-1, 1]) fireAt(r, "surge", b.x, BOSS_Z, clamp(b.x + side * 0.48, 0.85), 78);
    }
    if (cycle === 118 || cycle === 181) fireAt(r, "fish", b.x, BOSS_Z, r.x, 68);
    return;
  }
  if (b.phase === "guns" || b.phase === "mill") b.x = Math.sin(t / 78) * 0.33;
  // Lock the lane before firing. Broken guns stop shooting immediately.
  if (t % 100 === 36) {
    b.target = r.x;
    playSound("incoming");
  }
  if (t % 100 === 75) {
    if (b.phase === "guns") {
      for (const gun of parts(b)) if (gun.hp) fireAt(r, "shot", gun.x, BOSS_Z, b.target, 52);
    } else if (b.phase === "mill") {
      fireAt(r, "log", b.x, BOSS_Z, b.target, 65);
      for (const side of [-1, 1]) fireAt(r, "saw", b.x, BOSS_Z, clamp(b.target + side * 0.58, 0.89), 85);
    } else {
      fireAt(r, "dynamite", 0, BOSS_Z, b.target, 58);
    }
  }
  if (b.phase === "engine" && t % 130 === 1) {
    for (const side of [-1, 1]) fireAt(r, "surge", side * 0.73, BOSS_Z, side * 0.48, 97);
  }
}

function breakPhase(sim: Sim, b: Encounter, actions: Actions) {
  const r = sim.river;
  const pos = riverPoint(b.x, BOSS_Z);
  spawnBombExplosion(pos.x, pos.y);
  triggerShake(10);
  playSound("eruption");
  r.units = [];
  r.shots = [];
  if (b.phase === "trout") {
    actions.recordKill(sim, 3000, 1);
    r.boss = null;
    sim.state.lives = Math.min(MAX_HEARTS, sim.state.lives + 2);
    announce(r, "TROUTZILLA DOWN!");
  } else if (b.phase === "engine") {
    actions.recordKill(sim, 5000, 1);
    sim.stageCleared = true;
    sim.player.firing = false;
    r.finish = 1;
    r.units.push(unit("falls", 0, BOSS_Z));
  } else {
    r.boss = encounter(b.phase === "guns" ? "mill" : b.phase === "mill" ? "dam" : "engine");
  }
}

function moveUnit(r: River, u: Unit) {
  u.age++;
  if (u.hit) u.hit--;
  u.z -= u.speed || r.speed;
  u.x += u.vx;
  if (u.speed) return;
  if (bank.has(u.kind) || u.kind === "pirate") {
    if (u.age === 1) u.target = r.x;
    if (u.age === 56) {
      const ammo =
        u.kind === "golem" ? "fish" : u.kind === "ram" ? "rock" : u.kind === "riftling" ? "log" : "dynamite";
      fireAt(r, ammo, u.x, u.z, u.target, 67);
    }
  } else if (u.kind === "kayak") {
    if (u.z > 52) u.x += clamp(r.x - u.x, 0.009);
    u.z -= 0.42;
  } else if (u.kind === "ski") {
    u.x = u.origin * Math.cos(u.age / 39);
    if (u.age % 42 === 20 && u.z > 64) r.units.push(unit("surge", u.x, u.z, 0, 1.9));
  } else if (u.kind === "fish" && u.z < 90) {
    u.x -= Math.sign(u.origin) * 0.009;
  }
}
export function hidden(u: Unit) {
  return !u.speed && ((u.kind === "fish" && u.z > 90) || (u.kind === "turtle" && u.z > 70));
}
function width(kind: Kind) {
  if (kind === "surge" || kind === "log" || kind === "wave") return 0.23;
  if (kind === "shot" || kind === "dynamite") return 0.085;
  return 0.135;
}
function contact(sim: Sim, u: Unit, actions: Actions) {
  const r = sim.river;
  if (u.kind === "fork") {
    r.expert = r.x > 0;
    announce(r, r.expert ? "FAST CHANNEL   2X" : "SCENIC CHANNEL");
    return;
  }
  if (u.kind === "falls") {
    r.falls++;
    launch(r, 84);
    return;
  }
  if (bank.has(u.kind) || Math.abs(u.x - r.x) > width(u.kind)) return;
  switch (u.kind) {
    case "gold":
      r.gold++;
      sim.state.score += r.expert ? 500 : 250;
      actions.chargeBomb(sim, 0.55);
      if (r.gold % 6 === 0 && sim.state.lives < MAX_HEARTS) {
        sim.state.lives++;
        announce(r, "+1 HEART");
      }
      break;
    case "cooler":
      sim.state.lives = Math.min(MAX_HEARTS, sim.state.lives + 2);
      announce(r, "RESCUE COOLER");
      break;
    case "barrel":
      sim.spreadTimer = 600;
      announce(r, "SPREAD FIRE");
      break;
    case "wave":
      launch(r, 61);
      return;
    default:
      if (scenery.has(u.kind) || r.air || sim.damageImmunity) return;
      actions.damagePlayer(sim);
      sim.damageImmunity = 94;
      if (u.kind !== "rock") u.hp = 0;
      return;
  }
  playSound("pickup");
  u.hp = 0;
}

function shootable(u: Unit) {
  return (
    u.hp &&
    !bank.has(u.kind) &&
    !scenery.has(u.kind) &&
    !hidden(u) &&
    u.kind !== "rock" &&
    u.kind !== "whirlpool" &&
    u.kind !== "surge"
  );
}
function combat(sim: Sim, bomb: boolean, actions: Actions) {
  const r = sim.river,
    b = r.boss;
  function destroy(u: Unit) {
    u.hp = 0;
    const p = riverPoint(u.x, u.z);
    spawnExplosion(p.x, p.y, "#9affff");
    // Boss volleys repeat indefinitely. Only score finite encounters.
    if (!b) actions.recordKill(sim, r.expert ? 600 : 300, 1);
  }
  if (bomb && sim.bombCharge === BOMB_CAPACITY && !r.bomb) {
    sim.bombCharge = 0;
    r.bomb = 36;
    spawnBlastRing(sim.player.x, sim.player.y, W * 0.76);
    triggerShake(8);
    playSound("bomb");
    for (const u of r.units) if (u.z >= 0 && (shootable(u) || u.kind === "surge")) destroy(u);
    if (b && !submerged(b)) b.hp = b.hp.map((hp) => (hp ? Math.max(1, hp - 4) : 0));
  }
  for (let i = r.shots.length - 1; i >= 0; i--) {
    const shot = r.shots[i],
      last = shot.z;
    shot.z += 12;
    shot.x += shot.vx;
    let first: Unit | undefined;
    for (const u of r.units) {
      if (!shootable(u) || u.z < last - 4 || u.z > shot.z + 4 || Math.abs(u.x - shot.x) > width(u.kind))
        continue;
      if (!first || first.z > u.z) first = u;
    }
    if (first) {
      first.hit = 5;
      if (!--first.hp) destroy(first);
    } else if (b && last < BOSS_Z && shot.z >= BOSS_Z && !submerged(b)) {
      const part = parts(b).findIndex((p) => p.hp && Math.abs(p.x - shot.x) < p.width);
      if (part < 0) continue;
      b.hit = 5;
      playSound("hit");
      actions.chargeBomb(sim, 0.21);
      if (!--b.hp[part]) {
        if (!b.hp.some(Boolean)) return breakPhase(sim, b, actions);
        const point = riverPoint(parts(b)[part].x, BOSS_Z);
        spawnExplosion(point.x, point.y, "#ffb339");
      }
    } else if (shot.z < 226) continue;
    r.shots.splice(i, 1);
  }
}

export function stepRiver(sim: Sim, input: SimInput, bomb: boolean, actions: Actions) {
  const r = sim.river,
    state = sim.state;
  const firing = input.fireRequested || input.keys.has(" ") || !!input.target;
  input.fireRequested = false;
  r.frame++;
  if (r.splash) r.splash--;
  if (r.air && !--r.air) {
    r.splash = 24;
    playSound("land");
    triggerShake(5);
  }
  if (r.finish) {
    r.finish++;
    r.scroll += 1.6;
    const drop = r.units[0];
    drop.z -= 1.6;
    if (drop.z <= 0 && drop.z > -1.6) {
      r.falls++;
      launch(r, 78);
    }
    if (r.finish === 170) playSound("victory");
    if (r.finish >= 286) state.gameOver = true;
    return;
  }
  if (r.notice) r.notice--;
  if (r.bomb) r.bomb--;
  if (sim.shotCooldown) sim.shotCooldown--;
  if (state.comboTimer && !--state.comboTimer) {
    state.combo = 0;
    state.multiplier = 1;
  }
  steer(r, input);
  const p = riverPoint(r.x, 0);
  sim.player.x = p.x;
  sim.player.y = p.y;
  sim.player.firing = firing;
  if (r.boss) attacks(r, r.boss);
  else advance(r);
  for (const u of r.units) moveUnit(r, u);
  if (firing && !sim.shotCooldown) {
    for (const vx of sim.spreadTimer ? [-0.032, 0, 0.032] : [0]) r.shots.push({ x: r.x, z: 0, vx });
    sim.shotCooldown = FIRE_RATE;
    playSound("laser");
  }
  if (!r.bomb) actions.chargeBomb(sim, 1 / 178);
  combat(sim, bomb, actions);
  for (const u of r.units) {
    if (u.hp && u.z <= 0 && u.z > -(u.speed || r.speed) - (u.kind === "kayak" ? 0.42 : 0))
      contact(sim, u, actions);
    if (state.gameOver) break;
  }
  r.units = r.units.filter((u) => u.hp && u.z > -185);
}
