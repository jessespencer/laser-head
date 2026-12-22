import { CANVAS_W as W, CANVAS_H as H } from "./types";
import { FINALE_TICKS, KRAMPUS_TICK } from "./sim";
import { drawDenver, drawSnow } from "./denver-view";
import { snowfall } from "./denver-snow-view";
import { crescent, dark, light as day, glow, rect, layer, type Context } from "./denver-sky-view";
import { reducedMotion } from "./flatirons-view";
import { mulberry32 } from "./rng";
import { scale, platformY, track, upperRail, CHASE, gapWidth, railDistance, clamp, mix, HILLS, CLIMB, SLIDE, TUNNEL, type Train } from "./train";

const ink = "#0a1029", frost = "#cff7ff", gold = "#ffcf78";
const mod = (n: number, p: number) => ((n % p) + p) % p;
function fir(c: Context, x: number, y: number, h: number, near: boolean) {
  rect(c, "#182040", x - 1, y - h * 0.43, 3, h * 0.48);
  for (let j = 0; j < 5; j++) {
    const r = Math.floor(h * (0.07 + j * 0.032));
    const top = y - h + j * h * 0.145;
    for (let k = 0; k < r * 2; k += 2) {
      const half = Math.round(k * 0.53);
      const snowy = k < r * 1.12;
      rect(c, snowy ? near ? "#6795b8" : "#59689b" : near ? "#10243d" : "#26365e", x - half, top + k, 2 * half + 1, 2);
      if (near) rect(c, snowy ? "#a4daf0" : "#244161", x - half, top + k, half, 2);
    }
  }
}

