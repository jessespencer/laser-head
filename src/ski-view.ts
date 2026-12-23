import { CANVAS_W as W, CANVAS_H as H } from "./types";
import type { Sim } from "./sim";
import { drawHUD } from "./hud";
import { drawSlope } from "./ski-slope-view";
import { drawSkier, pilotY, skiSize } from "./ski-pilot-view";
import { drawGate, drawSplit, board } from "./ski-gates-view";
import { drawSkiEnemy } from "./ski-enemies-view";
import { drawYeti } from "./ski-yeti-view";
import { turretCharging } from "./ski-raiders";
import { visibleGates } from "./ski-course";
import { BOSS_HEALTH, PURSUIT, YETI_Z, onTrail, project, slopeAt, trails, type Ski, type SkiUnit } from "./ski-route";
import { drawBlastRings, drawParticles } from "./effects";
import { rect, glow, type Context } from "./denver-sky-view";
import { reducedMotion } from "./flatirons-view";

const ice = "#7aeeff",
  red = "#ff3355",
  gold = "#ffd052",
  ink = "#101539";
const touch = matchMedia("(pointer: coarse)");
// The charge marks the lane the gun locked onto. It stays put if you carve away.
function warning(c: Context, s: Ski, u: SkiUnit) {
  if (!turretCharging(u) || u.target === undefined) return;
  const gun = project(s, u.x, u.z);
  const mark = project(s, u.target, 0);
  const r = skiSize() * 0.33;
  c.save();
  c.lineWidth = Math.max(2, r * 0.12);
  c.strokeStyle = "#be3600";
  c.setLineDash([8, 7]);
  c.beginPath();
  c.moveTo(gun.x, gun.y);
  c.lineTo(mark.x, mark.y);
  c.stroke();
  c.setLineDash([]);
  c.beginPath();
  c.arc(mark.x, mark.y, r, 0, 2 * Math.PI);
  c.stroke();
  for (const side of [-1, 1]) {
    rect(c, "#be3600", mark.x + side * r * 1.32 - 5, mark.y - 2, 10, 4);
    rect(c, "#be3600", mark.x - 2, mark.y + side * r * 1.32 - 5, 4, 10);
  }
  c.restore();
}

const yetiSize = () => Math.min(W * 0.245, H * 0.24);

// Start overhead between the raised paws and meet the shadow at the skier.
function yetiSnowball(c: Context, p: ReturnType<typeof project>, frame: number, progress: number) {
  const size = yetiSize();
  const h = Math.min(size * 0.48, p.half * 0.27) * (1 + progress * 0.12);
  const lift = size * 0.57 * (1 - progress * progress);
  if (progress > 0) rect(c, "#294c8b66", p.x - h * 0.4, p.y, h * 0.8, h * 0.12);
  drawSkiEnemy(c, "snowball", p.x, p.y - lift + h / 2, h, frame, false, 1);
}

function actor(c: Context, s: Ski, u: SkiUnit) {
  const p = project(s, u.x, u.z);
  let h = Math.min(W * 0.108, H * 0.108, 128);
  let lift = 0;
  const frame = reducedMotion.matches ? 0 : s.frame;
  switch (u.kind) {
    case "skier":
      h *= 1.16;
      // Paired trails run uphill behind a passing skier.
      for (const side of [-1, 1]) {
        rect(c, "#4d77a679", p.x + side * h * 0.15, p.y - h * 1.32, h * 0.037, h);
        rect(c, "#ffffffcf", p.x + side * h * 0.15, p.y - h * 0.85, h * 0.058, h * 0.54);
      }
      break;
    case "bolt": {
      h *= 0.53;
      const target = project(s, u.origin, 0);
      c.save();
      c.translate(p.x, p.y);
      c.rotate(Math.atan2(target.x - p.x, p.y - target.y));
      drawSkiEnemy(c, u.kind, 0, h / 2, h, frame, false, 1);
      c.restore();
      return;
    }
    case "wall":
    case "wave":
      h = p.half * 0.2;
      break;
    case "snowball":
      if (s.stage === 4) return yetiSnowball(c, p, frame, 1 - Math.max(0, u.z) / YETI_Z);
      h *= 0.34 + Math.min(1, u.age / 68) * 0.26;
      break;
    case "dynamite":
      h *= 0.65;
      lift = Math.max(0, 1 - u.age / 28) * h * 0.52;
      break;
    case "goblin":
      lift = h * 0.26;
      // The goblin hangs from a moving carriage crossing the trail.
      const cable = p.y - h * 0.99;
      rect(c, ink, p.x - p.half * 2, cable, p.half * 4, 2);
      rect(c, ink, p.x - h * 0.13, cable - h * 0.04, h * 0.26, h * 0.12);
      rect(c, ink, p.x - 1, cable, 2, h * 0.4);
      break;
  }
  const bottom = p.y + h * 0.48 - lift;
  rect(c, "#294c8b66", p.x - h * 0.46, p.y + h * 0.4, h * 0.96, h * 0.1);
  drawSkiEnemy(c, u.kind, p.x, bottom, h, frame, !!u.hit, u.dir, turretCharging(u));
}

