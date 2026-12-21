import type { Sim, SimInput } from "./sim";
import { CANVAS_H as H, CANVAS_W as W } from "./types";
import { rememberPosition } from "./motion";
import { updatePlayer } from "./player";
import { playSound } from "./audio";
import { spawnExplosion, spawnBlastRing, spawnBombExplosion, triggerShake } from "./effects";

export const DEPART = 240, HILLS = 1080, CLIMB = 2220, SLIDE = 3480, TUNNEL = 4740;
export const CHASE = TUNNEL + 240, ARRIVAL = 510;
export const CAR_BONUS = 2500;
export const carNames = ["PASSENGERS", "DINER", "SKIS"];
export const supplies = ["SPREAD", "STEAM", "PLOW", "RAILGUN", "REPAIR", "ESCORT"] as const;
type Supply = typeof supplies[number];
export type Enemy = "bandit" | "goat" | "eagle" | "rock" | "chunk" | "sled" | "saw" | "bat"
  | "coal" | "dynamite" | "hook" | "arm" | "disc" | "crate" | "wheel" | "furnace" | "core" | "barrier";
export type Point = { x: number; y: number };
export type Target = Point & {
  kind: Enemy; age: number; hp: number; max: number; car: number; hit: number;
  from: Point; to: Point; loot?: Supply;
};
export const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
export const mix = (a: number, b: number, t: number) => a + (b - a) * clamp(t);
export const scale = () => Math.min(W / 830, H / 505, 2.2);
export function createTrain() {
  return {
    cars: carNames.map(() => ({ hp: 3, flash: 0, offset: 0, lost: 0 })),
    distance: 0, speed: 0, cab: 0.375, lift: 0, jump: 0, cooldown: 0, tap: -60,
    vent: 0, duck: false,
    whistle: 0, toots: 0, hook: 0, pressure: 0, slideHit: 0,
    railgun: 0, plow: 0, steam: 0, escort: 0,
    targets: [] as Target[], beams: [] as (Point & { ally: boolean })[],
    supply: 0, phase: 0, phaseAge: 0, finish: 0, bonus: 0, burst: null as (Point & { age: number }) | null,
  };
}
export type Train = ReturnType<typeof createTrain>;

export const platformY = () => H * (W < H ? 0.74 : 0.805) - scale() * 36;

