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

// Cinematics use a denser backing store than the map previews. Read
// the logical bounds before applying the scene’s own camera moves.
export function sceneSize(c: Context) {
  const scale = c.getTransform().a;
  return { width: c.canvas.width / scale, height: c.canvas.height / scale, scale };
}

// Cache the stepped outlines shared by steam, wheels, lights and obstacles.
const discs: Path2D[] = [];
export function disc(c: Context, color: string, x: number, y: number, r: number) {
  let path = discs[r];
  if (!path) {
    path = discs[r] = new Path2D();
    for (let i = -r; i < r; i += 2) {
      const half = Math.round(Math.sqrt(r * r - (i + 1) ** 2));
      path.rect(-half, i, half * 2, 2);
    }
  }
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.fillStyle = color;
  c.fill(path);
  c.restore();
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

export function crescent(c: Context, p: Palette, w: number, h: number) {
  const mx = round(w * 0.29), my = round(h * 0.25);
  glow(c, "#75c5ff69", mx, my, 70);
  glow(c, "#8fd8ff70", mx, my, 29);
  for (let y = -15; y <= 15; y++) {
    const radius = Math.sqrt(235 - y * y);
    const edge = Math.max(-radius, Math.sqrt(Math.max(0, 275 - (y + 7) ** 2)) - 8);
    if (edge < radius) rect(c, p.moon, mx + edge, my + y, round(radius) - round(edge));
  }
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
  crescent(c, p, w, h);
  for (let i = 0; i < w / 28; i++) {
    const x = fxRandom() * w, y = h * (0.28 + fxRandom() * 0.26);
    for (let j = 0; j < 17; j++) {
      rect(c, "#ead3ff09", x + fxRandom() * 63 - 32, y + fxRandom() * 6, round(fxRandom() * 62), 2);
    }
  }
  const base = h * 0.64;
  // Offset successive peaks and carve broken snowfields down the west face.
  for (let x = -35; x < w + 40; x += round(42 + fxRandom() * 65)) {
    const top = round(base - 32 - fxRandom() * 51);
    let left = x - 1, right = x + 1, ridge = x;
    const slope = 0.82 + fxRandom() * 0.7;
    for (let y = 0; y < 109; y++) {
      left -= round(slope * 3 * fxRandom());
      right += round(3 * fxRandom());
      ridge += round(fxRandom() * 3 - 1.65);
      ridge = Math.max(left, Math.min(right, ridge));
      rect(c, p.ridge, left, top + y, right - left);
      rect(c, p.crag, left, top + y, ridge - left);
      if (y < 33) {
        const r = round(Math.min(ridge - left, (33 - y) * (0.35 + 0.52 * fxRandom())));
        rect(c, p.peak, left, top + y, r);
        rect(c, p.peak, ridge, top + y, Math.min(right - ridge, round(r * 0.3)));
      }
    }
  }
  rect(c, p.ridge, 0, base + 20, w, h);
  return c.canvas;
}

// Alternating setbacks, lit offices and antenna beacons behind the route.
export function skyline(p: Palette) {
  const c = layer(912, 234);
  for (let row = 0; row < 2; row++) {
    for (let x = -2; x < c.canvas.width;) {
      const w = round(16 + fxRandom() * 36);
      const y = round((row ? 106 : 52) + fxRandom() * 81);
      const body = row ? "#181930" : "#2b2951";
      rect(c, body, x, y, w, 234 - y);
      rect(c, p.crag, x, y, w);
      rect(c, p.ridge, x, y + 1, 4, 234 - y);
      rect(c, body, x + 6, y - 5, w - 10, 5);
      if (w >= 36) {
        rect(c, body, x + 9, y - 21, 1, 17);
        rect(c, "#ff7893", x + 9, y - 21);
        glow(c, "#ff557777", x + 9, y - 21, 5);
      }
      for (let j = y + 4; j < 204; j += 5) {
        for (let i = x + 6; i < x + w - 2; i += 4) {
          const chance = fxRandom();
          rect(c, chance < 0.1 ? "#c38776" : chance < 0.33 ? "#71628c" : p.ridge, i, j, 2, 2);
        }
      }
      x += w + 2;
    }
  }
  return c.canvas;
}

// Fly between the blue glass towers. A gap in the middle frames the
// barrel-vaulted crown on Lincoln as the camera crests above the roofs.
export function highRises(p: Palette) {
  const c = layer(628, 400);
  for (const [x, y, width] of [[4, 56, 100], [145, 121, 76], [399, 86, 94], [554, 48, 72]]) {
    const edge = x + width - 22;
    const glass = "#203263", shade = "#111830", frost = "#9fc9e9";
    // The radio mast and snowy setbacks catch the last light.
    const mast = x + Math.floor(width / 3);
    rect(c, shade, mast, y - 38, 2, 29);
    for (const top of [y - 38, y - 26]) {
      rect(c, "#ff9768", mast - 1, top, 4, 2);
      glow(c, "#ff3d7888", mast + 1, top, 8);
    }
    for (let i = 2; i >= 0; i--) {
      const inset = i * 9;
      rect(c, shade, x + inset, y - inset, width - 2 * inset, 10);
      rect(c, frost, x + inset, y - inset, width - 2 * inset, 2);
      rect(c, p.peak, x + inset, y - inset + 4, width - 2 * inset, 1);
    }
    rect(c, shade, x, y + 8, width, 392 - y);
    rect(c, glass, x + 3, y + 8, edge - x - 4, 392 - y);
    for (let j = y + 10; j < 400; j += 7) {
      rect(c, shade, x, j + 4, width, 3);
      for (let i = x + 5; i < x + width - 5; i += 7) {
        const stripe = Math.abs((i + j * 0.6) % 96 - 48);
        const pane = i > edge ? "#2c2952" : stripe < 11 ? "#446498" : stripe < 16 ? p.crag : glass;
        const lit = fxRandom();
        rect(c, lit < 0.08 ? "#e4a171" : lit < 0.25 ? "#865e82" : pane, i, j, 5, 4);
        rect(c, shade, i - 2, j, 2, 4);
      }
    }
    for (const i of [x + 1, edge]) {
      rect(c, "#577ba9", i, y + 2, 2, 398 - y);
      for (let j = y + 8; j < 400; j += 14) {
        rect(c, j % 4 ? "#ff926c" : "#59edc1", i, j, 2, 3);
      }
    }
  }
  return c.canvas;
}

// 1700 Lincoln's stepped, barrel-vaulted crown, warm granite and dark
// horizontal ribbons of glass stand apart from the blue glass towers.
export function cashRegister() {
  const c = layer(104, 225);
  for (let x = 0; x < 104; x++) {
    const y = round(60 - Math.sqrt(60 ** 2 - (x - 44) ** 2));
    rect(c, x < 72 ? "#784862" : "#492e53", x, y, 1, 225 - y);
    rect(c, "#eeb19d", x, y, 1, 2);
    if (x % 6 === 0) rect(c, "#422f4d", x, y + 2, 1, 60 - y);
  }
  for (let j = 10; j < 225; j += 6) {
    const left = Math.max(0, 44 - round(Math.sqrt(3600 - Math.max(0, 59 - j) ** 2)));
    const right = Math.min(104, 44 + round(Math.sqrt(3600 - Math.max(0, 59 - j) ** 2)));
    rect(c, "#201b39", left, j, right - left, 4);
    for (let i = left + 2; i < right - 2; i += 4) {
      if (i % 12 === 2) rect(c, "#714056", i, j, 1, 4);
      if (fxRandom() < 0.29) rect(c, "#cf8a73", i + 1, j + 1, 2, 2);
    }
    rect(c, "#a86472", left, j + 4, Math.min(72, right) - left);
  }
  rect(c, "#321c3b", 67, 18, 6, 206);
  rect(c, "#af6879", 66, 18, 2, 206);
  return c.canvas;
}
