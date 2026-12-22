import { type Sim, type SimInput, BOMB_CAPACITY, MAX_HEARTS } from "./sim";
import { CANVAS_W as W, CANVAS_H as H, FIRE_RATE } from "./types";
import { stepRaiders } from "./ski-raiders";
import { stepPursuit } from "./ski-pursuit";
import { bound, project, YETI_Z, type Ski, type SkiUnit } from "./ski-route";
import { buildCourse, skiMotion, launch, chooseLine } from "./ski-course";
import { radius, collisions, snowbomb, volley } from "./ski-combat";
import { playSound } from "./audio";
import { spawnExplosion, spawnBombExplosion, spawnBlastRing, triggerShake } from "./effects";

type Actions = {
  damagePlayer(sim: Sim): void;
  recordKill(sim: Sim, points: number, n: number): void;
  chargeBomb(sim: Sim, n: number): void;
};

function announce(s: Ski, message: string, ticks = 72) {
  s.message = message;
  s.notice = ticks;
}
function hit(sim: Sim, a: Actions) {
  if (sim.damageImmunity || sim.stageCleared) return;
  a.damagePlayer(sim);
  sim.damageImmunity = 95;
  sim.ski.stumble = 24;
}

function passGates(sim: Sim, a: Actions) {
  const { ski: s, state } = sim;
  while (s.gates.length && s.gates[0].at <= s.distance) {
    const g = s.gates.shift()!;
    const collected = g.kind === "star" && Math.abs(s.x - g.x) <= g.width;
    if (!collected) s.passed.push(g);
    if (g.kind === "fork") {
      chooseLine(s, g.at);
      announce(s, s.hard ? "EXPERT SHORTCUT   2X" : "SCENIC ROUTE");
      playSound("pickup");
      continue;
    }
    if (Math.abs(s.x - g.x) > g.width) continue;
    if (g.kind === "star") {
      s.stars++;
      state.score += s.hard ? 500 : 250;
      a.chargeBomb(sim, 0.75);
      playSound("pickup");
      if (s.stars % 6 === 0 && state.lives < MAX_HEARTS) {
        state.lives++;
        playSound("heart");
        announce(s, "+1 HEART");
      }
    } else if (!s.air) {
      if (g.kind === "tree") hit(sim, a);
      if (g.kind === "mogul") {
        s.stumble = 35;
        s.vx = s.x < g.x ? -0.055 : 0.055;
        triggerShake(3);
        playSound("hit");
      }
      if (g.kind === "ramp" || g.kind === "kicker") {
        launch(s, g.kind === "kicker" ? 110 : 68);
        playSound("launch");
      }
    }
  }
}

function finishRun(sim: Sim) {
  const { ski: s } = sim;
  s.finish++;
  s.frame++;
  s.speed = Math.max(0, s.speed - 1 / 100);
  s.distance += s.speed;
  // Finish the jump even when the last shot connects early in the arc.
  if (s.air) {
    s.air--;
    const progress = 1 - s.air / s.airTime;
    s.lift = 4 * progress * (1 - progress);
    if (!s.air) s.spin = 0;
  }
  s.vx *= 0.88;
  sim.player.firing = false;
  if (s.finish < 110 && s.finish % 17 === 1) {
    const point = project(s, Math.sin(s.finish) * 0.24, YETI_Z + s.finish * 0.35);
    spawnBombExplosion(point.x, point.y);
    triggerShake(7);
    playSound("blast");
  }
  if (s.finish === 112) playSound("victory");
  if (s.finish >= 290) sim.state.gameOver = true;
}

