import { DESCENT_TICKS } from "./aspen";
import { CANVAS_W as W, CANVAS_H as H } from "./types";
import { reducedMotion } from "./flatirons-view";
import type { Sim } from "./sim";

export function aspenLocation(tick: number, lakeAt: number) {
  return tick < 1500 ? "DOWNTOWN ASPEN" : tick < 3000 ? "ASPEN MOUNTAIN"
    : tick < lakeAt ? "MAROON CREEK" : "MAROON BELLS";
}

export function drawAspenChapters(c: CanvasRenderingContext2D, sim: Sim) {
  const { sectorFrame: t, aspen: field } = sim;
  if (t < 120) return;
  c.save();
  c.textAlign = "center";
  const mid = W / 2;
  if (field.finish) {
    if (!reducedMotion.matches && field.finish < 120) {
      c.globalAlpha = 0.42 * (1 - field.finish / 120) ** 3;
      c.fillStyle = "#a4ffff";
      c.fillRect(0, 0, W, H);
    }
  } else if (t >= field.lakeAt && t < field.lakeAt + DESCENT_TICKS) {
    const age = t - field.lakeAt;
    c.globalAlpha = Math.min(1, age / 35, (DESCENT_TICKS - age) / 35);
    c.fillStyle = "#fff5e7";
    c.shadowColor = "#060822";
    c.shadowBlur = 6;
    c.font = Math.min(24, W / 28) + "px Circuit, monospace";
    c.fillText("MAROON BELLS", mid, H * 0.86);
  } else if (field.crystals.length && !field.shattered && t < 1200) {
    const y = H - (matchMedia("(pointer:coarse)").matches ? 120 : 24);
    const width = Math.min(W - 24, 426);
    c.fillStyle = "#060822e6";
    c.fillRect(mid - width / 2, y - 19, width, 28);
    c.fillStyle = "#91f8ff";
    c.font = "12px Circuit, monospace";
    c.fillText("SHOOT CRYSTALS FOR CHAIN REACTIONS", mid, y, width - 18);
  }
  c.restore();
}
