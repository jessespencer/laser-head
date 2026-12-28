import { CANVAS_W as W, CANVAS_H as H } from "./types";
import { FINALE_TICKS, KRAMPUS_TICK } from "./sim";
import { drawDenver, drawSnow } from "./denver-view";
import { snowfall } from "./denver-snow-view";
import { crescent, dark, light as day, glow, rect, layer, type Context } from "./denver-sky-view";
import { reducedMotion } from "./flatirons-view";
import { mulberry32 } from "./rng";
import { shortTunnels, scale, platformY, track, upperRail, CHASE, gapWidth, railDistance, clamp, mix, HILLS, CLIMB, SLIDE, TUNNEL, slides, swellSpan, type Train } from "./train";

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
function buildLandscape(light: boolean) {
  return { light, sky: alpineSky(false, light), dawn: alpineSky(true, light), peaks: range(false),
    crags: range(true), woods: forest(false, false), cabins: forest(true, false), park: forest(true, true) };
}
let sheets: ReturnType<typeof buildLandscape> | undefined;
export function landscape(light: boolean) {
  if (!sheets || sheets.light !== light) sheets = buildLandscape(light);
  return sheets;
}
// Compose the scrolling sheets on their native pixel grid. Scale the opaque
// result once, instead of blending five window-sized layers on every frame.
let panorama: Context | undefined;
function outdoors(screen: Context, t: Train, f: number, d: number, tick: number) {
  const light = document.documentElement.dataset.theme === "light";
  const a = landscape(light), dawn = t.finish > 0;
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

function tunnel(c: Context, d: number, lamp = gold, light = "#ff974caa") {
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
    rect(c, lamp, x - 14, h * 0.22 + 4, 28, 7);
    glow(c, light, x, h * 0.22 + 9, 68);
    rect(c, "#ff4343", x, h * 0.6, 5, 4);
    glow(c, "#ec3551c0", x, h * 0.6, 25);
  }
  c.restore();
}

// Short cutaways scroll with the rails. Clip the weather to the open stretches
// so the same portal edge passes behind each coach, even during a jump.
function tunnelBounds(t: Train, entrance: number, exit: number) {
  const dx = 3 * scale(t);
  const left = W * t.cab + (entrance - t.route) * dx;
  return { left, right: left + (exit - entrance) * dx };
}

export function clipOpenTrack(c: Context, t: Train) {
  c.beginPath();
  c.rect(0, 0, W, H);
  for (const { entrance, exit } of shortTunnels) {
    const { left, right } = tunnelBounds(t, entrance, exit);
    if (right > 0 && left < W) c.rect(left, 0, right - left, H);
  }
  c.clip("evenodd");
}

