import { traffic } from "./denver-traffic-view";
import { snowfall } from "./denver-snow-view";
import { drawClock, steam, twinkle, makeBlock, blockWidth } from "./denver-street-view";
import { reducedMotion } from "./flatirons-view";
import { skyline, cashRegister, dark, light, round, winterSky, type Context, type Palette } from "./denver-sky-view";

const blocks = new Map<number, ReturnType<typeof makeBlock>>();
let towers: HTMLCanvasElement, register: HTMLCanvasElement;
let sky: { palette: Palette; sheet: HTMLCanvasElement } | undefined;

export function drawDenver(c: Context, tick: number, w: number, h: number, midnight: boolean, _finale: number) {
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
  snowfall(c, tick, w, h, midnight, 0);
  const time = reducedMotion.matches ? 0 : tick;
  const span = round(towers.width * scale);
  for (let x = -round(time * 0.14 * scale % span); x < w; x += span) {
    c.drawImage(towers, x, h - round(234 * scale), span, round(234 * scale));
  }
  const x = round(w * 0.54 - (Math.min(4950, reducedMotion.matches ? 4050 : tick) - 4050) * 0.24 * scale);
  c.drawImage(register, x, h - round(225 * scale), round(104 * scale), round(225 * scale));
  snowfall(c, tick, w, h, midnight, 1);
  // One chapter every 15 seconds. Coast to a stop at Civic Center for
  // the boss, and reuse warehouse blocks beyond the ends on wide screens.
  const chapter = Math.min(5, Math.floor(tick / 900));
  const position = reducedMotion.matches ? chapter : Math.min(5, tick / 900 - 0.5);
  const size = round(blockWidth * scale);
  const left = round(w / 2 - (position + 0.5) * size);
  for (let i = Math.floor(-left / size); left + i * size < w; i++) {
    const key = i < 0 || i > 5 ? 2 : i;
    let block = blocks.get(key);
    if (!block) {
      block = makeBlock(key);
      blocks.set(key, block);
    }
    c.save();
    c.translate(left + i * size, h - round(block.canvas.height * scale));
    c.scale(size / blockWidth, scale);
    c.drawImage(block.canvas, 0, 0);
    if (key === 3) drawClock(c, time);
    if (!reducedMotion.matches) {
      steam(c, block, time);
      twinkle(c, block.lights, time);
    }
    c.restore();
  }
  traffic(c, tick, w, h, scale);
  c.restore();
}

/** Near field. A few larger flakes pass the rooftops in the player's plane. */
export function drawSnow(c: Context, tick: number, w: number, h: number, midnight: boolean) {
  snowfall(c, tick, w, h, midnight, 2);
}
