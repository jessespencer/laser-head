import { CANVAS_H as H, CANVAS_W as W } from "./types";
import type { Sim } from "./sim";
import { getEyePositions } from "./player";
import { drawHUD } from "./hud";
import { drawBlastRings, drawParticles } from "./effects";
import { drawDetonator } from "./ordnance-view";
import { rect, type Context } from "./denver-sky-view";
import { snowfall } from "./denver-snow-view";
import { landscapeView } from "./train-landscape-view";
import { drawEngines, disc } from "./locomotive-view";
import { drawRaiders } from "./train-enemies-view";
import { exposed, scale, track, clamp, HILLS, CLIMB, SLIDE, TUNNEL, CHASE, DEPART, type Train } from "./train";
import { reducedMotion } from "./flatirons-view";

const cream = "#ffe5a1", aqua = "#91fbff", panel = "#070c28ed";
function label(c: Context, text: string, x: number, y: number, size: number, color: string, width = W - 40) {
  c.font = size + "px Circuit, monospace";
  c.fillStyle = color;
  c.textAlign = "center";
  c.fillText(text, x, y, width);
}

function powderBurst(c: Context, burst: NonNullable<Train["burst"]>) {
  const { age, x, y } = burst;
  c.save();
  c.globalAlpha = clamp((58 - age) / 24);
  for (let i = 0; i < 32; i++) {
    const a = i * 2.4, r = (1 - (1 - age / 58) ** 3) * (100 + (i * 63 % 180));
    c.save(); c.translate(x + Math.sin(a) * r, y + Math.cos(a) * r + age * age * 0.034);
    c.rotate(a + age * 0.07); c.scale(2, 2);
    const color = ["#ff395a", "#8af8f1", "#74ef9b", "#ffa144"][i % 4];
    switch (i % 6) {
      case 0: // crossed skis
        for (const k of [-1, 1]) {
          c.rotate(k > 0 ? 0.7 : -0.35);
          rect(c, color, -2, -9, 4, 19); rect(c, cream, -2, -6, 4, 3);
          rect(c, color, -1, -11, 4, 2);
        }
        break;
      case 1: // goggles
        rect(c, cream, -9, -4, 18, 7);
        for (const x of [-7, 1]) rect(c, "#176cad", x, -3, 6, 5);
        break;
      case 2: // mittens
        rect(c, color, -4, -5, 9, 10); rect(c, color, 4, -1, 4, 4);
        rect(c, "#fff", -4, 5, 9, 3);
        break;
      case 3: // cocoa
        rect(c, cream, 1, -4, 7, 7); rect(c, color, -6, -5, 11, 11);
        rect(c, "#60344b", -5, -5, 9, 2); rect(c, "#fff", -4, -7, 4, 3);
        break;
      case 4:
        for (let j = 0; j < 3; j++) { c.rotate(Math.PI / 3); rect(c, "#fff", -1, -7, 2, 14); }
        break;
      case 5:
        for (let j = 0; j < 4; j++) rect(c, "#34e29c", -2 - j, j * 3 - 6, 4 + j * 2, 3);
        rect(c, cream, -1, 6, 3, 3);
    }
    c.restore();
  }
  c.restore();
}

