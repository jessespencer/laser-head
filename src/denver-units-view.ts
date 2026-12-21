import type { Denver } from "./denver";
import { mirror, pixelSprite } from "./guardians-view";
import { reducedMotion } from "./flatirons-view";
import { renderX, renderY } from "./motion";

// Ivory snow, blue steel, gold trim and saturated signal lights. Outline each
// silhouette at atlas resolution so the night skyline never eats an edge.
const paint = {
  W: "#fffef6", I: "#b5f8ff", C: "#49e6fe", B: "#2385e5", D: "#2a3a81",
  S: "#323052", M: "#766d9b", L: "#bfbddf", Y: "#fff08b", G: "#ffae30",
  O: "#e85625", R: "#f1254c", A: "#8a173c", T: "#18a882", P: "#83ffb7",
};
function sprite(rows: string[]) {
  const w = Math.max(...rows.map((r) => r.length)) + 2;
  const grid = [".", ...rows, "."].map((r) => ("." + r).padEnd(w, "."));
  const filled = (x: number, y: number) => (grid[y]?.[x] ?? ".") !== ".";
  return pixelSprite(grid.map((row, y) => [...row].map((ink, x) => {
    if (ink !== ".") return ink;
    return filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1) ? "#" : ".";
  }).join("")), paint);
}

function frostBat(high: boolean) {
  const wing = ["WIC..", "ICCB.", "CIBCB", "CBDBD", "B.DD.", "B..D."];
  return sprite([
    "........", ".....I..", ".....CC.", ".....BCB", ".....D##",
    ".....#WR", ".....D##", "......CB", "......DI", ".......B",
  ].map((r, i) => mirror((wing[i - (high ? 0 : 4)] ?? ".....") + r.slice(5))));
}
const bats = [frostBat(true), frostBat(false)];

const sleigh = sprite([
  "..............YYYY....",
  "..........YYYOGGYOG...",
  ".........YRGRYRORYG...",
  "........YPRGPRRRAAAG.L",
  "WWIIIIIIILLLLLMMMMMLIS",
  "ICRRRRRRRRRROOOOOOOOS.",
  ".YROOORROROSAASAAAALCS",
  ".GAYYGGGGGGOOOMSSSSBCS",
  "..SSMMMMMSSSSSSSSSSS..",
  "YY...GGO......GGO.....",
  ".GYYYYYYYYYYYYYYYYYY..",
  "..OOOOOOOOOOOOOOOOO...",
]);

export function drawDenverUnits(c: CanvasRenderingContext2D, d: Denver) {
  c.save();
  c.imageSmoothingEnabled = false;
  for (const u of d.units) {
    const x = Math.round(renderX(u)), y = Math.round(renderY(u));
    const frame = reducedMotion.matches ? 0 : Math.floor(u.age / 9) % 2;
    if (u.kind === "sleigh") {
      c.fillStyle = paint.B;
      c.fillRect(x + 30, y + 1, 16 + frame * 6, 7);
      c.fillStyle = paint.I;
      c.fillRect(x + 30, y + 3, 12 + frame * 4, 3);
      if (u.charge) {
        const r = Math.round(4 + u.charge * 7);
        c.fillStyle = paint.R;
        c.fillRect(x - r, y + 6, r * 2, r * 2);
        c.fillStyle = paint.Y;
        c.fillRect(x - 3, y + r, 6, 8);
      }
      c.drawImage(sleigh, x - 36, y - 21, 72, 42);
    }
    if (u.kind === "bat") c.drawImage(bats[frame], x - 27, y - 18, 54, 36);
  }
  c.restore();
}
