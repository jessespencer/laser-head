import { glow, rect, type Context } from "./denver-sky-view";
import { reducedMotion } from "./flatirons-view";
import { CANVAS_H as H, CANVAS_W as W } from "./types";

const ink = "#150d28", shadow = "#66203d", rust = "#ba3730", ember = "#f6682d";
const gold = "#ffbf50", ivory = "#fff9cf", mint = "#75ffe0";

// Each funnel grows away from its bright lip. The broad ribbons travel
// toward the opening while loose grit outruns them on wider orbits.
function funnel(c: Context, length: number, t: number, light: boolean) {
  if (length <= 0) return;
  c.save();
  c.beginPath();
  c.rect(-30, 0, 60, length);
  c.clip();
  const phase = t * 0.065;
  const sun = light ? "#ff9939" : "#ff8433";
  for (let y = 0; y < length; y += 2) {
    const turn = y / 10 + phase;
    const center = Math.round(1.7 * Math.sin(turn) + Math.sin(y / 4 + phase * 2));
    const radius = 13 + Math.round(1.4 * Math.sin(turn * 1.8) + Math.cos(y + phase));
    const left = center - radius, right = center + radius;
    rect(c, ink, left - 1, y, radius * 2 + 2, 2);
    rect(c, shadow, left, y, radius * 2, 2);
    rect(c, rust, left + 2, y, radius + 3, 2);
    rect(c, sun, left + 1, y, 2, 2);
    if (Math.sin(turn * 2) > 0) rect(c, ember, right - 2, y, 2, 2);
  }

  // Slanted, foreshortened bands wrap over the front face. Break the
  // highlights into grains as they round the shaded side.
  for (let y = -(t * 0.56 % 18); y < length + 9; y += 18) {
    const bend = Math.round(2 * Math.sin(y / 10 + phase));
    for (let i = -9; i <= 9; i++) {
      const a = i * Math.PI / 18;
      const x = bend + Math.round(15 * Math.sin(a));
      const h = Math.round(y + 4 * Math.cos(a) - i * 0.78);
      rect(c, shadow, x - 2, h, 4, 6);
      rect(c, i < 4 ? ember : rust, x - 2, h, 4, 4);
      if (i < 4 || i % 2) rect(c, i < -4 ? ivory : gold, x - 2, h, 4, 1);
    }
  }
  for (let i = 0; i < length / 3; i++) {
    const a = i * 2.4 + t * (0.085 + (i % 5) * 0.012);
    const x = Math.round((17 + i % 8) * Math.cos(a));
    // Distribute the orbits by a fraction of the column so they cannot
    // bunch into a single band at a particular viewport height.
    const y = Math.round(length * (1 - (i * 0.618 + t * 0.71 / length) % 1) + 3 * Math.sin(a));
    if (Math.sin(a) < 0 && Math.abs(x) < 15) continue;
    if (i % 6) {
      rect(c, i % 3 ? ivory : gold, x, y, 1 + i % 3, 1);
    } else {
      rect(c, ink, x - 2, y - 1, 5, 4);
      rect(c, ink, x - 1, y - 3, 3, 7);
      rect(c, shadow, x - 1, y, 3, 2);
      rect(c, sun, x - 1, y - 2, 2, 3);
      rect(c, ivory, x - 1, y - 2);
    }
  }
  // Hold the hot edge on the collision boundary, independent of the swirl.
  glow(c, "#ff9026bb", 0, 2, 22);
  for (let x = -14; x < 14; x += 2) {
    const h = Math.floor(Math.abs(x + 1) / 5);
    rect(c, ink, x, h, 2, 4);
    rect(c, gold, x, h + 1, 2, 3);
    rect(c, ivory, x, h + 1, 2, 1);
  }
  c.restore();

  // The two mint chevrons point inward, leaving the flight line clear.
  for (const pad of [1, 0]) {
    for (let i = -4; i <= 4; i++) {
      rect(c, pad ? ink : mint, 2 * i - 1 - pad, Math.abs(i) - 10 - pad, 2 + pad * 2, 3 + pad * 2);
    }
  }
}

export function drawDuneGate(c: Context, x: number, gapY: number, gapHalf: number, tick: number) {
  if (x < -60 || x > W + 60) return;
  const t = reducedMotion.matches ? 0 : tick;
  const light = document.documentElement.dataset.theme === "light";
  for (const side of [-1, 1]) {
    const lip = Math.round(gapY + side * gapHalf);
    c.save();
    c.translate(Math.round(x), lip);
    c.scale(2, 2 * side);
    funnel(c, (side < 0 ? lip - 65 : H - lip) / 2, t + (side < 0 ? 23 : 0), light);
    c.restore();
  }
}
