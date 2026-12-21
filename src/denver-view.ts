import { dark, light, round, winterSky, type Context, type Palette } from "./denver-sky-view";

let sky: { palette: Palette; sheet: HTMLCanvasElement } | undefined;

export function drawDenver(c: Context, _tick: number, w: number, h: number, _midnight: boolean, _finale: number) {
  const palette = document.documentElement.dataset.theme === "light" ? light : dark;
  const scale = Math.min(4, h / 320, w / 250);
  const width = round(w / scale), height = round(h / scale);
  if (sky?.palette !== palette || sky.sheet.width !== width || sky.sheet.height !== height) {
    sky = { palette, sheet: winterSky(palette, width, height) };
  }
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(sky.sheet, 0, 0, w, h);
  c.restore();
}
