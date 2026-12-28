import { CANVAS_H as H, CANVAS_W as W } from "./types";
import { layer, rect, round, type Context } from "./denver-sky-view";
import { mulberry32 } from "./rng";
import { project, slopeAt, type Ski } from "./ski-route";

const ink = "#132044",
  white = "#f3fcff";
const flags = ["#028270", "#1651c8", "#141533", "#e34927", "#b82056"];
const daySnow = { powder: "#effaff", bank: "#d0e9ff", deep: "#a1cafa" };
const nightSnow = { powder: "#dceefe", bank: "#b3d3f6", deep: "#86addf" };
const mod = (a: number, b: number) => ((a % b) + b) % b;

function pine(near: boolean) {
  const c = layer(56, 104);
  rect(c, "#35436c", 25, 72, 7, 32);
  rect(c, "#714263", 26, 83, 3, 21);
  // Build each skirt from the bottom up. Break the snow lip into heavy
  // clusters where it hangs down from the ends of the branches.
  for (let j = 5; j >= 0; j--) {
    const top = j * 11,
      r = 8 + j * 4;
    for (let k = 0; k < r; k++) {
      const y = top + round(k * 1.32);
      rect(c, near ? ink : "#3d5388", 28 - k, y, 1 + 2 * k, 3);
      rect(c, near ? "#0c4959" : "#5279a4", 28 - k, y, k, 3);
      if (k > r * 0.48) {
        const drift = round((k - r * 0.48) * 0.9);
        rect(c, near ? "#32818c" : "#779dc5", 21 - drift, y, round(k / 4), 3);
        rect(c, near ? "#274478" : "#5876a0", 29 + drift, y, round(k / 5), 2);
      }
    }
    for (let k = 0; k < r; k++) {
      const y = top + round(k * 1.32),
        icicle = (k + j * 3) % 6;
      for (const side of [-1, 1]) {
        const x = 28 + side * k;
        const shade = side > 0;
        rect(c, near ? ink : "#465589", x, y, 1, 12 - round((k / r) * 7));
        rect(c, shade ? "#284675" : "#176379", x, y, 1, 8 - round((k / r) * 6));
        if (k < r * 0.87) {
          const snow = near ? (shade ? "#97cafa" : white) : "#a9c2ed";
          rect(c, snow, x, y, 1, 5 + (icicle < 2 ? 5 : 0));
          if (!shade && near) rect(c, "#ffdddb", x, y, 1, 2);
        }
      }
    }
  }
  return c.canvas;
}

// Snow and forest details repeat in world space, independent of camera position.
const period = 1024;

function chalet(c: Context, x: number, y: number) {
  c.save();
  c.translate(x, y);
  rect(c, "#7c9ac4", -22, -9, 57, 13);
  rect(c, ink, -24, -25, 48, 25);
  for (let j = 0; j < 6; j++) rect(c, "#935369", -22, -20 + j * 3, 44, 2);
  rect(c, ink, -6, -13, 12, 13);
  rect(c, "#d97247", -4, -11, 8, 11);
  rect(c, "#ffda5c", 1, -6, 2, 2);
  for (const k of [-15, 15]) {
    rect(c, ink, k - 5, -14, 11, 11);
    for (const dx of [-3, 1]) {
      rect(c, "#ffed8b", k + dx, -12, 3, 3);
      rect(c, "#ffa432", k + dx, -8, 3, 3);
    }
    rect(c, white, k - 6, -4, 13, 2);
  }
  // A pair of snow-covered gables, with exposed red tile under each eave.
  for (let i = 0; i < 14; i++) {
    const r = (i + 1) * 2;
    rect(c, ink, -r, -47 + i, r * 2, 21);
    rect(c, "#ca4048", -r, -46 + i, r * 2, 17);
    rect(c, white, -r, -47 + i, r, 14);
    rect(c, "#a1c6fa", 0, -47 + i, r, 14);
    rect(c, ink, -r, -29 + i, r * 2, 2);
    rect(c, "#904661", -r + 3, -27 + i, r * 2 - 6, 1);
  }
  rect(c, ink, 10, -49, 8, 13);
  rect(c, "#db6543", 11, -47, 4, 9);
  rect(c, white, 9, -51, 10, 4);
  rect(c, white, -9, -1, 18, 2);
  c.restore();
}

