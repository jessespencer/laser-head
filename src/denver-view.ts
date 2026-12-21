import { reducedMotion } from "./flatirons-view";
import { skyline, cashRegister, dark, light, round, winterSky, type Context, type Palette } from "./denver-sky-view";

let towers: HTMLCanvasElement, register: HTMLCanvasElement;
let sky: { palette: Palette; sheet: HTMLCanvasElement } | undefined;

export function drawDenver(c: Context, tick: number, w: number, h: number, _midnight: boolean, _finale: number) {
  const palette = document.documentElement.dataset.theme === "light" ? light : dark;
  const scale = Math.min(4, h / 320, w / 250);
  const width = round(w / scale), height = round(h / scale);
  if (sky?.palette !== palette || sky.sheet.width !== width || sky.sheet.height !== height) {
    towers = skyline(palette);
    register = cashRegister();
    sky = { palette, sheet: winterSky(palette, width, height) };
  }
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(sky.sheet, 0, 0, w, h);
  const time = reducedMotion.matches ? 0 : tick;
  const span = round(towers.width * scale);
  for (let x = -round(time * 0.14 * scale % span); x < w; x += span) {
    c.drawImage(towers, x, h - round(234 * scale), span, round(234 * scale));
  }
  const x = round(w * 0.54 - (Math.min(4950, reducedMotion.matches ? 4050 : tick) - 4050) * 0.24 * scale);
  c.drawImage(register, x, h - round(225 * scale), round(104 * scale), round(225 * scale));
  c.restore();
}