// Tiles share a fixed pixel grid. Only the camera offset changes per frame.
function alpineSky(dawn: boolean, light: boolean) {
  const c = layer(640, 320), rng = mulberry32(741);
  const colors = dawn ? ["#343070", "#925daf", "#ff99aa", "#ffdeb1"] :
    light ? ["#101f4a", "#304a83", "#9c78a4", "#f6a58b"] : ["#050b25", "#192556", "#485691", "#ce8196"];
  const wash = c.createLinearGradient(0, 0, 0, 231);
  colors.forEach((color, i) => wash.addColorStop(i / 3, color));
  c.fillStyle = wash;
  c.fillRect(0, 0, 640, 320);
  for (let i = 0; i < 390; i++) {
    const x = rng() * 640, y = rng() * 180;
    rect(c, i % 3 ? "#c7dfff77" : frost, x, y);
    if (i % 25 === 0) {
      glow(c, "#96dbff80", x, y, 6);
      rect(c, frost, x - 1, y, 3);
      rect(c, frost, x, y - 2, 1, 5);
    }
  }
  for (let j = 0; j < 38; j++) {
    const x = rng() * 640, y = 70 + rng() * 85;
    for (let i = 0; i < 10; i++) rect(c, "#ffcaf015", x + rng() * 48, y + rng() * 8, 8 + rng() * 65, 1);
  }
  return c.canvas;
}
function range(near: boolean) {
  const c = layer(960, 320), rng = mulberry32(near ? 78 : 521);
  const step = near ? 160 : 96;
  for (let x = 0; x < 960; x += step) {
    const y = Math.floor((near ? 102 : 86) + rng() * (near ? 42 : 31));
    let left = 0, right = 1, spine = 0;
    const cap = 35 + rng() * 40, slope = 0.7 + rng() * 0.66;
    for (let row = 0; row < 320 - y; row++) {
      left -= Math.floor(rng() * 3.2 * slope);
      right += Math.floor(rng() * 3.25);
      spine = clamp(spine + Math.floor(rng() * 3.7) - 1, left, right);
      const snow = clamp((cap - row) / cap * 2.5 + Math.sin(row * 0.25) * 0.17);
      for (const offset of [0, -960, 960]) {
        const cx = x + offset;
        if (cx + right < 0 || cx + left >= 960) continue;
        rect(c, near ? "#233562" : "#514f83", cx + left, y + row, right - left);
        rect(c, near ? "#475e91" : "#7672a0", cx + left, y + row, spine - left);
        const ridge = Math.round((spine - left) * snow);
        rect(c, near ? "#96bfe3" : "#d4bbd8", cx + left, y + row, ridge);
        rect(c, near ? "#6683b5" : "#918cbc", cx + spine, y + row, Math.round((right - spine) * snow * 0.54));
        for (let i = 0; i < 5; i++) {
          const run = Math.round(row * (0.2 + i * 0.21) + Math.sin(row / 5 + i) * 2);
          if (run < -left && run > 1)
            rect(c, row < cap * 0.63 ? "#e4edff" : "#354778", cx - run, y + row, 1 + Math.floor(row / 16));
          if (run < right) rect(c, "#15275160", cx + run, y + row, 1 + Math.floor(row / 13));
        }
      }
    }
  }
  return c.canvas;
}
function lodge(c: Context, x: number, y: number, floors: number) {
  const top = y - 10 * floors;
  rect(c, ink, x - 17, top, 36, y - top);
  for (let i = 0; i < floors; i++) {
    rect(c, "#824555", x - 15, top + i * 10, 32, 9);
    for (let j = -13; j <= 13; j += 6) {
      rect(c, "#36233f", x + j, top + 1 + i * 10, 5, 7);
      rect(c, j === -1 ? "#f07750" : gold, x + j + 1, top + 2 + i * 10, 3, 5);
      glow(c, "#ff975c80", x + j, top + 4 + i * 10, 8);
    }
  }
  rect(c, ink, x + 11, top - 13, 4, 13);
  for (let j = 0; j < 13; j++) {
    const half = Math.ceil(j * 1.67);
    rect(c, ink, x - half, top - 13 + j, 2 * half + 2, 3);
    rect(c, frost, x - half, top - 13 + j, 2 * half + 2, 1);
  }
  for (let i = -18; i <= 18; i += 3) rect(c, i % 2 ? "#ff767e" : "#55fff7", x + i, top, 2, 2);
}
function forest(near: boolean, resort: boolean) {
  const c = layer(960, 320), rng = mulberry32(near ? 69 : 42);
  for (let x = 0; x < 960; x++) {
    const y = Math.round((near ? 228 : 203) + 12 * Math.sin(x / 960 * Math.PI * 6));
    rect(c, near ? "#152340" : "#2c3a67", x, y, 1, 320 - y);
    rect(c, near ? "#6688b6" : "#748cbb", x, y, 1, 5);
    if (x % (near ? 26 : 8) === 0) fir(c, x, y, 18 + Math.round(rng() * (near ? 56 : 34)), near);
    if (near && x % (resort ? 64 : 192) === 43) lodge(c, x, y, resort ? 4 : 2);
  }
  return c.canvas;
}
let sheets: ReturnType<typeof landscape> | undefined;
function landscape(light: boolean) {
  return { light, sky: alpineSky(false, light), dawn: alpineSky(true, light), peaks: range(false),
    crags: range(true), woods: forest(false, false), cabins: forest(true, false), park: forest(true, true) };
}
// Compose the scrolling sheets on their native pixel grid. Scale the opaque
// result once, instead of blending five window-sized layers on every frame.
let panorama: Context | undefined;
function outdoors(screen: Context, t: Train, f: number, d: number, tick: number) {
  const light = document.documentElement.dataset.theme === "light";
  if (!sheets || sheets.light !== light) sheets = landscape(light);
  const a = sheets, dawn = t.finish > 0;
  const unit = H / 320;
  const w = W / unit;
  if (!panorama || panorama.canvas.width !== Math.ceil(w)) panorama = layer(Math.ceil(w), 320);
  const c = panorama;
  function tile(sheet: HTMLCanvasElement, speed: number, y = 0) {
    for (let x = -Math.floor(mod(d * speed, sheet.width)); x < w; x += sheet.width) c.drawImage(sheet, x, y);
  }
  tile(dawn ? a.dawn : a.sky, 0);
  if (dawn) {
    const mx = w * 0.71, my = 99;
    glow(c, "#ffcf99ac", mx, my, 67);
    for (let k = -17; k <= 17; k++) {
      const r = Math.round(Math.sqrt(300 - k * k));
      rect(c, "#fff7ce", mx - r, my + k, r * 2);
    }
  } else {
    // Match Denver's crescent, including the smaller grid on portrait phones.
    const grid = Math.min(4, unit, W / 250) / unit;
    c.save();
    c.scale(grid, grid);
    crescent(c, light ? day : dark, Math.round(w / grid), Math.round(320 / grid));
    c.restore();
  }
  const rise = dawn ? 0 : clamp((CLIMB - f) / (CLIMB - HILLS));
  const distance = clamp(t.distance / 780);
  const approach = reducedMotion.matches ? 0 : Math.round(74 * clamp(1 - distance * 2));
  tile(a.peaks, 0.016, Math.floor(25 * rise) + approach);
  tile(a.crags, 0.042, Math.floor(38 * rise) + approach);
  tile(a.woods, 0.09);
  if (dawn) {
    for (let i = 0; i < 2; i++) {
      const y = 113 + i * 30;
      c.strokeStyle = ink;
      c.beginPath(); c.moveTo(0, y); c.lineTo(w, y - 45); c.stroke();
      for (let x = -mod(d * 0.15 + t.finish * 0.16 + i * 35, 75); x < w; x += 75) {
        const at = y - 45 * x / w;
        rect(c, ink, x, at, 1, 14);
        rect(c, ink, x - 7, at + 12, 15, 10);
        rect(c, "#dd4055", x - 6, at + 13, 13, 8);
        rect(c, "#a4deff", x - 5, at + 14, 11, 4);
      }
    }
  }
  tile(dawn ? a.park : a.cabins, 0.21, 5);
  screen.drawImage(c.canvas, 0, 0, c.canvas.width * unit, H);
  const time = (t.stationTick || KRAMPUS_TICK) + tick;
  if (distance < 1 && !dawn) {
    const tilt = reducedMotion.matches ? 0 : boarding(t);
    // Carry snow, lights and the remaining fireworks forward from the exact
    // Denver frame the player left. A direct level start has no fireworks.
    const finale = t.stationTick ? 1 + tick / FINALE_TICKS : 0;
    drawDenver(screen, time, W, H, !!t.stationTick, finale, { distance, tilt });
    screen.save();
    screen.globalAlpha = 1 - distance;
    drawSnow(screen, time, W, H, !!t.stationTick);
    screen.restore();
  }
  screen.save();
  screen.globalAlpha = distance;
  snowfall(screen, time, W, H, f > SLIDE && !dawn, 0);
  screen.restore();
}

