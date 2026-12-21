import { renderX, renderY } from "./motion";
import { eyeOffsets } from "./player";
import { type Sim } from "./sim";

export function drawPlayer(ctx: CanvasRenderingContext2D, sim: Sim) {
  const { player, state, flash } = sim;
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
  ctx.drawImage(player.image, x - w / 2, y - h / 2, w, h);
  ctx.shadowBlur = 0;
  const eyes = eyeOffsets(player);
  if (player.glowIntensity || flash) {
    for (let i = 0; i < 2; i++) {
      const ex = Math.round(x + eyes[i] * w);
      const radius = 4 + flash;
      ctx.fillStyle = color;
      ctx.fillRect(ex - radius * 2, y - 2, radius * 4, 5);
      ctx.fillRect(ex - radius, y - radius, radius * 2, radius * 2);
      ctx.fillStyle = "#ffffe8";
      ctx.fillRect(ex - radius, y - 2, radius * 2, 4);
      if (flash) {
        ctx.fillRect(ex - 1, y - radius - 3, 3, radius * 2 + 6);
        ctx.fillRect(ex, y - 1, flash * 12, 2);
      }
    }
  }
  ctx.restore();
}
