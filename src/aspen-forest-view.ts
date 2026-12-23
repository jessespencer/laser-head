import { rect, glow, layer, round, type Context } from "./denver-sky-view";
import { mulberry32 } from "./rng";

const fir = "#14213d", ice = "#92c7e9", pine = "#255074";

export function spruce(c: Context, x: number, y: number, h: number) {
  rect(c, fir, x - 1, y - h * 0.5, 2, round(h * 0.54));
  for (let i = 0; i < 4; i++) {
    const b = (0.12 + 0.046 * i) * h;
    for (let k = 0; k < b; k++) {
      const radius = round(k * 0.71);
      const top = y - h + h * i * 0.19 + k;
      rect(c, fir, x - radius, top, 2 * radius + 1, 2);
      if (k < b * 0.74) {
        rect(c, "#486999", x - radius, top, 2 * radius + 1);
        rect(c, "#88aed7", x - radius, top, radius + 1);
      }
    }
  }
}

function lodge(c: Context, x: number, y: number) {
  rect(c, fir, x - 10, y - 29, 4, 19);
  rect(c, "#21172d", x - 14, y - 13, 28, 14);
  for (let i = 0; i < 13; i++) {
    const r = round(i * 1.35);
    rect(c, "#502847", x - r, y - 25 + i, 2 * r + 1, 4);
    rect(c, ice, x - r, y - 25 + i, 2 * r + 1);
  }
  for (const i of [-10, -4, 2, 8]) {
    rect(c, "#ffc178", x + i, y - 9, 4, 6);
    glow(c, "#ff97567c", x + i + 2, y - 6, 9);
  }
}

export function skiHill() {
  const c = layer(960, 320), rand = mulberry32(610);
  for (let x = 0; x < 960; x++) {
    const y = round(147 - 38 * Math.cos(x * Math.PI / 240) + 13 * Math.sin(x * Math.PI / 96));
    rect(c, "#364981", x, y, 1, 320 - y);
    rect(c, "#748fbb", x, y, 1, 5);
    if (!(x % 4)) spruce(c, x, y + 2, round(7 + 11 * rand()));
  }
  for (let y = 170; y < 320; y++) {
    const bend = Math.sin(y / 26) * 34;
    for (let x = 0; x < 960; x += 4) {
      const trail = Math.abs((x + bend + 1140) % 240 - 120);
      const r = (y - 170) / 3;
      if (trail < r) rect(c, trail > r - 7 ? "#a7bddd" : "#758dbe", x, y, 4);
      else if (!(y % 14) && rand() < 0.5) spruce(c, x, y + 6, round(11 + (y - 170) * rand() * 0.27));
    }
    if (y % 49 === 0) for (let x = 0; x < 3; x++) lodge(c, 80 + x * 320 + rand() * 107, y);
  }
  return c.canvas;
}

export function gondolas(c: Context, w: number, h: number, t: number, lift: number) {
  const offset = (1 - lift) * (h * 0.32 + w * 0.075 + 6);
  const y = (x: number) => round(h * 0.68 - (x - w / 2) * 0.15 + offset);
  for (let x = 0; x < w; x += 5) rect(c, fir, x, y(x), 5, 2);
  for (let x = -round(t * 0.91) % 164; x < w + 20; x += 164) {
    const top = y(x);
    rect(c, fir, x - 1, top - 2, 3, 12);
    rect(c, fir, x - 9, top + 8, 18, 16);
    rect(c, "#973655", x - 8, top + 16, 16, 6);
    rect(c, ice, x - 10, top + 7, 20, 2);
    for (let i = 0; i < 3; i++) rect(c, "#ecab78", x - 7 + i * 5, top + 10, 4, 6);
  }
}

export function creekWalls() {
  const c = layer(960, 320), rand = mulberry32(125);
  for (let x = 0; x < 960; x++) {
    const angle = x * Math.PI / 480;
    const y = round(121 + 46 * Math.sin(3 * angle) + 22 * Math.sin(angle)
      + 11 * Math.sin(11 * angle) + 4 * Math.cos(37 * angle));
    rect(c, "#252d57", x, y, 1, 320 - y);
    if (!(x % 7)) spruce(c, x, y + 5, round(8 + rand() * 21));
    // Broken stone shelves follow the strata rather than the full skyline.
    for (let i = 0; i < 10; i++) {
      const depth = y + i * 21 + 8 * Math.sin(i + angle * 7) - (y - 121) * i * 0.07;
      if (depth < y || Math.sin(angle * 13 + i * 5) < -0.47) continue;
      rect(c, "#36446c", x, depth, 1, 9);
      rect(c, "#687ea5", x, depth, 1, round(rand() * 3));
    }
    const center = x < 320 ? 253 : x < 640 ? 529 : 890;
    const width = x < 320 ? 18 : x < 640 ? 9 : 27;
    const d = Math.abs(x - center);
    if (d < width) {
      const top = Math.max(y + 4, 107 + 27 * Math.sin(angle) - d) + rand() * 7;
      rect(c, "#386298", x, top, 1, 320 - top);
      rect(c, "#5e9aca", x, top, 1, round((width - d) * 7 + rand() * 40));
      rect(c, ice, x, top, 1, round(rand() * 92));
      rect(c, "#d2eeff", x, top - 3, 1, round(rand() * 38));
    }
  }
  for (let x = 0; x < 960; x += 4) spruce(c, x, 307 + rand() * 28, round(40 + rand() * 48));
  return c.canvas;
}

// Bare white stems with black lenticels and little snow shelves at the forks.
export function creekGrove() {
  const c = layer(960, 320), rand = mulberry32(912);
  for (let x = 24; x < 941; x += 16 + round(88 * rand())) {
    const h = 91 + round(rand() * 98), lean = rand() * 0.32 - 0.16;
    for (let y = h; y >= 0; y--) {
      const left = x + lean * y;
      const r = round(4 * (1 - y / h));
      rect(c, fir, left - r, 320 - y, r * 2 + 2);
      rect(c, "#587397", left - r, 320 - y, r * 2);
      rect(c, rand() < 0.13 ? fir : "#aac4dd", left - r, 320 - y, r);
      if (y > 54 && !(y % 18)) {
        const side = rand() < 0.5 ? -1 : 1;
        for (let j = 0; j < 30; j++) {
          const a = left + side * (j - Math.max(0, j - 11) * 0.54);
          rect(c, j > 16 ? fir : ice, a, 320 - y - j, j < 9 ? 3 : 1, 2);
        }
      }
    }
  }
  for (let x = 0; x < 960; x++) {
    const y = round(296 + Math.sin(x * Math.PI / 160) * 9 + 4 * Math.sin(x * Math.PI / 48));
    rect(c, pine, x, y, 1, 320 - y);
    rect(c, ice, x, y, 1, 5);
  }
  return c.canvas;
}
