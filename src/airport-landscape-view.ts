import { glow, layer, rect, round, type Context } from "./denver-sky-view";
import { reducedMotion } from "./flatirons-view";
import { fxRandom } from "./rng";
import { CANVAS_W as W, CANVAS_H as H } from "./types";

const dusk = {
  sky: ["#101436", "#373b81", "#94548e", "#f67c78", "#ffd285"],
  clouds: ["#664381", "#ba6089", "#ff9884"],
  rock: ["#9d6390", "#6b5288", "#4e4178", "#39315f"],
  snow: ["#ffcaac", "#b697c6"], city: "#302857", concrete: "#463d65",
};
const dawn = {
  sky: ["#1c407a", "#387ebb", "#7ebdde", "#ffaba4", "#ffdc93"],
  clouds: ["#a89dca", "#ffb2ae", "#ffe4bc"],
  rock: ["#c08faa", "#927eaa", "#5f6095", "#41437a"],
  snow: ["#ffedcd", "#bbbfe5"], city: "#373767", concrete: "#535777",
};
type Palette = typeof dawn;
const ink = "#171938", steel = "#798fb3", ice = "#a6ebf2", amber = "#ffce79";

function sky(w: number, h: number, p: Palette) {
  const c = layer(w, h);
  const wash = c.createLinearGradient(0, 0, 0, h - 70);
  p.sky.forEach((color, i) => wash.addColorStop(i / 4, color));
  c.fillStyle = wash;
  c.fillRect(0, 0, w, h);
  if (p === dusk) for (let i = 0; i < w * h / 1600; i++) {
    const x = fxRandom() * w, y = fxRandom() * h * 0.39;
    rect(c, "#e0daff88", x, y);
    if (i % 14 === 1) {
      rect(c, "#ffebcd", x - 1, y, 3);
      rect(c, "#ffebcd", x, y - 1, 1, 3);
    }
  }
  const x = round(w * 0.76), y = h - 158;
  glow(c, "#ffbd74ed", x, y, 107);
  glow(c, "#ffe693ec", x, y, 45);
  for (let i = -27; i <= 27; i++) {
    if (i > 6 && i % 5 === 0) continue;
    const half = round(Math.sqrt(27 * 27 - i * i));
    rect(c, i < 2 ? "#fffed7" : i < 16 ? "#ffec98" : "#ffda89", x - half, y + i, half * 2);
  }
  return c.canvas;
}

function clouds(h: number, p: Palette) {
  const c = layer(800, h);
  for (let i = 0; i < 26; i++) {
    const left = fxRandom() * 640, y = h * (0.17 + fxRandom() * 0.48);
    const length = 46 + round(fxRandom() * 90);
    c.globalAlpha = 0.26 + fxRandom() * 0.38;
    for (let j = 0; j < 18; j++) {
      const t = j / 18, x = left + t * length;
      const top = Math.floor(Math.sin(t * Math.PI) ** 2 * (2 + fxRandom() * 8));
      rect(c, p.clouds[0], x, y - top, 10, top + 1);
      rect(c, p.clouds[1], x, y - top, 10, Math.ceil(top * 0.45));
      rect(c, p.clouds[2], x + 4, y - top, 6);
      rect(c, p.clouds[2], x - 8, y + 2 + fxRandom() * 6, 3 + round(fxRandom() * 25));
    }
  }
  return c.canvas;
}

