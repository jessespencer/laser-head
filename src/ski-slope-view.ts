import { CANVAS_H as H, CANVAS_W as W } from "./types";
import { layer, rect, round, type Context } from "./denver-sky-view";
import { mulberry32 } from "./rng";
import { project, type Ski } from "./ski-route";

const ink = "#132044",
  white = "#f3fcff";
const flags = ["#028270", "#1651c8", "#141533", "#e34927", "#b82056"];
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

// The snow and both banks wrap vertically. All the snow tufts, ski marks,
// pines and buildings are painted once, never rebuilt as the player moves.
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
  rect(c, light ? "#effaff" : "#dceefe", 0, 0, width, period);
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

function forest(c: Context, side: number, margin: number, pines: HTMLCanvasElement[], light: boolean) {
  const rng = mulberry32(830 + side);
  const lip = side < 0 ? margin : c.canvas.width - margin;
  const bank = light ? "#d0e9ff" : "#b3d3f6";
  const deep = light ? "#a1cafa" : "#86addf";
  const lodge = side < 0 ? 260 : 760;
  for (let y = 0; y < period; y += 3) {
    const ripple = Math.sin((y * Math.PI) / 128) * 4 + Math.cos((y * Math.PI) / 32) * 2;
    const edge = lip + side * round(ripple + rng() * 2);
    rect(c, bank, edge - side * 5, y, side * (margin + 11), 3);
    rect(c, deep, edge + side * 3, y, side * (margin + 9), 3);
    rect(c, white, edge - side * 4, y, side * round(3 + rng() * 3), 3);
  }
  // Stagger rows by depth. Wrapping draw calls preserve overlapping skirts
  // and shadows when a tree straddles the end of the strip.
  c.imageSmoothingEnabled = false;
  for (let i = 0; i < period / 16; i++) {
    const y = i * 16 + round(rng() * 9);
    for (let col = 0; col < margin / 21; col++) {
      const offset = 11 + col * 21 + round(rng() * 14);
      const x = lip + side * offset;
      if (offset < 65 && y > lodge - 39 && y < lodge + 53) continue;
      const r = round(10 + rng() * 10);
      const low = col === 0 && rng() > 0.67;
      const sprite = pines[col > 0 && rng() > 0.38 ? 0 : 1];
      const h = round(r * 3.05);
      for (const anchor of [y, y < 64 ? y + period : y - period]) {
        if (anchor < -8 || anchor > period + 64) continue;
        if (low) {
          stone(c, x, anchor);
        } else {
          rect(c, "#5475a6", x - 4, anchor - 4, r + 11, 5);
          rect(c, "#779ac4", x + 3, anchor + 1, r + 1, 2);
          c.drawImage(sprite, x - r, anchor - h, r * 2, h);
        }
      }
    }
  }
  chalet(c, lip + side * 28, lodge);
}

function build(width: number, margin: number, light: boolean) {
  const c = layer(width, period);
  c.drawImage(snow(width, light), 0, 0);
  const pines = [pine(false), pine(true)];
  for (const side of [-1, 1]) forest(c, side, margin, pines, light);
  return { width, margin, light, tile: c.canvas };
}

let terrain: ReturnType<typeof build> | undefined;

export function drawSlope(c: Context, s: Ski) {
  const p = project(s, 0, 0);
  const step = project(s, 0, 1).y - p.y;
  const pixel = Math.max(1, W / 1100, Math.min(H / 330, W / 430));
  const width = round(W / pixel);
  const margin = round((W / 2 - p.half) / pixel);
  const light = document.documentElement.dataset.theme === "light";
  if (!terrain || width !== terrain.width || margin !== terrain.margin || light !== terrain.light) {
    terrain = build(width, margin, light);
  }
  // Use the exact same world-to-screen mapping as obstacles and pickups.
  const origin = p.y - s.distance * step;
  const span = period * pixel;
  c.save();
  c.imageSmoothingEnabled = false;
  for (let y = mod(origin, span) - span; y < H; y += span) {
    c.drawImage(terrain.tile, 0, round(y), W, round(y + span) - round(y));
  }
  const color = flags[s.hard ? 2 : s.stage];
  const spacing = Math.max(1, step * 52);
  for (let y = mod(origin, spacing); y < H + pixel * 24; y += spacing) {
    for (const side of [-1, 1]) {
      c.save();
      c.translate(round(p.x + side * p.half), round(y));
      c.scale(-side * pixel, pixel);
      rect(c, "#7c9ccf", -4, 0, 9, 2);
      rect(c, ink, -1, -22, 2, 23);
      rect(c, ink, 0, -22, 14, 10);
      rect(c, color, 1, -21, 12, 8);
      rect(c, white, 1, -20, 12, 2);
      rect(c, "#ffcb54", -1, -24, 2, 2);
      c.restore();
    }
  }
  c.restore();
}
