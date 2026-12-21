import { glow, layer, rect, round, type Context } from "./denver-sky-view";
import { mulberry32 } from "./rng";

// The backplates live on the same coarse pixel grid as the piste. Each layer
// has overscan so steering can reveal the edges without rebuilding the art.
const margin = 32;
function sunrise(w: number, h: number, light: boolean) {
  const c = layer(w + margin * 2, h),
    rng = mulberry32(514);
  const sky = c.createLinearGradient(0, 0, 0, h * 0.8);
  const colors = light
    ? ["#2455ad", "#598de2", "#a6c9ff", "#ffc4bf", "#ffe6a5"]
    : ["#101748", "#363d8e", "#836abb", "#ff94ac", "#ffcb90"];
  colors.forEach((color, i) => sky.addColorStop(i / 4, color));
  c.fillStyle = sky;
  c.fillRect(0, 0, c.canvas.width, h);

  for (let i = 0; i < w * 0.37; i++) {
    const x = rng() * c.canvas.width,
      y = rng() * h * 0.53;
    rect(c, "#f6fbff88", x, y);
    if (i % 18 === 0) {
      glow(c, "#efe6ff88", x, y, 6);
      rect(c, "#fffdfc", x, y - 2, 1, 5);
      rect(c, "#fffdfc", x - 1, y, 3);
    }
  }
  const x = margin + round(w * 0.61),
    y = round(h * 0.52),
    r = round(h * 0.127);
  glow(c, "#ffbd99dd", x, y, r * 4);
  glow(c, "#ffe17ebb", x, y, r * 2);
  for (let k = -r; k <= r; k++) {
    const dx = round(Math.sqrt(r * r - k * k));
    rect(c, k > 4 && k % 4 === 0 ? "#ffdca8" : "#fffdd6", x - dx, y + k, 2 * dx + 1);
  }
  for (let i = 0; i < w / 29; i++) {
    const cx = rng() * c.canvas.width,
      cy = h * (0.26 + rng() * 0.4);
    for (let j = 0; j < 9; j++) {
      const dx = rng() * 45;
      rect(c, j % 3 ? "#ffd1ce3e" : "#ffe8c06e", cx - dx, cy + j - dx * 0.045, round(4 + rng() * 58));
    }
  }
  return c.canvas;
}

// Uneven ridgelines and streaks of exposed rock break up the snowfields.
// Each peak is lit on the side facing the rising sun.
function range(w: number, h: number, light: boolean) {
  const c = layer(w + margin * 2, h),
    rng = mulberry32(508);
  const sun = w * 0.61 + margin;
  function peak(x: number, top: number, far: boolean) {
    const direction = x < sun ? 1 : -1;
    const slope = 0.78 + rng() * 0.8;
    let left = 0,
      right = 1,
      spine = 0;
    const snow = far ? "#ffcfdf" : light ? "#fffdf2" : "#ffd4c4";
    const dark = far ? "#8d83c1" : light ? "#405895" : "#354278";
    const ice = far ? "#d7b8e8" : light ? "#99c1f6" : "#949ee3";
    c.save();
    c.translate(round(x), round(top));
    c.scale(direction, 1);
    for (let i = 0; i < h - top; i++) {
      left -= Math.floor(rng() * 3.7);
      right += Math.floor(rng() * 3.5 * slope);
      spine = Math.max(left, Math.min(right, spine + Math.floor(rng() * 4) - 1));
      const cap = Math.min(right - spine, Math.max(1, h * 0.32 - i * 0.6 + rng() * 4));
      rect(c, dark, left, i, right - left);
      rect(c, ice, left, i, round((spine - left) * Math.max(0, 1 - (i / h) * 2)));
      rect(c, far ? "#ce9cca" : "#d386ad", spine, i, right - spine);
      rect(c, snow, spine, i, round(cap));
      for (let k = 1; k <= 4; k++) {
        const cut = round(i * (0.09 + k * 0.24) + Math.sin(i * 0.31 + k) * 2 + rng());
        if (cut < spine - left) rect(c, k % 2 ? dark : ice, spine - cut, i, 1 + round(i * 0.05));
        if (cut < right - spine) rect(c, k % 2 ? ice : snow, spine + cut, i, 1 + round(i * 0.06));
      }
    }
    c.restore();
  }
  for (let x = 0; x < c.canvas.width; x += 46) peak(x, h * (0.55 + rng() * 0.15), true);
  for (const [x, y] of [
    [0.05, 0.45],
    [0.93, 0.39],
    [0.39, 0.56],
    [0.73, 0.49],
    [0.27, 0.36],
    [0.85, 0.42],
  ]) {
    peak(margin + w * x, h * y, false);
  }
  return c.canvas;
}

function valley(w: number, h: number) {
  const c = layer(w + margin * 2, h),
    rng = mulberry32(796);
  for (let i = 0; i < 2; i++) {
    for (let x = 0; x < c.canvas.width; x += 2) {
      const grade = Math.abs((x - margin) / w - 0.5);
      const y = h * (0.88 + 0.085 * i - grade * 0.48) + Math.sin(x / 28 + i * 3) * 4;
      const color = i ? "#223464" : "#535394";
      rect(c, color, x, y, 2, h);
      const height = round((1 + rng() * 7) * (grade + 0.5));
      rect(c, color, x, y - height, 1, height + 1);
      if (i || x % 20 || grade > 0.39) continue;
      const base = y - 7;
      rect(c, "#593e6c", x - 8, base, 16, 10);
      for (let j = 0; j < 4; j++) {
        rect(c, "#ffbf87", x - 7 + j * 4, base + 1, 2, 3);
        rect(c, "#c2d4ff", x - 3 - j * 2, base - 4 + j, 6 + j * 4);
      }
      glow(c, "#ffc7766e", x, base + 2, 10);
    }
  }
  return c.canvas;
}

function build(w: number, h: number, light: boolean) {
  return { w, h, light, sky: sunrise(w, h, light), ridge: range(w, h, light), resort: valley(w, h) };
}
let plates: ReturnType<typeof build> | undefined;

export function drawSkiSky(c: Context, w: number, h: number, pan: number) {
  const light = document.documentElement.dataset.theme === "light";
  if (!plates || plates.w !== w || plates.h !== h || plates.light !== light) plates = build(w, h, light);
  const drift = Math.max(-1, Math.min(1, pan));
  c.drawImage(plates.sky, -margin + round(drift * 3), 0);
  c.drawImage(plates.ridge, -margin + round(drift * 15), 0);
  c.drawImage(plates.resort, -margin + round(drift * 30), 0);
}
