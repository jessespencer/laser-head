import { LAKE_REVEAL, SENTINEL_TICK } from "./aspen";
import { CANVAS_W as W, CANVAS_H as H } from "./types";
import { reducedMotion } from "./flatirons-view";
import type { Sim } from "./sim";

const places = [
  [0, "DOWNTOWN ASPEN"], [1500, "ASPEN MOUNTAIN"], [3000, "MAROON CREEK"], [4800, "MAROON BELLS"],
] as const;

export function aspenLocation(tick: number) {
  return places[tick < 1500 ? 0 : tick < 3000 ? 1 : tick < 4800 ? 2 : 3][1];
}

export function drawAspenChapters(c: CanvasRenderingContext2D, sim: Sim) {
  const { sectorFrame: t, aspen: field } = sim;
  c.save();
  c.textAlign = "center";
  const mid = W / 2;
  if (field.finish) {
    if (!reducedMotion.matches && field.finish < 120) {
      c.globalAlpha = 0.42 * (1 - field.finish / 120) ** 3;
      c.fillStyle = "#a4ffff";
      c.fillRect(0, 0, W, H);
    }
  } else if (t < 114) {
    const y = Math.max(154, H * 0.27);
    c.globalAlpha = Math.min(1, (114 - t) / 30);
    c.fillStyle = "#060822da";
    c.fillRect(0, y - 48, W, 94);
    c.fillStyle = "#ffe39c";
    c.font = Math.min(30, W / 23) + "px Circuit, monospace";
    c.fillText("SECTOR 06 - ASPEN", mid, y - 5);
    c.font = "15px Circuit, monospace";
    c.fillStyle = "#91f8ff";
    c.fillText("FLIGHT TO MAROON BELLS", mid, y + 25, W - 35);
  } else if (t >= LAKE_REVEAL && t < SENTINEL_TICK) {
    const age = t - LAKE_REVEAL;
    c.globalAlpha = Math.min(1, age / 35, (SENTINEL_TICK - t) / 50);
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
