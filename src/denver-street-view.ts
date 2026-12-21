import { glow, rect, round, layer, type Context } from "./denver-sky-view";
import { fxRandom } from "./rng";

export const blockWidth = 480;
export const ground = 163;
const ink = "#100e25", night = "#241831", frost = "#96b4d6", ice = "#51608c";
const warm = "#ffb367";

function snow(c: Context, x: number, y: number, width: number) {
  rect(c, ice, x, y, width, 2);
  rect(c, frost, x + 1, y, width - 3);
  for (let i = 3; i < width - 8; i += round(6 + fxRandom() * 7)) {
    rect(c, frost, x + i, y - 1, 3 + round(fxRandom() * 4));
    rect(c, ice, x + i + 3, y + 1, 1, round(fxRandom() * 4));
  }
}

function windows(c: Context, x: number, y: number, n: number, gap = 13) {
  for (let i = 0; i < n; i++, x += gap) {
    rect(c, ink, x, y, 9, 13);
    rect(c, ink, x + 1, y - 1, 7);
    const light = fxRandom() > 0.55;
    rect(c, light ? "#ce6b4c" : "#404569", x + 1, y + 1, 7, 11);
    rect(c, light ? warm : "#283252", x + 1, y + 5, 7, 7);
    rect(c, ink, x + 4, y, 1, 13);
    rect(c, ink, x + 1, y + 4, 7);
    rect(c, "#94516a", x - 1, y + 13, 11);
    rect(c, ice, x - 1, y - 2, 10);
  }
}

function warehouse(c: Context, x: number, width: number, floors: number, index: number) {
  const palette = ["#522a43", "#363050", "#6f3845", "#28385b"];
  const top = ground - 32 - floors * 18;
  const trim = ["#ab6363", "#8c5881", "#c37056", "#4b7f9b"][index % 4];
  const wall = palette[index % 4];
  rect(c, ink, x, top, width, ground - top);
  rect(c, wall, x + 1, top + 2, width - 5, ground - top - 2);
  for (let i = 0; i < 65; i++) {
    rect(c, night, x + 1 + fxRandom() * (width - 11), top + 7 + 3 * round(fxRandom() * floors * 6), 5);
  }
  rect(c, ink, x + 12, top - 9, 9, 10);
  rect(c, trim, x + 13, top - 8, 4, 8);
  snow(c, x + 10, top - 10, 12);
  for (let i = x; i < x + width; i += 5) rect(c, trim, i, top + 2, 2, 4);
  rect(c, trim, x, top + 1, width - 3, 3);
  snow(c, x, top, width);
  for (let row = 0; row < floors; row++) {
    windows(c, x + 7, top + 9 + row * 18, Math.floor((width - 10) / 13));
  }
  rect(c, ink, x + 4, ground - 19, width - 11, 19);
  for (let i = x + 6; i < x + width - 14; i += 8) {
    rect(c, "#b74c4e", i, ground - 18, 7, 14);
    rect(c, warm, i, ground - 13, 7, 8);
    rect(c, ink, i, ground - 4, 7, -round(fxRandom() * 6));
  }
  for (let i = x + 2; i < x + width - 5; i += 4) {
    const shade = index % 2 ? "#1b635f" : "#a03c59";
    rect(c, (i - x) % 8 === 2 ? "#e49a84" : shade, i, ground - 24, 4, 6);
  }
  snow(c, x + 1, ground - 25, width - 4);
}

const bulbs = ["#ff475b", "#51eca0", "#ffd888", "#4fa7ff", "#fff4bc"];
type Light = { x: number; y: number; color: string };

function bulb(c: Context, lights: Light[], x: number, y: number, i: number) {
  const color = bulbs[i % bulbs.length];
  rect(c, color, x, y, 2, 2);
  glow(c, color + "7a", x + 1, y + 1, 6);
  if (i % 3 === 1) lights.push({ x, y, color });
}

function garland(c: Context, lights: Light[], x: number, y: number, width: number, sag: number) {
  for (let j = 0; j < width; j++) {
    const t = j / width;
    const top = y + round(4 * sag * t * (1 - t));
    rect(c, ink, x + j, top);
    if (j % 5 === 0) bulb(c, lights, x + j, top + 1, j / 5);
  }
}

function fir(c: Context, lights: Light[], x: number, base: number, height: number) {
  rect(c, ink, x - 2, base - 10, 5, 10);
  for (let y = 0; y < height - 5; y++) {
    const radius = Math.floor(1 + y * 0.23 + y % 9 * 0.68);
    const row = base - height + y;
    rect(c, "#092433", x - radius, row, radius * 2 + 1);
    rect(c, "#176057", x - radius, row, radius + round(fxRandom() * 3));
    if (y % 9 < 2) rect(c, "#78b8b5", x - radius, row, radius + 1);
    if (y % 6 === 2) {
      for (let j = -radius; j < radius; j += 6) {
        bulb(c, lights, x + j, row + round((j + radius) * 0.12), y + j + height);
      }
    }
  }
  const top = base - height;
  glow(c, "#ffbd54b0", x, top, 10);
  rect(c, "#ffdd72", x - 3, top - 1, 7, 2);
  rect(c, "#fff6bc", x, top - 4, 1, 8);
}

export function twinkle(c: Context, lights: Light[], tick: number) {
  for (const { x, y, color } of lights) {
    if ((Math.floor(tick / 22) + x + y) % 5 !== 0) continue;
    rect(c, color, x - 1, y, 4, 1);
    rect(c, "#fff8cb", x + 1, y - 1, 1, 4);
  }
}

export function makeBlock(index: number) {
  const c = layer(blockWidth, 186);
  const lights: Light[] = [];
  for (let j = 0; j < 6; j++) {
    const floors = 1 + ((j + index * 2) % 3);
    warehouse(c, j * 80, 80, floors, j + index);
    garland(c, lights, j * 80, ground - 29 - floors * 18, 79, 6);
  }
  rect(c, ice, 0, ground, blockWidth, 5);
  rect(c, frost, 0, ground, blockWidth);
  rect(c, ink, 0, ground + 5, blockWidth, 18);
  for (let x = 0; x < blockWidth; x += 24) {
    rect(c, "#423151", x, ground + 13, 12);
    rect(c, ice, x, ground + 21 - fxRandom() * 2, 24, 4);
  }
  for (let j = 0; j < 3; j++) {
    fir(c, lights, 25 + j * 160, ground + 2, 30 + j * 6);
    fir(c, lights, 76 + j * 160, ground + 2, 34 - j * 3);
  }
  return { canvas: c.canvas, lights };
}
