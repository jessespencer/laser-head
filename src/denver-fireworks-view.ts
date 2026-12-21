import { glow, rect, round, type Context } from "./denver-sky-view";
import { reducedMotion } from "./flatirons-view";

const bursts = [
  [0.62, 0.17, 0.23, "#ff7067"],
  [0.67, 0.81, 0.25, "#69fff2"],
  [0.71, 0.5, 0.18, "#ffcf6b"],
  [0.77, 0.68, 0.31, "#ff63ae"],
  [0.81, 0.29, 0.32, "#80f792"],
  [0.86, 0.86, 0.21, "#ffd675"],
  [0.91, 0.4, 0.17, "#8fdcff"],
] as const;

// Sparks decelerate radially and fall under gravity. Sample the same
// path for each trail so the whole display can freeze on the last frame.
export function fireworks(c: Context, w: number, h: number, finale: number) {
  if (finale < 0.62) return;
  const span = Math.min(w, h);
  const pixel = Math.max(2, round(span / 255));
  for (const [start, x, y, color] of bursts) {
    const age = ((reducedMotion.matches ? 0.93 : finale) - start) / 0.21;
    if (age < 0 || age > 1) continue;
    glow(c, color + "40", x * w, y * h, (0.11 + age * 0.07) * span);
    for (let i = 0; i < 34; i++) {
      const angle = i * Math.PI / 17 + y;
      const r = (i % 2 ? 0.11 : 0.17) * span;
      const dx = r * Math.cos(angle), dy = r * Math.sin(angle);
      for (let j = 0; j < 5; j++) {
        const t = age - j * 0.035;
        if (t < 0) break;
        const travel = 1 - (1 - t) ** 3;
        c.globalAlpha = (1 - j / 5) * (1 - age ** 3);
        rect(c, j || i % 2 ? color : "#fffbd6", x * w + dx * travel,
          y * h + dy * travel + span * 0.13 * t ** 2, pixel, pixel);
      }
    }
    c.globalAlpha = 1;
  }
}