export function track(t: Train, x: number) {
  const z = t.distance + x / scale();
  return H * (W < H ? 0.74 : 0.805) + scale() * clamp(t.distance / 700) *
    (Math.sin(z / 225) * 15 + Math.sin(z / 480) * 17);
}
export function carriage(t: Train, i: number) {
  const x = t.cab * W - t.cars[i].offset * scale();
  return { x, y: track(t, x) - 40 * scale() };
}
export function phantom(t: Train) {
  const s = scale(), a = t.phaseAge;
  if (t.phase === 1) {
    const ram = clamp(1 - Math.abs(a % 480 - 450) / 30);
    return { x: mix(-175 * s, W * 0.24, a / 145) - ram * W * 0.08, y: H * (0.44 + ram * 0.19) };
  }
  if (t.phase === 2) return { x: mix(W * 0.24, W * 0.68, a / 150), y: H * 0.44 };
  const x = mix(W + 186 * s, W * t.cab + 182 * s, a / 900);
  return { x, y: track(t, x) - 68 * s };
}
export function exposed(t: Train, unit: Target) {
  if (unit.kind === "furnace") return t.phaseAge > 120 && t.phaseAge % 180 < 106;
  return unit.x > 0 && unit.x < W;
}
const bossPart = (u: Target) => u.kind === "wheel" || u.kind === "core" || u.kind === "furnace";
function add(t: Train, kind: Enemy, hp: number, car: number, from: Point, to: Point, loot?: Supply) {
  t.targets.push({ kind, hp, max: hp, car, age: 0, hit: 0, ...from, from, to, loot });
}
function destination(t: Train, car: number) {
  if (car >= 0 && t.cars[car].hp) return carriage(t, car);
  const x = t.cab * W;
  return { x, y: track(t, x) - 63 * scale() };
}
function notice(sim: Sim, text: string, at: Point) {
  sim.chainNotices.push({ ...at, life: 90, text });
}
const idleKeys = new Set<string>();
function drive(sim: Sim, input: SimInput) {
  const { train: t, sectorFrame: f, player: p } = sim;
  const s = scale(), keys = input.keys;
  const up = keys.has("w") || keys.has("arrowup");
  const down = keys.has("s") || keys.has("arrowdown");
  const right = keys.has("d") || keys.has("arrowright");
  const left = keys.has("a") || keys.has("arrowleft");
  const active = f >= DEPART && !sim.stageCleared;
  if (t.cooldown) t.cooldown--;
  if (input.jumpRequested && active && !t.cooldown) {
    t.jump = 144;
    t.cooldown = 360;
    playSound("launch");
  }
  input.jumpRequested = false;
  if (t.whistle) t.whistle--;
  if (f === 102 || t.finish === 288 || (input.whistleRequested && t.whistle < 35)) {
    t.whistle = 52;
    playSound("whistle");
    if (input.whistleRequested && ++t.toots === 3) {
      t.toots = 0;
      for (const u of t.targets) if (u.kind === "goat") {
        u.hp = 0;
        spawnExplosion(u.x, u.y, "#fff3d1");
        notice(sim, "SPOOKED!", u);
      }
    }
  }
  input.whistleRequested = false;
  const throttle = active && !t.jump ? input.target ? clamp((input.target.x - p.x) / 48, -1, 1)
    : Number(right) - Number(left) : 0;
  if (t.hook) t.hook--;
  const surge = f >= SLIDE && f < TUNNEL;
  const speed = (surge ? 5 : 3) + 1.65 * throttle - (t.hook ? 1.2 : 0);
  t.speed = mix(t.speed, speed * clamp((f - 125) / 145) * clamp((350 - t.finish) / 165), 0.075);
  t.distance += t.speed;
  t.cab = mix(t.cab, 0.375 + throttle * 0.081, 0.055);
  let gap = 0;
  for (const car of t.cars) {
    if (car.hp) {
      gap += 80;
      car.offset = car.offset ? mix(car.offset, gap, 0.08) : gap;
    } else {
      car.offset += t.speed + 1.4;
      car.lost++;
    }
    if (car.flash) car.flash--;
  }
  const x = W * t.cab;
  const base = track(t, x) - 64 * s;
  const lift = !active ? 0 : input.target ? clamp((base - input.target.y) / (50 * s), -0.35, 1)
    : Number(up) - Number(down) * 0.35;
  t.lift = mix(t.lift, lift, 0.19);
  const y = base - t.lift * 50 * s;
  p.width = p.height = Math.max(35, s * 48);
  const firing = active && (!!input.target || keys.has(" ") || input.fireRequested);
  updatePlayer(p, t.jump ? keys : idleKeys, firing, t.jump ? input.target : undefined);
  if (t.jump) {
    if (t.jump > 126) p.y -= 6 * s;
    p.y = clamp(p.y, 112, track(t, p.x) - p.height / 2);
    if (--t.jump < 24) {
      p.x = mix(p.x, x, 1 / (t.jump + 1));
      p.y = mix(p.y, y, 1 / (t.jump + 1));
    }
  } else {
    const boarding = clamp((f - 20) / 82);
    p.x = mix(W * 0.12, x, boarding);
    p.y = mix(H * 0.41, y, boarding * boarding) - 42 * Math.sin(Math.PI * boarding);
    if (t.finish >= 292) {
      const hop = clamp((t.finish - 292) / 78);
      p.x = mix(x, W * 0.725, hop);
      p.y = mix(y, platformY() - p.height * 0.55, hop) - H * 0.24 * Math.sin(Math.PI * hop);
    }
    if (f < 2) rememberPosition(p);
  }
  if (f > 140 && t.speed > 0.4 && Math.floor(t.distance / 96) !== Math.floor((t.distance - t.speed) / 96))
    playSound("rail");
  return firing;
}

const waves: Enemy[][] = [
  ["bandit", "eagle", "bandit", "saw", "eagle"],
  ["sled", "eagle", "goat", "bandit", "saw", "goat", "sled"],
  ["rock", "goat", "saw", "rock", "sled", "eagle", "rock", "goat"],
  ["sled", "chunk", "rock", "sled", "chunk", "rock", "sled"],
];

