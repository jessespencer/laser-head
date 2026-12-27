import { CANVAS_W as W, CANVAS_H as H } from "./types";
import { dark, light, layer, rect, round, winterSky, type Context } from "./denver-sky-view";
import { snowfall } from "./denver-snow-view";
import { reducedMotion } from "./flatirons-view";
import { skiHill, creekGrove, creekWalls, gondolas } from "./aspen-forest-view";
import { bells, aurora } from "./aspen-bells-view";
import { APPROACH_TICKS, DESCENT_TICKS } from "./aspen";
import { cableY, cableOffsets } from "./aspen-waves";
import { aspenTown } from "./aspen-town-view";

function sheets(w: number, h: number, day: boolean) {
  return {
    w, h, day, canvas: layer(w, h), sky: winterSky(day ? light : dark, w, h),
    street: aspenTown(), hill: skiHill(), wall: creekWalls(), grove: creekGrove(), lake: bells(w, h),
  };
}
let cached: ReturnType<typeof sheets> | undefined;

function ease(t: number) {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

// Each chapter passes the camera at a different speed. Lower the near layers
// to look over them, keeping a continuous skyline between the four scenes.
export function drawAspen(c: Context, tick: number, lakeAt: number, finale: number) {
  const s = Math.min(H / 320, W / 240, 5);
  const w = Math.ceil(W / s), h = Math.ceil(H / s);
  const day = document.documentElement.dataset.theme === "light";
  if (!cached || cached.w !== w || cached.h !== h || cached.day !== day) cached = sheets(w, h, day);
  const { sky, canvas: g, street, hill, lake, wall, grove } = cached;
  const t = reducedMotion.matches ? 0 : tick;
  const town = reducedMotion.matches ? Number(tick >= 1500) : ease((tick - 1300) / 350);
  const forest = reducedMotion.matches ? Number(tick >= 3000) : ease((tick - 2720) / 730);
  const lakeAge = tick - lakeAt;
  const reveal = reducedMotion.matches ? Number(lakeAge >= 0) : ease(lakeAge / DESCENT_TICKS);
  const approach = reducedMotion.matches ? reveal : ease(lakeAge / APPROACH_TICKS);
  g.imageSmoothingEnabled = false;
  g.drawImage(sky, 0, -round(h * 0.045 * reveal));
  if (finale > 0) {
    g.globalAlpha = ease((finale - 0.28) / 0.4);
    aurora(g, w, h, t);
    g.globalAlpha = 1;
  }
  if (reveal) {
    // Finish descending right of center, then pan through the lake wave.
    const y = round((1 - reveal) * h * 0.8);
    g.drawImage(lake.peaks, -round(lake.pan * approach), y);
    g.drawImage(lake.hills, -round(lake.sweep * approach), y);
    if (t && approach === 1 && finale < 1) {
      g.globalAlpha = (1 - finale) * 0.45;
      for (let j = 0; j < 30; j++) {
        const y = lake.shore + round((h - lake.shore) * (j + 1) / 31);
        const x = round(w * (0.47 + 0.39 * Math.sin(j * 79) + 0.045 * Math.cos(t / 70 + j)));
        rect(g, "#a5d9ff5e", x, y, 4 + j % 17);
      }
      g.globalAlpha = 1;
    }
  }
  function scroll(sheet: HTMLCanvasElement, speed: number, offset: number) {
    const y = round(h - sheet.height + offset);
    if (y >= h) return;
    for (let x = -round(t * speed) % sheet.width; x < w; x += sheet.width) g.drawImage(sheet, x, y);
  }
  scroll(hill, 0.23, 250 * forest);
  scroll(street, 1.07, 160 * town);
  scroll(wall, 0.39, 320 * (1 - forest + reveal));
  const { upper, lower } = cableOffsets(tick, reducedMotion.matches);
  if (cableY(W) + lower < H) {
    gondolas(g, w, t, (cableY(0) + lower) * h / H, (cableY(W) + lower) * h / H);
  }
  scroll(grove, 1.17, 320 * (1 - forest + reveal));
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(g.canvas, 0, 0, W, H);
  // The foreground cable is a fixture, even after the last car is shot down.
  if (cableY(W) + upper < H) {
    c.beginPath();
    c.moveTo(0, cableY(0) + upper);
    c.lineTo(W, cableY(W) + upper);
    c.strokeStyle = "#100921";
    c.lineWidth = 4;
    c.stroke();
  }
  c.globalAlpha = (1 - ease(finale * 2)) * (1 - reveal * 0.65);
  if (c.globalAlpha) {
    snowfall(c, tick, W, H, false, 0);
    snowfall(c, tick, W, H, false, 1);
  }
  c.restore();
}
