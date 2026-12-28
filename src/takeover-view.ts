import type { Sector } from "./campaign";
import { encounterMs } from "./cinematic";
import { CANVAS_W, CANVAS_H } from "./types";
import { layer, rect, glow, round, disc, sceneSize, crescent, dark, light as day, type Context } from "./denver-sky-view";
import { drawFlatirons, drawNightRange } from "./flatirons-view";
import { drawBoulder } from "./boulder-view";
import { drawDenver } from "./denver-view";
import { UNION_STATION_TICK } from "./denver";
import { landscape } from "./train-landscape-view";
import { bells } from "./aspen-bells-view";
import { drawTrailPreview } from "./ski-slope-view";
import { canyon, bridge } from "./river-canyon-view";
import { createRiver, encounter, RIFTMAW, riverPoint } from "./river-route";
import { drawDunesLandscape } from "./dunes-landscape-view";
import { terminal } from "./airport-landscape-view";
import { titan, stoneClaw, reactor } from "./boss-view";
import { chest, helmet, sleigh, engine } from "./krampus-sprites-view";
import { drawSkiTrain, phantomEngine } from "./locomotive-view";
import { drawYeti } from "./ski-yeti-view";
import { red, blue } from "./sentinels-view";
import { leviathan } from "./river-boss-view";
import { drawWyrm } from "./dunes-view";
import { createWyrm } from "./dunes";
import { drawBlucifer } from "./blucifer-view";
import { drawPortal } from "./portal-view";
import { drawMountainClosure } from "./mountain-closure-view";
import { pearlPower, unionLights, freedomTrain, snowball } from "./front-range-closure-view";

type Point = { x: number; y: number };
const ink = "#0e1030", steel = "#59638f", ice = "#96bfe3", white = "#fffdea";
const gold = "#ffca52", plasma = "#37faff", crimson = "#ff264d", flare = "#ff723d";
const clamp = (n: number) => Math.max(0, Math.min(1, n));

// In portrait the portal opens below the boss. The iris zoom follows
// this exact point all the way back to the map.
export function portalCenter(width: number, height: number): Point {
  const inset = 15 * clamp((height - 210) / 90);
  const margin = Math.min(height * 0.51, Math.max(46 + inset, 74 - (height - 144) * 0.45));
  return { x: round(Math.max(39 + inset, width * 0.18)), y: height - round(margin) };
}

function stage(width: number, height: number, sector: Sector) {
  const tall = Math.max(0, height - 144);
  const unit = Math.min(1, height / 144);
  const scale = Math.min(unit, (width + tall * 1.5) / 300);
  const ground = round(119 * unit + tall * 0.54);
  const grounded = sector === 4 || sector === 5 || sector === 9;
  const x = round(Math.min(width * 0.7, width - (grounded ? 83 : 92) * scale));
  const y = grounded ? ground - round(55 * scale) : round(64 * unit + tall * 0.23 + (unit - scale) * 22);
  const radius = Math.min(38, height * 0.26, width * 0.12 + tall * 0.08);
  return { width, height, x, y, scale, ground, radius, target: portalCenter(width, height) };
}
type Stage = ReturnType<typeof stage>;

function trestle(c: Context, width: number, height: number, ground: number) {
  rect(c, steel, 0, ground, width, 5);
  rect(c, ice, 0, ground, width, 2);
  for (let i = 0; i < width; i += 14) rect(c, steel, i, ground + 4, 6, 3);
  if (height - ground <= 30) return;
  for (let x = 0; x < width; x += 68) {
    rect(c, ink, x, ground + 7, 12, height);
    rect(c, steel, x + 2, ground + 7, 3, height);
    for (let i = 0; i < 6; i++) rect(c, steel, x - 13 + i * 2, ground + 7 + i * 2, 38 - i * 4, 2);
    rect(c, gold, x + 3, ground + 18, 6, 2);
  }
}