function schedule(sim: Sim) {
  const { train: t, sectorFrame: f } = sim;
  const zone = f < HILLS ? 0 : f < CLIMB ? 1 : f < SLIDE ? 2 : 3;
  const age = f - [DEPART, HILLS, CLIMB, SLIDE][zone];
  const interval = [136, 107, 94, 85][zone];
  if (age >= 0 && age % interval === 0 && f < TUNNEL - 220) {
    const i = age / interval;
    const kind = waves[zone][i % waves[zone].length];
    const car = i % 4 - 1;
    const rear = kind === "bandit" || kind === "eagle";
    add(t, kind, kind === "rock" ? 6 : kind === "chunk" ? 1 : 4, car,
      { x: rear ? -40 : W + 40, y: H * (kind === "eagle" ? 0.29 : 0.52) }, destination(t, car));
  }
  if (f === TUNNEL - 198) add(t, "barrier", 10, -1, { x: W, y: H * 0.7 }, destination(t, -1));
  if ([490, 1150, 1730, 2340, 2890, 3290, 3920, 4400, CHASE + 310].includes(f)) {
    add(t, "crate", 1, -1, { x: W, y: H * 0.45 }, destination(t, -1), supplies[t.supply++ % supplies.length]);
  }
  // Warn for 1.6 seconds before a ruptured pipe sweeps the cab.
  const vent = [815, 1290, 1750, 2240, 2630, 3050, 3420, 3760, 4120, 4460].indexOf(f);
  if (vent >= 0 || (t.phase > 0 && t.phaseAge % 300 === 150)) {
    t.vent = 112;
    t.duck = vent >= 0 ? [1, 2, 4, 6, 9].includes(vent) : Math.floor(t.phaseAge / 300) % 2 === 1;
    playSound("incoming");
  }
  if (f === SLIDE) { triggerShake(32); playSound("eruption"); }
  if (f >= SLIDE && f < TUNNEL) {
    t.pressure = clamp(t.pressure + (5.45 - t.speed) / 480);
    if (t.pressure >= 1) {
      t.slideHit = 1;
      t.pressure = 0.24;
    }
  }
  if (f === TUNNEL) {
    t.targets.length = 0;
    triggerShake(18);
    playSound("blast");
  }
  if (f >= TUNNEL + 85 && f < CHASE && f % 48 === 0) {
    add(t, "bat", 2, -1, { x: W * 0.8, y: 119 }, destination(t, -1));
  }
}

function phase(t: Train, n: number) {
  t.phase = n;
  t.phaseAge = 0;
  t.targets = [];
  const origin = phantom(t);
  if (n === 1) {
    for (const side of [-1, 1]) add(t, "wheel", 29, side, origin, origin);
  } else add(t, n === 2 ? "furnace" : "core", n === 2 ? 38 : 55, -1, origin, origin);
  playSound("warning");
}
function bossWave(t: Train) {
  const a = ++t.phaseAge, n = t.phase;
  const body = phantom(t);
  if (n === 1 && a % 104 === 77)
    add(t, "bat", 2, 2, body, destination(t, 2));
  if (n === 2 && a % 158 === 45) {
    const car = Math.floor(a / 158) % 3;
    add(t, "arm", 6, car, body, destination(t, car));
  }
  if (a % (n === 3 ? 145 : 112) === 60) {
    add(t, n === 2 ? "dynamite" : "coal", 2, -1, body, destination(t, -1));
  }
}

