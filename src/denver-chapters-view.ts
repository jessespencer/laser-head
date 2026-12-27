import { CLIMB_TICK, DESCEND_TICK, UNION_STATION_TICK } from "./denver";

const tipTicks = 215;
const chapters = [
  [0, "FIRST SNOW", "SHOOT THE BOMBS TO START A CHAIN"],
  [900, "CIVIC CENTER", "SHOOT SUPPLY REINDEER FOR GIFTS"],
  [1800, "MIRACLE ON 16TH", "BLAST THE LOW GENERATOR TO CUT POWER"],
  [CLIMB_TICK, "ABOVE THE SKYLINE", "BREAK THE FRONT ROW BEFORE IT FIRES"],
  [DESCEND_TICK, "MIDNIGHT APPROACHES", "INTERCEPT BOMBS CLOSE TO KRAMPUS"],
  [UNION_STATION_TICK - tipTicks, "UNION STATION", "DEFEND THE PLATFORM"],
] as const;

export function drawDenverChapter(
  ctx: CanvasRenderingContext2D, tick: number, w: number, h: number, finale: number,
) {
  if (tick < 120) return;
  const [start, name, tip] = [...chapters].reverse().find(([at]) => tick >= at)!;
  const win = finale > 0.64;
  ctx.save();
  ctx.textAlign = "center";
  if (win) {
    const y = Math.max(152, h * 0.24);
    ctx.globalAlpha = Math.min(1, (finale - 0.64) * 10);
    ctx.fillStyle = "#080e29d9";
    ctx.fillRect(0, y - 49, w, 98);
    ctx.fillStyle = "#ffde86";
    ctx.font = Math.min(32, w / 19) + "px Circuit,monospace";
    ctx.fillText("DENVER SAVED", w / 2, y - 6, w - 36);
    ctx.fillStyle = "#bfffee";
    ctx.font = "16px Circuit,monospace";
    ctx.fillText("UNION STATION", w / 2, y + 25, w - 36);
  } else if (!finale) {
    ctx.font = "12px Circuit,monospace";
    ctx.fillStyle = "#090822dc";
    const width = Math.min(w - 210, ctx.measureText(name).width + 24);
    ctx.fillRect((w - width) / 2, 65, width, 29);
    ctx.fillStyle = "#c6ffef";
    ctx.fillText(name, w / 2, 85, width - 12);
    const age = tick - (start || 120);
    if (age < tipTicks) {
      ctx.globalAlpha = Math.min(1, (tipTicks - age) / 25);
      const y = h - (matchMedia("(pointer:coarse)").matches ? 114 : 25);
      const span = Math.min(w - 34, ctx.measureText(tip).width);
      ctx.fillStyle = "#090822ed";
      ctx.fillRect((w - span) / 2 - 10, y - 17, span + 20, 25);
      ctx.fillStyle = "#ffe3a2";
      ctx.fillText(tip, w / 2, y, span);
    }
  }
  ctx.restore();
}
