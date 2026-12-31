import { drawPilotHead } from "./dialog-portrait-view";
import { geode } from "./guardians-view";
import { CANVAS_W as W, CANVAS_H as H } from "./types";
import { type Sim } from "./sim";
import { drawHUD } from "./hud";
import { getEyePositions } from "./player";
import { drawBlastRings, drawParticles } from "./effects";
import { rect, glow, type Context } from "./denver-sky-view";
import { board } from "./ski-gates-view";
import { reducedMotion } from "./flatirons-view";
import { drawHeadBurst } from "./explosion-view";
import {
  GORGE, RIFTMAW, FINAL_FALL_Z, bank, health, lift, raftScale, unitScale, riverPoint, submerged, eyeOpen, type Unit,
} from "./river-route";
import { hidden } from "./river";
import { canyon, bridge } from "./river-canyon-view";
import { bossView } from "./river-boss-view";
import {
  ink,
  white,
  foam,
  red,
  gold,
  raft,
  timber,
  helmet,
  fish,
  riftling,
  golem,
  ram,
  turtle,
  rock,
  raider,
  nugget,
} from "./river-sprites-view";

const touch = matchMedia("(pointer: coarse)");
function waterfall(c: Context, y: number, t: number) {
  const half = riverPoint(0, 0).half;
  const h = riverPoint(0, 66).y - riverPoint(0, 0).y;
  const w = (half * 2.12) / 88;
  for (let i = 0; i < 88; i++) {
    const x = W / 2 - half * 1.06 + i * w;
    const top = y + Math.sin(i * 8) * 4,
      bottom = y + h + Math.sin(i * 0.4) * 9;
    rect(c, ["#0f699f", "#139fca", "#22b5d5", "#5de8eb"][(i * 7) % 4], x, top, w + 1, bottom - top);
    const drop = (i * 71 + t * 5) % h;
    rect(c, i % 3 ? foam : white, x, top + drop, w, Math.min(0.3 * h, h - drop));
    rect(c, foam, x, top - 6, w + 1, 13 + (i % 5) * 2);
    rect(c, white, x, top - 9, w + 1, 11);
    const spray = (t * 0.75 + i * 13) % 26;
    rect(c, foam, x, bottom - spray, w + 1, 26 + spray);
    rect(c, white, x, bottom - spray * 0.75, w + 1, spray + 13);
    rect(c, white, x, bottom - spray - 7, w, 4);
  }
}