function move(t: Train, u: Target) {
  rememberPosition(u);
  if (u.hit) u.hit--;
  const a = ++u.age, s = scale(), kind = u.kind;
  const aim = destination(t, u.car);
  const point = (x: number, y: number) => { u.x = x; u.y = y; };
  const arc = (time: number, height: number) => {
    const r = clamp(a / time);
    point(mix(u.from.x, u.to.x, r), mix(u.from.y, u.to.y, r) - Math.sin(Math.PI * r) * H * height);
    return r === 1;
  };
  switch (kind) {
    case "wheel": case "furnace": case "core": {
      const b = phantom(t);
      point(b.x + (kind === "wheel" ? u.car * 70 : kind === "core" ? -60 : 8) * s,
        b.y + (kind === "wheel" ? 42 : -3) * s);
      return false;
    }
    case "crate":
      point(mix(W + 32, -42, a / 275), H * 0.44 + Math.sin(a / 24) * 16);
      if (a >= 275) u.hp = 0;
      return false;
    case "bandit": {
      if (u.loot) {
        u.x -= 2.8 * s;
        if (u.x < -32) u.hp = 0;
        return false;
      }
      const x = mix(-36, aim.x, a / 124);
      point(x, track(t, x) - 43 * s - 87 * s * Math.sin(Math.PI * clamp((a - 50) / 74)));
      if (a === 56) add(t, "dynamite", 1, u.car, { x, y: u.y }, aim);
      const crate = t.targets.find(other => other.kind === "crate" && other.hp && Math.abs(other.x - x) < 50 * s);
      if (crate) {
        u.loot = crate.loot;
        crate.hp = 0;
      }
      return a >= 124;
    }
    case "eagle":
      point(mix(-40, W + 50, a / 244), H * 0.28 + 18 * Math.sin(a / 33));
      if (a === 82 || a === 138) add(t, "dynamite", 2, u.car, { x: u.x, y: u.y }, aim);
      if (a >= 244) u.hp = 0;
      return false;
    case "sled": case "saw": {
      const x = mix(W + 45, W * 0.79, a / 50);
      point(x, kind === "sled" ? track(t, x) - 36 * s : H * 0.37 + 28 * Math.sin(a / 23));
      if (a === 55) add(t, kind === "sled" ? "hook" : "disc", 2, u.car, { x, y: u.y }, aim);
      if (a > 80) {
        const r = (a - 80) / 88;
        point(mix(x, aim.x, r), mix(u.y, aim.y, r) - Math.sin(Math.PI * r) * H * 0.24);
      }
      return a >= 168;
    }
    case "goat": case "rock": {
      const ridge = kind === "rock";
      const x = mix(W + 30, W * 0.82, a / 45);
      const y = H * (ridge ? 0.34 : 0.49);
      const r = clamp((a - 79) / 84);
      point(mix(x, aim.x, r), mix(y, aim.y, r) - (ridge ? 0 : H * 0.24 * Math.sin(r * Math.PI)));
      if (ridge && a === 60) add(t, "chunk", 3, u.car, { x, y }, aim);
      return r >= 1;
    }
    case "barrier":
      u.x = mix(W, aim.x + 63 * s, a / 159);
      u.y = track(t, u.x) - 30 * s;
      return a >= 159;
    case "bat":
      if (a < 30) return false;
      u.x = mix(u.from.x, aim.x, (a - 30) / 70) + Math.sin(a / 7) * (100 - a);
      u.y = mix(u.from.y, aim.y, (a - 30) / 70);
      return a >= 100;
    case "arm":
      point(mix(u.from.x, aim.x, a / 92), mix(u.from.y, aim.y, a / 92));
      return a >= 92;
    default:
      return arc(kind === "hook" ? 65 : 84, kind === "hook" || kind === "disc" ? 0 : 0.16);
  }
}

type Actions = {
  damagePlayer: (sim: Sim) => void;
  recordKill: (sim: Sim, points: number, count: number) => void;
  stepBomb: (sim: Sim, launch: boolean) => void;
};
function impact(sim: Sim, u: Target, actions: Actions) {
  const t = sim.train;
  u.hp = 0;
  if (t.plow && u.y > H * 0.55) {
    spawnExplosion(u.x, u.y, "#72faff");
    actions.recordKill(sim, 100, 1);
    return;
  }
  const car = t.cars[u.car];
  const at = destination(t, u.car);
  // Hurled shots commit to a point. Drive clear before they land.
  if (Math.abs(u.x - at.x) > 39 * scale() && u.kind !== "barrier") return;
  if (u.kind === "hook") t.hook = 165;
  if (car?.hp) {
    if (car.flash) return;
    car.hp--;
    car.flash = 56;
    spawnExplosion(at.x, at.y, "#fc875d");
    playSound("damage");
    if (!car.hp) {
      notice(sim, carNames[u.car] + " LOST", at);
      spawnBombExplosion(at.x, at.y);
      triggerShake(12);
    }
  } else if (!sim.damageImmunity && !(t.jump && !bossPart(u) && u.kind !== "barrier")) {
    actions.damagePlayer(sim);
  }
}
function pickup(sim: Sim, loot: Supply, at: Point) {
  const t = sim.train;
  switch (loot) {
    case "STEAM": t.steam = 100; break;
    case "RAILGUN": t.railgun = 360; break;
    case "PLOW": t.plow = 600; break;
    case "ESCORT": t.escort = 550; break;
    case "SPREAD": sim.spreadTimer = 600; break;
    case "REPAIR": {
      const damaged = t.cars.filter(c => c.hp > 0 && c.hp < 3).sort((a, b) => a.hp - b.hp)[0];
      if (damaged) damaged.hp = 3;
      else if (sim.state.lives < 8) sim.state.lives++;
      else sim.bombCharge = 8;
    }
  }
  playSound("pickup");
  notice(sim, loot, at);
}