// A staggered range behind the plains. Broken snow fingers follow the
// gullies on either side of the ridgeline, catching light from the west.
function mountains(p: Palette) {
  const width = 944;
  const c = layer(width, 128);
  for (let x = 0; x < width; x++) {
    const a = x * Math.PI * 2 / width;
    const y = 51 + 7 * Math.sin(a * 9) + 4 * Math.cos(a * 34) + 2 * Math.sin(a * 107);
    rect(c, p.rock[0], x, y, 1, 100);
  }
  for (const [center, height] of [[34, 64], [91, 83], [181, 109], [244, 90], [332, 77], [379, 88],
    [442, 64], [491, 79], [565, 101], [607, 93], [673, 75], [736, 96], [816, 111], [886, 90]]) {
    for (let y = 0; y < height; y++) {
      const ridge = y * (0.16 + 0.32 * Math.cos(center)) + Math.sin(center + y / 4) * 2;
      const edge = y * 1.25 + Math.sin(y / 4 + center) * Math.min(y / 2, 4);
      const left = -edge - y * 0.13 + Math.sin(y * 1.5) * 2;
      const right = edge + Math.cos(y * 1.75) * 2;
      for (let x = round(left); x <= right; x++) {
        const u = x - ridge, lit = u > 0;
        const gullies = Math.cos(u * 0.46 - Math.sign(u) * y * 0.43) + Math.sin(x + y * 0.6) * 0.57;
        const snow = height * (lit ? 0.25 : 0.13) + Math.abs(u) * 0.24 + gullies * 5 + Math.cos(x * 0.35) * 3;
        const face = p.rock[(lit ? 0 : 1) + (gullies < -0.47 ? 2 : 1)];
        rect(c, y < snow ? p.snow[lit ? 0 : 1] : face, (center + x + width) % width, 122 - height + y);
      }
    }
  }
  for (let x = 0; x < width; x++) {
    const a = x * Math.PI * 2 / width;
    rect(c, p.rock[3], x, 84 + 9 * Math.sin(a * 5) + 3 * Math.sin(a * 14) + Math.sin(a * 104), 1, 70);
  }
  const haze = c.createLinearGradient(0, 28, 0, 121);
  haze.addColorStop(0, "#ffae9100");
  haze.addColorStop(1, "#ff9999cc");
  c.globalCompositeOperation = "source-atop";
  c.fillStyle = haze;
  c.fillRect(0, 0, width, 128);
  return c.canvas;
}

// The low blocks frame the stepped towers and the curved Cash Register roof.
function downtown(p: Palette) {
  const c = layer(232, 62);
  function tower(x: number, w: number, h: number, barrel = false) {
    const top = 62 - h;
    rect(c, p.city, x, top, w, h);
    if (barrel) {
      for (let i = 1; i < 8; i++) {
        const inset = round(8 - Math.sqrt(64 - i * i));
        rect(c, p.city, x + inset, top - i, w - inset * 2);
        rect(c, "#ffb391", x + w - inset - 2, top - i);
      }
    } else rect(c, p.city, x + 2, top - 2, w - 4, 3);
    rect(c, "#d88e96", x + w - 2, top, 2, h);
    for (let j = 2; j < h; j += 3) {
      rect(c, p.rock[2], x + 1, top + j, w - 3);
      if (fxRandom() < 0.7) rect(c, "#f6ae94", x + w - 5, top + j, 2);
    }
  }
  for (let i = 0; i < 22; i++) tower(i * 10, 9 + i % 4, 8 + round(fxRandom() * 15));
  tower(58, 12, 32);
  tower(76, 12, 42);
  tower(96, 13, 51);
  tower(116, 12, 39);
  tower(135, 16, 41, true);
  tower(157, 10, 30);
  for (let i = 0; i < 30; i++) rect(c, p.city, i * 8, 46 + fxRandom() * 10, 9, 18);
  return c.canvas;
}

