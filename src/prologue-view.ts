import { terminal } from "./airport-landscape-view";
import { drawFleet } from "./fleet-view";
import { bells } from "./aspen-bells-view";
import { drawBlucifer } from "./blucifer-view";
import { horseEye, type HorsePose } from "./blucifer";
import { airportCuts, missionCuts } from "./cinematic";
import { glow, layer, rect, round, sceneSize, type Context } from "./denver-sky-view";
import { drawNightRange } from "./flatirons-view";
import { pixelSprite } from "./guardians-view";
import { createPlayer, getEyePositions } from "./player";
import { drawPortal, portalLight } from "./portal-view";
import type { EyeOffsets } from "./types";

const ink = "#090522", steel = "#575089", ice = "#c8f3ff", white = "#fffbe9";
const fire = "#ff2249", sun = "#ffad4a", cyan = "#40fff6", violet = "#933af3";
const lakeFraming = 0.84;
const ease = (t: number) => {
  const f = Math.min(1, Math.max(0, t));
  return f * f * (3 - 2 * f);
};

// Each pair of shots shares an establishing frame. Repaint it on resize,
// but keep the windows, stars and mountain reflections fixed during the move.
function backdrop(w: number, h: number, light: boolean, airport: boolean) {
  const c = layer(w, h);
  c.imageSmoothingEnabled = false;
  drawNightRange(c, w, h, 0);
  if (!airport) {
    const lake = bells(w, h, lakeFraming);
    c.drawImage(lake.peaks, -lake.pan, 0);
    c.drawImage(lake.hills, -lake.sweep, 0);
  }
  if (light) rect(c, "#ffc69e18", 0, 0, w, h);
  const scene = airport ? { tents: terminal() } : { rifts: layer(w, h) };
  return { w, h, light, airport, image: c.canvas, ...scene };
}
let scenery: ReturnType<typeof backdrop> | undefined;

function ray(c: Context, x: number, y: number, dx: number, dy: number, intensity: number) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + dx, y + dy);
  for (const [color, width] of [[fire + "88", 5], [fire, 3], [white, 1]] as const) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  glow(c, fire, x, y, 19 * intensity);
  c.fillStyle = white;
  c.fillRect(x - 2.5, y - 1.5, 5, 3);
}

// Time the cuts to the opening score. The final move through the portal
// continues across the first caption change, without resetting the camera.
const closeUp = airportCuts.eye / 1000, wide = airportCuts.beam / 1000, impact = airportCuts.impact / 1000;
const opening = airportCuts.fleet / 1000, flyby = airportCuts.lake / 1000 - opening;
const jet = pixelSprite([
  ".R..........................",
  ".WW........SWW..............",
  "..WS........SSWW............",
  "..WWW........SSWW...........",
  "...WWWWWWWWWWWWWWWWWWWWW....",
  "..WWWSWSWSWSWSWSWSWSW##WW...",
  "WWSSSSSWWWWWWWWWWWWWWWWWWWY.",
  "....SSSSSSSSSWWWSSSSSSSSSS..",
  "...........WWWW.SSS.........",
  ".........RWWW...............",
], { S: steel, W: ice, R: fire, Y: white });

// Track along the runway. The far range barely shifts as the lamps race by.
function airfield(c: Context, sky: HTMLCanvasElement, tents: HTMLCanvasElement, sec: number) {
  const { width: w, height: h } = sky;
  const drift = ease(sec / closeUp);
  const ground = h * (0.81 + drift * 0.05);
  const span = Math.min(w * 0.75, h * 1.25) * (0.96 + 0.12 * drift);
  const roof = span * tents.height / tents.width;
  c.drawImage(sky, -0.04 * drift * w, 0, w + 0.05 * drift * w, h);
  if (sec < closeUp) {
    const flight = sec / closeUp;
    c.save();
    c.translate(w * (0.95 * flight - 0.06), h * (0.54 - 0.51 * flight));
    c.rotate(-0.27);
    for (let i = 0; i < 30; i++) {
      rect(c, "#c5ceff42", -18 - i * 2, Math.sin(i / 4), 2);
      rect(c, "#c5ceff2b", -18 - i * 2, 4 + Math.sin(i / 3), 2);
    }
    c.drawImage(jet, -14, -5);
    glow(c, fire, -13, -5, 3 + 3 * Math.sin(sec * 4));
    glow(c, white, 12, 1, 4);
    c.restore();
  }
  c.save();
  c.translate(0, ground);
  c.imageSmoothingEnabled = true;
  c.drawImage(tents, w * (0.42 - drift * 0.12) - span / 2, -roof, span, roof);
  rect(c, ink, 0, 0, w, h);
  rect(c, steel, 0, 0, w, 2);
  rect(c, "#231e4a", 0, 4, w, round(h * 0.06));
  for (let i = -22; i < w; i += 22) {
    const x = i - (drift * 93) % 22 + 22;
    c.fillStyle = sun;
    c.fillRect(x, 0, 3, 1);
    glow(c, sun + "a6", x, 0, 7);
    c.fillStyle = "#ac9ec7";
    c.fillRect(i - (drift * 180) % 22 + 22, 8, 12, 1);
  }
  c.restore();
  for (let i = -48; i < w; i += 48) {
    const x = i - (drift * 310) % 48 + 48;
    glow(c, "#288aff", x, h - 3, 9);
    c.fillStyle = ice;
    c.fillRect(x - 3, h - 4, 6, 2);
  }
}