export function stepSki(sim: Sim, input: SimInput, activate: boolean, a: Actions) {
  const { ski: s, state, player: p } = sim;
  const { keys, target } = input;
  const fire = input.fireRequested || keys.has(" ") || !!target;
  input.fireRequested = false;
  if (s.finish) {
    finishRun(sim);
    return;
  }
  if (!s.frame) s.gates = buildCourse().filter((g) => g.at > s.distance);
  s.frame++;
  if (s.notice) s.notice--;
  if (s.bossHit) s.bossHit--;
  if (s.bomb) s.bomb--;
  if (sim.shotCooldown) sim.shotCooldown--;
  if (state.comboTimer && !--state.comboTimer) {
    state.combo = 0;
    state.multiplier = 1;
  }
  const right =
    Number(keys.has("d") || keys.has("arrowright")) - Number(keys.has("a") || keys.has("arrowleft"));
  const up = Number(keys.has("w") || keys.has("arrowup")) - Number(keys.has("s") || keys.has("arrowdown"));
  const feet = project(s, s.x, 0);
  const steer = target ? bound((target.x - feet.x) / Math.min(W * 0.09, 85)) : right;
  const throttle = target ? bound((feet.y - target.y) / Math.min(105, H * 0.14)) : up;
  const previous = s.stage;
  const trick = skiMotion(s, steer, throttle);
  if (trick && s.bossHp > 0) {
    const bonus = s.hard ? 2000 : 1000;
    state.score += bonus;
    announce(s, "360!   +" + bonus);
    playSound("pickup");
  }
  const at = project(s, s.x, 0);
  p.x = at.x;
  p.y = at.y;
  if (s.frame % 2 === 0) {
    s.tracks.push({ x: s.x, at: s.distance, air: !!s.air });
    while (s.tracks.length > 100) s.tracks.shift();
  }
  while (s.passed.length && s.passed[0].at < s.distance - 170) s.passed.shift();
  p.firing = fire;
  if (previous !== s.stage) playSound("incoming");
  if (s.stage === 4 && !s.bossFrame) {
    s.units = [];
    s.shots = [];
    s.gates = [];
    s.hard = false;
    playSound("warning");
  }
  passGates(sim, a);
  if (state.gameOver) return;
  if (s.stage === 4) {
    s.bossFrame++;
    if (!s.bossHp && !s.air && !s.gates.length) {
      s.bossX = 0;
      s.gates.push({ at: s.distance + 119, x: 0, kind: "kicker", width: 0.42 });
      announce(s, "FINAL JUMP   GET CENTERED", 95);
    }
  }
  for (const u of s.units) if (u.hit) u.hit--;
  stepRaiders(s);
  if (s.stage === 4) stepPursuit(s);
  if (fire && !sim.shotCooldown) {
    volley(s);
    sim.flash = 3;
    sim.shotCooldown = FIRE_RATE;
    playSound("laser");
  }
  function kill(u: SkiUnit) {
    const pos = project(s, u.x, u.z);
    spawnExplosion(pos.x, pos.y, "#7deaff");
    a.recordKill(sim, s.hard ? 600 : 300, 1);
  }
  if (activate && sim.bombCharge === BOMB_CAPACITY && !s.bomb && s.bossHp > 0) {
    sim.bombCharge = 0;
    snowbomb(s, kill);
    playSound("bomb");
    triggerShake(10);
    spawnBlastRing(p.x, p.y, W * 0.7);
    if (s.stage === 4) s.bossHp = Math.max(1, s.bossHp - 8);
  }
  if (!s.bomb) a.chargeBomb(sim, 1 / 175);
  collisions(s, kill, () => {
    if (sim.stageCleared) return;
    if (s.bossHp > 0) {
      s.bossHp--;
      s.bossHit = 5;
      playSound("hit");
      if (!s.bossHp) {
        s.units = [];
        s.attack = "run";
        s.air = s.lift = s.spin = 0;
        playSound("eruption");
      }
    } else if (s.air) {
      sim.stageCleared = true;
      s.finish = 1;
      s.attack = "crash";
      a.recordKill(sim, 5000, 1);
      playSound("eruption");
      triggerShake(14);
      const point = project(s, 0, YETI_Z);
      spawnBombExplosion(point.x, point.y);
    }
  });
  if (s.finish) s.shots = [];
  for (const u of s.units) {
    if (!u.hp || u.z > 4 || u.z < 0 || u.kind === "goblin" || Math.abs(u.x - s.x) > radius(u) + 0.045)
      continue;
    if (s.lift < 0.41) hit(sim, a);
    u.hp = 0;
  }
  s.units = s.units.filter((u) => u.hp);
}