// Jeppesen's fabric canopy has two staggered rows of white peaks. Each
// panel droops between masts but arches up over the glass at its foot.
export function terminal() {
  const c = layer(344, 140);
  rect(c, ink, 10, 94, 324, 47);
  for (let x = 12; x < 330; x += 6) {
    for (let y = 95; y < 137; y += 6) {
      const band = (x + y * 0.6) % 49;
      const glass = band < 10 ? "#5db2c9" : band < 16 ? "#3b779e" : "#2a497b";
      rect(c, y > 125 && fxRandom() < 0.55 ? "#eda378" : glass, x, y, 5, 5);
    }
  }
  for (let i = 0; i < 2; i++) {
    for (let peak = -3; peak <= 3 - i; peak++) {
      const x = 172 + (peak + i / 2) * 48;
      const height = (i ? 58 : 80) - Math.abs(peak + i / 2) * 10;
      const y = (i ? 91 : 87) - height;
      rect(c, ink, x, y - 7, 1, 12);
      rect(c, "#ff7568", x - 1, y - 7, 3, 2);
      for (let dx = -24; dx < 24; dx++) {
        const t = Math.abs(dx) / 24;
        const top = y + round(height * (1 - (1 - t) ** 2));
        const foot = i ? 94 + round(t * t * 8) : 92;
        const seam = top + round((foot - top) * (1 - t));
        const lit = dx >= 0;
        rect(c, lit ? "#fff3cf" : "#b0b7e1", x + dx, top, 1, foot - top);
        rect(c, lit ? "#ffe7bd" : "#848dc1", x + dx, seam, 1, foot - seam);
        rect(c, "#fffcdf", x + dx, top, 1, 2);
        rect(c, "#fffbef", x + dx, foot, 1, 2);
        if (i) rect(c, ink, x + dx, foot + 2, 1, 2);
      }
      if (i) {
        rect(c, steel, x - 25, 102, 3, 38);
        rect(c, ice, x - 24, 102, 1, 38);
      }
    }
  }
  // The outer tie-downs flare out beyond the curtain wall.
  for (const side of [-1, 1]) for (let i = 0; i < 76; i++) {
    const x = 172 + side * round(144 + 0.31 * i);
    rect(c, ice, x, 47 + i);
  }
  rect(c, steel, 4, 122, 336, 3);
  rect(c, ice, 4, 122, 336);
  rect(c, ink, 120, 102, 104, 20);
  rect(c, amber, 120, 102, 104);
  // Lightbox lettering, on the same grid as the windows.
  const letters = [[30, 17, 17, 17, 17, 17, 30], [31, 16, 16, 30, 16, 16, 31], [17, 25, 25, 21, 19, 19, 17],
    [17, 17, 17, 17, 17, 10, 4], [31, 16, 16, 30, 16, 16, 31], [30, 17, 17, 30, 20, 18, 17]];
  letters.forEach((rows, i) => rows.forEach((bits, y) => {
    for (let x = 0; x < 5; x++) if (bits & (16 >> x))
      rect(c, "#fff1b8", 132 + 14 * i + 2 * x, 105 + 2 * y, 2, 2);
  }));
  return c.canvas;
}

function controlTower(c: Context, x: number, y: number) {
  rect(c, ink, x - 7, y - 85, 15, 85);
  rect(c, steel, x + 2, y - 85, 5, 85);
  rect(c, "#484a79", x - 6, y - 85, 4, 85);
  for (let i = 0; i < 16; i++) rect(c, ice, x - 2, y - 5 * i, 2, 2);
  for (let i = 0; i < 22; i++) {
    const half = 19 - Math.floor(i / 2);
    rect(c, ink, x - half, y - 104 + i, half * 2);
    if (i > 2 && i < 11) rect(c, i > 6 ? "#5da6c9" : ice, x - half + 2, y - 104 + i, half * 2 - 4);
  }
  for (let i = -9; i <= 9; i += 6) rect(c, ink, x + i, y - 102, 2, 9);
  rect(c, ink, x - 21, y - 105, 42, 3);
  rect(c, amber, x - 18, y - 92, 36);
  rect(c, ink, x - 10, y - 109, 21, 5);
  rect(c, ink, x - 4, y - 122, 2, 16);
  rect(c, "#ff626d", x - 5, y - 122, 4, 2);
  glow(c, "#ff5f5899", x - 3, y - 121, 8);
}