// Resolve the joints at one sprite pixel per unit. Scaling the pose itself
// can flip a half-pixel hoof between two rows as the camera moves.
function statue(c: Context, pose: HorsePose) {
  c.save();
  c.translate(pose.x, pose.ground);
  c.scale(pose.scale * 4, pose.scale * 4);
  drawBlucifer(c, { ...pose, x: 0, ground: 0, scale: 0.25 });
  c.restore();
}

// Hold the socket in frame while the red light blooms over the sculpture.
function ignition(c: Context, sky: HTMLCanvasElement, sec: number, pose: HorsePose) {
  const { width: w, height: h } = sky;
  const dolly = (sec - closeUp) / (wide - closeUp);
  const heat = ease((sec - closeUp) * 1.65);
  const move = ease(dolly);
  const unit = Math.min(w, h) * (0.034 + 0.032 * move);
  const x = w * (0.59 - 0.09 * move), y = h * 0.48;
  c.drawImage(sky, -w, -h / 2, w * 2.5, h * 3);
  statue(c, { ...pose, scale: unit / 4, x: x + 25 * unit, ground: y + 85 * unit, sleeping: true });
  rect(c, "#09052255", 0, 0, w, h);
  if (heat <= 0) return;
  c.save();
  c.globalAlpha = heat;
  glow(c, fire + "ba", x, y, unit * 13);
  glow(c, "#ff142b", x, y, unit * 6);
  const r = unit * (0.55 + heat * 0.7);
  c.fillStyle = "#ff0928";
  c.beginPath();
  c.ellipse(x, y, 1.9 * r, r, -0.2, 0, Math.PI * 2);
  c.fill();
  glow(c, "#ff8264", x, y, r * 1.65);
  glow(c, white, x, y, r * 1.15);
  glow(c, white, x, y, r * 0.83);
  const glint = r * 0.32;
  c.fillStyle = "#ffcebb";
  c.fillRect(x + r * 0.8, y - glint * 2, glint * 2, glint);
  // Dust accelerates into the eye as the horizontal flare builds.
  for (let i = 0; i < 48; i++) {
    const angle = 2.4 * i;
    const dist = (1 - (dolly ** 2 * 2.7 + i * 0.09) % 1) * w * 0.55 + r;
    rect(c, i % 3 ? fire : sun, x + Math.cos(angle) * dist, y + Math.sin(angle) * dist, 2);
  }
  const flare = ease((dolly - 0.68) * 3.4);
  rect(c, fire + "90", x - w * flare, y - 1, round(w * 2 * flare), 3);
  rect(c, white, x - w * flare / 2, y, round(w * flare));
  glow(c, white, x, y, unit * 3 * flare);
  c.restore();
}