function actor(c: Context, u: Unit, t: number) {
  const p = riverPoint(u.x, u.z);
  const size = unitScale(p.half);
  if (u.kind === "bridge") return bridge(c, p.y);
  if (u.kind === "falls") return waterfall(c, p.y, t);
  if (u.kind === "fork") {
    board(c, "SCENIC", W / 2 - p.half * 0.55, p.y, 12, foam);
    board(c, "FAST 2X", W / 2 + p.half * 0.55, p.y, 12, gold);
    return;
  }
  c.save();
  c.translate(p.x, p.y);
  c.scale(size, size);
  if (u.hit) c.globalAlpha = 0.65;
  if (hidden(u) || u.kind === "shadow") {
    if (u.kind === "shadow") c.scale(4, 4);
    c.globalAlpha = 0.48;
    for (let i = -3; i <= 3; i++) rect(c, ink, -7 + i * i * 0.45, i, 15 - i * i * 0.9, 1);
    rect(c, ink, 6, -3, 3, 7);
    c.globalAlpha = 1;
    for (let i = 0; i < 9; i++)
      rect(c, foam, Math.sin(i * 8) * 6, 4 - ((i * 5 + t * 0.14) % 12), 1 + (i % 2), 1);
    c.restore();
    return;
  }
  if ((bank.has(u.kind) || u.kind === "pirate") && u.age < 56) {
    c.save();
    c.scale(1 / size, 1 / size);
    c.strokeStyle = "#ffda61";
    c.lineWidth = 3;
    c.setLineDash([6, 6]);
    c.beginPath();
    c.moveTo(0, 0);
    const spot = riverPoint(u.target, 0);
    c.lineTo(spot.x - p.x, spot.y - p.y);
    c.stroke();
    c.restore();
  }
  if (u.kind !== "whirlpool" && u.kind !== "surge" && u.kind !== "wave") rect(c, "#10305893", -7, 3, 14, 3);
  switch (u.kind) {
    case "rock":
      c.scale(1.32, 1.32);
      rock(c);
      for (let i = 0; i < 11; i++)
        rect(c, i % 2 ? foam : white, Math.sin(i * 40) * 9, 4 + Math.sin(t * 0.18 + i) * 2, 3, 1);
      break;
    case "whirlpool":
      for (let j = 0; j < 4; j++) {
        for (let i = 0; i < 38; i++) {
          const a = t * 0.056 + j * 1.57 + i * 0.081;
          rect(
            c,
            i < 14 ? ink : i < 29 ? "#0c4e78" : foam,
            Math.cos(a) * i * 0.65 - 2,
            Math.sin(a) * i * 0.52,
            4,
            3,
          );
        }
      }
      break;
    case "log":
      c.rotate(Math.sin(t / 31) * 0.26);
      timber(c, -17, -3, 34);
      break;
    case "fish":
      c.translate(0, -7 * Math.sin(Math.max(0, u.z) * 0.035));
      c.scale(u.vx > 0 || (!u.vx && u.origin < 0) ? -1.35 : 1.35, 1.35);
      fish(c);
      break;
    case "turtle":
      turtle(c);
      break;
    case "ram":
      c.scale(1.6, 1.6);
      ram(c);
      break;
    case "golem":
      c.scale(1.6, 1.6);
      golem(c);
      if (u.age < 56) fish(c, 0, -10);
      break;
    case "riftling":
      riftling(c);
      if (u.age < 56) timber(c, -15, 10, 30);
      break;
    case "plasma":
      glow(c, "#ff4c33cf", 0, 0, 13);
      for (let i = -5; i <= 5; i++) {
        const h = 6 - Math.abs(i);
        rect(c, ink, i, -h - 1, 1, h * 2 + 3);
        rect(c, red, i, -h, 1, h * 2 + 1);
        if (h > 2) rect(c, gold, i, 2 - h, 1, h * 2 - 3);
        if (h > 3) rect(c, white, i, 3 - h, 1, h * 2 - 5);
      }
      break;
    case "ski":
    case "pirate":
    case "kayak": {
      const pirate = u.kind === "pirate";
      if (u.kind === "ski") c.rotate(Math.sin(u.age / 39) * 1.1 * Math.sign(u.origin));
      const w = pirate ? 14 : 6;
      for (let i = -12; i < 13; i++) {
        const dx = w - Math.floor(i * i * (pirate ? 0.035 : 0.032));
        rect(c, ink, -dx, i, 2 * dx + 1, 1);
        if (Math.abs(i) < 11)
          rect(c, pirate ? "#47587a" : u.kind === "ski" ? "#c248f1" : red, 1 - dx, i, 2 * dx - 1, 1);
      }
      // Paired thrusters frame the pilot without covering the bow.
      for (const side of [-1, 1]) {
        const x = side * (w + 1);
        rect(c, ink, x - 2, 1, 5, 10);
        rect(c, geode.M, x - 1, 2, 3, 6);
        rect(c, geode.L, x - 1, 2, 3, 2);
        rect(c, geode.C, x - 1, 9, 3, 2);
      }
      rect(c, white, -2, -10, 5, 1);
      if (pirate) raider(c, -7, 0);
      raider(c, pirate ? 7 : 0, 0);
      for (let i = 0; i < 10; i++) rect(c, foam, Math.sin(i * 3.3) * 7, 12 + ((t / 3 + i * 7) % 12), 2, 4);
      break;
    }
    case "surge":
    case "wave":
      for (let i = -18; i <= 18; i++) {
        const y = Math.sin(i * 0.44 + t / 7) * 1.4 + Math.sin(i * 1.7) * 1.2 + 0.009 * i * i;
        rect(c, "#105192", i, y - 4, 1, 10);
        rect(c, u.kind === "wave" ? foam : "#ff5964", i, y - 4, 1, 7);
        rect(c, white, i, y - 4, 1, 3);
      }
      if (u.kind === "wave")
        for (let j = 0; j < 2; j++)
          for (let i = -4; i < 5; i++) rect(c, gold, i, 1 + j * 4 - Math.abs(i), 1, 2);
      break;
    case "gold":
      glow(c, "#ffb50c95", 0, 0, 9);
      nugget(c);
      rect(c, white, 3, -4, 3, 1);
      rect(c, white, 4, -5, 1, 3);
      break;
    case "cooler":
      rect(c, ink, -9, -7, 18, 14);
      rect(c, red, -8, -4, 16, 10);
      rect(c, white, -8, -6, 16, 2);
      rect(c, white, -4, 0, 8, 2);
      rect(c, white, -1, -3, 2, 8);
      break;
    case "barrel":
      rect(c, ink, -7, -9, 14, 18);
      rect(c, "#2878fa", -6, -8, 12, 16);
      for (const y of [-6, 5]) rect(c, white, -6, y, 12, 2);
      for (const dx of [-3, 0, 3]) rect(c, foam, dx, -2, 1, 5);
      break;
  }
  c.restore();
}

