import { CANVAS_W as W, CANVAS_H as H } from "./types";
import { GORGE, riverPoint, current, type River } from "./river-route";
import { layer, rect, type Context } from "./denver-sky-view";
import { reducedMotion } from "./flatirons-view";

const dusk = {
  water: ["#12325c", "#0a5281", "#0867a0", "#1284b6", "#129bba", "#41ced4", "#94f5ef", "#effffc"],
  rock: ["#281f46", "#503154", "#7f415a", "#a85154", "#d56c4e", "#ee9059", "#ffc585"],
  pine: ["#122b41", "#075054", "#178066", "#49b66b", "#b2df70"],
};
const day = {
  water: ["#143c68", "#075f89", "#037eaa", "#099aba", "#11b4c1", "#5ddcdb", "#bafff3", "#ffffff"],
  rock: ["#352445", "#613554", "#91485a", "#b95b53", "#de784d", "#ffa35e", "#ffda92"],
  pine: ["#173343", "#0a5752", "#218664", "#5bc261", "#cdf07a"],
};
type Palette = typeof day;
const surface = layer(1, 1);
const wave = Math.sin;
function pine(c: Context, p: Palette, x: number, y: number, size: number) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  rect(c, p.rock[0], -1, -11, 3, 12);
  for (let j = 0; j < 4; j++) {
    const w = 9 - j * 2,
      top = -15 - j * 5;
    for (let i = 0; i <= w; i++) {
      const row = top + i;
      rect(c, p.pine[0], -i, row, 2 * i + 1, 3);
      rect(c, p.pine[1], -i, row, 2 * i, 1);
      rect(c, p.pine[2], -i, row, i + (i % 3), 1);
      rect(c, p.pine[3], -i, row, Math.min(3, i + 1), 1);
      if (i % 3 === 0) rect(c, p.pine[4], -i, row, 2, 1);
    }
  }
  c.restore();
}

// A lit cap, broken strata and scree on each outcrop. Facing both banks
// inward lets the same local coordinates follow either shoreline.
function crag(c: Context, p: Palette, x: number, y: number, w: number, h: number, n: number) {
  const rock = p.rock;
  const rim = Math.floor(w * 0.29);
  for (let k = 0; k < h; k++) {
    const inset = Math.max(0, Math.ceil((k - h + rim * 0.55) * 0.88), Math.ceil((rim * 0.55 - k) * 1.45));
    const edge = x - inset + Math.round(wave((n + k) * 0.29) * 1.4);
    const row = y - h + k;
    rect(c, rock[0], edge - w, row + 2, w + 2, 2);
    const cap = k < rim * 0.52;
    rect(c, rock[cap ? 5 : 3], edge - w, row, w, 1);
    rect(c, rock[cap ? 6 : 2], edge - rim, row, rim, 1);
    if (cap) continue;
    const seam = edge - rim - 3 - Math.round(2 * wave((k + n) * 0.24));
    rect(c, rock[1], edge - 3, row, 3, 1);
    rect(c, rock[4], seam - 6, row, 6, 1);
    if ((k + n) % 14 < 2) rect(c, rock[2], edge - w, row, w - rim - 5, 1);
    if ((k + n) % 18 < 3) rect(c, rock[1], edge - rim, row, rim, 1);
    if (k < h * 0.4) rect(c, rock[5], seam - 4, row, 3, 1);
    if ((k + n) % 22 < 10) rect(c, rock[1], edge - w + 6, row, 2, 1);
  }
}
function bank(c: Context, p: Palette, r: River, side: number, half: number, h: number, scroll: number) {
  const gorge = r.distance >= GORGE;
  const height = r.distance < 820 ? 0.62 : gorge ? 1.35 : 1;
  c.save();
  c.scale(-side, 1);
  const shore = (y: number) =>
    -half * (1.07 + side * wave((scroll + y) / 64) * 0.057 + wave((scroll + y) / 26) * 0.033);
  for (let y = 0; y < h; y++) {
    const x = shore(y) + 2 * wave((scroll + y) / 4);
    const sand = r.distance < 850 ? 9 : 3;
    rect(c, p.rock[1], -W, y, W + x, 1);
    rect(c, p.rock[5], x - 16, y, 16, 1);
    rect(c, p.rock[6], x - sand, y, sand, 1);
    rect(c, p.water[0], x, y, 7, 1);
    rect(c, p.water[1], x + 5, y, 6 + wave((scroll + y) / 7) * 4, 1);
    if (wave((y + scroll) / 5) > -0.55) rect(c, p.water[5], x + 1, y, 2, 1);
    if (wave((y + scroll) / 3) > 0.3) rect(c, p.water[7], x + 2, y, 2, 1);
  }
  const span = Math.ceil((c.canvas.width * 0.5 - half) / 27);
  for (let row = span; row >= 0; row--) {
    for (let i = Math.floor(scroll / 29) - 1; i * 29 < scroll + h + 100; i++) {
      const n = Math.abs(i * 97 + side * 37 + row * 43);
      const y = i * 29 - scroll + Math.round(6 * wave(n));
      const x = shore(y) - row * 27 - 7 + Math.round(5 * wave(n * 7));
      crag(c, p, x, y, 33 + (n % 11), Math.round((39 + (n % 17)) * height), n);
      if (n % 5 < 2 || (row === 0 && n % 3 === 0))
        pine(c, p, x - 8, y - (row ? 15 : 2), 0.9 + wave(n) * 0.34);
      if (!row) {
        crag(c, p, x + 8, y + 4, 10 + (n % 6), 10 + (n % 8), n);
        for (let j = 0; j < 6; j++) {
          const dx = x + 5 + Math.round(5 * wave(n + j * 5));
          rect(c, p.rock[1], dx, y + j * 3, 3, 2);
          rect(c, p.rock[5], dx, y + j * 3, 2, 1);
        }
      }
    }
  }
  if (gorge && side === 1) {
    const x = -half - 19;
    rect(c, p.rock[0], x - 7, 0, 15, h);
    for (let i = 0; i < h + 5; i += 5) rect(c, p.rock[4], x - 6, i - (scroll % 5), 13, 2);
    for (const dx of [-4, 4]) rect(c, "#ebc8a5", x + dx, 0, 1, h);
    for (let i = 0; i < 4; i++) {
      const y = h + 110 - ((scroll * 1.65) % (h + 250)) + i * 35;
      rect(c, p.rock[0], x - 6, y, 13, 34);
      rect(c, i ? "#d45337" : "#45627e", x - 5, y + 1, 11, 29);
      rect(c, i ? "#ffac51" : "#95c2cf", x - 5, y + 1, 3, 28);
      for (let j = 0; j < 4; j++) rect(c, p.rock[0], x - 2, y + 4 + j * 6, 6, 3);
    }
  }
  c.restore();
}