function strike(sim: Sim, u: Target, amount: number, actions: Actions) {
  const t = sim.train;
  if (u.hp <= 0 || !exposed(t, u)) return;
  u.hp = Math.max(0, u.hp - amount);
  u.hit = 5;
  spawnExplosion(u.x, u.y, u.hp ? "#9afaff" : "#ff9853");
  if (bossPart(u) && !sim.bomb) sim.bombCharge = Math.min(8, sim.bombCharge + 0.125);
  if (u.hp) return;
  if (u.loot) pickup(sim, u.loot, u);
  if (u.kind === "crate") return;
  const points = bossPart(u) ? 1500 : u.max * 50;
  actions.recordKill(sim, points + (t.cars[0].hp ? points / 2 : 0), 1);
  if (t.cars[2].hp && !sim.bomb && sim.bombCharge < 8)
    sim.bombCharge = Math.min(8, sim.bombCharge + 0.5);
  if (u.kind === "chunk" && u.max > 1 && u.age < 70) {
    for (const side of [-1, 1]) {
      const car = side === -1 ? -1 : 0;
      add(t, "chunk", 1, car, { x: u.x + side * 24, y: u.y }, destination(t, car));
    }
  }
  if (u.kind === "dynamite") {
    if (t.phase === 2) {
      const furnace = t.targets.find(v => v.kind === "furnace");
      if (furnace && exposed(t, furnace)) strike(sim, furnace, 4, actions);
    }
    spawnBlastRing(u.x, u.y, 135);
    for (const rival of t.targets) {
      if (rival.hp && rival.kind !== "dynamite" && Math.hypot(rival.x - u.x, rival.y - u.y) < 135)
        strike(sim, rival, 6, actions);
    }
  }
  if (bossPart(u) || u.kind === "barrier") {
    triggerShake(13);
    spawnBombExplosion(u.x, u.y);
    playSound("blast");
  }
}

// Lock across both sides of the train. Lift out of the cab to cover the sky,
// or duck behind the boiler to prioritize low attackers.
function shoot(sim: Sim, actions: Actions, ally: boolean) {
  const { train: t, player: p } = sim;
  const all = t.targets.filter(u => u.hp && exposed(t, u));
  const reach = H * (0.215 + t.lift * 0.47);
  const targets = all.filter(u => bossPart(u) || u.loot || ally || t.jump || t.railgun ||
    (Math.abs(u.x - p.x) < W * 0.48 && p.y - u.y <= reach && u.y - p.y < 96 * scale()));
  const weight = (u: Target) => Math.hypot(u.x - p.x, u.y - p.y)
    + (bossPart(u) ? W * 1.4 : u.loot ? -W : 0);
  targets.sort((a, b) => weight(a) - weight(b));
  const count = ally ? 1 : t.railgun ? targets.length : sim.spreadTimer ? 3 : 1;
  if (!ally) {
    sim.flash = 3;
    playSound(t.railgun ? "plasma" : "laser");
    if (!targets.length) t.beams.push({ x: W, y: p.y - t.lift * H * 0.5, ally });
  }
  for (let i = 0; i < count; i++) {
    const u = targets[i];
    if (!u && (ally || !sim.spreadTimer)) break;
    if (!u && !i) continue;
    t.beams.push({ x: u?.x ?? W, y: u?.y ?? p.y + (i === 1 ? -1 : 1) * H * 0.31, ally });
    if (u) strike(sim, u, t.railgun && !ally ? 3 : 1, actions);
  }
}