function instruments(c: Context, sim: Sim) {
  const { sectorFrame: f, train: t } = sim;
  const mid = W / 2, touch = matchMedia("(pointer: coarse)").matches;
  if (t.finish) {
    if (t.finish > 185) {
      c.globalAlpha = clamp((t.finish - 185) / 36);
      rect(c, panel, 0, H * 0.21 - 47, W, 91);
      label(c, "WINTER PARK", mid, H * 0.21 - 4, 32, cream);
      label(c, t.cars.filter(car => car.hp).length + " CARS SAVED   +" + t.bonus, mid, H * 0.21 + 26, 16, aqua);
    }
    return;
  }
  drawHUD(c, sim);
  if (f < 192) {
    const y = Math.max(138, H * 0.24);
    c.globalAlpha = clamp((192 - f) / 28);
    rect(c, panel, 0, y - 49, W, 94);
    label(c, "SECTOR 04 - SKI TRAIN", mid, y - 7, Math.min(32, W / 24), cream);
    label(c, "UNION STATION  >  WINTER PARK", mid, y + 24, 15, aqua);
    return;
  }
  const chapter = f < HILLS ? "ALL ABOARD" : f < CLIMB ? "FOOTHILLS" : f < SLIDE ? "THE CLIMB"
    : f < TUNNEL ? "AVALANCHE!" : f < CHASE ? "MOFFAT TUNNEL" : "PHANTOM EXPRESS";
  const title = t.phase === 3 ? "COLLISION IN " + Math.ceil((900 - t.phaseAge) / 60) : chapter;
  const danger = t.phase === 3 || f >= SLIDE && f < TUNNEL;
  const width = Math.min(W - 205, 275);
  rect(c, panel, mid - width / 2, 65, width, 28);
  label(c, title, mid, 84, 13, danger ? "#ff9076" : aqua, width - 14);
  if (t.phase) {
    const parts = t.targets.filter(u => ["wheel", "core", "furnace"].includes(u.kind));
    const hp = parts.reduce((n, u) => n + u.hp, 0);
    rect(c, panel, mid - width / 2, 93, width, 11);
    rect(c, "#ff5456", mid - width / 2 + 5, 94, (width - 10) * hp / [1, 58, 38, 55][t.phase], 6);
  }
  const power = t.escort ? "ESCORT" : t.railgun ? "RAILGUN" : t.plow ? "PLOW" : t.steam ? "STEAM" : "";
  const status = power || (t.hook ? "HOOKED" : t.jump ? "FLY" : t.cooldown ? "JUMP " + Math.ceil(t.cooldown / 60) : "JUMP OK");
  rect(c, panel, 0, 65, 100, 28);
  label(c, status, 50, 84, 11, cream, 93);
  let tip = "";
  if (f < DEPART + 220) tip = touch ? "DRAG TO AIM + FIRE" : "HOLD SPACE TO FIRE   W/S TO AIM";
  else if (f < 750) tip = "SHOOT GREEN CRATES FOR SUPPLIES";
  else if (f < HILLS) tip = touch ? "TAP JUMP TO FLY" : "DOUBLE W TO JUMP   H TO WHISTLE";
  else if (f < HILLS + 260) tip = touch ? "DRAG SIDEWAYS TO CHANGE SPEED" : "A/D TO BRAKE OR ACCELERATE";
  else if (f >= CLIMB && f < CLIMB + 240) tip = "BREAK THE BOULDERS";
  else if (f >= SLIDE && f < TUNNEL) tip = f > TUNNEL - 200 ? "BLAST THE BARRICADE!" :
    touch ? "DRAG RIGHT TO OUTRUN THE SNOW" : "HOLD D TO OUTRUN THE SNOW";
  else if (f >= TUNNEL && f < CHASE) tip = "WATCH THE CEILING";
  else if (t.phase === 1) tip = "SHOOT BOTH WHEELS";
  else if (t.phase === 2) tip = t.targets.some(u => u.kind === "furnace" && exposed(t, u))
    ? "FURNACE OPEN!" : "BREAK THE CLAWS";
  else if (t.phase === 3) tip = "DESTROY THE CORE!";
  if (t.vent) {
    const safe = t.jump || (t.duck ? t.lift <= -0.18 : t.lift >= 0.53);
    tip = (t.duck ? touch ? "DRAG DOWN" : "DUCK - S" : touch ? "DRAG UP" : "RISE - W") +
      (safe ? "   SAFE" : "   STEAM!");
  }
  if (tip) {
    const y = touch ? 132 : H - 24;
    const span = Math.min(W - 18, tip.length * 12 + 28);
    rect(c, panel, mid - span / 2, y - 18, span, 25);
    label(c, tip, mid, y, 12, cream, span - 14);
  }
  for (const m of sim.chainNotices) {
    const x = clamp(m.x, 109, W - 109), y = Math.max(130, m.y - 124 + m.life);
    rect(c, panel, x - 103, y - 18, 206, 24);
    label(c, m.text, x, y, 12, cream, 198);
  }
}
export function drawTrain(c: Context, sim: Sim) {
  const { train: t, sectorFrame: f, player } = sim;
  c.imageSmoothingEnabled = false;
  landscapeView(c, t, f);
  if (t.steam) {
    const x = t.cab * W;
    for (let i = 0; i < 45; i++) {
      const y = track(t, x) - (t.steam * 7 + i * 22) % H;
      disc(c, "#c5efff88", x + Math.sin(i * 7) * 78, y, 18 + i % 12);
    }
  }
  drawEngines(c, sim);
  drawRaiders(c, t, f);
  if (t.vent) {
    const s = scale(), cab = t.cab * W, y = track(t, cab) - (t.duck ? 91 : 57) * s;
    const safe = t.jump || (t.duck ? t.lift <= -0.18 : t.lift >= 0.53);
    const color = safe ? "#7affce" : "#ff535e";
    const x = W - 54 * s;
    rect(c, "#141633", x, y - 22 * s, W - x, 44 * s);
    for (let i = 0; i < 5; i++) rect(c, i % 2 ? "#455778" : cream, x + i * 10 * s, y - 18 * s, 6 * s, 36 * s);
    if (t.vent > 16) {
      const length = (112 - t.vent) / 96;
      rect(c, "#ff40522e", cab - 38, y - 16 * s, x - cab + 38, 32 * s);
      for (let i = x; i > cab; i -= 22) rect(c, color, i, y, 14, 3);
      rect(c, color, x - (x - cab) * length, y - 2, (x - cab) * length, 5);
      const above = t.duck ? 1 : -1;
      for (let j = 0; j < 4; j++)
        rect(c, color, cab - 49 * s - 12 + j * 3, y + above * (45 * s + j * 4), 24 - j * 6, 4);
    } else {
      for (let i = 0; i < 29; i++)
        disc(c, "#c4edffc0", x - i * (x - cab + 45) / 28, y + Math.sin(i + f) * 5, Math.round(s * (11 + i % 6)));
    }
  }
  for (const beam of t.beams) {
    for (const eye of beam.ally ? [{ x: W * 0.18, y: H * 0.54 - 32 * scale() }] : getEyePositions(player)) {
      c.beginPath(); c.moveTo(eye.x, eye.y); c.lineTo(beam.x, beam.y);
      c.strokeStyle = beam.ally || t.railgun ? "#25faff" : "#ff244e";
      c.lineWidth = t.railgun ? 14 : 5; c.stroke();
      c.strokeStyle = "#ffffe6"; c.lineWidth = t.railgun ? 6 : 1.6; c.stroke();
    }
  }
  drawDetonator(c, sim);
  drawParticles(c);
  drawBlastRings(c);
  if (t.burst && !reducedMotion.matches) powderBurst(c, t.burst);
  if (f < TUNNEL || t.finish > 148) snowfall(c, f, W, H, f >= SLIDE && !t.finish, 1);
  instruments(c, sim);
}
