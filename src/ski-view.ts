import { CANVAS_W as W, CANVAS_H as H } from "./types";
import type { Sim } from "./sim";
import { drawHUD } from "./hud";
import { drawSlope } from "./ski-slope-view";
import { drawSkier, pilotY, skiSize } from "./ski-pilot-view";
import { drawGate, drawSplit, board } from "./ski-gates-view";
import { drawSkiEnemy } from "./ski-enemies-view";
import { drawYeti } from "./ski-yeti-view";
import { visibleGates } from "./ski-course";
import { BOSS_HEALTH, PURSUIT, YETI_Z, project, trails, type Ski, type SkiUnit } from "./ski-route";
import { drawBlastRings, drawParticles } from "./effects";
import { rect, glow, type Context } from "./denver-sky-view";
import { reducedMotion } from "./flatirons-view";

const ice = "#7aeeff",
  red = "#ff3355",
  gold = "#ffd052",
  ink = "#101539";
const touch = matchMedia("(pointer: coarse)");
function actor(c: Context, s: Ski, u: SkiUnit) {
  const p = project(s, u.x, u.z);
  // Rescue distant silhouettes before the normal perspective curve takes over.
  // Lane positions and hitboxes stay in world coordinates.
  const scale = p.scale + Math.min(p.scale * 1.25, 0.14) * Math.max(0, 1 - p.scale * 1.5);
  let h = Math.min(W * 0.24, H * 0.215) * scale;
  let bottom = p.y;
  switch (u.kind) {
    case "wall":
    case "wave":
      h = p.half * 0.2;
      break;
    case "snowball":
      h *= 0.72;
      break;
    case "log":
      h = p.half * 0.135;
      break;
    case "dynamite":
      h *= 0.65;
      bottom -= Math.max(0, 1 - u.age / 44) * H * 0.18;
      break;
    case "goblin":
      bottom -= Math.min(H * 0.25, h * 1.12);
      // The goblin hangs from a moving carriage crossing the trail.
      const cable = bottom - h * 1.18;
      rect(c, ink, p.x - p.half * 2, cable, p.half * 4, 2);
      rect(c, ink, p.x - h * 0.13, cable - h * 0.04, h * 0.26, h * 0.12);
      rect(c, ink, p.x - 1, cable, 2, h * 0.4);
      break;
  }
  rect(c, "#294c8b66", p.x - h * 0.51, p.y - 2, h * 1.02, h * 0.046);
  drawSkiEnemy(c, u.kind, p.x, bottom, h, reducedMotion.matches ? 0 : s.frame, !!u.hit, u.dir);
}

function pursuit(c: Context, s: Ski) {
  const p = project(s, s.bossX, YETI_Z - Math.min(95, s.finish));
  const size = Math.min(W * 0.52, H * 0.34) * (1 + Math.min(75, s.finish) / 260);
  if (s.bossHp > 0 && s.bossHp <= 22 && !reducedMotion.matches) {
    for (let i = 0; i < 64; i++) {
      const x = ((i * 0.618) % 1) * W;
      const y = H * 0.33 + Math.sin(i * 0.28 + s.frame * 0.09) * 19;
      rect(c, i % 3 ? "#dbecffab" : "#ffffffbd", x - 14, y, 37, H * 0.094);
    }
  }
  if (s.finish > 110) return;
  const floor = p.y + size * 0.23;
  rect(c, "#4070a972", p.x - size * 0.4, floor - 4, size * 0.82, 10);
  drawYeti(c, p.x, floor, size, reducedMotion.matches ? 0 : s.frame, !!s.bossHit, s.attack);
  if (!s.bossHp) finishLine(c, s.finish);
}

function finishLine(c: Context, frame: number) {
  const span = Math.min(W * 0.74, H * 1.15);
  const start = (W - span) / 2;
  const y = Math.max(148, H * 0.35);
  const cell = span / 32;
  for (const x of [start, start + span]) {
    rect(c, ink, x - 6, y - cell, 12, H * 0.35);
    rect(c, red, x - 3, y - cell, 6, H * 0.35);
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
    for (let j = 0; j < 2; j++)
      rect(c, (i + j) % 2 ? ink : "#fff", -cell / 2, j * cell, cell + 1, cell + 1);
    c.restore();
  }
}

