import type { Detonator, Sim, SimInput } from "./sim";
import { CANVAS_H as H, CANVAS_W as W, PLAYER_SIZE } from "./types";
import { rememberPosition } from "./motion";
import { playSound } from "./audio";
import { spawnExplosion, spawnBlastRing, spawnBombExplosion, triggerShake } from "./effects";
import { stepTunnel } from "./train-tunnel";
import {
  DEPART,
  SLIDE,
  TUNNEL,
  ARRIVAL,
  scale,
  track,
  carriage,
  clamp,
  mix,
  phantom,
  platformY,
  railDistance,
  gapWidth,
  notice,
  type Actions,
  type Train,
  type Hazard,
} from "./train-route";
export * from "./train-route";

function drive(t: Train, input: SimInput, sim: Sim, press: boolean) {
  const keys = input.keys,
    drag = input.target;
  const gas = drag
    ? clamp((drag.x - W * t.cab) / 48, -1, 1)
    : Number(keys.has("d") || keys.has("arrowright")) - Number(keys.has("a") || keys.has("arrowleft"));
  t.speed = mix(t.speed, 3 + gas * 1.55 - (t.hook ? 1.1 : 0), t.ice ? 0.014 : 0.075);
  if (t.ice) t.ice--;
  if (t.hook) t.hook--;
  t.cab = mix(t.cab, 0.375 + gas * 0.06, 0.055);
  t.route = Math.min(TUNNEL, t.route + t.speed / 3);
  t.duck =
    !t.jump &&
    !press &&
    (keys.has("s") || keys.has("arrowdown") || (!!drag && drag.y > track(t, t.cab * W) - 64 * scale() + 24));
  if (press && !t.jump) {
    t.boost = t.steam >= 15;
    if (t.boost) t.steam -= 15;
    t.sparks = 12;
    t.jump = 1;
    t.vy = t.boost ? 6.8 : 5.4;
    playSound("launch");
    if (t.hook) {
      t.hook = 0;
      notice(sim, "LINE SNAPPED", sim.player);
    }
  }
  if (t.jump) {
    if (t.jump === 7 && t.boost && (keys.has("arrowup") || input.jumpHeld) && t.steam >= 15) {
      t.steam -= 15;
      t.vy += 3.2;
      playSound("steam");
    }
    t.jump++;
    t.height = Math.max(0, t.height + t.vy);
    t.vy -= 0.34;
    if (!t.height) {
      t.jump = 0;
      triggerShake(3);
      playSound("rail");
      t.sparks = 14;
    }
  }
  if (input.whistleRequested && !t.whistle && t.steam >= 10) {
    t.steam -= 10;
    t.whistle = 43;
    t.charge = 1;
    playSound("whistle");
  }
  if (!keys.has(" ") && !input.whistleHeld) t.charge = 0;
  if (t.charge && ++t.charge === 31 && t.steam >= 50) {
    t.steam -= 50;
    t.shock = 26;
    spawnBlastRing(sim.player.x, sim.player.y, 435 * scale());
    playSound("steam");
    triggerShake(5);
  }
  if (!t.jump && !t.whistle) t.steam = Math.min(100, t.steam + 0.055 + 0.055 * t.speed);
}

function roll(t: Train) {
  t.distance += t.speed;
  if (t.speed > 0.4 && Math.floor(t.distance / 96) !== Math.floor((t.distance - t.speed) / 96))
    playSound("rail");
  // Store height by track position so cars follow the takeoff point even under braking.
  if (t.speed > 0.1) {
    t.trail.push({ d: t.distance, y: t.height });
    while (t.trail[0].d < t.distance - 330) t.trail.shift();
  }
  let gap = 0;
  for (const car of t.cars) {
    if (car.flash) car.flash--;
    if (car.hp) {
      gap += 80;
      car.offset = mix(car.offset, gap, 0.08);
      const position = t.distance - car.offset;
      car.height =
        t.trail.length && position >= t.trail[0].d ? (t.trail.find((p) => p.d >= position)?.y ?? 0) : 0;
    } else {
      car.offset += t.speed + 1.4;
      car.lost++;
    }
  }
}

