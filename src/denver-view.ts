import { CLIMB_TICK, denverAltitude, streetDrop, UNION_STATION_TICK } from "./denver";
import { fireworks } from "./denver-fireworks-view";
import { traffic } from "./denver-traffic-view";
import { snowfall } from "./denver-snow-view";
import { drawClock, steam, twinkle, makeBlock, blockWidth } from "./denver-street-view";
import { reducedMotion } from "./flatirons-view";
import { skyline, highRises, cashRegister, dark, light, round, winterSky, type Context, type Palette } from "./denver-sky-view";

const blocks = new Map<number, ReturnType<typeof makeBlock>>();
let towers: HTMLCanvasElement, register: HTMLCanvasElement, glass: HTMLCanvasElement;
let sky: { palette: Palette; sheet: HTMLCanvasElement } | undefined;

type Departure = { distance: number; tilt: number };
export function drawDenver(
  c: Context, tick: number, w: number, h: number, midnight: boolean, finale: number, departure?: Departure,
) {
  const palette = document.documentElement.dataset.theme === "light" ? light : dark;
  const scale = Math.min(4, h / 320, w / 250);
  const width = round(w / scale), height = round(h / scale);
  if (sky?.palette !== palette || sky.sheet.width !== width || sky.sheet.height !== height) {
    towers = skyline(palette);
    register = cashRegister();
    glass = highRises(palette);
    sky = { palette, sheet: winterSky(palette, width, height) };
  }
  c.save();
  c.imageSmoothingEnabled = false;
  // Keep the sky fixed. The station passes the camera faster than the
  // downtown skyline, and the mountain ranges emerge behind both layers.
  const progress = departure?.distance ?? 0;
  const travel = reducedMotion.matches ? 0 : progress * (w + blockWidth * scale * 0.5);
  c.globalAlpha = 1 - Math.min(1, progress * 2.5);
  c.drawImage(sky.sheet, 0, 0, w, h);
  snowfall(c, tick, w, h, midnight, 0);
  const time = reducedMotion.matches ? 0 : tick;
  const pan = tick >= UNION_STATION_TICK ? UNION_STATION_TICK
    : reducedMotion.matches ? Math.floor(tick / 900) * 900 + 450 : tick;
  const altitude = denverAltitude(pan);
  const lift = (departure?.tilt ?? 0) * h * (w < h ? 0.18 : 0.06) - streetDrop(w, h, altitude);
  c.globalAlpha = 1 - Math.min(1, progress * 1.45);
  const span = round(towers.width * scale);
  for (let x = -round((pan * 0.14 * scale + travel * 0.26) % span); x < w; x += span) {
    c.drawImage(towers, x, h - round((234 - 62 * altitude) * scale), span, round(234 * scale));
  }
  // Frame Lincoln Street in chapter five, then clear Union Station on phones.
  const x = round(w * 0.52 - 52 * scale - (pan - 4050) * 0.24 * scale - travel * 0.41);
  c.drawImage(register, x, h - round((225 - 88 * altitude) * scale), round(104 * scale), round(225 * scale));
  const crossing = (pan - CLIMB_TICK + 180) / (UNION_STATION_TICK - CLIMB_TICK + 90);
  if (crossing > 0 && crossing < 1) {
    const left = round(w - crossing * (w + glass.width * scale));
    c.drawImage(glass, left, h - round((glass.height - altitude * 165) * scale),
      round(glass.width * scale), round(glass.height * scale));
  }
  snowfall(c, tick, w, h, midnight, 1);
  // One chapter every 15 seconds. Coast to a stop at Union Station for
  // the boss, and reuse warehouse blocks beyond the ends on wide screens.
  const position = pan / 900 - 0.5;
  const size = round(blockWidth * scale);
  c.globalAlpha = reducedMotion.matches ? 1 - progress : Math.min(1, (1 - progress) * 4);
  const left = round(w / 2 - (position + 0.5) * size - travel);
  const last = Math.ceil(w / 2 / size + 5.5) - 1;
  for (let i = Math.floor(-left / size); left + i * size < w; i++) {
    if (departure && i > last) break;
    const key = i < 0 || i > 5 ? 2 : i;
    let block = blocks.get(key);
    if (!block) {
      block = makeBlock(key);
      blocks.set(key, block);
    }
    c.save();
    c.translate(left + i * size, h - round(block.canvas.height * scale + lift));
    c.scale(size / blockWidth, scale);
    c.drawImage(block.canvas, 0, 0);
    if (key === 3) drawClock(c, time);
    if (!reducedMotion.matches) {
      steam(c, block, time);
      twinkle(c, block.lights, time);
    }
    c.restore();
  }
  c.save();
  c.translate(0, -round(lift));
  c.globalAlpha *= Math.max(0, 1 - 5 * progress);
  traffic(c, tick, w, h, scale);
  c.restore();
  c.globalAlpha = 1;
  if (!departure && (midnight || finale > 0)) cityLights(c, time, w, h, finale);
  if (!departure || !reducedMotion.matches) fireworks(c, w, h, finale);
  c.restore();
}

/** Near field. A few larger flakes pass the rooftops in the player's plane. */
export function drawSnow(c: Context, tick: number, w: number, h: number, midnight: boolean) {
  snowfall(c, tick, w, h, midnight, 2);
}

// Dim the street beneath combat. After the blackout the lights return
// in a left-to-right wave, taking 43% of the seven-second victory scene.
function cityLights(c: Context, tick: number, w: number, h: number, finale: number) {
  const shadow = "#030618";
  if (finale < 0.22) {
    c.globalAlpha = 0.24 + 0.05 * Math.sin(tick / 25);
    c.fillStyle = shadow;
    c.fillRect(0, 0, w, h);
  } else if (finale < 0.75) {
    const progress = reducedMotion.matches ? 0 : Math.max(0, (finale - 0.32) / 0.43);
    const edge = (1.1 * progress - 0.1) * w;
    const blackout = c.createLinearGradient(edge, 0, edge + w * 0.1, 0);
    blackout.addColorStop(0, "#ffc97000");
    blackout.addColorStop(0.35, "#ffc97031");
    blackout.addColorStop(1, shadow + "ed");
    c.fillStyle = blackout;
    c.fillRect(0, 0, w, h);
  }
  c.globalAlpha = 1;
}
