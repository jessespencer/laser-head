import { fxRandom } from "./rng";

export type Context = CanvasRenderingContext2D;
export const dark = {
  sky: ["#040820", "#161844", "#394077", "#ab5d86", "#ffb183"],
  moon: "#c7edff",
  ridge: "#393761",
  crag: "#524979",
  peak: "#937fa6",
};
export const light = {
  sky: ["#0d1535", "#1b2b5d", "#525293", "#cf7591", "#ffc395"],
  moon: "#fff3d6",
  ridge: "#3a4473",
  crag: "#5b6091",
  peak: "#b999ad",
};
export type Palette = typeof dark;
export const round = Math.round;

export function layer(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext("2d")!;
}

export function rect(c: Context, color: string, x: number, y: number, w = 1, h = 1) {
  c.fillStyle = color;
  c.fillRect(round(x), round(y), w, h);
}

export function glow(c: Context, color: string, x: number, y: number, r: number) {
  const halo = c.createRadialGradient(x, y, 0, x, y, r);
  halo.addColorStop(0, color);
  halo.addColorStop(1, color.slice(0, 7) + "00");
  c.fillStyle = halo;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

// The Front Range beyond downtown. Work in logical pixels and reuse the
// finished panorama until either the viewport or the theme changes.
export function winterSky(p: Palette, w: number, h: number) {
  const c = layer(w, h);
  const wash = c.createLinearGradient(0, 0, 0, h * 0.83);
  p.sky.forEach((ink, i) => wash.addColorStop(i / 4, ink));
  c.fillStyle = wash;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < w * h / 1350; i++) {
    const x = fxRandom() * w, y = fxRandom() * h * 0.57;
    c.globalAlpha = 0.3 + fxRandom() * 0.6;
    rect(c, p.moon, x, y);
    if (i % 14 === 0) {
      rect(c, p.moon, x - 1, y, 3);
      rect(c, p.moon, x, y - 2, 1, 5);
      glow(c, "#92c0ff5c", x, y, 8);
    }
  }
  c.globalAlpha = 1;
  const mx = round(w * 0.29), my = round(h * 0.25);
  glow(c, "#75c5ff69", mx, my, 70);
  glow(c, "#8fd8ff70", mx, my, 29);
  for (let y = -15; y <= 15; y++) {
    const radius = Math.sqrt(235 - y * y);
    const edge = Math.max(-radius, Math.sqrt(Math.max(0, 275 - (y + 7) ** 2)) - 8);
    if (edge < radius) rect(c, p.moon, mx + edge, my + y, round(radius) - round(edge));
  }
  for (let i = 0; i < w / 28; i++) {
    const x = fxRandom() * w, y = h * (0.28 + fxRandom() * 0.26);
    for (let j = 0; j < 17; j++) {
      rect(c, "#ead3ff09", x + fxRandom() * 63 - 32, y + fxRandom() * 6, round(fxRandom() * 62), 2);
    }
  }
  const base = h * 0.68;
  for (let x = -60; x < w + 45; x += 57) {
    const top = base - 31 - round(fxRandom() * 44);
    let drift = 0;
    for (let y = 0; y < 96; y++) {
      drift += fxRandom() * 2 - 1;
      const span = round(y * 1.25 + fxRandom() * 3), ridge = x - y * 0.22 + drift;
      rect(c, p.ridge, x - span, top + y, span * 2, 2);
      rect(c, p.crag, x - span, top + y, round(span + ridge - x), 2);
      if (y < 34) {
        const r = Math.min(span, round((34 - y) * fxRandom()));
        rect(c, p.peak, x - span, top + y, r);
        rect(c, p.peak, ridge, top + y, round(r * 0.45));
      }
    }
  }
  rect(c, p.ridge, 0, base + 56, w, h);
  return c.canvas;
}