function ride(sim: Sim) {
  const { train: t, player: p } = sim,
    s = scale(),
    x = W * t.cab;
  const y = track(t, x) - (t.height + (t.duck ? 34 : 64)) * s;
  rememberPosition(p);
  p.width = p.height = mix(p.width, Math.max(35, s * (t.duck ? 36 : 48)), t.finish ? 0.1 : 1);
  p.firing = false;
  p.glowIntensity = 0;
  if (t.finish) {
    if (t.finish < 110) {
      p.x = mix(p.x, x, 0.06);
      p.y = mix(p.y, y, 0.06);
      return;
    }
    const hop = clamp((t.finish - 292) / 78);
    p.x = mix(x, W * 0.725, hop);
    p.y = mix(y, platformY() - p.height * 0.55, hop) - H * 0.24 * Math.sin(Math.PI * hop);
  } else {
    const boarding = clamp((t.route - 20) / 82);
    p.x = mix(W * 0.12, x, boarding);
    p.y = mix(H * 0.41, y, boarding * boarding) - 42 * Math.sin(Math.PI * boarding);
  }
}

function hurt(sim: Sim, a: Actions, carHit = false, lost = false) {
  const t = sim.train,
    i = t.cars.map((c) => !!c.hp).lastIndexOf(true);
  if (carHit && i >= 0) {
    const car = t.cars[i],
      point = carriage(t, i);
    car.hp = lost ? 0 : car.hp - 1;
    car.flash = 50;
    spawnBombExplosion(point.x, point.y);
    notice(sim, car.hp ? "CAR HIT" : "CAR LOST", point);
    playSound("blast");
    triggerShake(9);
  } else if (!sim.damageImmunity) a.damagePlayer(sim);
}

// Rail bombs follow a fixed arc and burst when they cross a barrier.
export function lobBomb(t: Train, bomb: Detonator, fuse: number) {
  const s = scale();
  bomb.y += (fuse / 2 + 2 - bomb.fuse) * 0.65 * s;
  const front = (bomb.x - t.cab * W) / s + 35;
  if (t.hazards.some(h => h.kind === "barricade" && !h.cleared &&
    railDistance(t, h) >= 0 && railDistance(t, h) <= front)) bomb.fuse = 1;
}

function obstacle(sim: Sim, h: Hazard, a: Actions) {
  const t = sim.train,
    d = railDistance(t, h),
    k = h.kind,
    width = gapWidth(k);
  if (h.cleared || d > 390 || d < -110) return;
  if (!h.age) playSound("warning");
  h.age++;
  const x = t.cab * W + d * scale(),
    y = track(t, x) - 25 * scale();
  const bomb = sim.bomb;
  const blast =
    bomb && bomb.age > 0 && bomb.age <= 26 && Math.hypot(x - bomb.x, y - bomb.y) <= bomb.radius + 30;
  const animal = k === "goat" || k === "boarder";
  const canBlast = !width && k !== "crossing" && k !== "icicle" && k !== "ice";
  const whistle = animal && t.whistle && d < 300;
  if (canBlast && (blast || whistle || (t.shock && k !== "barricade"))) {
    h.cleared = h.broken = true;
    if (k === "sled") t.hook = 0;
    spawnExplosion(x, y, whistle ? "#97f5ff" : "#ffbc66");
    if (k === "barricade") {
      h.brokenAt = sim.sectorFrame;
      spawnBombExplosion(x, y);
      spawnBlastRing(x, y, 95 * scale());
      notice(sim, "TRACK CLEAR!", { x, y });
    }
    if (whistle) notice(sim, "SPOOKED!", sim.player);
    a.recordKill(sim, t.cars[0].hp ? 300 : 200, 1);
    return;
  }
  if (k === "sled" && d < 196 && !t.jump && !t.hook && d > 174) t.hook = 155;
  // A gap requires staying airborne across its width, not just at the lip.
  if (width) {
    if (d > width / 2 - 9) return;
    if (d > -width / 2 + 9 && t.height > 0) return;
    if (d > -width / 2 + 9) {
      hurt(sim, a);
      t.jump = 8;
      t.vy = 5;
      t.height = 8;
    } else sim.state.score += 200;
    h.cleared = true;
    return;
  }
  if (d > 0) return;
  h.cleared = true;
  let safe = false;
  switch (k) {
    case "ice":
      t.ice = 225;
      return;
    case "crossing":
    case "rock":
      safe = h.age < 102 || h.age > 157;
      break;
    case "icicle":
    case "eagle":
      safe = t.duck;
      break;
    case "goat":
    case "boarder":
      safe = t.height > 70;
      break;
    case "drift":
      safe = t.speed >= 3.8 || t.height > 88;
      break;
    case "sled":
      safe = !t.hook;
      break;
    default:
      safe = t.height > 35;
  }
  if (!safe) {
    if (k === "bandit" || k === "barricade") {
      h.brokenAt = sim.sectorFrame;
      h.broken = true;
      spawnBombExplosion(x, y);
      playSound("blast");
    }
    hurt(sim, a, k === "boarder" || k === "bandit" || k === "sled");
  } else {
    sim.state.score += 100;
    if (k === "drift") {
      h.broken = true;
      spawnExplosion(x, y, "#cdf5ff");
    }
  }
}