function pursuit(c: Context, s: Ski) {
  if (s.finish > 110) return;
  const p = project(s, s.bossX, YETI_Z + s.finish * 0.35);
  const size = yetiSize();
  const floor = p.y + size * 0.5;
  rect(c, "#4070a972", p.x - size * 0.4, floor - 4, size * 0.82, 10);
  const frame = reducedMotion.matches ? 0 : s.frame;
  drawYeti(c, p.x, floor, size, frame, !!s.bossHit, s.attack);
  if (s.attack === "throw") yetiSnowball(c, p, frame, 0);
  if (!s.bossHp) finishLine(c, s.finish, p.y + size * 0.28);
}

function finishLine(c: Context, frame: number, y: number) {
  const span = Math.min(W * 0.74, H * 1.15);
  const start = (W - span) / 2;
  const cell = span / 32;
  for (const x of [start, start + span]) {
    rect(c, ink, x - 6, y - cell, 12, cell * 4);
    rect(c, red, x - 3, y - cell, 6, cell * 4);
    rect(c, gold, x - 8, y - cell, 16, 7);
  }
  // A tear starts at the center and travels to both posts. Each pair of
  // checks is one strip of tape, with a slightly different flight path.
  for (let i = 0; i < 32; i++) {
    const offset = i - 15.5;
    const age = Math.max(0, frame - 6 - Math.abs(offset) * 1.6);
    if (age && reducedMotion.matches) continue;
    const arc = (i * 7) % 11;
    const drift = age * Math.sign(offset) * (0.38 + arc / 11);
    const fall = age * (age * 0.003 - 0.07 - arc * 0.008);
    c.save();
    c.translate(start + (i + 0.5) * cell + drift, y + fall * cell);
    if (age) c.rotate(age * (arc - 5) * 0.025);
    for (let j = 0; j < 2; j++) rect(c, (i + j) % 2 ? ink : "#fff", -cell / 2, j * cell, cell + 1, cell + 1);
    c.restore();
  }
}

function lasers(c: Context, s: Ski) {
  c.save();
  c.lineCap = "round";
  for (const shot of s.shots) {
    const a = project(s, shot.x, Math.max(0, shot.z - 15));
    const b = project(s, shot.x, shot.z);
    // Start airborne shots at the goggles and converge on the firing lane.
    const lift = project(s, 0, 0).y - pilotY(s, shot.lift);
    const start = a.y - lift * Math.max(0, 1 - Math.max(0, shot.z - 15) / 54);
    const end = b.y - lift * Math.max(0, 1 - shot.z / 54);
    const width = Math.max(4, skiSize() * 0.078);
    for (const side of [-1, 1]) {
      const x = a.x + side * skiSize() * 0.2;
      c.beginPath();
      c.moveTo(x, start);
      c.lineTo(x, end);
      c.strokeStyle = "#ba103b";
      c.lineWidth = width + 2;
      c.stroke();
      c.strokeStyle = "#ff5759";
      c.lineWidth = width;
      c.stroke();
      c.strokeStyle = "#fffdda";
      c.lineWidth = width * 0.45;
      c.stroke();
      glow(c, "#ff3649a8", x, end, width * 1.8);
    }
  }
  c.restore();
  if (s.bomb && !reducedMotion.matches) {
    const origin = project(s, s.x, 0),
      centerY = pilotY(s),
      t = 1 - s.bomb / 35;
    for (let i = 0; i < 28; i++) {
      const a = i * 2.4,
        r = W * t * (0.45 + (i % 5) * 0.1);
      const x = origin.x + Math.sin(a) * r,
        y = centerY + Math.cos(a) * r;
      rect(c, "#7fd7ff", x - 5, y - 5, 13, 13);
      rect(c, "#fff", x - 4, y - 6, 10, 9);
    }
  }
}