// Reframe the game's scenery once per shot, leaving the gameplay camera alone.
function drawLocation(sector: Sector, light: boolean, view: Stage, detail: number) {
  const { width: W, height: H, ground } = view;
  const c = layer(W * detail, H * detail);
  c.scale(detail, detail);
  c.imageSmoothingEnabled = false;
  if (sector === 1) {
    c.scale(0.5, 0.5);
    drawFlatirons(c, W * 2, H * 2, 1200, 0, 0);
  } else if (sector === 2) {
    drawNightRange(c, W, H, 0);
    drawBoulder(c, 0, W, H, 0);
  } else if (sector === 3) {
    drawDenver(c, UNION_STATION_TICK, W, H, false, 0);
  } else if (sector === 4 || sector === 5) {
    const alpine = landscape(light);
    // Tile the alpine panorama horizontally. A trestle or ski slope
    // fills the extra depth between the player and the mountains.
    const zoom = Math.max(ground / 238, H / 320);
    for (const sheet of [light ? alpine.dawn : alpine.sky, alpine.peaks, alpine.crags,
      alpine.woods, sector === 4 ? alpine.cabins : alpine.park]) {
      const span = round(sheet.width * zoom);
      for (let x = 0; x < W; x += span) c.drawImage(sheet, x, 0, span, round(sheet.height * zoom));
    }
    if (sector === 4) {
      trestle(c, W, H, ground);
    } else {
      rect(c, ice, 0, ground - 3, W, H);
      rect(c, white, 0, ground - 3, W, 11);
      for (let i = ground + 14; H - ground > 30 && i < H - 4; i++) {
        for (const offset of [-3, 3]) {
          const x = W * 0.65 + offset + Math.cos(i / 15) * 17;
          rect(c, white, x, i, 2);
          rect(c, steel, x + 2, i);
        }
        const glint = (i * 73 + i * i) % W;
        rect(c, white, glint, i, i % 6 + 1);
        if (i % 8 === 0) rect(c, white, glint + 1, i - 2, 1, 5);
      }
      for (let x = 0; x < W; x += 2) rect(c, ink, x, 48 * ground / 119 - x / 8, 2, 1.5);
    }
  } else if (sector === 6) {
    const lake = bells(W, H);
    drawNightRange(c, W, H, 0);
    c.drawImage(lake.peaks, -lake.pan, 0);
    c.drawImage(lake.hills, -lake.sweep, 0);
  } else if (sector === 7) {
    // Keep the gorge walls visible. Extend the river downstream if the
    // camera is still landscape while the story screen is portrait.
    const scale = Math.max(W / CANVAS_W, Math.min(H, W * 0.64) / CANVAS_H);
    c.translate((W - CANVAS_W * scale) / 2, 0);
    c.scale(scale, scale);
    const river = createRiver(RIFTMAW);
    c.save();
    for (let top = 0; top < H; top += CANVAS_H * scale) {
      canyon(c, river);
      c.translate(0, CANVAS_H);
      river.scroll += 214 * CANVAS_H / (CANVAS_H - riverPoint(0, 0).y);
    }
    c.restore();
    bridge(c, 32 / scale);
  } else if (sector === 8) {
    drawDunesLandscape(c, 1260, W, H);
  } else {
    drawNightRange(c, W, H, 0);
    const span = round(Math.min(W * 0.5375, ground * 1.9)), height = round(span * 70 / 172);
    c.drawImage(terminal(), Math.max(11, round(W * 0.3 - span / 2)), ground - 2 - height, span, height);
    rect(c, ink, 0, ground - 2, W, H);
    rect(c, steel, 0, ground, W, 2);
    for (let x = 0; x < W; x += 28) {
      rect(c, gold, x, ground - 1, 4, 2);
      rect(c, ice, x, ground + 13, 16, 2);
    }
    if (H - ground > 30) {
      rect(c, steel, 0, H - 16, W, 2);
      for (let x = 0; x < W; x += 40) {
        glow(c, gold + "a0", x, H - 15, 12);
        rect(c, gold, x - 3, H - 16, 6, 2);
      }
      if (H - ground > 60) {
        for (let i = 0; i < 7; i++) rect(c, ice, W - 100 + i * 13, ground + 30, 7, H - ground - 55);
      }
    }
  }
  return { sector, light, image: c.canvas, view };
}
let shot: ReturnType<typeof drawLocation> | undefined;