function pilot(c: Context, sim: Sim, t: number, burstAge?: number) {
  const r = sim.river,
    p = riverPoint(r.x, 0);
  const air = lift(r) * (reducedMotion.matches ? 0.23 : 1);
  const size = raftScale(p.half);
  const scale = size * (1 + air * 0.4);
  const y = Math.max(113 + (11 + air * 3) * scale, p.y - 9 * size - air * size * 9);
  const eyes = getEyePositions(sim.player, 0, 0).map((eye) => ({
    x: (eye.x * 16) / sim.player.width,
    y: (eye.y * 16) / sim.player.height,
  }));
  for (const shot of r.shots) {
    const a = riverPoint(shot.x, shot.z),
      b = riverPoint(shot.x - shot.vx, shot.z - 12);
    for (const eye of eyes) {
      const x = eye.x * scale;
      const end = a.y - (p.y - y - (eye.y - air * 3) * scale) * Math.max(0, 1 - shot.z / 36);
      const start = b.y - (p.y - y - (eye.y - air * 3) * scale) * Math.max(0, 1 - (shot.z - 12) / 36);
      c.beginPath();
      c.moveTo(b.x + x, start);
      c.lineTo(a.x + x, end);
      c.strokeStyle = "#b01748";
      c.lineWidth = size * 2.8;
      c.stroke();
      c.strokeStyle = "#ff5665";
      c.lineWidth = size * 2;
      c.stroke();
      c.strokeStyle = white;
      c.lineWidth = size * 0.92;
      c.stroke();
    }
  }
  c.save();
  c.translate(p.x, p.y);
  c.scale(size, size);
  rect(c, "#0a345f98", -14, -5, 28, 16);
  if (!air)
    for (let i = 0; i < 44; i++) {
      const f = ((i * 19 + t) % 47) / 47,
        burst = r.splash / 24;
      const x = (i % 2 ? 1 : -1) * (11 + f * (11 + burst * 26) + Math.sin(i * 3.7) * f * 6) - r.vx * f * 460;
      rect(c, i % 3 ? white : foam, x, 8 - f * (27 + (i % 11)) * r.speed, 1 + (i % 3), 1 + (i % 4));
    }
  c.restore();
  c.save();
  c.translate(p.x, y);
  c.scale(scale, scale);
  if (!reducedMotion.matches) c.rotate(-r.vx * 4);
  if (sim.damageImmunity && sim.damageImmunity % 10 < 5) c.globalAlpha = 0.66;
  raft(c, 0, 8);
  for (const side of [-1, 1]) {
    c.save();
    c.translate(side * 8, 7);
    c.rotate(side * (0.45 + Math.sin(t * 0.18 + side) * 0.47 - air * 1.3));
    rect(c, ink, side === 1 ? 0 : -12, -1, 13, 3);
    rect(c, white, side === 1 ? 0 : -11, 0, 12, 1);
    rect(c, ink, side === 1 ? 10 : -17, -2, 7, 5);
    rect(c, red, side === 1 ? 11 : -16, -1, 5, 3);
    c.restore();
  }
  rect(c, ink, -8, 4, 16, 7);
  rect(c, "#ff6c19", -7, 5, 14, 5);
  for (const x of [-5, 3]) {
    rect(c, ink, x, 5, 2, 5);
    rect(c, white, x, 7, 2, 1);
  }
  c.translate(0, -air * 3);
  if (burstAge !== undefined) {
    drawHeadBurst(c, sim.player.image, burstAge, 0, 0, 16);
    c.restore();
    return;
  }
  drawPilotHead(c, sim.player, -8, -8, 16, 16);
  helmet(c, 0, -6);
  if (sim.player.firing)
    for (const eye of eyes) {
      glow(c, "#ff0932ef", eye.x, eye.y, 4);
      rect(c, white, eye.x - 0.7, eye.y, 1.5, 1);
    }
  c.restore();
}

