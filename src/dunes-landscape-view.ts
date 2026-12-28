import { altitude, WYRM_TICK } from "./dunes";
import { glow, layer, rect, type Context } from "./denver-sky-view";
import { reducedMotion } from "./flatirons-view";
import { fxRandom } from "./rng";
import { CANVAS_H as H, CANVAS_W as W } from "./types";

const dusk = ["#272053", "#664887", "#df7190", "#ffab71", "#ffdb8b"];
const dawn = ["#374693", "#9868b1", "#fa8996", "#ffb76b", "#ffe699"];
const twilight = ["#0c0b34", "#231855", "#483584", "#ca567a", "#ff9a57"];
const span = 1024;
const tau = 2 * Math.PI;
const round = Math.round;

function sky(w: number, h: number, palette: string[]) {
  const c = layer(w, h);
  const wash = c.createLinearGradient(0, 0, 0, h * 0.58);
  palette.forEach((color, i) => wash.addColorStop(i / 4, color));
  c.fillStyle = wash;
  c.fillRect(0, 0, w, h);
  const night = palette === twilight;
  for (let i = 0; i < w * h / (night ? 520 : 1250); i++) {
    const x = fxRandom() * w, y = fxRandom() * h * (night ? 0.43 : 0.3);
    rect(c, "#ffeaa777", x, y);
    if (i % 11 === 0) {
      rect(c, "#ffe9cd", x - 1, y, 3);
      rect(c, "#ffe9cd", x, y - 1, 1, 3);
    }
  }
  return c.canvas;
}

function sun(w: number, h: number) {
  const r = round(Math.min(38, h * 0.1, w * 0.14));
  const c = layer(r * 6, r * 6);
  const x = 3 * r, y = 3 * r;
  glow(c, "#ffb34df5", x, y, r * 3);
  glow(c, "#fff589bd", x, y, r * 1.35);
  for (let i = -r; i <= r; i++) {
    const half = round(Math.sqrt(r * r - i * i));
    if (i > r * 0.25 && i % 5 === 0) continue;
    rect(c, i < -6 ? "#fffddb" : i < r * 0.4 ? "#fff5a6" : "#ffdf83", x - half, y + i, 2 * half);
  }
  return c.canvas;
}

function wisps() {
  const c = layer(span, 110);
  for (let i = 0; i < 16; i++) {
    const x = fxRandom() * span, y = fxRandom() * 100;
    for (let j = 0; j < 24; j++) {
      const dx = fxRandom() * 85;
      const level = Math.floor(fxRandom() * (1 - dx / 85) * 7);
      rect(c, level < 2 ? "#ffdda29c" : "#ffc6ad47", x + dx, y - level, 3 + round(fxRandom() * 25), 1);
    }
  }
  return c.canvas;
}