function socket(c: Context, x: number, y: number) {
  c.save();
  c.translate(x, y);
  disc(c, ink, 0, 0, 10);
  disc(c, gold, 0, 0, 6);
  rect(c, ink, -1, -4, 2, 8);
  rect(c, white, -4, -4, 3, 2);
  c.restore();
}

// Pose each boss in the foreground and return the source of its attack.
// Poses use the original 320 × 144 preview coordinates, about (224, 64).
function invader(c: Context, sector: Sector, t: number, view: Stage) {
  const { width: W, height: H, scale } = view;
  const extra = H / scale - 144;
  const entry = Math.max(200, (W - view.x) / scale + 86);
  c.save();
  c.translate(view.x, view.y);
  c.scale(scale, scale);
  c.translate(-224, -64);
  const frame = t * 190;
  const approach = (1 - clamp((t - 0.12) / 0.42)) ** 2;
  // Keep the moving anchors fractional, even for gameplay sprites that
  // snap their internal parts to a whole pixel.
  const bob = 3 * Math.sin(t * 16);
  let x = 224 + entry * approach, y = 64 + bob;
  switch (sector) {
    case 1:
      x = 222;
      y += (155 + extra) * approach;
      c.drawImage(titan, x - 51, y - 57, 102, 117);
      for (const side of [-1, 1]) {
        const a = x + side * 63, b = y + 24 - bob * 2;
        c.drawImage(stoneClaw, a - 22, b - 21, 44, 42);
        socket(c, a, b);
      }
      break;
    case 2:
      x = 217;
      y -= (145 + extra) * approach;
      c.translate(x, y);
      c.save();
      c.scale(1.5, 1.5);
      reactor((a, b, w, h, color) => rect(c, color, a, b, w, h), frame, false);
      c.restore();
      for (let i = 0; i < 4; i++) {
        const angle = i * Math.PI / 2 + t * 4;
        socket(c, 34 * Math.cos(angle), 49 * Math.sin(angle));
      }
      disc(c, ink, 0, 0, 16);
      disc(c, plasma, 0, 0, 11);
      break;
    case 3:
      y += 18;
      c.drawImage(sleigh, x - 66, y + 6, 132, 40);
      c.drawImage(engine, x - 72, y + 12, 40, 34);
      c.drawImage(chest, x - 33, y - 16, 66, 48);
      c.drawImage(helmet, x - 36, y - 68, 72, 62);
      break;
    case 4:
      c.save();
      c.translate(x + 30, 119);
      c.scale(-1, 1);
      phantomEngine(c, { distance: 600 - x }, frame);
      c.restore();
      x -= 53;
      y = 80;
      break;
    case 5:
      y = 76 - 30 * Math.sin(Math.PI * approach);
      c.translate(x, y);
      drawYeti(c, 0, 47, 96, frame, false, t < 0.5 ? "run" : "throw");
      break;
    case 6:
      for (const [i, twin] of [red, blue].entries()) {
        const a = x + (i ? 38 : -38), b = y + (i ? 20 - bob * 2 : -12);
        glow(c, twin.E + "99", a, b, 52);
        c.drawImage(twin.shell, a - 36, b - 36, 72, 72);
      }
      x -= 38;
      y -= 12;
      break;
    case 7:
      x = 224 - round(40 * clamp((W - 192) / 128));
      y += (140 + extra) * approach;
      c.save();
      c.translate(x, y);
      c.scale(2, 2);
      // The whole encounter is already bobbing with the beam's source.
      leviathan(c, encounter("riftmaw"), frame, 0);
      c.restore();
      break;
    case 8: {
      x = 211;
      y += (154 + extra) * approach;
      c.translate(x, y);
      const wyrm = { ...createWyrm(W, H), x: 0, y: 0, tick: frame, scale: 0.5 };
      wyrm.parts.forEach((p, i) => {
        p.x = i ? -26 : 0;
        p.y = i === 1 ? -40 : i === 2 ? 40 : 0;
      });
      drawWyrm(c, wyrm);
      socket(c, 0, 0);
      break;
    }
    case 9:
      x -= 8;
      y = 41;
      c.translate(x, y);
      drawBlucifer(c, {
        x: 25, ground: 85, scale: 0.25, tick: frame, phase: 1, run: 0,
        stomp: 0, charge: clamp(t * 2 - 0.4), hit: 0, sleeping: false, armor: 2,
      });
  }
  c.restore();
  const point = (a: number, b: number) => ({
    x: view.x + (a - 224) * scale,
    y: view.y + (b - 64) * scale,
  });
  return { source: point(x, y), twin: sector === 6 ? point(x + 76, 136 - y) : undefined };
}

