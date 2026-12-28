import { layer, glow, type Context } from "./denver-sky-view";

const tau = Math.PI * 2;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

export const portalLight = {
  halo: "#2138ffbf", haze: "#304eff75", spray: "#88b9ffbe", mist: "#ff3850bc",
};

function gradient(stops: number[][]) {
  const colors = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    const n = i * (stops.length - 1) / 256, band = Math.floor(n);
    const rgb = stops[band].map((v, j) => v + (stops[band + 1][j] - v) * (n - band));
    colors[i] = (rgb[2] << 16) | (rgb[1] << 8) | rgb[0];
  }
  return colors;
}

const cobalt = gradient([
  [2, 2, 14], [5, 10, 56], [12, 28, 118], [21, 62, 198],
  [43, 114, 249], [98, 184, 255], [206, 234, 255],
]);
const embers = gradient([
  [2, 2, 14], [38, 3, 24], [111, 1, 24], [197, 8, 28],
  [255, 31, 35], [255, 84, 68], [255, 208, 146],
]);

// A current travels along a spiral toward a dark eye. Bake the polar
// coordinates and the broken, foamy ridges once, then slide the water
// through them at two speeds. Nearby and distant portals share the maps.
function whirlpool(size: number) {
  const c = layer(size, size);
  const image = c.createImageData(size, size);
  const pixels = new Uint32Array(image.data.buffer);
  const count = size * size;
  const phase = new Int32Array(count), wake = new Int32Array(count);
  const depth = new Float32Array(count), rim = new Float32Array(count);
  const surf = new Float32Array(4096);
  for (let i = 0; i < surf.length; i++) {
    const a = i * tau / surf.length;
    const bend = a + 0.037 * Math.sin(7 * a) + 0.018 * Math.sin(14 * a);
    surf[i] = 0.5 + 0.22 * Math.sin(3 * a) + 0.14 * Math.sin(8 * bend) + 0.12 * Math.sin(17 * bend)
      + 0.09 * Math.sin(37 * bend) + 0.062 * Math.cos(64 * a);
  }
  for (let p = 0; p < count; p++) {
    const x = ((p % size + 0.5) / size - 0.5) * 2.5;
    const y = ((Math.floor(p / size) + 0.5) / size - 0.5) * 2.5;
    const a = Math.atan2(y, x);
    const r = Math.hypot(x, y) + 0.02 * Math.cos(3 * a) + 0.018 * Math.sin(5 * a);
    depth[p] = r;
    if (r > 1.22) continue;
    const curl = a - 3.3 * Math.log(r + 0.08);
    const eddy = Math.sin(4 * curl + 8 * r) + 0.4 * Math.sin(7 * curl - 12 * r);
    phase[p] = (curl + 0.092 * eddy) * 4096 / tau;
    wake[p] = (a - 5.1 * r - 0.034 * eddy + 0.014 * Math.sin(18 * curl + 12 * r)) * 4096 / tau;
    rim[p] = 0.9 + 0.04 * Math.sin(a * 3 + 1.4) + 0.02 * eddy;
  }
  return (t: number) => {
    const flow = Math.round(1550 * t), foam = Math.round(2500 * t);
    for (let p = 0; p < count; p++) {
      const r = depth[p];
      if (r > 1.22) continue;
      const a = surf[(phase[p] - flow) & 4095];
      const b = surf[(wake[p] - foam) & 4095];
      const d = r - rim[p] + 0.13 * (a - 0.5) + 0.05 * (b - 0.5);
      const whitewater = Math.max(0, 1 - Math.abs(d) * 8);
      const current = clamp((r - 0.22) * 2.15 + (a - 0.5) * 0.54);
      const value = current * (0.64 * a + 0.39 * b - 0.04 + whitewater * 0.53);
      const opacity = clamp((0.17 - d) * 6.8);
      // The red light starts inside the throat, following the wave crests.
      const hot = r < 0.62 + 0.28 * (a - 0.5) + 0.13 * (b - 0.5);
      const light = hot ? value * 1.53 : value;
      pixels[p] = (hot ? embers : cobalt)[Math.round(clamp(light) * 255)] | (opacity * 255 << 24);
    }
    c.putImageData(image, 0, 0);
    return c.canvas;
  };
}

let near: ReturnType<typeof whirlpool> | undefined;
let far: ReturnType<typeof whirlpool> | undefined;

export function drawPortal(
  c: Context, x: number, y: number, radius: number, t: number, fullDetail = radius >= 24,
) {
  if (radius < 1) return;
  const frame = fullDetail ? near ??= whirlpool(208) : far ??= whirlpool(48);
  c.save();
  c.translate(x, y);
  c.imageSmoothingEnabled = false;
  glow(c, portalLight.halo, 0, 0, radius * 1.58);
  c.drawImage(frame(t), -radius * 1.25, -radius * 1.25, radius * 2.5, radius * 2.5);
  // Spray accelerates as it falls, disappearing into the shadow.
  const count = fullDetail ? 104 : 12;
  const alpha = c.globalAlpha;
  c.lineWidth = Math.max(0.6, radius * 0.014);
  for (let i = 0; i < count; i++) {
    const cycle = i * 0.373 + 0.14 * Math.sin(7.71 * i) + t * (0.68 + (i % 5) * 0.06);
    const age = cycle - Math.floor(cycle);
    const r = 1.28 - age * 0.97;
    const angle = i * 2.4 - 3.4 * Math.log(r);
    const px = Math.cos(angle) * r * radius, py = Math.sin(angle) * r * radius;
    const length = radius * (0.02 + i % 8 * 0.006);
    c.strokeStyle = i % 3 ? portalLight.spray : portalLight.mist;
    c.globalAlpha = alpha * clamp(6 * Math.min(age, 1 - age));
    c.beginPath();
    c.moveTo(px, py);
    c.lineTo(px * 1.01 + length * Math.sin(angle), py * 1.01 - length * Math.cos(angle));
    c.stroke();
  }
  c.restore();
}