export function boarding(t: Train) {
  const u = clamp(t.route / 72);
  return u * u * (3 - 2 * u);
}

export function platformOffset(t: Train) {
  return reducedMotion.matches ? 0 : (1 - boarding(t)) * (H * 0.28 + 174 * scale());
}

function tunnel(c: Context, d: number) {
  const s = scale(), w = W / s, h = H / s;
  c.save(); c.scale(s, s);
  rect(c, "#080d23", 0, 0, w, h);
  for (let i = 0; i < h / 25; i++)
    for (let x = -mod(d * 0.42 + i * 34, 68); x < w; x += 68)
      rect(c, i % 3 ? "#101830" : "#111b34", x, i * 25, 66, 23);
  for (const y of [h * 0.25, h * 0.29]) {
    rect(c, "#304369", 0, y, w, 7);
    rect(c, "#6587a0", 0, y, w, 2);
  }
  for (let x = -mod(d * 0.63, 185); x < w; x += 185) {
    rect(c, "#060819", x - 12, 0, 28, h);
    rect(c, "#253257", x - 7, 0, 14, h);
    for (let y = 0; y < h; y += 48) rect(c, "#53617b", x - 2, y, 4, 4);
    for (let i = 0; i < 52; i += 4) rect(c, "#2b3d5c", x - i, h * 0.27 - i, 2 * i, 5);
    rect(c, "#04091c", x - 18, h * 0.22, 36, 16);
    rect(c, gold, x - 14, h * 0.22 + 4, 28, 7);
    glow(c, "#ff974caa", x, h * 0.22 + 9, 68);
    rect(c, "#ff4343", x, h * 0.6, 5, 4);
    glow(c, "#ec3551c0", x, h * 0.6, 25);
  }
  c.restore();
}