function lifts(c: Context, view: Stage, t: number, lit = false, scale = 0.5) {
  c.save();
  c.scale(scale, scale);
  for (let x = -64 + (40 * t) % 104; x < view.width / scale + 20; x += 104) {
    const y = 48 * view.ground / 119 / scale - x / 8;
    c.save();
    c.translate(x, y);
    rect(c, ink, 0, 0, 3, 23);
    rect(c, ink, -16, 21, 35, 26);
    rect(c, crimson, -13, 24, 29, 20);
    rect(c, lit ? gold : ice, -11, 26, 25, 10);
    rect(c, ink, 0, 25, 3, 12);
    if (lit) glow(c, gold + "99", 0, 31, 19);
    c.restore();
  }
  c.restore();
}

function localEffects(c: Context, sector: Sector, t: number, hit: number, view: Stage) {
  const { width: W, height: H } = view;
  if (sector === 5) return lifts(c, view, Math.min(t, 0.68));
  c.save();
  if (sector === 7 && hit) {
    for (let x = 35; x < W - 35; x++) {
      const y = 50 + (H - 56) * hit + Math.sin(x / 7 + hit * 9) * 3;
      rect(c, crimson, x, y - 6, 1, 7);
      rect(c, white, x, y, 1, 2);
    }
  } else if (sector === 8) {
    c.globalAlpha = clamp(t * 2 - 0.35) * 0.68;
    for (let i = 0; i < 84; i++) {
      const x = W - ((i * 29 + t * (245 + (i % 4) * 100)) % (W + 20));
      rect(c, i % 3 ? gold : white, x, (i * 71) % H + 6 * Math.sin(t * 14 + i), 2 + (i % 15));
    }
  }
  c.restore();
}

function beam(c: Context, source: Point, target: Point, t: number, color: string) {
  const fire = clamp((t - 0.58) / 0.1);
  const dx = source.x - target.x, dy = source.y - target.y;
  const vertical = Math.abs(dy) > Math.abs(dx);
  const length = Math.max(Math.abs(dx), Math.abs(dy));
  if (!fire || !length) return;
  c.beginPath();
  c.moveTo(source.x, source.y);
  for (let i = 1; i <= Math.ceil(length * fire); i++) {
    const d = Math.min(fire, i / length);
    const jitter = Math.sin(d * Math.PI) * Math.sin(i / 5 + t * 24) * 3;
    const x = source.x - d * dx + (vertical ? jitter : 0);
    const y = source.y - d * dy + (vertical ? 0 : jitter);
    c.lineTo(x, y);
  }
  c.lineJoin = "round";
  for (const [stroke, width] of [[color, 7], [white, 3]] as const) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke();
  }
}

function drawBackdrop(c: Context, sector: Sector, light: boolean) {
  const { width: W, height: H, scale } = sceneSize(c);
  if (!shot || shot.sector !== sector || shot.light !== light ||
      shot.image.width !== c.canvas.width || shot.image.height !== c.canvas.height ||
      shot.view.width !== W || shot.view.height !== H)
    shot = drawLocation(sector, light, stage(W, H, sector), scale);
  c.drawImage(shot.image, 0, 0, W, H);
  return shot.view;
}