function stone(c: Context, x: number, y: number) {
  rect(c, "#84add8", x - 9, y, 23, 3);
  rect(c, "#495581", x - 9, y - 6, 18, 8);
  rect(c, "#7384ad", x - 9, y - 7, 11, 7);
  rect(c, "#b9dbff", x - 7, y - 9, 13, 6);
  rect(c, white, x - 5, y - 10, 9, 5);
  rect(c, white, x - 8, y - 6, 8, 3);
  rect(c, "#658dbc", x + 10, y, 6, 3);
}

function snow(width: number, light: boolean) {
  const c = layer(width, period);
  const rng = mulberry32(550);
  rect(c, (light ? daySnow : nightSnow).powder, 0, 0, width, period);
  // Paired impressions from earlier skiers. Their arcs cross the wrap
  // boundary at the same angle so the snow never jumps beneath the skis.
  for (let i = 0; i < 4; i++) {
    const base = width * (0.1 + i * 0.26);
    for (let j = 0; j < period; j += 2) {
      const x = base + Math.cos((j * Math.PI) / 128 + i * 5) * 22;
      if (Math.sin((j * Math.PI) / 256 + i) > 0.68) continue;
      for (const dx of [-3, 3]) {
        rect(c, light ? "#dbedfa" : "#cce4fa", x + dx, j, 1, 2);
        rect(c, "#ffffff88", x + dx + 1, j, 1, 2);
      }
    }
  }
  for (let i = 0; i < width * 1.9; i++) {
    const x = rng() * width,
      y = rng() * period;
    const len = round(rng() * 6 + 1);
    rect(c, "#b6d7ec77", x, y, len);
    rect(c, "#ffffffca", x - 1, y - 1, len);
    if (i % 6 === 0) rect(c, white, x + 1, y - 3, 1, 5);
  }
  return c.canvas;
}

function build(width: number, light: boolean) {
  const lodge = layer(64, 58);
  chalet(lodge, 26, 53);
  const rng = mulberry32(830);
  const rows = Array.from({ length: period / 16 }, () =>
    Array.from({ length: Math.ceil(width / 21) + 1 }, (_, i) => ({
      offset: 13 + i * 21 + round(rng() * 12),
      r: round(10 + rng() * 10),
      near: rng() > 0.38,
      rock: i === 0 && rng() > 0.67,
    })));
  return { width, light, tile: snow(width, light), near: pine(true), far: pine(false), lodge: lodge.canvas, rows };
}

let terrain: ReturnType<typeof build> | undefined;

function trailFlag(c: Context, color: string) {
  rect(c, "#7c9ccf", -4, 0, 9, 2);
  rect(c, ink, -1, -22, 2, 23);
  rect(c, ink, 0, -22, 14, 10);
  rect(c, color, 1, -21, 12, 8);
  rect(c, white, 1, -20, 12, 2);
  rect(c, "#ffcb54", -1, -24, 2, 2);
}

// Looking downhill toward the resort in the map's 320 × 144 frame.
export function drawTrailPreview(c: Context, light: boolean) {
  const tree = terrain?.near ?? pine(true);
  const { powder, bank, deep } = light ? daySnow : nightSnow;
  for (let x = 0; x < 320; x++) {
    const y = 91 - (x - 160) ** 2 / 900;
    rect(c, deep, x, y, 1, 100);
    rect(c, bank, x, y, 1, 4);
  }
  const rng = mulberry32(112);
  for (let y = 90; y < 144; y++) {
    const d = y - 90, center = 160 + Math.sin(d / 10) * 18;
    const half = 12 + d * 2;
    rect(c, bank, center - half - 6, y, half * 2 + 12);
    rect(c, powder, center - half, y, half * 2);
    for (const side of [-1, 1]) {
      rect(c, deep, center + side * (2 + d / 12), y, 2);
      rect(c, white, center + side * half * rng(), y, round(4 * rng()));
      if (d % 7 === 0) {
        for (const offset of [28, 53, 77]) {
          const h = round((22 + d + offset / 3) * (0.5 + rng() * 0.6));
          const x = round(center + side * (half + offset + 10 * rng()));
          c.drawImage(tree, x - round(h / 4), y - h + 5, round(h / 2), h);
        }
      }
    }
  }
  for (const [x, y, scale] of [[139, 104, 0.5], [205, 122, -0.75], [84, 138, 1]]) {
    c.save();
    c.translate(x, y);
    c.scale(scale, Math.abs(scale));
    trailFlag(c, scale > 0 ? flags[3] : flags[1]);
    c.restore();
  }
}

