import { fxRandom } from "./rng";

// Draw on a small pixel grid so the blast keeps a hard arcade silhouette
// even when it spans most of the screen. Each cloud curls as it rises.
const colors = ["#492039", "#832333", "#bd3020", "#f65719", "#ff9319", "#ffd332", "#fff68a", "#fffedd"];
const size = 256;
const surface = document.createElement("canvas");
surface.width = size;
surface.height = 192;
const ctx = surface.getContext("2d")!;
const pixels = ctx.createImageData(size, surface.height);
const buffer = new Uint32Array(pixels.data.buffer);
const palette = colors.map((color) => {
  const rgb = parseInt(color.slice(1), 16);
  return (0xff000000 | ((rgb & 255) << 16) | (rgb & 0xff00) | (rgb >>> 16)) >>> 0;
});

// Reuse this field across frames. Sampling it at moving coordinates gives
// the flames coherent rolling edges, with no frame-to-frame random flicker.
const field = Float32Array.from({ length: 64 * 64 }, () => fxRandom() - 0.5);
function noise(x: number, y: number) {
  const i = Math.floor(x),
    j = Math.floor(y);
  const u = x - i,
    v = y - j;
  const a = i & 63,
    b = (i + 1) & 63,
    c = (j & 63) * 64,
    d = ((j + 1) & 63) * 64;
  return (
    (field[c + a] * (1 - u) + field[c + b] * u) * (1 - v) + (field[d + a] * (1 - u) + field[d + b] * u) * v
  );
}

function billow(cx: number, cy: number, r: number, heat: number, age: number) {
  const extent = Math.ceil(r * 1.2);
  for (let y = Math.max(0, Math.floor(cy - extent)); y <= Math.min(191, cy + extent); y++) {
    for (let x = Math.max(0, Math.floor(cx - extent)); x <= Math.min(size - 1, cx + extent); x++) {
      const dx = (x - cx) / r,
        dy = (y - cy) / r;
      const curl = noise(x / 8 + age * 2, y / 7 + age * 6) + noise(x / 3, y / 3 + age * 13) * 0.46;
      const d = dx * dx + dy * dy + curl * 0.33;
      if (d > 1) continue;
      // Incandescent rims, darker pockets of ash and fire lit from below.
      const value = heat + curl * 4 + dy * 1.2 + Math.max(0, d - 0.52) * 7;
      buffer[y * size + x] = palette[Math.max(0, Math.min(7, Math.floor(value)))];
    }
  }
}

const sparks = Array.from({ length: 60 }, () => ({
  dx: (fxRandom() - 0.5) * 306,
  rise: 50 + fxRandom() * 146,
  delay: fxRandom() * 0.22,
}));
function drawCloud(t: number) {
  const expansion = 1 - Math.exp(-t * 7);
  const y = 154 - 92 * expansion - 19 * t;
  // A second pulse travels up the column before the plume cools to ash.
  const aftershock = Math.max(0, 1 - Math.abs(t - 0.46) * 5);
  const heat = 5.8 - 4.3 * t + aftershock * 1.65;
  buffer.fill(0);
  for (let i = 0; i < 12; i++) {
    const f = i / 12;
    billow(
      128 + Math.sin(i * 4 + t * 8) * 6,
      154 + (y - 154) * f,
      (31 - 13 * f) * expansion + 2,
      heat + 1.2,
      t,
    );
  }
  // A ring of tumbling lobes overtakes the hot column.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const a = i * 0.49 + t * 0.6;
      billow(
        128 + side * (49 + Math.cos(a) * 22) * expansion,
        y + (11 + Math.sin(a) * 15) * expansion,
        (18 + Math.sin(i * 8 + side) * 5) * expansion + 1,
        heat - 0.6,
        t,
      );
    }
  }
  for (let i = -3; i <= 3; i++) {
    const phase = i * 4 + t * 5;
    billow(
      128 + (i * 15 + Math.sin(phase) * 6) * expansion,
      y + (Math.abs(i) * 4 + Math.cos(phase) * 5) * expansion,
      (30 - Math.abs(i) * 2 + Math.sin(phase) * 4) * expansion + 1,
      heat,
      t,
    );
  }
  ctx.putImageData(pixels, 0, 0);
  for (const spark of sparks) {
    const age = (t - spark.delay) * 1.65;
    if (age < 0 || age > 1) continue;
    for (let j = 0; j < 5; j++) {
      const a = age - j * 0.012;
      ctx.fillStyle = colors[7 - j];
      ctx.fillRect(Math.round(128 + a * spark.dx), Math.round(145 - 2 * a * spark.rise + a * a * 215), 2, 2);
    }
  }
}

// The source sits just below the ridge. The terrain is painted over this
// layer, hiding the base of the plume and the lower half of the shockwave.
export function drawEruption(
  c: CanvasRenderingContext2D,
  x: number,
  base: number,
  width: number,
  t: number,
  still: boolean,
) {
  const age = still ? 0.52 : t;
  const strength = still ? Math.min(1, t * 6) * 0.48 : Math.min(1, t * 14) * (1 - t * 0.7);
  const radius = width * (0.23 + age * 0.56);
  c.save();
  c.translate(x, base);
  const glow = c.createRadialGradient(0, 0, 0, 0, 0, radius);
  glow.addColorStop(0, "#ffffed");
  glow.addColorStop(0.45, "#ffed7e");
  glow.addColorStop(0.69, "#ff913885");
  glow.addColorStop(1, "#ff571900");
  c.globalAlpha = strength;
  c.fillStyle = glow;
  c.fillRect(-radius, -radius, radius * 2, radius * 2);
  if (!still && age < 0.56) {
    c.globalAlpha = strength * (1 - age / 0.56);
    c.fillStyle = "#fffbd1";
    const ring = age * width * 1.55;
    for (let i = 0; i < 380; i++) {
      const a = (i * Math.PI) / 380;
      c.fillRect(Math.round(ring * Math.cos(a)), Math.round(-ring * Math.sin(a)), width / 100, width / 120);
    }
  }
  c.globalAlpha = still ? Math.min(1, t * 6) * 0.72 : 1;
  drawCloud(age);
  c.drawImage(surface, -width / 2, -width * 0.59, width, width * 0.75);
  c.restore();
}