// The map's 320 × 144 postcards can fill the foreground that the films
// leave open for the encounter and the portal closing.
export function drawLandscape(c: Context, sector: Sector, light: boolean) {
  if (sector !== 4 && sector !== 5) {
    drawBackdrop(c, sector, light);
    return;
  }
  const alpine = landscape(light);
  c.save();
  c.imageSmoothingEnabled = false;
  if (sector === 4) {
    c.drawImage(alpine.sky, 0, 0, 320, 160);
    crescent(c, light ? day : dark, 320, 116);
    c.drawImage(alpine.peaks, 0, 0, 480, 160);
    c.drawImage(alpine.crags, -30, 0, 480, 160);
    c.drawImage(alpine.woods, 0, 0, 600, 200);
    c.drawImage(alpine.cabins, 0, 0, 600, 200);
    trestle(c, 320, 144, 108);
    c.translate(200, 108);
    c.scale(2 / 3, 2 / 3);
    drawSkiTrain(c);
  } else {
    c.drawImage(alpine.sky, 0, 0, 320, 144);
    c.globalAlpha = light ? 1 : 0.56;
    c.drawImage(alpine.dawn, 0, 0, 320, 144);
    c.globalAlpha = 1;
    glow(c, gold + "aa", 224, 43, 54);
    disc(c, white, 224, 43, 17);
    c.drawImage(alpine.peaks, -85, -25, 600, 200);
    c.drawImage(alpine.park, -12, -10, 432, 144);
    drawTrailPreview(c, light);
    for (let x = 0; x < 320; x += 2) rect(c, ink, x, 48 - x / 8, 2, 2);
    lifts(c, stage(320, 144, 5), 0, true, 0.75);
  }
  c.restore();
}

export function drawTakeover(c: Context, sector: Sector, t: number, light: boolean) {
  const view = drawBackdrop(c, sector, light);
  const { target, width: W, height: H } = view;
  const hit = clamp((t - 0.68) / 0.27);
  c.save();
  c.imageSmoothingEnabled = false;
  if (hit) {
    c.globalAlpha = 0.1 + hit * 0.15 + (sector === 2 ? 0.15 * Math.sin(hit * Math.PI * 2) ** 2 : 0);
    rect(c, crimson, 0, 0, W, H);
    c.globalAlpha = 1;
  }
  localEffects(c, sector, t, hit, view);
  const { source, twin } = invader(c, sector, t, view);
  const { x, y } = source;
  const charge = clamp((t - 0.42) / 0.16);
  if (charge) {
    c.save();
    c.translate(x, y);
    glow(c, crimson, 0, 0, 24 * charge);
    disc(c, white, 0, 0, round(4 * charge));
    c.restore();
  }
  beam(c, source, target, t, crimson);
  if (twin) beam(c, twin, target, t, plasma);
  if (hit) {
    c.globalAlpha = 1 - hit;
    glow(c, flare, target.x, target.y, 52 - hit * 30);
    for (let i = 0; i < 32; i++) {
      const d = (36 + i % 5 * 10) * hit;
      rect(c, i % 2 ? gold : white, target.x + Math.cos(i * 2.4) * d, target.y + Math.sin(i * 2.4) * d, 3, 3);
    }
  }
  // The boss holds the rift open. Its growing rim swallows the tip
  // of the beam, leaving the vortex itself visible in the final still.
  c.globalAlpha = 1;
  const seconds = t * encounterMs(sector) / 1000;
  const swell = 1 - (1 - hit) ** 3;
  const radius = view.radius * (0.57 + 0.43 * swell + 0.025 * Math.sin(seconds * 5));
  drawPortal(c, target.x, target.y, radius, seconds * 0.32, view.radius >= 24);
  c.restore();
}

export function drawPortalClosure(c: Context, sector: Sector, t: number, light: boolean) {
  const view = drawBackdrop(c, sector, light);
  c.save();
  c.imageSmoothingEnabled = false;
  if (sector === 2) pearlPower(c, t, view);
  if (sector === 3) unionLights(c, t, view);
  if (sector === 4) freedomTrain(c, t, view);
  if (sector === 5) {
    // Resume the lifts from the precise moment they froze during the takeover.
    lifts(c, view, 0.68 + 3.6 * Math.max(0, t - 0.5), t > 0.5);
    snowball(c, t, view);
  }
  if (sector === 6 || sector === 7 || sector === 8)
    drawMountainClosure(c, sector, t, light, view.width, view.height);
  c.restore();
}