// Tendrils split the sky. After impact the fracture becomes an expanding
// pressure front, leaving ribbons of sparks in the wake of the blast.
function rupture(c: Context, x: number, y: number, age: number) {
  const { width: w, height: h } = sceneSize(c);
  const size = Math.min(w, h);
  const flare = ease((age + 0.78) * 2) * (1 - ease(age * 1.4));
  if (flare > 0) {
    c.save();
    c.globalAlpha = flare;
    glow(c, fire, x, y, size * 0.43);
    for (let i = 0; i < 8; i++) {
      const angle = i * 2.4;
      const length = round(size * ease((age + 0.78 - i * 0.037) * 2) * (0.33 + 0.14 * Math.cos(i)));
      for (let j = 0; j < length; j++) {
        const kink = 3 * Math.sin(j * 0.29 + i) + 5 * Math.sin(j * 0.12) + Math.sin(j * 2) * 0.9;
        const a = x + j * Math.cos(angle) - kink * Math.sin(angle);
        const b = y + j * Math.sin(angle) + kink * Math.cos(angle);
        rect(c, fire + "60", a - 2, b - 2, 6, 6);
        rect(c, white, a, b, 2, 2);
      }
    }
    glow(c, white, x, y, 5 + size * 0.32 * ease((age + 0.37) * 2.7));
    c.restore();
  }
  if (age < 0 || age > 1.8) return;
  c.save();
  c.globalAlpha = 1 - ease(age / 1.8);
  const spread = size * age;
  glow(c, white, x, y, size * 0.78 * (1 - ease(age * 1.3)));
  // The wake skims the runway in both directions.
  for (let i = 0; i < 26; i++) {
    const d = spread * (0.23 + (i % 7) * 0.14);
    const z = 0.85 + 0.11 * Math.sin(i * 13 + age * 5);
    rect(c, i % 3 ? "#ffad4a80" : ice, x + (i % 2 ? d : -d), h * z, round(d * 0.16));
  }
  if (age < 1.4) for (let i = 0; i < 520; i++) {
    const a = i * Math.PI / 260;
    const r = spread * (1.25 + Math.sin(6 * a) * 0.015);
    rect(c, ice + "a9", x + Math.cos(a) * r, y + Math.sin(a) * r, 2, 2);
    rect(c, fire + "af", x + Math.cos(a) * r * 0.87, y + Math.sin(a) * r * 0.87, 2, 2);
  }
  for (let i = 0; i < 88; i++) {
    const angle = i * 2.4;
    const r = spread * (0.64 + 0.45 * Math.sin(10 * i)) + 6;
    for (let j = 0; j < i % 7 + 1; j++)
      rect(c, j ? fire : sun, x + Math.cos(angle) * (r - j), y + Math.sin(angle) * (r - j));
  }
  c.restore();
}

function invasion(c: Context, sky: HTMLCanvasElement, tents: HTMLCanvasElement, shot: number, t: number) {
  const { width: w, height: h } = sky;
  const arrival = shot === 1 ? t : 0;
  // Recover exact millisecond cues after normalizing shot progress.
  const sec = round((shot === 0 ? opening * t : opening + flyby * arrival) * 1000) / 1000;
  const age = sec - impact;
  const size = Math.min(w, h);
  // After the blast, settle on the portal before the first pair arrives.
  // Pull back along that axis so both banks of the formation stay in frame.
  const moveStart = impact + 1.2;
  const push = ease((sec - moveStart) / (opening - moveStart));
  const zoom = 1 + push * (0.58 - 0.32 * ease(arrival * 2.2));
  // Leave space between the rim and Blucifer's face on squarer screens.
  const portrait = ease((h / w - 1) * 3);
  const x = w * (0.3 + 0.07 * ease(w / h - 1) + 0.1 * portrait);
  const y = h * (0.31 - 0.07 * portrait);
  const cx = x + (w / 2 - x) * push;
  const cy = y + (h / 2 - y) * push;
  const track = sec < closeUp ? ease(sec / closeUp) : 0;
  const offset = sec < closeUp ? 0.09 * (1 - track) : 0;
  const scale = Math.min(h / 510, w / 675);
  const pose: HorsePose = {
    x: w * (0.74 - 0.05 * portrait + offset),
    ground: h * 0.94 + track * (175 * scale - h * 0.07), scale: scale * (1 + 0.52 * track),
    phase: age > 0 ? 2 : 1, sleeping: sec < closeUp, charge: 1,
    tick: round(sec * 32 + Math.max(0, age) * 56), run: 0, hit: 0, stomp: 0, armor: 0,
  };
  if (sec >= closeUp && sec < wide) return ignition(c, sky, sec, pose);
  c.save();
  c.scale(zoom, zoom);
  airfield(c, sky, tents, sec);
  const light = ease((age + 0.65) * 1.6);
  if (light) {
    c.save();
    c.globalAlpha = light * (1 - ease(age));
    rect(c, "#d5114d52", 0, 0, w, h);
    glow(c, "#ff591dc9", x, h * 0.8, size * 0.7);
    glow(c, "#ffdaa3", x, y, size * 0.86);
    c.restore();
  }
  const fade = ease((sec - moveStart) / 1.5);
  if (fade < 1) {
    c.globalAlpha = 1 - fade;
    statue(c, pose);
  }
  const eye = horseEye(pose);
  const reach = ease((sec - wide - 0.1) * 4);
  if (reach && age < 0.35) {
    c.globalAlpha = 1 - ease(age / 0.35);
    ray(c, eye.x, eye.y, (x - eye.x) * reach, (y - eye.y) * reach, 1);
  }
  c.restore();
  if (push) {
    c.save();
    c.globalAlpha = 0.65 * push;
    rect(c, ink, 0, 0, w, h);
    c.restore();
  }
  if (age > -0.8) rupture(c, cx, cy, age);
  if (age <= 0) return;
  const radius = size * 0.252 * zoom * (ease(age * 2.25) + 0.15 * Math.sin(age * 4) * (1 - ease(age)));
  drawPortal(c, cx, cy, radius, age * 0.32, true);
  if (shot === 1 && t > 0) drawFleet(c, cx, cy, w, h, t * flyby);
}

