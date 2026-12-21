import { CANVAS_H as H, CANVAS_W as W } from "./types";
import { layer, rect, round, type Context } from "./denver-sky-view";
import { reducedMotion } from "./flatirons-view";
import { HORIZON, SIGHT, project, type Ski } from "./ski-route";
import { drawSkiSky } from "./ski-sky-view";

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
let pines: HTMLCanvasElement[] | undefined;

// A row's cross section is derived from the same perspective as the hazards.
// Extrapolate below the skier so a carve never reveals the edge of the canvas.
function section(s: Ski, z: number, w: number, h: number) {
  const p = project(s, 0, z);
  return { x: (p.x * w) / W, y: (p.y * h) / H, r: (p.half * w) / W, scale: p.scale };
}
type Row = ReturnType<typeof section>;

function band(c: Context, a: Row, b: Row, l: number, r: number, color: string) {
  c.beginPath();
  c.moveTo(a.x + l * a.r, a.y);
  c.lineTo(a.x + r * a.r, a.y);
  c.lineTo(b.x + r * b.r, b.y);
  c.lineTo(b.x + l * b.r, b.y);
  c.fillStyle = color;
  c.fill();
}

function pistes(c: Context, s: Ski, w: number, h: number, d: number, color: string) {
  const top = section(s, SIGHT, w, h),
    base = section(s, -21, w, h);
  const y = Math.floor(top.y);
  rect(c, "#a5c6eb", 0, y, w, h - y);
  for (const side of [-1, 1]) {
    // Banks rise on either side of the run, with a shelf of shaded powder.
    const edge = side === -1 ? 0 : w;
    for (let k = 0; k < 3; k++) {
      c.beginPath();
      c.moveTo(top.x, y);
      c.lineTo(edge, y - h * (0.08 - k * 0.062));
      c.lineTo(edge, y + h * (0.036 + k * 0.065));
      c.fillStyle = ["#789ad5", "#97c2ed", "#badcfb"][k];
      c.fill();
    }
  }
  band(c, top, base, -1.07, 1.07, "#759dd5");
  band(c, top, base, -1, 1, "#e5f6ff");
  band(c, top, base, -0.86, -0.79, "#cee6ff");
  band(c, top, base, 0.79, 0.86, "#cee6ff");
  // Corduroy grooves on the groomed trail meet at the vanishing point.
  for (let i = -8; i <= 8; i++) {
    const t = i / 9;
    band(c, top, base, t - 0.006, t, "#cde7fa");
    band(c, top, base, t, t + 0.009, white);
  }
  // Ground details repeat in world space. Keep the snow moving beneath the
  // skis at their actual speed through tucks, braking and the reverse shot.
  for (let z = -21 + mod(-d + 21, 14); z < SIGHT; z += 14) {
    const a = section(s, z + 9, w, h),
      b = section(s, z, w, h);
    if (b.y - a.y < 1) break;
    const i = round((z + d) / 14);
    if (i % 2) band(c, a, b, -1, 1, "#84b5de16");
    for (const side of [-1, 1]) {
      const lane = side * (0.08 + 0.8 * mod(i * 0.618 + side * 0.11, 1));
      band(c, a, b, lane, lane + 0.014, i % 3 ? "#ffffffb0" : "#a9d3f3");
      band(c, a, b, side * 0.97, side, i % 2 ? color : white);
    }
  }
}

function chairlift(c: Context, s: Ski, w: number, h: number) {
  const near = round(w * 0.87),
    far = round((project(s, 0, SIGHT).x / W) * w + w * 0.09);
  const cap = round(h * HORIZON);
  const end = cap - round(h * 0.14);
  c.strokeStyle = ink;
  c.beginPath();
  c.moveTo(far, cap);
  c.lineTo(near, end);
  c.lineTo(near + (near - far) * 1.5, end - h * 0.19);
  c.stroke();
  rect(c, ink, near - 2, end, 4, cap - end + 9);
  rect(c, "#7285ae", near - 1, end, 1, cap - end + 9);
  rect(c, ink, near - 7, end - 1, 14, 3);
  for (let i = 0; i < 6; i++) {
    const u = mod(i + (reducedMotion.matches ? 0 : s.frame / 144), 6) / 4;
    const x = round(far + (near - far) * u);
    const y = round(cap + Math.min(u, 1) * (end - cap) - (Math.max(0, u - 1) * h * 0.19) / 1.5);
    c.save();
    c.translate(x, y);
    c.scale(u, u);
    rect(c, ink, -1, 0, 2, 11);
    rect(c, ink, -10, 10, 20, 11);
    rect(c, "#fe5453", -9, 11, 18, 9);
    rect(c, white, -9, 10, 18, 2);
    for (const side of [-8, 1]) rect(c, "#1e466c", side, 12, 7, 5);
    c.restore();
  }
}

function fringe(c: Context, s: Ski, w: number, h: number, d: number, color: string) {
  if (!pines) pines = [pine(false), pine(true)];
  const unit = Math.min(h / 365, w / 330);
  for (let i = Math.floor((d + SIGHT) / 12); i * 12 - d > -21; i--) {
    const z = i * 12 - d;
    const row = section(s, z, w, h);
    const size = unit * row.scale;
    if (size < 0.035) continue;
    for (const side of [-1, 1]) {
      const lip = row.x + row.r * side;
      if (lip < -8 || lip > w + 8) continue;
      for (let j = 0; j < 2; j++) {
        const t = mod(i * 0.618 + side * 0.234 + j * 0.51, 1);
        const x = round(lip + side * (row.r * (j ? 0.24 : 0.57) + size * (t * 39 + 11)));
        const height = round((146 + 115 * t) * size);
        if (x < -height * 0.3 || x > w + height * 0.3) continue;
        if (j) {
          rect(c, "#7194c9", x - height * 0.42, row.y - 1, height * 0.56, 1 + round(size * 5));
          rect(c, "#d1e9ff", x - height * 0.23, row.y - 2, height * 0.24, 2);
        }
        c.drawImage(pines[j], x - round(height * 0.27), round(row.y) - height, round(0.54 * height), height);
      }
      if (size > 0.13) {
        const snowbank = round(21 * size);
        rect(c, "#d4e8ff", lip + side * snowbank, row.y, side * snowbank * 2, round(8 * size));
        rect(c, "#f1faff", lip + side * snowbank, row.y, side * snowbank * 1.4, round(3 * size));
      }
      if (i % 3) continue;
      const pole = round(44 * size);
      rect(c, ink, lip, row.y - pole, Math.max(1, round(3 * size)), pole);
      rect(c, color, lip, row.y - pole, round(13 * size) * side, round(18 * size));
      rect(c, white, lip, row.y - pole + 3 * size, round(12 * size) * side, round(3 * size));
    }
  }
}

let buffer: Context | undefined;
export function drawSlope(c: Context, s: Ski) {
  const h = 360,
    w = round((h * W) / H);
  if (!buffer || buffer.canvas.width !== w) buffer = layer(w, h);
  const b = buffer;
  b.imageSmoothingEnabled = false;
  const d = s.reverse ? -s.distance : s.distance;
  const pan = reducedMotion.matches ? 0 : (project(s, 0, SIGHT).x / W - 0.5) * 5 - s.x * 0.24;
  const color = s.hard ? flags[2] : flags[s.stage];
  drawSkiSky(b, w, Math.ceil(h * HORIZON), pan);
  pistes(b, s, w, h, d, color);
  if (s.stage !== 4) chairlift(b, s, w, h);
  fringe(b, s, w, h, d, color);
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(b.canvas, 0, 0, W, H);
  c.restore();
}