// A long serrated wall with warm western faces. Each peak has a jagged
// snow line, deep gullies and a distinct, offset ridge down to the valley.
function mountains(light: boolean) {
  const c = layer(span, 152);
  for (let x = 0; x < span; x++) {
    const a = x * tau / span;
    const base = 62 + 12 * Math.sin(a * 7) + 6 * Math.cos(a * 31) + 2 * Math.sin(a * 120);
    rect(c, light ? "#ca8591" : "#b07a91", x, base, 1, 120);
  }
  const peaks = [[18, 65], [63, 54], [112, 78], [170, 104], [216, 75], [277, 96],
    [322, 112], [370, 91], [440, 69], [472, 76], [535, 95], [596, 114], [645, 86],
    [690, 99], [765, 77], [805, 66], [868, 101], [919, 79], [977, 74]];
  for (const [peak, size] of peaks) {
    for (const offset of [-span, 0, span]) {
      const cx = peak + offset;
      if (cx < -150 || cx > span + 150) continue;
      for (let y = 0; y < size; y++) {
        const row = 124 - size + y;
        const ridge = y * 0.19 + 2 * Math.sin(y / 5) + 0.045 * y * Math.cos(y / 3);
        const l = -y * 1.25 + 4 * Math.sin(y / 4.5) + 2 * Math.sin(y * 0.77);
        const r = y * 1.16 + 2 * Math.cos(y / 2.85) + 2 * Math.cos(y);
        for (let x = round(l); x <= round(r); x++) {
          const lit = x < ridge;
          const fold = Math.sin((x + y * (lit ? 0.72 : -0.67)) * 0.45) + Math.cos(x * 0.8 - y * 0.24);
          const snow = size * 0.16 + Math.cos(x / 4) * 4 + fold * 4 + 0.35 * Math.abs(x) - (lit ? 0 : 9);
          const rock = lit ? fold < -0.62 ? "#845584" : fold < 0.58 ? "#ad6c8a" : "#e08b84"
            : fold > 1 ? "#76578b" : fold > -0.6 ? "#604776" : "#463865";
          rect(c, y < snow ? lit ? "#ffdbb4" : "#ce9eba" : rock, cx + x, row);
        }
      }
    }
  }
  for (let i = 0; i < 3; i++) {
    for (let x = 0; x < span; x++) {
      const a = x * tau / span;
      const top = 75 + 13 * i + 10 * Math.sin(a * (6 + i) + i) + 4 * Math.cos(a * 19 + i) + Math.sin(a * 95);
      rect(c, ["#654471", "#573965", "#412d56"][i], x, top, 1, 90);
    }
  }
  const haze = c.createLinearGradient(0, 23, 0, 129);
  haze.addColorStop(0, "#ff967700");
  haze.addColorStop(1, light ? "#ff996fca" : "#e67b74bd");
  c.globalCompositeOperation = "source-atop";
  c.fillStyle = haze;
  c.fillRect(0, 0, span, 152);
  return c.canvas;
}

// A dune's sharp crest separates its long sunlit slope from the steep
// slip face. Bending the dividing line downwind gives each ridge a horn.
const sand = [
  ["#ffdf99", "#ffca76", "#fba765", "#dc785b", "#bf635d"],
  ["#ffea99", "#ffc265", "#ff9946", "#d95842", "#a13e52"],
  ["#ffda74", "#ffa83f", "#ed6a34", "#ac3445", "#732744"],
  ["#ffbd55", "#fc812f", "#ce4133", "#802440", "#401d3a"],
  ["#f78445", "#c74539", "#8c2b3e", "#4a1d39", "#241631"],
];
function dunes(depth: number) {
  const c = layer(span, 220);
  const count = [10, 6, 5, 3, 3][depth];
  const spacing = span / count;
  const colors = sand[depth];
  rect(c, colors[3], 0, 90, span, 130);
  for (let i = 0; i < count; i++) {
    const peak = round((i + 0.42 + Math.sin(i * 37 + depth) * 0.19) * spacing);
    const height = (28 + depth * 8) * (1 + 0.35 * Math.sin(i * 9 + depth * 2));
    const top = 92 - round(height);
    const length = spacing * (0.97 + Math.sin(i * 2.7) * 0.23);
    const curve = Math.sin(i * 4.3 + depth * 1.7) * 0.22;
    for (let y = 0; y < height + 90; y++) {
      const t = y / height;
      const bend = curve * Math.sin(t * Math.PI);
      const left = round(peak - length * (Math.sqrt(t) * 0.38 + t * 0.61 - bend * 0.5));
      const right = round(peak + spacing * ((0.39 + curve) * t + 0.38 * t * t));
      const fold = round(peak + length * (0.21 * Math.sin(t * 2.2) - t * 0.43 + bend * 0.63));
      const rim = Math.max(1, round(spacing * 0.04 * Math.sin(Math.min(t, 1) * Math.PI)));
      const glint = round(12 * Math.sin(t * 3.4 + depth));
      for (const dx of [-span, 0, span]) {
        if (right + dx < 0 || left + dx >= span) continue;
        const a = left + dx, b = right + dx, f = fold + dx;
        rect(c, colors[4], a, top + y, b - a + 1);
        if (t < 1.45) rect(c, colors[3], f, top + y, round((b - f) * (1 - t * 0.56)));
        rect(c, colors[2], a, top + y, Math.max(1, f - a));
        if (t < 1) {
          rect(c, colors[1], a, top + y, round((f - a) * (1 - t * t)));
          rect(c, colors[0], a, top + y, Math.min(f - a, 1 + Math.ceil(rim * (1 - t))));
          if (y % (depth % 3 + 3) === 0 && t > 0.26) {
            const edge = round((f - a) * 0.55 + glint);
            if (edge > 4 && edge < f - a) rect(c, colors[2], a + 4, top + y, edge - 4);
          }
        }
        if (t < 0.6) rect(c, colors[0], f - 1, top + y, 2);
      }
    }
  }
  return c.canvas;
}