function hud(c: Context, sim: Sim) {
  const s = sim.ski;
  drawHUD(c, sim);
  const mid = W / 2,
    size = W < 800 ? 12 : 14;
  const route = s.hard ? "EXPERT 2X" : slopeAt(s.distance).inner ? "SCENIC" : trails[s.stage];
  const title = s.finish ? "FINISHED" : !s.bossHp ? "FINAL JUMP" : route;
  const color = s.finish ? gold : s.stage === 4 ? red : s.hard ? gold : ice;
  board(c, title, mid, 86, size, color);
  board(c, Math.round(s.speed * 42) + " MPH", 62, 86, 12, gold, 112);
  board(c, "STARS " + s.stars, W - 64, 86, 12, gold, 112);
  const bar = Math.min(W * 0.44, 388);
  rect(c, ink, mid - bar / 2, 99, bar, 10);
  rect(
    c,
    color,
    mid - bar / 2 + 2,
    101,
    (bar - 4) * (!s.bossHp ? 1 : s.stage === 4 ? s.bossHp / BOSS_HEALTH : s.distance / PURSUIT),
    6,
  );
  if (s.finish > 104 && s.finish < 260 && !s.air) {
    board(c, "WINTER PARK", mid, H * 0.59, Math.min(38, W / 18), gold);
    board(c, "YETI DOWN   " + s.tricks + " TRICKS", mid, H * 0.59 + 53, 17, ice);
    return;
  }
  let hint = s.notice ? s.message : "";
  const next = s.gates.find(g => g.at - s.distance < 210 &&
    (g.kind === "fork" || (g.kind === "ramp" && onTrail(s, g))));
  if (s.stage === 4) {
    if (s.finish) hint = "";
    else if (!s.bossHp) hint = s.air ? "CENTER + FIRE!" : "FINAL JUMP   GET CENTERED";
    else if (s.attack === "rage") hint = "AVALANCHE!";
    else if (s.attack === "stomp" || s.units.some(u => u.kind === "wave" && u.z > 0)) hint = "DODGE THE ICE!";
    else if (s.attack === "throw" || s.units.some(u => u.kind === "snowball" && u.z > 0)) hint = "SHOOT OR DODGE SNOWBALLS!";
    else hint = "LINE UP AND FIRE";
  } else if (next?.kind === "fork") hint = "< SCENIC    EXPERT 2X >";
  else if (s.air) hint = s.spin ? "360 SPIN" : "LEAN TO SPIN";
  else if (next && !hint) hint = "HIT THE RAMP";
  else if (s.frame < 154) hint = touch.matches ? "DRAG TO CARVE + FIRE" : "A/D CARVE    S TUCK    W BRAKE";
  else if (s.frame < 280) hint = touch.matches ? "DOWN TO TUCK   UP TO BRAKE" : "SPACE FIRE    X SNOWBOMB";
  if (hint)
    board(
      c,
      hint,
      mid,
      touch.matches && W < H ? (s.air ? H - 105 : 139) : H - 25,
      size,
      gold,
      touch.matches && W > H ? W * 0.54 : W - 14,
    );
}

export function drawSki(c: Context, sim: Sim) {
  const s = sim.ski;
  c.imageSmoothingEnabled = false;
  drawSlope(c, s);
  const gates = visibleGates(s);
  const fork = gates.find((gate) => gate.kind === "fork");
  if (fork) drawSplit(c, s, fork.at - s.distance);
  for (const gate of gates) drawGate(c, s, gate);
  if (s.stage === 4) pursuit(c, s);
  for (const u of s.units) warning(c, s, u);
  for (const u of s.units) actor(c, s, u);
  lasers(c, s);
  drawSkier(c, s, sim.player, sim.damageImmunity);
  drawBlastRings(c);
  drawParticles(c);
  hud(c, sim);
}