function avalanche(sim: Sim, a: Actions) {
  const t = sim.train;
  if (!t.slide) {
    t.slide = true;
    t.pressure = 0.35;
    triggerShake(19);
    playSound("eruption");
    spawnBombExplosion(0.78 * W, 0.36 * H);
  }
  t.pressure = clamp(t.pressure + (3.75 - t.speed) / 500, 0.08, 1);
  if (t.pressure >= 1) {
    hurt(sim, a, true, true);
    t.pressure = 0.23;
  }
}

export function detach(sim: Sim, fromCab = false) {
  const { train: t, player: p } = sim;
  t.detached = true;
  p.width = p.height = PLAYER_SIZE;
  if (fromCab) {
    t.takeoff = { x: p.x, y: p.y };
    spawnBlastRing(p.x, p.y, 72 * scale());
  } else {
    p.x = W * 0.23;
    p.y = H * 0.5;
    rememberPosition(p);
  }
  playSound("launch");
}

export function stepTrain(sim: Sim, input: SimInput, launch: boolean, a: Actions) {
  const { train: t, state, sectorFrame: f } = sim;
  const press = !!input.jumpRequested;
  input.jumpRequested = false;
  if (t.burst && ++t.burst.age > 58) t.burst = null;
  if (t.whistle) t.whistle--;
  if (t.shock) t.shock--;
  if (t.sparks) t.sparks--;
  if (t.finish) {
    t.finish++;
    t.speed = mix(t.speed, 3 * clamp((350 - t.finish) / 165), 0.075);
    if (t.finish === 288) {
      playSound("whistle");
      t.whistle = 52;
    }
    roll(t);
    ride(sim);
    if (t.finish <= 105 && t.finish % 15 === 0) {
      const b = phantom(t);
      spawnBombExplosion(b.x + Math.sin(t.finish) * 91 * scale(), b.y + Math.cos(t.finish) * 45);
      playSound("blast");
      triggerShake(14);
    }
    if (t.finish === 155) playSound("victory");
    if (t.finish >= ARRIVAL) sim.waitingForNextLevel = true;
    return;
  }
  if (t.detached) {
    roll(t);
    stepTunnel(sim, input, a, launch);
  } else {
    input.fireRequested = false;
    if (t.route < DEPART) {
      t.route++;
      if (t.route === 102) {
        playSound("whistle");
        t.whistle = 52;
      }
      t.speed = 3 * clamp((f - 125) / 115);
    } else if (t.route < TUNNEL) {
      drive(t, input, sim, press);
    }
    if (t.route >= TUNNEL) {
      t.whistle = t.shock = t.charge = 0;
      t.duck = false;
      t.height = t.jump = t.hook = 0;
      t.speed = 3;
      sim.bomb = null;
      // A held accelerator or jump at the tunnel mouth belongs to the
      // train. Fresh direction presses steer the pilot during takeoff.
      for (const key of ["a", "d", "s", "arrowleft", "arrowright", "arrowdown", "arrowup"])
        input.keys.delete(key);
      input.target = undefined;
      input.whistleRequested = false;
      roll(t);
      detach(sim, true);
      return;
    }
    roll(t);
    ride(sim);
    if (t.route >= DEPART && t.route < TUNNEL) {
      if (state.comboTimer && !--state.comboTimer) {
        state.combo = 0;
        state.multiplier = 1;
      }
      if (t.cars[1].hp && f % 1080 === 0 && state.lives < 8) {
        state.lives++;
        playSound("heart");
        notice(sim, "+1 HEART", carriage(t, 1));
      }
      a.stepBomb(sim, launch);
      a.chargeBomb(sim, t.cars[2].hp ? 1 / 90 : 1 / 150);
      for (const h of t.hazards) obstacle(sim, h, a);
      if (t.route >= SLIDE) avalanche(sim, a);
    }
  }
  input.whistleRequested = false;
  if (sim.bomb?.age === 1) t.burst = { x: sim.bomb.x, y: sim.bomb.y, age: 0 };
}
