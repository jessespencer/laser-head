import { glow, rect, round, layer, type Context } from "./denver-sky-view";
import { mulberry32 } from "./rng";

const ink = "#100e27", frost = "#b9cde7", brass = "#ffc276";
const brick = ["#744052", "#663655", "#294263", "#59304b", "#8c4c53", "#205064"];
const bulbs = ["#ffe69e", "#ff717e", "#7cfcde", "#ffc460"];

function lamp(c: Context, x: number, y: number, color: string) {
  glow(c, color + "a0", x, y, 6);
  rect(c, color, x, y, 2, 2);
}

function cornice(c: Context, x: number, y: number, w: number) {
  rect(c, ink, x, y, w, 7);
  for (let i = 2; i < w - 1; i += 4) rect(c, "#bb7469", x + i, y + 2, 2, 4);
  rect(c, "#6e739d", x, y, w, 3);
  rect(c, frost, x + 1, y - 1, w - 2, 2);
}

// Wheeler-style arched windows, sandstone pilasters and a corner cupola.
function facade(c: Context, x: number, slot: number, rand: () => number) {
  const high = slot % 4 === 0, wall = brick[slot % brick.length];
  const floors = high ? 3 : 1 + slot % 2;
  const trim = ["#b93354", "#196056", "#304689", "#973754"][slot % 4];
  const roof = 107 - 21 * floors;
  rect(c, ink, x + 9, roof - 11, 8, 15);
  rect(c, frost, x + 8, roof - 12, 10, 2);
  rect(c, ink, x + 1, roof, 94, 140 - roof);
  rect(c, wall, x + 3, roof + 2, 89, 137 - roof);
  cornice(c, x, roof, 96);
  if (slot === 0) {
    rect(c, ink, x + 58, roof - 16, 28, 18);
    for (let i = 0; i < 17; i++) {
      const w = round(i * i / 17);
      rect(c, "#263659", x + 72 - w, roof - 32 + i, w * 2 + 1);
      rect(c, frost, x + 72 - w, roof - 32 + i, 3);
    }
    rect(c, brass, x + 72, roof - 41, 1, 12);
    for (let i = 61; i <= 81; i += 5) rect(c, brass, x + i, roof - 12, 3, 8);
  }
  for (let j = 0; j < floors; j++) {
    const y = roof + 9 + j * 21;
    for (let i = 0; i < 6; i++) {
      const a = x + i * 14 + 7;
      const on = rand() < 0.64;
      for (let k = 0; k < 3; k++) rect(c, ink, a + k, y - k, 11 - k * 2, 15);
      rect(c, on ? "#dd774e" : "#384265", a + 2, y, 7, 13);
      rect(c, on ? brass : "#27243f", a + 2, y + 6, 7, 7);
      rect(c, ink, a + 5, y, 1, 14);
      rect(c, ink, a, y + 4, 10);
      rect(c, frost, a - 1, y + 15, 13);
      if (on) glow(c, "#ff883e45", a + 5, y + 8, 11);
    }
  }
  cornice(c, x + 2, 106, 91);
  for (let i = 0; i < 10; i++) {
    const a = x + 8 * i + 8;
    rect(c, ink, a - 1, 116, 9, 23);
    rect(c, "#d66e49", a, 118, 7, 17);
    rect(c, brass, a, 124, 7, 10);
    rect(c, wall, a, 132, 6, -round(rand() * 7));
    rect(c, i % 2 ? trim : "#f7cfac", a - 1, 113, 8, 6);
    lamp(c, a, 118, bulbs[i % 4]);
  }
  const sign = ["A S P E N", "", "S K I S", "", "H O T E L", "", "C A F E", ""][slot];
  if (sign) {
    rect(c, ink, x + 34, 105, 51, 12);
    c.font = "bold 10px monospace";
    c.fillStyle = "#ffda83";
    c.fillText(sign, x + 36, 114, 47);
  }
  if (slot === 4) {
    // A stepped parapet breaks up the street between the hotel and the cupola.
    for (let step = 0; step < 3; step++) {
      const side = step * 11 + 9;
      rect(c, wall, x + side, roof - 6 * (step + 1), 96 - 2 * side, 7);
      rect(c, frost, x + side, roof - 6 * (step + 1), 96 - 2 * side, 2);
    }
  }
  for (let i = 0; i < 19; i++) lamp(c, x + 2 + 5 * i, roof + 5 + Math.sin(i * Math.PI / 6) ** 2 * 4, bulbs[i % 4]);
}

export function aspenTown() {
  const c = layer(768, 160), rand = mulberry32(612);
  for (let i = 0; i < 8; i++) facade(c, i * 96, i, rand);
  rect(c, "#3c507c", 0, 139, 768, 21);
  rect(c, "#8ba9d0", 0, 139, 768, 6);
  for (let x = 19; x < 768; x += 96) {
    for (let j = 0; j < 29; j++) {
      const w = round(rand() * 17);
      rect(c, "#ffb27560", x + rand() * 53, 146 + rand() * 13, w);
    }
    rect(c, ink, x - 2, 103, 3, 42);
    rect(c, ink, x - 5, 96, 9, 13);
    rect(c, frost, x - 6, 95, 11, 2);
    rect(c, "#fff3bd", x - 3, 99, 5, 7);
    glow(c, "#ffab4cd0", x, 103, 22);
    for (let i = 0; i < 11; i++) lamp(c, x - 2 + 3 * Math.sin(i), 109 + i * 3, brass);
  }
  return c.canvas;
}