export function drawSlope(c: Context, s: Ski) {
  const p = project(s, 0, 0);
  const step = project(s, 0, 1).y - p.y;
  const pixel = Math.max(1, W / 1100, Math.min(H / 330, W / 430));
  const width = Math.ceil(W / pixel);
  const light = document.documentElement.dataset.theme === "light";
  if (!terrain || width !== terrain.width || light !== terrain.light) terrain = build(width, light);
  const { rows, tile, lodge, near, far } = terrain;
  const origin = p.y - s.distance * step;
  const span = period * pixel;
  c.save();
  c.imageSmoothingEnabled = false;
  for (let y = mod(origin, span) - span; y < H; y += span) {
    for (let x = mod(p.x - W / 2, W) - W; x < W; x += W) {
      c.drawImage(tile, round(x), round(y), W, round(y + span) - round(y));
    }
  }

  // Trace both banks and the island with the same limits used for steering.
  // Draw in low-resolution terrain pixels to keep the stepped snow lip.
  c.translate(round(p.x), round(origin));
  c.scale(pixel, pixel);
  const scale = p.half / pixel;
  const left = -p.x / pixel, right = (W - p.x) / pixel;
  const top = Math.floor(-origin / pixel), bottom = Math.ceil((H - origin) / pixel);
  const edges = (y: number) => slopeAt(y * pixel / step);
  const { bank, deep } = light ? daySnow : nightSnow;
  for (let y = top; y <= bottom; y += 3) {
    const { inner, outer } = edges(y);
    const ripple = round(Math.sin(y * Math.PI / 128) * 4 + Math.cos(y * Math.PI / 32) * 2);
    const edge = round(outer * scale) + ripple;
    const gap = round(inner * scale);
    for (const side of [-1, 1]) {
      const end = side < 0 ? left : right;
      rect(c, bank, side * edge, y, end - side * edge, 3);
      rect(c, deep, side * (edge + 6), y, end - side * (edge + 6), 3);
      rect(c, white, side * edge, y, side * 3, 3);
    }
    if (gap) {
      rect(c, white, -gap, y, gap * 2, 3);
      if (gap > 3) rect(c, bank, 3 - gap, y, 2 * gap - 6, 3);
      if (gap > 7) rect(c, deep, 7 - gap, y, 2 * gap - 14, 3);
    }
  }

  // Plant whole sprites along each contour so the trees never shear on turns.
  for (let y = Math.floor(top / 16) * 16; y < bottom + 64; y += 16) {
    const { inner, outer } = edges(y);
    for (const side of [-1, 1]) {
      const row = mod(y / 16 + (side < 0 ? 0 : 31), rows.length);
      for (const { offset, r, near: close, rock } of rows[row]) {
        const x = side * round(outer * scale + offset);
        if (side > 0 ? x > right + 24 : x < left - 24) break;
        if (x < left - 24 || x > right + 24) continue;
        if (offset < 65 && Math.abs(row - 16) <= 3) continue;
        if (rock) stone(c, x, y);
        else c.drawImage(close ? near : far, x - r, y - r * 3, r * 2, r * 3);
      }
      if (row === 16) c.drawImage(lodge, side * round(outer * scale + 32) - 26, y - 53);
    }
    const gap = round(inner * scale);
    const row = rows[mod(y / 16, rows.length)];
    for (let i = 0; i < row.length && i * 21 + 10 < gap * 2; i++) {
      const { r, near: close } = row[i];
      const x = i ? (i % 2 ? 1 : -1) * (row[i].offset - Math.floor(i / 2) * 21) : row[0].offset - 19;
      if (Math.abs(x) + 8 > gap || x < left - 24 || x > right + 24) continue;
      c.drawImage(close ? near : far, x - r, y - r * 3, r * 2, r * 3);
    }
  }
  c.restore();

  for (let at = Math.ceil(-origin / step / 52) * 52; at * step + origin < H + pixel * 24; at += 52) {
    const { inner, outer } = slopeAt(at);
    for (const side of [-1, 1]) {
      const color = flags[inner ? (side < 0 ? 0 : 2) : s.stage];
      c.save();
      c.translate(round(p.x + side * outer * p.half), round(at * step + origin));
      c.scale(-side * pixel, pixel);
      trailFlag(c, color);
      c.restore();
    }
  }
}