export function canyon(ctx: Context, r: River) {
  const c = surface;
  const scale = Math.min(W / 238, H / 252);
  const w = Math.ceil(W / scale),
    h = Math.ceil(H / scale);
  if (c.canvas.width !== w || c.canvas.height !== h) {
    c.canvas.width = w;
    c.canvas.height = h;
  }
  const p = document.documentElement.dataset.theme === "light" ? day : dusk;
  const { half: radius, y: top } = riverPoint(0, 0);
  const half = radius / scale,
    scroll = Math.floor((r.scroll * (H - top)) / 214 / scale);
  const t = reducedMotion.matches ? 0 : r.frame;
  c.save();
  c.translate(Math.round(w / 2), 0);
  rect(c, p.water[2], -w, 0, w * 2, h);
  for (let i = -10; i <= 10; i++) {
    const x = (i * half) / 10;
    for (let j = Math.floor(scroll / 18) - 1; j * 18 < scroll + h + 18; j++) {
      const y = j * 18 - scroll + Math.round(7 * wave(j * 8 + i));
      const dx = x + wave((y + scroll) / 39 + i) * 5;
      const tone = (i + j) % 3 === 0 ? 4 : 3;
      c.globalAlpha = 0.43;
      rect(c, p.water[tone], dx, y, Math.ceil(half / 12), 14);
      rect(c, p.water[tone], dx + 2, y - 5, Math.ceil(half / 16), 24);
    }
  }
  c.globalAlpha = 1;
  // Shallow shelves break the current into staggered, frothy riffles.
  for (let i = Math.floor(scroll / 33); i * 33 < scroll + h + 45; i++) {
    const x = wave(67 * i) * half * 0.78;
    const y = i * 33 - scroll + wave(i) * 10;
    for (let j = -20; j <= 20; j++) {
      const ripple = wave(j * 0.65 + t * 0.09) + wave(j * 11 + i) * 2;
      const edge = y + ripple + Math.abs(j) * 0.31;
      rect(c, p.water[4], x + j, edge, 1, 5);
      if (Math.abs(j + ripple) < 16) rect(c, p.water[5], x + j, edge, 1, 3);
      if (Math.abs(j) < 12 && ripple > 0) rect(c, p.water[6], x + j, edge, 2, 2);
      if (ripple > 1.1) rect(c, p.water[7], x + j, edge - 2, 1, 1);
    }
  }
  // Foam follows the same lateral current as the raft.
  for (let i = 0; i < Math.ceil((w * h) / 154); i++) {
    const y = ((i * 83.37 + scroll * 0.36 + t * 0.21) % (h + 30)) - 15;
    const z = ((y * scale - top) * 214) / (H - top);
    const flow = r.boss ? 0 : current(r.scroll + z) * 230;
    const x = wave(i * 37.1) * half + wave(t * 0.03 + i) * 2;
    const n = 2 + (i % 10);
    const color = p.water[i % 15 === 0 ? 7 : i % 4 === 0 ? 5 : i % 3 === 0 ? 2 : 4];
    for (let j = 0; j < n; j += 3) rect(c, color, x + flow * j * 0.35, y + j, i % 4 === 0 ? 2 : 1, 3);
    if (i % 11 === 0) rect(c, p.water[6], x - 2, y, 5, 1);
  }
  for (const side of [-1, 1]) bank(c, p, r, side, half, h, scroll);
  c.restore();
  ctx.drawImage(c.canvas, -2, -2, W + 4, H + 4);
}

export function bridge(c: Context, y: number) {
  const d = Math.min(H * 0.062, W * 0.056);
  rect(c, "#10173561", 0, y + d * 0.5, W, d * 0.94);
  rect(c, "#21203e", 0, y - d / 2, W, d);
  for (let i = 0; i < W; i += 9) rect(c, "#ab6352", i, y - d * 0.42, 7, d * 0.8);
  for (const side of [-1, 1]) {
    rect(c, "#ffd295", 0, y + side * d * 0.36, W, 3);
    const x = W * 0.5 + side * riverPoint(0, 0).half * 0.94;
    rect(c, "#182340", x - 8, y - 2.2 * d, 16, d * 3);
    rect(c, "#59728b", x - 6, y - 2.2 * d, 6, d * 3);
  }
  for (let i = 0; i <= 100; i++) {
    const x = (i * W) / 100,
      rise = d * (0.64 + 1.55 * Math.pow(Math.abs((x - W / 2) / (riverPoint(0, 0).half * 0.94)), 2));
    rect(c, "#152542", x, y - rise, W / 100 + 1, 5);
    if (i % 2 === 0) rect(c, "#152542", x, y - rise, 2, rise - d * 0.35);
  }
}