function labels(c: Context, sim: Sim) {
  drawHUD(c, sim);
  const r = sim.river,
    b = r.boss,
    d = r.distance;
  const title = r.finish
    ? "RIVER CLEAR"
    : b
      ? b.phase === "trout"
        ? "TROUTZILLA"
        : "RIFTMAW"
      : d < 850
        ? "THE PUT-IN"
        : d < 1960
          ? "BROWNS CANYON"
          : d < 2730
            ? "THE NARROWS"
            : d < GORGE
              ? "THE FALLS"
              : "ROYAL GORGE";
  const mid = W / 2,
    size = W < 800 ? 12 : 14,
    bar = Math.min(358, W * 0.42);
  board(c, title, mid, 86, size, b ? red : foam);
  board(c, "GOLD " + r.gold, 64, 86, 12, gold, 110);
  if (!sim.spreadTimer) board(c, Math.round(18 * r.speed) + " MPH", W - 64, 86, 12, foam, 110);
  const sum = (a: number[]) => a.reduce((v, h) => v + h, 0);
  rect(c, ink, mid - bar / 2, 98, bar, 10);
  rect(
    c,
    b ? red : foam,
    mid - bar / 2 + 2,
    100,
    (bar - 4) * (r.finish ? 1 : b ? sum(b.hp) / sum(health[b.phase]) : d / RIFTMAW),
    6,
  );
  if (r.finish) {
    if (r.finish > 183) board(c, "RIFTMAW DOWN!", mid, H * 0.59, Math.min(28, W / 19), gold);
    return;
  }
  let hint = r.notice ? r.message : "";
  if (b)
    hint =
      b.phase === "trout"
        ? submerged(b)
          ? "WATCH THE BUBBLES"
          : "FIRE AT TROUTZILLA"
        : eyeOpen(b)
          ? "HIT THE EYE!  DODGE RED WAVES"
          : "SHATTER THE GLOWING FINS";
  else if (!hint) {
    if (r.air) hint = "AIRBORNE";
    else if (r.units.some((u) => u.kind === "falls" && u.z > 0)) hint = "WATERFALL AHEAD!";
    else if (r.units.some((u) => u.kind === "wave" && u.z > 0)) hint = "RIDE THE GOLD ARROWS";
    else if (r.units.some((u) => u.kind === "whirlpool" && u.z > 0)) hint = "PADDLE AWAY FROM THE SPIRAL";
    else if (r.units.some((u) => u.kind === "shadow" && u.z > 0)) hint = "SOMETHING BELOW...";
    else if (d < 190) hint = touch.matches ? "DRAG TO PADDLE + FIRE" : "A/D STEER   S PADDLE   W BRAKE";
    else if (d < 360) hint = touch.matches ? "TAP BOMB FOR WATER BLAST" : "SPACE FIRE   X WATER BLAST";
  }
  if (hint)
    board(
      c,
      hint,
      mid,
      touch.matches && W < H ? 135 : H - 24,
      size,
      gold,
      touch.matches && W > H ? W * 0.54 : W - 18,
    );
}
export function drawRiver(c: Context, sim: Sim, burstAge?: number) {
  const r = sim.river,
    t = reducedMotion.matches ? 0 : r.frame;
  c.imageSmoothingEnabled = false;
  canyon(c, r);
  for (const u of r.units) if (u.kind === "falls" || u.kind === "bridge") actor(c, u, t);
  if (r.boss?.phase === "riftmaw" && !r.finish) {
    const lip = FINAL_FALL_Z + Math.max(0, 64 - r.boss.age);
    waterfall(c, riverPoint(0, lip).y, t);
  }
  if (r.boss) bossView(c, r);
  for (const u of r.units) if (u.kind !== "falls" && u.kind !== "bridge") actor(c, u, t);
  pilot(c, sim, t, burstAge);
  drawBlastRings(c);
  drawParticles(c);
  labels(c, sim);
}