function viaduct(c: Context, t: Train, d: number) {
  const s = scale(), w = W / s;
  const left = w * clamp((CHASE - t.route) / 220);
  if (left >= w) return;
  c.save();
  c.translate(0, upperRail(t));
  c.scale(s, s);
  c.beginPath();
  c.rect(left, 0, w - left, H / s);
  c.clip();
  rect(c, "#08091f", 0, 0, w, 20);
  rect(c, "#542647", 0, 4, w, 11);
  rect(c, "#ae5361", 0, 15, w, 3);
  for (let x = -mod(d * 0.8, 144); x < w; x += 144) {
    rect(c, ink, x, 18, 14, H / s);
    rect(c, "#46335c", x + 2, 18, 6, H / s);
    for (let i = 0; i < 6; i++) {
      rect(c, "#292446", x - 22 + i * 4, 18 + i * 4, 58 - i * 8, 4);
      rect(c, "#b96a64", x + i * 24, 6, 12, 7);
    }
    rect(c, gold, x + 2, 22, 9, 4);
  }
  rect(c, "#ffbc86", 0, 0, w, 3);
  c.restore();
}

// All six tumbling trees use the same frosted silhouette.
let fallenFir: HTMLCanvasElement | undefined;
function avalanche(c: Context, t: Train, f: number) {
  if (!fallenFir) {
    const tree = layer(48, 108);
    fir(tree, 24, 100, 100, true);
    fallenFir = tree.canvas;
  }
  const tail = W * t.cab - t.cars.filter(car => car.hp).length * 80 * scale();
  const edge = (mix(0, tail, t.pressure) + 9 * Math.sin(f / 26)) * clamp((f - SLIDE) / 110);
  for (let i = 0; i < 6; i++) {
    const age = mod(f + i * 40, 210) / 210;
    c.save();
    c.translate(edge + 45 - age * 126, H * (0.36 + i * 0.081));
    c.rotate(1.48 * age);
    const height = 70 + i * 6;
    c.drawImage(fallenFir, -height * 0.24, -height, height * 0.48, height * 1.08);
    c.restore();
  }
  for (let i = 0; i < 56; i++) {
    const k = i / 56, y = H * (0.26 + k * 0.58);
    const x = edge * (k + 0.16) + 14 * Math.sin(i * 0.42 + f / 12);
    for (let j = 0; j < 3; j++) {
      const r = 12 + (i * 13) % 19;
      rect(c, ["#ccf7ff", "#8dc7eb", "#5e87c3"][j], 0, y, Math.max(0, x + r - j * 27), r);
    }
    rect(c, frost, x + 45 + 29 * Math.cos(f / 8 + i), y, 4, 4);
  }
}

