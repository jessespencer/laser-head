import { reducedMotion } from "./flatirons-view";
import type { Sim } from "./sim";
import { CANVAS_H as H, CANVAS_W as W } from "./types";

export const stages = {
  1: ["Flatirons", "Boulder foothills"],
  2: ["Downtown Boulder", "Pearl Street"],
  3: ["Denver", "Christmas Chaos"],
  4: ["Ski Train", "Union Station to Winter Park"],
  5: ["Winter Park", "Downhill Chaos"],
  6: ["Aspen", "Flight to Maroon Bells"],
  7: ["Arkansas River", "Whitewater Rampage"],
  8: ["Sand Dunes", "Sangre de Cristo Mountains"],
  9: ["Denver International Airport", "Flight 2094"],
} as const;

// The stops frame the sector number. The name folds up into the
// score strip just before the first formation reaches the pilot.
export function drawIntro(c: CanvasRenderingContext2D, { sector, sectorFrame: tick }: Sim) {
  const end = sector === 1 ? 82 : 108;
  if (tick >= end) return;
  const [name, route] = stages[sector];
  const ink = "#100c2b";
  const gold = "#ffe574";
  const ice = "#a4f7ff";
  const exit = Math.max(0, 1 - (end - tick) / 24) ** 2;
  const motion = reducedMotion.matches ? 0 : exit;
  const size = Math.min(1, W / 695, H / 560);
  const scale = size * (1 - motion * 0.67);
  c.save();
  // Keep the terminal roof visible during the takeoff roll.
  const center = sector === 9 ? Math.max(68 + size * 82, H * 0.29) : H / 2;
  c.translate(W / 2, Math.round(center * (1 - motion) + 36 * motion));
  c.scale(scale, scale);
  c.globalAlpha = 1 - exit;
  c.textAlign = "center";
  c.textBaseline = "middle";

  const g = c.createLinearGradient(-416, 0, 416, 0);
  g.addColorStop(0, "#0d092900");
  g.addColorStop(0.18, "#0d0929dc");
  g.addColorStop(0.5, "#0d0929f2");
  g.addColorStop(0.82, "#0d0929dc");
  g.addColorStop(1, "#0d092900");
  c.fillStyle = g;
  c.fillRect(-416, -82, 832, 164);
  c.font = "16px Circuit, monospace";
  c.fillStyle = ice;
  c.fillText("SECTOR 0" + sector, 0, -53);
  for (let i = 1; i <= 9; i++) {
    const x = (i - 4.5) * 29 + (i <= 4 ? -90 : 90);
    c.fillStyle = i === sector ? gold : i < sector ? ice : "#9284b2";
    c.fillRect(x - 10, -56, 20, 6);
    if (i === sector) c.fillRect(x - 7, -60, 14, 14);
  }
  c.font = "48px Circuit, monospace";
  c.lineWidth = 8;
  c.lineJoin = "round";
  const title = name.toUpperCase();
  c.strokeStyle = ink;
  c.strokeText(title, 0, 5, 595);
  c.fillStyle = "#a1433e";
  c.fillText(title, 0, 6, 595);
  const letters = c.createLinearGradient(0, -18, 0, 21);
  letters.addColorStop(0, "#fffde7");
  letters.addColorStop(0.5, gold);
  letters.addColorStop(1, "#ffa039");
  c.fillStyle = letters;
  c.fillText(title, 0, 0, 595);
  c.fillStyle = "#fff9ee";
  c.font = "16px Circuit, monospace";
  c.fillText(route.toUpperCase(), 0, 53, 536);
  c.restore();
}
