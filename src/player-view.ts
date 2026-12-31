import { drawPilotHead } from "./dialog-portrait-view";
import { renderX, renderY } from "./motion";
import { getEyePositions } from "./player";
import { type Sim } from "./sim";

export function drawPlayer(ctx: CanvasRenderingContext2D, sim: Sim) {
  const { player, state, flash } = sim;
  if (state.gameOver && !sim.stageCleared) return;
  const x = Math.round(renderX(player)),
    y = Math.round(renderY(player));
  const w = player.width,
    h = player.height;
  const color =
    state.powerTier === "plasma" ? "#35edff" : state.powerTier === "overdrive" ? "#ffb129" : "#ff314b";
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.shadowColor = color;
  ctx.shadowBlur = 8 + player.glowIntensity * 10;
  drawPilotHead(ctx, player, x - w / 2, y - h / 2, w, h);
  ctx.shadowBlur = 0;
  if (player.glowIntensity || flash) {
    for (const eye of getEyePositions(player, x, y)) {
      const ex = Math.round(eye.x);
      const ey = Math.round(eye.y);
      const radius = 4 + flash;
      ctx.fillStyle = color;
      ctx.fillRect(ex - radius * 2, ey - 2, radius * 4, 5);
      ctx.fillRect(ex - radius, ey - radius, radius * 2, radius * 2);
      ctx.fillStyle = "#ffffe8";
      ctx.fillRect(ex - radius, ey - 2, radius * 2, 4);
      if (flash) {
        ctx.fillRect(ex - 1, ey - radius - 3, 3, radius * 2 + 6);
        ctx.fillRect(ex, ey - 1, flash * 12, 2);
      }
    }
  }
  ctx.restore();
}