function rails(c: Context, t: Train, d: number, bridge: boolean) {
  const s = scale();
  c.save();
  c.scale(s, s);
  const w = W / s, h = H / s;
  c.beginPath();
  c.rect(0, 0, w, h);
  for (const hazard of t.hazards) {
    const span = gapWidth(hazard.kind);
    const x = w * t.cab + railDistance(t, hazard);
    if (!span || x < -span || x > w + span) continue;
    bridge = true;
    c.rect(x - span / 2, 0, span, h);
  }
  c.clip("evenodd");
  const rail = (x: number) => track(t, x * s) / s;
  for (let x = -mod(d, 120); x < w + 1; x += 120) {
    const y = rail(x);
    if (bridge) {
      for (let j = 0; j < 100; j += 4) {
        rect(c, "#394e70", x + j, y + j * 1.1, 9, 6);
        rect(c, "#394e70", x + 110 - j, y + j * 1.1, 9, 6);
      }
      rect(c, ink, x, y, 17, h);
      rect(c, "#596787", x + 3, y, 4, h);
    }
    for (let i = 0; i < 120; i += 4) {
      const at = rail(x + i);
      rect(c, "#111830", x + i, at, 5, bridge ? 20 : h);
      rect(c, "#465675", x + i, at + 5, 5, 4);
      rect(c, "#b9e4f9", x + i, at, 5, 2);
      if (!(i % 12)) rect(c, "#735773", x + i, at + 7, 6, 6);
    }
    if (!bridge) {
      for (let i = 0; i < 120; i += 12) {
        const top = rail(x + i) + 20;
        rect(c, "#31466a", x + i, top, 13, 3);
        rect(c, "#1d2b4d", x + i, top + 3, 13, 12 + i % 7);
        rect(c, "#a5c4e4", x + i, top - 1, 12, 2);
      }
      rect(c, "#080e24", x, y + 28, 18, h);
      rect(c, "#354363", x + 5, y + 28, 3, h);
    }
    rect(c, "#ffad49", x + 1, y + 12, 6, 4);
    glow(c, "#ff7b2777", x + 4, y + 12, 17);
  }
  c.restore();
}

export function landscapeView(c: Context, t: Train, tick: number) {
  const f = Math.floor(t.route);
  const reduced = reducedMotion.matches;
  const d = reduced ? 0 : t.distance;
  const inside = f >= TUNNEL && t.finish < 148;
  if (inside) {
    tunnel(c, d);
    viaduct(c, t, d);
  } else {
    outdoors(c, t, f, d, tick);
    if (f >= SLIDE && !t.finish) avalanche(c, t, reduced ? SLIDE + 145 : f);
    if (f > TUNNEL - 170 && !t.finish) {
      const x = mix(W, 0, (f - TUNNEL + 170) / 170);
      c.save();
      c.beginPath(); c.rect(x, 0, W - x, H); c.clip();
      tunnel(c, d);
      rect(c, "#435071", x, 0, 18, H);
      for (let j = 0; j < H; j += 53) rect(c, "#f9b23a", x, j, 18, 22);
      c.restore();
    }
  }
  c.save();
  c.translate(0, platformOffset(t));
  rails(c, t, d, f >= CLIMB && f < SLIDE);
  c.restore();
  if (t.finish > 148) {
    const s = scale(), y = platformY();
    const x = mix(W + 15, W * 0.58, 1 - (1 - clamp((t.finish - 150) / 151)) ** 2);
    rect(c, "#432b48", x, y, W - x + 20, H - y);
    for (let j = 0; j < W - x; j += 12 * s) {
      rect(c, "#704955", x + j, y, 10 * s, H - y);
      rect(c, "#3f3045", x + j, y + 14 * s, 10 * s, H - y);
    }
    rect(c, frost, x - 5, y, W - x + 5, 7 * s);
    rect(c, gold, x, y + 8 * s, W - x, 3 * s);
    for (const offset of [0.03, 0.37]) {
      rect(c, ink, x + offset * W, y - 128 * s, 7 * s, 128 * s);
      glow(c, "#ffb03dc2", x + offset * W, y - 117 * s, 43 * s);
      rect(c, gold, x + offset * W, y - 122 * s, 7 * s, 10 * s);
    }
    rect(c, ink, x + W * 0.018, y - 107 * s, W * 0.375, 33 * s);
    rect(c, frost, x + W * 0.018, y - 108 * s, W * 0.375, 3 * s);
    c.textAlign = "center";
    c.font = Math.round(15 * s) + "px Circuit, monospace";
    c.fillStyle = gold;
    c.fillText("WINTER PARK", x + W * 0.205, y - 85 * s, W * 0.345);
  }
  if (t.finish > 111 && t.finish < 197) {
    c.fillStyle = "#ffebdb";
    c.globalAlpha = clamp(1 - Math.abs(t.finish - 148) / 42);
    c.fillRect(0, 0, W, H);
    c.globalAlpha = 1;
  }
}