function lasers(c: Context, s: Ski) {
  c.save();
  c.lineCap = "round";
  for (const shot of s.shots) {
    const a = project(s, shot.x, Math.max(0, shot.z - 15));
    const b = project(s, shot.x, shot.z);
    const elevation = skiSize() * 0.67 + shot.lift * H * 0.185;
    for (const side of [-1, 1]) {
      const offset = side * skiSize() * 0.2;
      c.beginPath();
      c.moveTo(a.x + offset * a.scale, a.y - elevation * a.scale);
      c.lineTo(b.x + offset * b.scale, b.y - elevation * b.scale);
      c.strokeStyle = red;
      c.lineWidth = Math.max(3, 8 * a.scale);
      c.stroke();
      c.strokeStyle = "#fffdda";
      c.lineWidth = Math.max(1, 3 * a.scale);
      c.stroke();
      glow(c, "#ff3649a8", b.x + offset * b.scale, b.y - elevation * b.scale, Math.max(5, 13 * b.scale));
    }
  }
  c.restore();
  if (s.bomb && !reducedMotion.matches) {
    const origin = project(s, s.x, 0),
      t = 1 - s.bomb / 35;
    for (let i = 0; i < 56; i++) {
      const a = i * 2.4,
        r = W * t * (0.45 + (i % 5) * 0.1);
      const x = origin.x + Math.sin(a) * r,
        y = pilotY(s) + Math.cos(a) * r;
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
  const title =
    s.finish ? "FINISHED" : !s.bossHp ? "FINAL JUMP"
      : s.stage === 4 ? (s.reverse ? "LOOK BACK" : "YETI CHASE") : s.hard ? "EXPERT CUT" : trails[s.stage];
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
  if (s.finish > 104) {
    board(c, "WINTER PARK", mid, H * 0.39, Math.min(38, W / 18), gold);
    board(c, "YETI DOWN   " + s.tricks + " TRICKS", mid, H * 0.39 + 53, 17, ice);
    return;
  }
  let hint = s.notice ? s.message : "";
  const next = s.gates.find((g) => g.at - s.distance < 178 && (g.kind === "ramp" || g.kind === "fork"));
  if (s.stage === 4) {
    if (s.finish) hint = "";
    else if (!s.bossHp) hint = s.air ? "CENTER + FIRE!" : "FINAL JUMP   GET CENTERED";
    else if (s.reverse)
      hint =
        s.attack === "stomp"
          ? "STOMP!   DODGE THE WAVE"
          : s.attack === "throw"
            ? "WATCH THE LOG!"
            : "LINE UP AND FIRE";
    else hint = "AVALANCHE   DODGE!";
  } else if (s.air) hint = s.spin ? "360 SPIN" : "LEAN TO SPIN";
  else if (next?.kind === "fork")
    hint = s.x > 0 ? "EXPERT   DOUBLE POINTS" : "SCENIC   RIGHT FOR EXPERT";
  else if (next && !hint) hint = "HIT THE RAMP";
  else if (s.frame < 154) hint = touch.matches ? "DRAG TO CARVE + FIRE" : "A/D CARVE    W TUCK    S BRAKE";
  else if (s.frame < 280) hint = touch.matches ? "UP TO TUCK   DOWN TO BRAKE" : "SPACE FIRE    X SNOWBOMB";
  // In landscape the upper hint would cover the Yeti's face. Leave the
  // bottom corners free for the two touch buttons.
  const landscape = touch.matches && W > H && H < 720;
  if (hint && landscape) board(c, hint, mid, H - 30, size, gold, W * 0.54);
  else if (hint) board(c, hint, mid, touch.matches ? 139 : H - 23, size, gold);
}

export function drawSki(c: Context, sim: Sim) {
  const s = sim.ski;
  c.imageSmoothingEnabled = false;
  drawSlope(c, s);
  if (s.reverse) pursuit(c, s);
  const gates = visibleGates(s);
  const fork = gates.find((gate) => gate.kind === "fork");
  if (fork) drawSplit(c, s, fork.at - s.distance);
  const units = s.units.slice().sort((a, b) => a.z - b.z);
  while (gates.length || units.length) {
    if (
      !units.length ||
      (gates.length && gates[gates.length - 1].at - s.distance > units[units.length - 1].z)
    )
      drawGate(c, s, gates.pop()!);
    else actor(c, s, units.pop()!);
  }
  lasers(c, s);
  drawSkier(c, s, sim.player, sim.damageImmunity);
  drawBlastRings(c);
  drawParticles(c);
  hud(c, sim);
}