export function stepTrain(sim: Sim, input: SimInput, launch: boolean, actions: Actions) {
  const { train: t, sectorFrame: f, state } = sim;
  if (sim.stageCleared) t.finish++;
  const firing = drive(sim, input);
  input.fireRequested = false;
  if (t.burst && ++t.burst.age > 58) t.burst = null;
  if (!sim.flash) t.beams = [];
  if (t.finish) {
    if (t.finish <= 105 && t.finish % 15 === 0) {
      const b = phantom(t);
      spawnBombExplosion(b.x + Math.sin(t.finish) * 91 * scale(), b.y + Math.cos(t.finish) * 45);
      playSound("blast");
      triggerShake(14);
    }
    if (t.finish === 155) playSound("victory");
    if (t.finish >= ARRIVAL) state.gameOver = true;
    return;
  }
  if (f < DEPART) return;
  for (const power of ["plow", "steam", "railgun", "escort"] as const) if (t[power]) t[power]--;
  if (state.comboTimer && !--state.comboTimer) { state.combo = 0; state.multiplier = 1; }
  if (t.cars[1].hp && f % 1080 === 0 && state.lives < 8) {
    state.lives++;
    playSound("heart");
    notice(sim, "+1 HEART", carriage(t, 1));
  }
  schedule(sim);
  if (t.vent && --t.vent === 16) {
    playSound("steam");
    if (!t.jump && !sim.damageImmunity && (t.duck ? t.lift > -0.18 : t.lift < 0.53))
      actions.damagePlayer(sim);
  }
  if (t.slideHit) {
    t.slideHit = 0;
    if (!sim.damageImmunity) actions.damagePlayer(sim);
  }
  if (f === CHASE) phase(t, 1);
  if (t.phase) bossWave(t);
  if (t.phase === 1 && t.phaseAge % 480 === 450) {
    const rear = t.cars.map(c => c.hp > 0).lastIndexOf(true);
    const car = t.cars[rear];
    if (car) {
      car.hp--;
      car.flash = 56;
      const at = carriage(t, rear);
      notice(sim, "RAMMED!", at);
      spawnBombExplosion(at.x, at.y);
      playSound("blast");
      triggerShake(12);
    } else if (!sim.damageImmunity) actions.damagePlayer(sim);
  }
  actions.stepBomb(sim, launch);
  const bomb = sim.bomb;
  if (bomb?.age === 1) t.burst = { x: bomb.x, y: bomb.y, age: 0 };
  const impacts: Target[] = [];
  for (const u of t.targets) {
    if (!u.hp) continue;
    if (move(t, u)) impacts.push(u);
    if (bomb && bomb.age > 0 && bomb.age <= 26 && !bomb.hit.has(u) &&
      Math.hypot(u.x - bomb.x, u.y - bomb.y) <= bomb.radius + 22) {
      bomb.hit.add(u);
      strike(sim, u, 12, actions);
    }
    if (t.steam && !bossPart(u)) strike(sim, u, 12, actions);
  }
  if (sim.shotCooldown) sim.shotCooldown--;
  if (firing && !sim.shotCooldown) {
    t.beams = [];
    shoot(sim, actions, false);
    sim.shotCooldown = t.jump ? 5 : 9;
  }
  if (t.escort && f % 12 === 0) {
    shoot(sim, actions, true);
    sim.flash = 3;
  }
  for (const u of impacts) if (u.hp && !state.gameOver) impact(sim, u, actions);
  t.targets = t.targets.filter(u => u.hp > 0);
  if (state.gameOver || !t.phase) return;
  if (!t.targets.some(bossPart)) {
    if (t.phase < 3) phase(t, t.phase + 1);
    else {
      t.bonus = CAR_BONUS * t.cars.filter(c => c.hp).length;
      state.score += t.bonus + 5000;
      sim.stageCleared = true;
      sim.bomb = null;
      t.targets = [];
      t.beams = [];
      t.vent = t.jump = 0;
      t.finish = 1;
      t.escort = t.plow = t.railgun = t.steam = sim.spreadTimer = 0;
      playSound("eruption");
    }
  } else if (t.phase === 3 && t.phaseAge >= 900) {
    state.lives = 0;
    state.gameOver = true;
    playSound("blast");
  }
}