function mothership(c: Context, time: number) {
  const { width: w, height: h } = sceneSize(c);
  const shade = ease((time - 0.28) * 1.5);
  c.save();
  c.globalAlpha = shade;
  rect(c, ink + "9c", 0, 0, w, h);
  // Stepped armor plates on the belly of the ship. The central engine
  // arrives last, throwing its red light all the way across the lake.
  const hull = round(shade * Math.min(0.24 * h, 0.21 * w) * lakeFraming);
  const radius = round(Math.min(54, h * 0.24) * lakeFraming);
  glow(c, fire + "99", w * 0.5, hull, w * 0.28);
  for (let x = 0; x < w; x += 3) {
    const a = 2 * x / w - 1;
    const y = round(hull - a * a * Math.min(h * 0.26, w * 0.23));
    rect(c, ink, x, 0, 3, y);
    rect(c, "#332552", x, y - 22, 3, 3);
    if (x % 6 && Math.sin(x * 7) > 0) rect(c, violet, x, y - 21, 2);
    rect(c, "#2d2451", x, y - 15, 3, 10);
    rect(c, steel, x, y - 6, 3, 1);
    if (x % 12 !== 0) rect(c, ink, x, y - 14, 3, 5);
    if (x % 15 === 0) {
      rect(c, fire, x, y - 2, 3, 2);
      glow(c, fire, x, y - 1, 6);
    }
  }
  for (let i = 0; i < 5; i++) {
    const half = round(radius * (1 - i * 0.14));
    rect(c, ink, w / 2 - half - 1, hull - 11 + i * 3, half * 2 + 2, 6);
    rect(c, i === 4 ? fire : steel, w / 2 - half, hull - 8 + i * 3, half * 2, 1);
  }
  glow(c, fire, w / 2, hull + 4, 16);
  rect(c, white, w / 2 - 6, hull + 4, 12, 2);
  c.restore();
}

// From the distant summits down to the headlands. The largest openings
// bank toward the valley, spilling light across the surface of the lake.
const breaches = [
  [0.38, 0.417, 0.058], [0.635, 0.485, 0.076], [0.5, 0.635, 0.094],
  [0.19, 0.279, 0.092], [0.757, 0.298, 0.105], [0.294, 0.64, 0.135],
  [0.105, 0.496, 0.151], [0.868, 0.59, 0.178],
];

function mountainPortals(c: Context, sky: Context, time: number, seconds: number) {
  const { width: w, height: h } = sceneSize(c);
  const shore = round(h * 0.81);
  const size = Math.min(h, w * 0.65) * lakeFraming;
  const hero = ease((time - 1) * 1.9);
  sky.clearRect(0, 0, w, h);
  for (const [i, [u, v, scale]] of breaches.entries()) {
    const age = seconds - 0.32 * i;
    if (age <= 0) break;
    const open = ease(age / 0.64);
    const radius = size * scale * (open + 0.2 * Math.sin(open * Math.PI));
    const x = round(w * (0.5 + (u - 0.5) * lakeFraming));
    const y = round(shore + (h * v - shore) * lakeFraming);
    glow(sky, portalLight.haze, x, y, radius * 2.5);
    sky.save();
    sky.translate(x, y);
    sky.transform(1 - Math.abs(0.5 - u) * 0.52, 0, (0.5 - u) * 0.42, 1, 0, 0);
    drawPortal(sky, 0, 0, radius, age * 0.32 + i * 0.53, false);
    sky.restore();
    if (open < 1) glow(sky, white, x, y, radius * 1.8 * (1 - open));
    // Mist curls out of the near portals as they open.
    for (let j = 0; j < radius * 0.6; j++) {
      const t = (age * 0.78 + j * 0.71) % 1;
      const a = 2.4 * j + i - t;
      const r = radius * (1.08 + 0.66 * t);
      rect(sky, t < 0.5 ? portalLight.spray : portalLight.mist, x + r * Math.cos(a), y + r * Math.sin(a));
    }
  }
  c.save();
  c.globalAlpha = 1 - 0.6 * hero;
  c.drawImage(sky.canvas, 0, 0, w, shore, 0, 0, w, shore);
  // Sample the swirling currents in broken strips, compressing the whole
  // mountain face into the same shallow reflection as the snow and trees.
  c.globalAlpha *= 0.58;
  for (let j = 0; j < h - shore; j++) {
    const depth = j / (h - shore);
    const y = shore - 1 - round(depth * h * 0.64);
    const ripple = Math.sin(2.1 * seconds + j * 5) + Math.sin(j * 8.3 - seconds * 3.8);
    c.drawImage(sky.canvas, 0, y, w, 1, round(ripple * (1 + 2 * depth)), shore + j, w, 1);
  }
  c.restore();
}

