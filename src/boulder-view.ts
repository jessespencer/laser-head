import { reducedMotion } from "./flatirons-view";
import { fxRandom } from "./rng";

type Context = CanvasRenderingContext2D;

// Two seamless strips, drawn once on the same coarse grid as the mountains.
// Keep the skyline subdued so the hot fuel cells and attack warnings read.
const width = 1280;
const height = 160;
const pavement = 140;
const night = {
  ink: "#100e29",
  rooftops: "#221939",
  roofs: "#605078",
  brick: ["#512942", "#433059", "#452444", "#203557", "#583044"],
  trim: ["#9e5360", "#80577e", "#814766", "#45718b", "#986358"],
  glass: ["#fbab67", "#cd7154", "#8392b4", "#44345b"],
  distant: "#202044",
  soft: "#905675",
};
const moonlight = {
  ...night,
  brick: ["#673451", "#553b70", "#512e55", "#314872", "#69394a"],
  trim: ["#c16c72", "#a26b8e", "#ab587a", "#5489a0", "#c27a67"],
  distant: "#24284f",
  soft: "#af6380",
};
type Palette = typeof night;

function strip() {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext("2d")!;
}

function block(c: Context, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

function skyline(p: Palette) {
  const c = strip();
  for (let x = 0; x < width; x += 40) {
    const y = 44 + Math.floor(fxRandom() * 31);
    block(c, p.distant, x, y, 41, height - y);
    block(c, p.distant, x + 8, y - 4, 16, 4);
    block(c, p.roofs, x, y, 39, 1);
    for (let i = x + 3; i < x + 38; i += 6) {
      for (let j = y + 4; j < 110; j += 7) {
        block(c, fxRandom() < 0.18 ? p.soft : p.rooftops, i, j, 3, 3);
      }
    }
  }
  return c.canvas;
}

function shop(c: Context, p: Palette, x: number, w: number, floors: number, style: number) {
  const trim = p.trim[style];
  const top = pavement - 35 - floors * 19;
  block(c, p.ink, x, top - 1, w, pavement - top + 1);
  block(c, p.brick[style], x + 1, top, w - 5, pavement - top);
  block(c, p.rooftops, x + 1, top + 3, w - 5, 4);
  block(c, trim, x, top, w - 3, 2);
  block(c, trim, x + 2, top + 4, w - 6, 1);
  // Recessed windows with lintels, mullions and occasional light upstairs.
  for (let row = 0; row < floors; row++) {
    const y = top + row * 19 + 9;
    for (let i = x + 6; i < x + w - 10; i += 13) {
      const glass = fxRandom() < 0.5 ? p.glass[Math.floor(fxRandom() * 3)] : p.glass[3];
      block(c, p.ink, i, y, 8, 12);
      block(c, trim, i, y - 1, 8, 1);
      block(c, glass, i + 1, y + 2, 6, 9);
      block(c, p.ink, i + 1, y + 5, 6, 1);
      block(c, p.ink, i + 4, y + 2, 1, 9);
      block(c, trim, i - 1, y + 12, 10, 1);
    }
  }
  block(c, trim, x, pavement - 27, w - 3, 1);
  block(c, p.ink, x + 3, pavement - 25, w - 10, 25);
  for (let i = x + 5; i < x + w - 13; i += 8) {
    block(c, p.glass[style % 3], i, pavement - 22, 7, 16);
    block(c, p.ink, i, pavement - 17, 7, 1);
  }
}

function street(p: Palette) {
  const c = strip();
  block(c, p.ink, 0, pavement, width, height - pavement);
  block(c, p.roofs, 0, pavement, width, 1);
  const floors = [2, 3, 2, 1, 2, 1, 1, 3, 2, 1, 2, 2, 3, 1, 1, 2];
  for (let i = 0; i < floors.length; i++) {
    shop(c, p, i * 80, 80, floors[i], (i * 3) % p.brick.length);
  }
  return c.canvas;
}

let cache: { p: Palette; far: HTMLCanvasElement; near: HTMLCanvasElement } | undefined;
export function drawBoulder(c: Context, tick: number, w: number, h: number) {
  const p = document.documentElement.dataset.theme === "light" ? moonlight : night;
  if (cache?.p !== p) cache = { p, far: skyline(p), near: street(p) };
  const scale = Math.min(3, h / 320, w / 250);
  const span = Math.round(width * scale);
  const size = Math.round(height * scale);
  const time = reducedMotion.matches ? 0 : tick;
  function scroll(layer: HTMLCanvasElement, speed: number) {
    const start = -Math.round((time * speed) % span);
    for (let x = start; x < w; x += span) c.drawImage(layer, x, h - size, span, size);
  }
  c.save();
  c.imageSmoothingEnabled = false;
  scroll(cache.far, 0.85);
  scroll(cache.near, 1.8);
  c.restore();
}
