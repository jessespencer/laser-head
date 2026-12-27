import { BLAST_TICKS, BOMB_CAPACITY, type Detonator, type Sim, type SimInput } from "./sim";
import { CANVAS_H as H, CANVAS_W as W, PLAYER_SIZE } from "./types";
import { rememberPosition } from "./motion";
import { playSound } from "./audio";
import { spawnExplosion, spawnBlastRing, spawnBombExplosion, triggerShake } from "./effects";
import { stepTunnel } from "./train-tunnel";
import {
  DEPART,
  downhill,
  shortTunnels,
  fullThrottle,
  smashable,
  smashSpeed,
  duckUnder,
  SLIDE,
  slides,
  swellSpan,
  slideSurging,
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
  rollOver,
  railTarget,
  WEAPON_RANGE,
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
    ? clamp(drag.x / 48, -1, 1)
    : Number(keys.has("d") || keys.has("arrowright")) - Number(keys.has("a") || keys.has("arrowleft"));
  // Gravity changes coasting speed, leaving full throttle and braking predictable.
  const x = W * t.cab, ahead = 48 * scale(t);
  const slope = (track(t, x + ahead) - track(t, x)) / ahead;
  const coast = 3 + clamp(slope * 3, -0.65, 0.9) + 1.5 * clamp((t.route - downhill) / 240);
  const top = fullThrottle[t.gear] / 15;
  const boost = t.surge && gas >= 0 ? (t.gear === 3 ? 165 : 140) / 15 : t.jumpSpeed;
  const target = mix(coast, gas < 0 ? 1.45 : top, Math.abs(gas));
  const acceleration = t.ice ? 0.014 : t.surge || boost > t.speed ? 0.13 : 0.075;
  t.speed = mix(t.speed, Math.max(target, boost), acceleration);
  // Ease the camera and exhaust back before the pilot takes off.
  t.overdrive = clamp(t.overdrive + (t.speed > 7 && t.route < TUNNEL - 90 ? 1 : -1) / 28);
  if (t.ice) t.ice--;
  if (t.surge) t.surge--;
  t.cab = mix(t.cab, 0.375 + gas * 0.06, 0.055);
  const previous = t.route;
  t.route = Math.min(TUNNEL, t.route + t.speed / 3);
  for (const { entrance } of shortTunnels) {
    if (previous < entrance && t.route >= entrance) playSound("tunnel");
  }
  t.duck =
    !t.jump &&
    !press &&
    (keys.has("s") || keys.has("arrowdown") || (!!drag && drag.y > 24));
  if (press && !t.jump) {
    t.boost = t.steam >= 15;
    if (t.boost) t.steam -= 15;
    t.sparks = 12;
    t.jump = 1;
    // Preserve momentum until the wheels can brake on the rail again.
    t.jumpSpeed = t.speed;
    t.vy = t.boost ? 6.8 : 5.4;
    playSound("launch");
  }
  if (t.jump) {
    // Allow 150 ms to release a tap before committing to the long arc.
    if (t.jump === 10 && t.boost && (keys.has("arrowup") || input.jumpHeld) && t.steam >= 15) {
      t.steam -= 15;
      t.vy += 3.4;
      // Over canyons the steam also drives the engine forward.
      // Keep the thrust through landing without granting another gear.
      if (t.hazards.some(h => h.kind === "leap" && !h.cleared && Math.abs(railDistance(t, h)) < 390))
        t.jumpSpeed = Math.max(t.jumpSpeed, fullThrottle[3] / 15);
      playSound("steam");
    }
    t.jump++;
    t.height = Math.max(0, t.height + t.vy);
    t.vy -= 0.34;
    if (!t.height) t.jump = t.jumpSpeed = 0;
  }
  if (input.whistleRequested && !t.whistle && t.steam >= 10) {
    t.steam -= 10;
    t.whistle = 43;
    t.charge = 1;
    playSound("whistle");
  }
  if (!keys.has("w") && !input.whistleHeld) t.charge = 0;
  if (t.charge && ++t.charge === 31 && t.steam >= 50) {
    t.steam -= 50;
    t.shock = 26;
    t.surge = 120;
    if (t.slide) t.pressure = Math.max(0.16, t.pressure - 0.18);
    playSound("boost", 3);
    spawnBlastRing(sim.player.x, sim.player.y, 435 * scale(t));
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
    s = scale(t),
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

function stepCannon(t: Train, firing: boolean) {
  for (const shot of t.rounds) shot.d += 24;
  const rightEdge = W * (1 - t.cab) / scale(t);
  while (t.rounds[0]?.d > rightEdge + 36) t.rounds.shift();
  if (t.cannon) t.cannon--;
  if (!firing || t.cannon) return;
  t.cannon = 12;
  t.rounds.push({ d: 125, height: t.height + 45 });
  playSound("overdrive");
}

// Rail bombs follow a fixed arc and burst when they reach a bomb target.
export function lobBomb(t: Train, bomb: Detonator, fuse: number) {
  const s = scale(t);
  bomb.y += (fuse / 2 + 2 - bomb.fuse) * 0.65 * s;
  const front = (bomb.x - t.cab * W) / s + 35;
  if (t.hazards.some(h => (h.kind === "waterfall" || h.kind === "barricade") && !h.cleared &&
    railDistance(t, h) >= 0 && railDistance(t, h) <= front)) bomb.fuse = 1;
}

function cleanRun(sim: Sim) {
  const t = sim.train;
  t.steam = Math.min(100, t.steam + 12);
  if (t.gear < 3) {
    t.gear++;
    playSound("boost", t.gear);
    notice(sim, t.gear === 3 ? "OVERDRIVE!" : "BOOST +1", sim.player);
  }
  if (t.slide) t.pressure = Math.max(0.16, t.pressure - 0.085);
}

function obstacle(sim: Sim, h: Hazard, a: Actions) {
  const t = sim.train, d = railDistance(t, h), k = h.kind, width = gapWidth(k);
  if (h.cleared || d < -width / 2 - 110) return;
  const target = railTarget(k);
  const smash = smashable(k);
  // A round can reach a visible obstacle before its warning on wide screens.
  const shot = (smash || target) && t.rounds.length
    ? t.rounds.findIndex(r => Math.abs(r.d - d) <= 38 && r.height <= (target ? 100 : 70))
    : -1;
  if (shot >= 0) t.rounds.splice(shot, 1);
  const shotDown = shot >= 0 && k !== "barricade" && k !== "waterfall";
  if (!shotDown && d > (target ? WEAPON_RANGE : 390)) return;
  const bomb = sim.bomb;
  // Let an earlier bomb finish before offering the gate's one refill.
  if (k !== "barricade" || !bomb) {
    if (!h.age) {
      if (!shotDown && !rollOver(k)) playSound("warning");
      if (k === "barricade") a.chargeBomb(sim, BOMB_CAPACITY);
    }
    h.age++;
  }
  const x = t.cab * W + d * scale(t), y = track(t, x) - (target ? 50 : 25) * scale(t);
  const blast = bomb && bomb.age > 0 && bomb.age <= BLAST_TICKS &&
    Math.hypot(x - bomb.x, y - bomb.y) <= bomb.radius + 30;
  const blasted = (blast && (smash || k === "barricade")) || (t.shock && smash && k !== "waterfall");
  // Let the nose of the locomotive make contact before the cab reaches debris.
  const ram = smash && d <= 136 && t.height < 35 && t.speed >= smashSpeed(k);
  if (shotDown || blasted || ram) {
    h.cleared = h.broken = true;
    h.brokenAt = sim.sectorFrame;
    spawnExplosion(x, y, k === "pine" ? "#ffb464" : "#91edff");
    spawnBlastRing(x, y, 78 * scale(t));
    triggerShake(4);
    playSound(target || k === "waterfall" ? "blast" : "land");
    a.recordKill(sim, t.cars[0].hp ? 300 : 200, 1);
    cleanRun(sim);
    return;
  }

  let safe: boolean;
  if (width) {
    // The train spans small gaps and bridges. Only a canyon needs a
    // jump, but every crossing earns its bonus at the far lip.
    const edge = width / 2 - 9;
    if (d > -edge) {
      if (k === "leap" && d <= edge && !t.height) {
        t.fall = h;
        sim.state.lives = 0;
        sim.state.gameOver = true;
      }
      return;
    }
    safe = true;
  } else {
    if (d > 0) return;
    if (k === "ice") {
      t.ice = 155;
      h.cleared = true;
      return;
    }
    if (k === "snowball") safe = h.age < 102 || h.age > 157;
    else if (target) safe = false;
    else if (duckUnder(k)) safe = t.duck;
    else safe = t.height > (k === "drift" ? 88 : 35);
  }
  h.cleared = true;
  if (safe) {
    sim.state.score += width ? 200 : 100;
    cleanRun(sim);
    return;
  }
  if (smash || target) {
    h.brokenAt = sim.sectorFrame;
    h.broken = true;
    spawnBombExplosion(x, y);
    playSound("blast");
  }
  t.gear = Math.max(0, t.gear - 2);
  t.jumpSpeed = 0;
  t.surge = 0;
  t.speed = Math.min(3, t.speed);
  if (t.slide) t.pressure += 0.19;
  hurt(sim, a, k === "cart");
}

function avalanche(sim: Sim, a: Actions) {
  const t = sim.train;
  if (!t.slide) {
    t.slide = true;
    t.pressure = 0.52;
    triggerShake(16);
    playSound("eruption");
    spawnBombExplosion(0.78 * W, 0.36 * H);
  }
  // Three secondary collapses. Each pushes the snow forward over a second,
  // so a fast, clean line can open a lead again before the next wave.
  if (t.route >= slides[t.wave + 1]) {
    t.wave++;
    triggerShake(12);
    playSound("eruption");
  }
  const closing = (8.1 - t.speed) / 1450;
  const swell = slideSurging(t) ? (t.wave === 3 ? 0.82 : 0.58) * (t.speed / 3) / swellSpan : 0;
  t.pressure = clamp(t.pressure + closing + swell, 0.16, 1);
  if (sim.sectorFrame % (t.pressure > 0.75 ? 29 : 38) === 0) playSound("rumble", t.pressure);
  if (t.pressure >= 1) {
    hurt(sim, a, true, true);
    t.pressure = 0.25;
  }
}

export function detach(sim: Sim, fromCab = false) {
  const { train: t, player: p } = sim;
  t.detached = true;
  p.width = p.height = PLAYER_SIZE;
  if (fromCab) {
    t.takeoff = { x: p.x, y: p.y };
    spawnBlastRing(p.x, p.y, 72 * scale(t));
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
      spawnBombExplosion(b.x + Math.sin(t.finish) * 91 * scale(t), b.y + Math.cos(t.finish) * 45);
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
    const firing = input.fireRequested || input.fireHeld || input.keys.has(" ");
    input.fireRequested = false;
    const airborne = t.jump > 0;
    if (t.route < DEPART) {
      t.route++;
      if (t.route === 102) {
        playSound("whistle");
        t.whistle = 52;
      }
      t.speed = 3 * clamp((f - 125) / 115);
    } else if (t.route < TUNNEL) {
      drive(t, input, sim, press);
      stepCannon(t, firing);
    }
    if (t.route >= TUNNEL) {
      t.whistle = t.shock = t.charge = 0;
      t.cannon = t.rounds.length = 0;
      t.duck = false;
      t.height = t.jump = t.jumpSpeed = t.overdrive = t.surge = t.gear = 0;
      t.speed = 3;
      sim.bomb = null;
      // A held accelerator or jump at the tunnel mouth belongs to the
      // train. Fresh direction presses steer the pilot during takeoff.
      for (const key of ["a", "d", "s", "w", "arrowleft", "arrowright", "arrowdown", "arrowup"])
        input.keys.delete(key);
      input.target = undefined;
      input.jumpHeld = input.whistleHeld = input.whistleRequested = input.fireHeld = false;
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
      for (const h of t.hazards) {
        obstacle(sim, h, a);
        if (state.gameOver) return;
      }
      if (airborne && !t.jump) {
        triggerShake(3);
        playSound("rail");
        t.sparks = 14;
      }
      if (t.route >= SLIDE) avalanche(sim, a);
      else if (t.route > SLIDE - 330 && f % 45 === 0) playSound("rumble", 0.6);
    }
  }
  input.whistleRequested = false;
  if (sim.bomb?.age === 1) t.burst = { x: sim.bomb.x, y: sim.bomb.y, age: 0 };
}
