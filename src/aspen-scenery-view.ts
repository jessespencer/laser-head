import { CANVAS_W as W, CANVAS_H as H } from "./types";
import { dark, light, layer, rect, round, winterSky, type Context } from "./denver-sky-view";
import { snowfall } from "./denver-snow-view";
import { reducedMotion } from "./flatirons-view";
import { skiHill, creekGrove, creekWalls, gondolas } from "./aspen-forest-view";
import { bells, aurora, shoreline } from "./aspen-bells-view";
import { LAKE_REVEAL } from "./aspen-waves";
import { aspenTown } from "./aspen-town-view";

function sheets(w: number, h: number, day: boolean) {
  return {
    w, h, day, canvas: layer(w, h), sky: winterSky(day ? light : dark, w, h),
    street: aspenTown(), hill: skiHill(), wall: creekWalls(), grove: creekGrove(), lake: bells(w, h), bank: shoreline(),
  };
}
let cached: ReturnType<typeof sheets> | undefined;

function ease(t: number) {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

// Each chapter passes the camera at a different speed. Lower the near layers
// to look over them, keeping a continuous skyline between the four scenes.
export function drawAspen(c: Context, tick: number, finale: number) {
  const s = Math.min(H / 320, W / 240, 5);
  const w = Math.ceil(W / s), h = Math.ceil(H / s);
  const day = document.documentElement.dataset.theme === "light";
  if (!cached || cached.w !== w || cached.h !== h || cached.day !== day) cached = sheets(w, h, day);
  const { sky, canvas: g, street, hill, lake, wall, grove } = cached;
  const t = reducedMotion.matches ? 0 : tick;
  const town = ease((tick - 1300) / 350);
  const forest = ease((tick - 2740) / 475);
  const reveal = ease((tick - 4500) / 520);
  const emergence = 1 - ease((LAKE_REVEAL - tick) / 460);
  g.imageSmoothingEnabled = false;
  g.drawImage(sky, 0, 0);
  if (finale > 0) {
    g.globalAlpha = ease((finale - 0.28) / 0.4);
    aurora(g, w, h, t);
    g.globalAlpha = 1;
  }
  if (reveal) {
    g.drawImage(lake, 0, round((1 - reveal) * h * 0.8));
    if (t && reveal === 1 && finale < 1) {
      g.globalAlpha = (1 - finale) * 0.45;
      for (let j = 0; j < 30; j++) {
        const y = round(h * (0.69 + j / 100));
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
  scroll(hill, 0.23, 250 * reveal);
  scroll(street, 1.07, 160 * town);
  if (town && forest < 1) {
    g.globalAlpha = town * (1 - forest);
    gondolas(g, w, h, t);
    g.globalAlpha = 1;
  }
  scroll(wall, 0.39, 320 * (1 - forest + reveal));
  scroll(grove, 1.17, 320 * (1 - forest + reveal));
  if (reveal && emergence < 1) scroll(cached.bank, 0.74, 124 * (1 - reveal + emergence));
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(g.canvas, 0, 0, W, H);
  c.globalAlpha = (1 - ease(finale * 2)) * (1 - emergence * 0.65);
  if (c.globalAlpha) {
    snowfall(c, tick, W, H, false, 0);
    snowfall(c, tick, W, H, false, 1);
  }
  c.restore();
}