const pilotSeconds = (missionCuts.pullback - missionCuts.pilot) / 1000;

// Enlarge the original pixels once. Filtering this copy during the move
// softens subpixel steps at their edges without blurring the portrait.
const portraits = new WeakMap<HTMLImageElement, HTMLCanvasElement>();
function movingPortrait(pilot: HTMLImageElement) {
  const cached = portraits.get(pilot);
  if (cached) return cached;
  const c = layer(pilot.naturalWidth * 4, pilot.naturalHeight * 4);
  c.imageSmoothingEnabled = false;
  c.drawImage(pilot, 0, 0, c.canvas.width, c.canvas.height);
  portraits.set(pilot, c.canvas);
  return c.canvas;
}

export function defenderPose(w: number, h: number, seconds = pilotSeconds) {
  const rush = ease(seconds / 4.2);
  const size = Math.min(w, h) * rush * 0.52;
  const x = w * (0.5 - 0.16 * rush);
  const y = h * (0.91 - 0.37 * rush) + Math.sin(seconds * 2.4) * 1.5 * rush;
  return { x, y, size };
}

function defender(c: Context, seconds: number, pilot: HTMLImageElement, eyes?: EyeOffsets) {
  const { width: w, height: h } = sceneSize(c);
  const { x, y, size } = defenderPose(w, h, seconds);
  if (!size) return;
  glow(c, cyan, x, y, size * 0.77);
  for (let i = 0; i < 32; i++) {
    const d = (seconds * 0.86 + i * 0.63) % 1;
    const offset = size * Math.cos(i * 11) * (0.12 + d * 0.41);
    rect(c, i % 4 === 0 ? white : cyan, x + offset, y + size * (0.1 + d * 0.7), 1, round(9 * (1 - d)));
  }
  c.imageSmoothingEnabled = true;
  c.drawImage(movingPortrait(pilot), x - size / 2, y - size / 2, size, size);
  const ms = missionCuts.pilot + seconds * 1000;
  const heat = ease((ms - missionCuts.charge) / (missionCuts.fire - missionCuts.charge));
  if (!heat) return;
  const reach = ease((ms - missionCuts.fire) / 480);
  const player = { ...createPlayer(pilot, eyes), width: size, height: size, x, y };
  getEyePositions(player).forEach((eye, i) => {
    const dx = (w - eye.x) * reach;
    const dy = ((i ? 0.38 : 0.12) * h - eye.y) * reach;
    ray(c, eye.x, eye.y, dx, dy, heat);
  });
}

export function drawPrologue(
  c: Context, shot: number, t: number, light: boolean, pilot: HTMLImageElement, eyeOffsets?: EyeOffsets,
) {
  const { width: w, height: h } = sceneSize(c);
  const airport = shot < 2;
  if (!scenery || scenery.airport !== airport || scenery.w !== w || scenery.h !== h || scenery.light !== light)
    scenery = backdrop(w, h, light, airport);
  c.save();
  c.imageSmoothingEnabled = false;
  if (scenery.tents) invasion(c, scenery.image, scenery.tents, shot, t);
  else {
    c.drawImage(scenery.image, 0, 0);
    // Cue the action to the caption, but keep the reflections and exhaust
    // moving in real time, including across the cut to the pilot.
    const lake = (missionCuts.pilot - airportCuts.lake) / 1000;
    const seconds = t * (shot === 2 ? lake : pilotSeconds);
    mothership(c, shot - 2 + t);
    mountainPortals(c, scenery.rifts, shot - 2 + t, shot === 2 ? seconds : lake + seconds);
    if (shot === 3) defender(c, seconds, pilot, eyeOffsets);
  }
  c.restore();
}