function concourse() {
  const c = layer(1280, 128);
  for (let x = 0; x < 1280; x += 8) {
    rect(c, "#423765", x, 113 + fxRandom() * 10, 8, 17);
    rect(c, amber, x, 122, 2);
  }
  for (const [x, w, h] of [[20, 82, 20], [141, 230, 15], [494, 117, 36],
    [622, 100, 32], [781, 138, 16], [991, 164, 24]]) {
    const top = 128 - h;
    rect(c, ink, x, top, w, h);
    rect(c, steel, x - 3, top, w + 6, 2);
    for (let i = 2; i < w - 4; i += 6) {
      rect(c, i % 7 ? "#4b77a5" : amber, x + i, top + 4, 5, 4);
      rect(c, "#383960", x + i, top + 11, 5, h - 11);
    }
    if (h > 30) for (let i = 0; i < 8; i++) {
      const inset = round((1 - Math.sqrt(1 - (i / 8) ** 2)) * w / 2);
      rect(c, i < 6 ? "#373764" : steel, x + inset, top - i, w - 2 * inset);
    }
  }
  controlTower(c, 426, 128);
  return c.canvas;
}

function runway(h: number, p: Palette) {
  const c = layer(544, h);
  rect(c, ink, 0, 0, 544, h);
  rect(c, p.concrete, 0, 5, 544, h - 13);
  rect(c, steel, 0, 8, 544, 2);
  rect(c, "#252747", 0, 12, 544, h - 33);
  for (let i = 0; i < 280; i++)
    rect(c, i % 2 ? "#11153047" : "#828cc421", fxRandom() * 544, 12 + fxRandom() * h, 1 + round(fxRandom() * 43));
  for (let i = 0; i < 544; i += 136) {
    if (i < 408) rect(c, "#b2aec5", i + 4, 33, 74, 3);
    for (const y of [2, h - 9]) {
      const tint = y === 2 ? "#57b5ff" : amber;
      glow(c, tint + "8c", i + 35, y, 8);
      rect(c, tint, i + 32, y - 1, 6, 2);
      rect(c, "#fff9d9", i + 34, y - 1, 2);
    }
  }
  for (let i = 0; i < 7; i++) rect(c, "#a4a1ba", 362 + 14 * i, 28, 10, 12);
  for (let i = 0; i < h - 25; i++) rect(c, "#db9646", 215 + i * 1.2, i + 8, 5);
  rect(c, amber, 0, h - 17, 544, 2);
  return c.canvas;
}

function afterDark(w: number, y: number, fire: boolean) {
  const c = layer(w, y);
  const sky = c.createLinearGradient(0, 0, 0, y - 70);
  sky.addColorStop(0, fire ? "#160723" : "#03051e");
  sky.addColorStop(0.5, fire ? "#6b143a" : "#191859");
  sky.addColorStop(1, fire ? "#ff5141" : "#62489b");
  c.fillStyle = sky;
  c.fillRect(0, 0, w, y);
  for (let i = 0; i < w * y / 600; i++) {
    const x = fxRandom() * w, top = fxRandom() * (y - 100);
    rect(c, i % 3 ? "#969ad6" : "#ffe9c6", x, top);
    if (i % 16 === 0) {
      rect(c, "#fff7df", x - 1, top, 3);
      rect(c, "#fff7df", x, top - 1, 1, 3);
    }
  }
  const x = w * 0.35, top = y * 0.37;
  glow(c, fire ? "#ff3e37b3" : "#afa6ff77", x, top, 76);
  for (let i = -20; i <= 20; i++) {
    const half = round(Math.sqrt(420 - i * i));
    rect(c, fire ? "#ff9072" : "#bfbff3", x - half, top + i, 2 * half);
    if (i < 14) rect(c, fire ? "#3e092d" : "#24205a", x - half, top + i, round(half * 1.8));
  }
  return c.canvas;
}