function mountainTunnels(c: Context, t: Train, d: number) {
  const s = scale(t);
  for (const [i, { entrance, exit }] of shortTunnels.entries()) {
    const { left, right } = tunnelBounds(t, entrance, exit);
    if (right < -95 * s || left > W + 95 * s) continue;
    const lamp = i ? "#8bfaff" : gold;
    const light = i ? "#45eaff9c" : "#ff9c44c4";
    c.save();
    c.beginPath(); c.rect(left, 0, right - left, H); c.clip();
    tunnel(c, d, lamp, light);
    // The maintenance lights follow the grade through the dark bore.
    for (let x = left + 88 * s; x < right; x += 155 * s) {
      const y = track(t, x) - 106 * s;
      rect(c, ink, x - 13 * s, y - 7 * s, 26 * s, 14 * s);
      rect(c, lamp, x - 9 * s, y - 3 * s, 18 * s, 6 * s);
      glow(c, light, x, y, 44 * s);
    }
    c.restore();

    for (const edge of [left, right]) {
      const top = track(t, edge) / s - 205;
      c.save();
      c.translate(edge, 0);
      c.scale(edge === left ? s : -s, s);
      // Snow-covered rock gives way to a stone lintel and striped marker.
      for (let y = 0; y < top; y += 8) {
        const x = Math.round(58 * (1 - y / top) + 5 * Math.sin(y / 19)) - 32;
        rect(c, "#233153", x, y, 64, 9);
        rect(c, "#516f9b", x, y, 17, 9);
        rect(c, frost, x - 4, y, 9, 9);
      }
      rect(c, ink, -25, top, 49, H / s);
      for (let y = top; y < H / s; y += 20) {
        rect(c, "#4f6385", -22, y, 42, 18);
        rect(c, "#96b1d0", -22, y, 8, 18);
        rect(c, lamp, 13, y, 5, 9);
      }
      rect(c, ink, -43, top - 12, 98, 31);
      rect(c, "#809bc1", -40, top - 10, 92, 8);
      rect(c, frost, -44, top - 16, 100, 7);
      rect(c, lamp, -30, top + 5, 72, 5);
      glow(c, light, 6, top + 7, 53);
      c.restore();
    }
  }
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

// The advancing lip is measured from the last surviving coach. The upper
// plume can overhang the train, but the dense snow meets it at full pressure.
let fallenFir: HTMLCanvasElement | undefined;
function avalanche(c: Context, t: Train, f: number) {
  if (!fallenFir) {
    const tree = layer(48, 108);
    fir(tree, 24, 100, 100, true);
    fallenFir = tree.canvas;
  }
  const s = scale(t);
  const tail = W * t.cab - t.cars.filter(car => car.hp).length * 80 * s;
  const rise = clamp((t.route - SLIDE) / 135);
  const edge = mix(-W * 0.32, tail - (1 - t.pressure) * 166 * s, rise);
  const surge = Math.sin(Math.PI * clamp((t.route - slides[t.wave]) / swellSpan));
  const height = H * (0.58 + t.pressure * 0.29 + 0.08 * surge);
  const base = H * 0.88;
  // The loose crown races ahead of the denser ice on each collapse.
  const reach = 124 + 160 * t.pressure + 86 * surge;
  const lip = (k: number) => edge + s * (Math.sin(k * Math.PI) * (1 - k) * 1.75 * reach - (1 - k) ** 8 * 100);
  c.save();
  // Windblown powder bleaches the distant ridges first.
  c.globalAlpha = rise * (0.07 + 0.26 * t.pressure);
  rect(c, frost, 0, 0, W, H);
  c.globalAlpha = 1;
  for (let i = 0; i < 6; i++) {
    const age = mod(f + i * 40, 210) / 210;
    c.save();
    c.translate(lip(0.2 + i * 0.12) + s * (128 - age * 200), base - height * (0.8 - i * 0.12) - 48 * s * Math.sin(Math.PI * age));
    c.rotate(1.48 * age + i);
    const h = (70 + i * 6) * s;
    c.drawImage(fallenFir, -h * 0.24, -h, h * 0.48, h * 1.08);
    c.restore();
  }
  for (let i = 0; i < 74 * (1 + (H - base) / height); i++) {
    const k = i / 74, y = base - height * (1 - k);
    const front = k > 1 ? edge - (k - 1) * W * 1.6 : lip(k);
    const x = front + s * (15 * Math.sin(i * 0.42 + f / 12) + 9 * Math.cos(i * 1.1 - f / 8));
    for (let j = 0; j < 4; j++) {
      const r = (10 + (i * 13) % 17) * s;
      rect(c, ["#f6ffff", "#beebff", "#80abe0", "#324985"][j], 0, y,
        Math.max(0, x + r - j * (31 + 12 * surge) * s), r + height / 74);
    }
    const spray = mod(f * 1.7 + i * 83, 120);
    rect(c, frost, x + spray * s, y - Math.sin(spray / 38) * 30 * s, 5 * s, 3 * s);
  }
  // Boulders roll through the front of the avalanche, trailing blue ice.
  for (let i = 0; i < 10; i++) {
    const age = mod(f + i * 43, 97) / 97;
    const k = 0.12 + (i % 5) * 0.11 + age * age * 0.31;
    const x = lip(k) - (age * 204 + 12) * s;
    const y = base - height * (1 - k) - 55 * s * Math.sin(age * Math.PI);
    const r = (10 + i * 13 % 20) * s;
    c.save();
    c.translate(x, y);
    c.rotate(i + age * 5);
    c.scale(r / 10, r / 10);
    rect(c, ink, -11, -3, 21, 9);
    rect(c, ink, -8, -7, 16, 16);
    rect(c, ink, -4, -10, 8, 21);
    rect(c, "#58689c", -9, -3, 16, 8);
    rect(c, "#58689c", -6, -5, 10, 12);
    rect(c, "#819fd6", -6, -5, 8, 6);
    rect(c, frost, -4, -8, 7, 3);
    rect(c, frost, -7, -5, 4, 4);
    rect(c, "#819fd6", 3, 1, 3, 3);
    c.restore();
  }
  // Curling powder breaks up the solid mass of the slide.
  for (let i = 0; i < 32; i++) {
    const age = mod(i * 37 + f, 92) / 92;
    const k = (i * 17 % 31) / 31;
    const x = lip(k) + s * (24 - age * 245);
    const y = base - height * (1 - k) - Math.sin(age * Math.PI) * 40 * s;
    const r = s * (14 + age * (49 + surge * 17));
    c.globalAlpha = 0.76 * (1 - age);
    for (let j = -4; j < 5; j++) {
      const half = r * Math.sqrt(1 - j * j / 21);
      rect(c, j < -1 ? "#ffffff" : j < 2 ? frost : "#84b7e8", x - half, y + j * r / 4, half * 2, r / 4 + 1);
    }
  }
  if (t.pressure > 0.72) {
    c.globalAlpha = (t.pressure - 0.72) * 2.6;
    const mist = c.createLinearGradient(0, 0, W * 0.72, 0);
    mist.addColorStop(0, frost);
    mist.addColorStop(1, frost + "00");
    c.fillStyle = mist;
    c.fillRect(0, 0, W, H);
  }
  c.restore();
}

// A distant local on the parallel trestle loses the race with the first wave.
function localTrain(c: Context, t: Train) {
  const u = (t.route - SLIDE + 420) / 1430;
  if (u <= 0 || u >= 1) return;
  const s = scale(t) * 0.55;
  c.save();
  c.globalAlpha = clamp(Math.min(u, 1 - u) * 10);
  c.translate(0, H * 0.53);
  c.scale(s, s);
  const w = W / s;
  rect(c, "#263452", 0, 0, w, 9);
  rect(c, "#8db6d6", 0, 0, w, 2);
  for (let x = -mod(reducedMotion.matches ? 0 : t.distance * 0.56, 136); x < w; x += 136) {
    rect(c, "#283857", x, 8, 11, 79);
    for (let i = 0; i < 10; i++) rect(c, "#283857", x - 34 + 4 * i, 8 + i * 4, 80 - 8 * i, 5);
  }
  c.translate(w * (1.13 - 0.78 * u - 0.54 * u ** 5), 0);
  for (let i = 0; i < 5; i++) {
    const x = -116 * i;
    rect(c, ink, x - 115, -51, 114, 50);
    rect(c, "#b3324e", x - 113, -46, 109, 35);
    rect(c, frost, x - 112, -50, 105, 5);
    rect(c, gold, x - 112, -19, 109, 4);
    for (let j = i ? 0 : 4; j < 6; j++) rect(c, gold, x - 108 + 17 * j, -41, 13, 16);
  }
  rect(c, gold, -5, -32, 8, 8);
  glow(c, "#ffad4fbe", 0, -30, 43);
  c.restore();
}

// The turquoise shelf fractures behind the last carriage.
function frozenLake(c: Context, t: Train, d: number) {
  const s = scale(t), w = W / s;
  const x = w * t.cab + (CLIMB - t.route) * 3;
  if (x > w || x < -1570) return;
  c.save();
  c.scale(s, s);
  const y = H / s * (W < H ? 0.74 : 0.805);
  const rear = w * t.cab - 80 * t.cars.filter(car => car.hp).length;
  c.beginPath(); c.rect(x, y - 53, 1570, H / s); c.clip();
  rect(c, "#267da1", x, y - 47, 1570, H / s);
  rect(c, "#98ecff", x, y - 53, 1570, 8);
  for (let i = -mod(d, 60); i < w; i += 60) {
    for (let j = 0; j < 10; j++)
      rect(c, j % 2 ? "#61ceec" : "#388eb3", i + (j * 23) % 55, y - 40 + j * 18, 25, 3);
    if (i > rear) continue;
    for (let j = 0; j < 26; j++) {
      const at = i + Math.round(8 * Math.sin(j * 0.6)) - j;
      rect(c, ink, at, y - 44 + j * 6, 8, 7);
      rect(c, frost, at, y - 44 + j * 6, 3, 7);
    }
  }
  c.restore();
}

function mountainRun(c: Context, t: Train, f: number) {
  const s = scale(t);
  if (t.route > SLIDE - 330 && t.route < SLIDE) {
    const length = Math.floor(28 * clamp((t.route - SLIDE + 330) / 280));
    for (let i = 0; i < length; i++) {
      const x = W * 0.78 - i * 6 * s;
      const y = H * 0.36 + (i * 2 + 5 * Math.sin(i * 0.77)) * s;
      rect(c, ink, x, y, 9 * s, 5 * s);
      rect(c, frost, x, y, 8 * s, 2 * s);
      if (i % 7 === 5) for (let j = 0; j < 7; j++) rect(c, ink, x + j * 2 * s, y + j * 3 * s, 3 * s, 4 * s);
    }
  }
  localTrain(c, t);
  frozenLake(c, t, reducedMotion.matches ? 0 : t.distance);
  if (t.slide) avalanche(c, t, f);
  if (!t.overdrive || reducedMotion.matches) return;
  c.save();
  c.globalAlpha = t.overdrive;
  for (let i = 0; i < 42; i++) {
    const x = mod(i * 187 - t.distance * (1.1 + i % 4 * 0.34), W + 125) - 125;
    const y = mod(i * 137, H);
    rect(c, t.slide ? "#e7ffff9a" : "#93eaff5c", x, y, (10 + i * 11 % 65) * s, 1 + i % 2);
  }
  c.restore();
}

// A cutaway through the west portal. Daylight replaces only the part of the
// tunnel that has passed behind the train, with the rails continuous beneath.
export const exitProgress = (t: Train) => clamp((t.finish - 106) / 112);
function westPortal(c: Context, t: Train, d: number) {
  const s = scale(), x = mix(W + 56 * s, -90 * s, exitProgress(t));
  c.save();
  c.beginPath(); c.rect(0, 0, Math.max(0, x), H); c.clip();
  tunnel(c, d);
  viaduct(c, t, d);
  c.restore();
  c.save();
  c.translate(x, 0);
  c.scale(s, s);
  const top = H / s * 0.42;
  for (let i = 0; i < top; i += 8) {
    const right = Math.floor(i / top * 55) - 46 + (i * 5 % 9);
    rect(c, "#233156", -52, i, 54 + right, 9);
    rect(c, "#53719a", right - 18, i, 20, 9);
    rect(c, frost, right - 5, i, 10, 9);
  }
  rect(c, ink, -33, top, 67, H / s);
  for (let i = 0; i < H / s - top; i += 21) {
    rect(c, "#49577b", -30, top + i, 59, 19);
    rect(c, "#889fc2", 13, top + i, 16, 19);
    rect(c, "#dbb6a3", 27, top + i, 4, 19);
  }
  rect(c, ink, -61, top - 20, 107, 29);
  rect(c, "#6c7b9a", -58, top - 17, 101, 21);
  rect(c, frost, -60, top - 22, 105, 7);
  rect(c, ink, -17, top + 17, 20, 35);
  rect(c, gold, -12, top + 21, 10, 24);
  glow(c, "#ffb764bf", -7, top + 33, 44);
  c.restore();
}

function rails(c: Context, t: Train, d: number, bridge: boolean) {
  const s = scale(t);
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
  const inside = f >= TUNNEL && !exitProgress(t);
  if (inside) {
    tunnel(c, d);
    viaduct(c, t, d);
  } else {
    outdoors(c, t, f, d, tick);
    if (!t.finish) {
      mountainRun(c, t, reduced ? 0 : tick);
      mountainTunnels(c, t, d);
    } else if (exitProgress(t) < 1) westPortal(c, t, d);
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
}