function scrub() {
  const c = layer(span, 90);
  const ink = "#28182f";
  for (let i = 0; i < 26; i++) {
    const x = fxRandom() * span, y = 57 + 15 * Math.sin(x * tau * 3 / span);
    const size = 4 + (i % 5) * 3;
    for (let j = -4; j <= 4; j++) {
      const h = round(size - Math.abs(j) * 0.9 + fxRandom() * 4);
      for (let k = 0; k < h; k++) {
        rect(c, ink, x + j * k * 0.32, y - k * (1 - 0.12 * Math.abs(j)), k < h / 2 ? 3 : 2, 2);
      }
    }
    rect(c, ink, x - 4, y, 13, 2);
  }
  return c.canvas;
}

function panorama(w: number, h: number, light: boolean) {
  return { w, h, light, sky: sky(w, h, light ? dawn : dusk), range: mountains(light),
    clouds: wisps(), sand: sand.map((_, i) => dunes(i)), plants: scrub(),
    sun: sun(w, h), stars: sky(w, h, twilight) };
}
let cached: ReturnType<typeof panorama> | undefined;

export function drawDunesLandscape(c: Context, tick: number, width = W, height = H) {
  const scale = Math.min(4, height / 320, width / 220);
  const w = Math.ceil(width / scale), h = Math.ceil(height / scale);
  const light = document.documentElement.dataset.theme === "light";
  if (!cached || cached.w !== w || cached.h !== h || cached.light !== light) cached = panorama(w, h, light);
  const t = reducedMotion.matches ? 0 : tick;
  const lift = altitude(t);
  c.save();
  c.imageSmoothingEnabled = false;
  c.scale(scale, scale);
  // The sun settles behind the Sangres as the pilot climbs to High Dune.
  // Keep the foreground silhouettes golden until the last pass.
  const duskProgress = Math.min(1, Math.max(0, (tick - 1080) / (WYRM_TICK - 1080)));
  if (duskProgress < 1) c.drawImage(cached.sky, 0, 0);
  if (duskProgress) {
    c.globalAlpha = duskProgress;
    c.drawImage(cached.stars, 0, 0);
  }
  c.globalAlpha = 1 - duskProgress ** 3;
  const radius = cached.sun.width / 2;
  c.drawImage(cached.sun, round(w * 0.27 - radius), round(h * (0.339 + 0.26 * duskProgress) - radius));
  function repeat(sheet: HTMLCanvasElement, shift: number, y: number) {
    for (let x = -round(shift % span); x < w; x += span) c.drawImage(sheet, x, round(y));
  }
  repeat(cached.clouds, t * 0.08, h * 0.17);
  c.globalAlpha = 1;
  repeat(cached.range, t * 0.047, h * (0.505 + 0.07 * lift) - 90);
  for (let i = 0; i < sand.length; i++) {
    const depth = i / 4;
    const floor = h * (0.59 + depth * 0.37 + lift * (0.06 + 0.24 * depth));
    repeat(cached.sand[i], i * 130 + [0.14, 0.31, 0.69, 1.24, 2.23][i] * t, floor - 90);
    if (i === 3) repeat(cached.plants, 1.24 * t, floor - 56);
  }
  if (duskProgress) {
    c.globalAlpha = 0.32 * duskProgress ** 2;
    rect(c, "#211048", 0, 0, w, h);
  }
  c.restore();
}