function panorama(w: number, h: number, y: number, p: Palette) {
  return { w, h, y, p, night: afterDark(w, y, false), fire: afterDark(w, y, true), sky: sky(w, y, p), clouds: clouds(y, p), mountains: mountains(p),
    city: downtown(p), hangars: concourse(), tents: terminal(), strip: runway(h - y + 22, p),
    frame: layer(w, h) };
}
let cached: ReturnType<typeof panorama> | undefined;

type Lighting = { night: number; red: number; outage: number; remaining?: number; sunrise: boolean };

export function drawAirportLandscape(screen: Context, tick: number, scroll: number, ground: number, light?: Lighting) {
  const { night = 0, red = 0, outage = -1, remaining, sunrise } = light ?? {};
  const scale = Math.min(4, H / 360, W / 240);
  const w = Math.ceil(W / scale), h = Math.ceil(H / scale), y = round(ground / scale);
  const p = sunrise || document.documentElement.dataset.theme === "light" ? dawn : dusk;
  if (!cached || cached.w !== w || cached.h !== h || cached.y !== y || cached.p !== p)
    cached = panorama(w, h, y, p);
  const { frame: c, sky, clouds, mountains, city, hangars, tents, strip } = cached;
  const d = reducedMotion.matches ? 0 : scroll / scale;
  function tile(sheet: HTMLCanvasElement, x: number, top: number, stride = sheet.width) {
    for (let i = round(x % stride) - stride; i < w; i += stride) {
      if (i + sheet.width > 0) c.drawImage(sheet, i, top);
    }
  }
  c.drawImage(sky, 0, 0);
  if (night) {
    c.globalAlpha = night;
    c.drawImage(cached.night, 0, 0);
    if (red) {
      c.globalAlpha = red * night;
      c.drawImage(cached.fire, 0, 0);
    }
  }
  c.globalAlpha = 1 - night * 0.8;
  tile(clouds, reducedMotion.matches ? 0 : -tick * 0.04, 0);
  c.globalAlpha = 1;
  tile(mountains, -d * 0.016, y - 178);
  c.globalAlpha = night * (0.44 - red * 0.2);
  rect(c, "#150e3c", 0, 0, w, y);
  c.globalAlpha = 1;
  const distance = reducedMotion.matches ? 0 : (remaining ?? 0) / scale;
  const cityX = remaining === undefined ? w * 0.78 - d * 0.009 : w * 0.54 + distance * 0.009;
  c.drawImage(city, round(cityX - city.width / 2), y - 116);
  rect(c, p.city, 0, y - 56, w, 35);
  tile(hangars, w * 0.94 - 426 - d * 0.22, y - 158);
  // Bring the terminal back into view on the last pass, just left of the boss.
  const terminalX = remaining === undefined ? Math.max(130, w * 0.42) - d * 0.43 : w * 0.14 + distance * 0.43;
  tile(tents, terminalX - tents.width / 2, y - 169, round(w * 3.1));
  tile(strip, -d, y - 22);
  if (night) {
    const dark = outage < 0 ? 0 : Math.min(1, outage / 28, Math.max(0, (390 - outage) / 66));
    c.globalAlpha = night * (0.44 - red * 0.1 + dark * 0.51);
    rect(c, "#060721", 0, 0, w, h);
    c.globalAlpha = night;
    if (outage >= 0) {
      for (let x = 18; x < w * Math.min(1, (outage - 42) / 150); x += 38) {
        glow(c, "#ff3d4077", x, y - 17, 14);
        rect(c, "#ff374d", x - 4, y - 17, 8, 2);
        rect(c, "#ffe9ac", x - 2, y - 17, 4);
        rect(c, "#ff374d", x - 4, h - 10, 8, 2);
      }
    }
    c.globalAlpha = 1;
  }
  screen.save();
  screen.imageSmoothingEnabled = false;
  screen.drawImage(c.canvas, 0, 0, w * scale, h * scale);
  screen.restore();
}
