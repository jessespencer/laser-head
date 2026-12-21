import { renderX, renderY } from "./motion";
import { BLAST_TICKS, FADE_TICKS, FUSE_TICKS, type Sim } from "./sim";

// One stepped scanline at a time keeps even the largest ring on the pixel grid.
function ring(c: CanvasRenderingContext2D, radius: number, width: number, ink: string) {
  const r = Math.round(radius / 4);
  if (r < 1) return;
  const inner = Math.max(0, r - Math.ceil(width / 4));
  c.fillStyle = ink;
  for (let i = -r; i <= r; i++) {
    const a = Math.round(Math.sqrt((r + 0.5) ** 2 - i * i));
    const b = Math.round(Math.sqrt(Math.max(0, inner * inner - i * i)));
    c.fillRect(-4 * a - 2, i * 4 - 2, (a - b + 1) * 4, 4);
    c.fillRect(4 * b - 2, i * 4 - 2, (a - b + 1) * 4, 4);
  }
}

export function drawDetonator(c: CanvasRenderingContext2D, sim: Sim) {
  const bomb = sim.bomb;
  if (!bomb) return;
  c.save();
  if (bomb.fuse > 0) {
    c.translate(Math.round(renderX(bomb)), Math.round(renderY(bomb)));
    const length = Math.min(72, Math.round((FUSE_TICKS - bomb.fuse) * bomb.speed));
    c.fillStyle = "#ff4621";
    c.fillRect(-length - 8, -4, length, 8);
    c.fillStyle = "#ffec69";
    c.fillRect(-length * 0.65 - 8, -2, length * 0.65, 4);
    c.fillStyle = "#0c113d";
    c.fillRect(-15, -12, 30, 24);
    c.fillRect(-11, -16, 22, 32);
    c.fillStyle = "#63f7ff";
    c.fillRect(-16, -13, 9, 6);
    c.fillRect(-16, 7, 9, 6);
    c.fillRect(-6, -13, 13, 26);
    c.fillRect(-10, -9, 22, 18);
    c.fillStyle = "#372c86";
    c.fillRect(-6, -8, 14, 16);
    c.fillStyle = bomb.fuse % 6 < 3 ? "#fff" : "#ffe557";
    c.fillRect(-3, -5, 8, 10);
    c.fillRect(-5, -3, 12, 6);
  } else {
    c.translate(Math.round(bomb.x), Math.round(bomb.y));
    const r = bomb.radius;
    const progress = Math.min(1, bomb.age / BLAST_TICKS);
    c.globalAlpha *= Math.min(1, (BLAST_TICKS + FADE_TICKS - bomb.age) / FADE_TICKS);
    // Keep the last gradient stop transparent. Canvas extends it beyond
    // the radius, so even the glow must be bounded by a circle.
    const outer = r + 18;
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, outer);
    glow.addColorStop(0, "#ffcb7652");
    glow.addColorStop(0.48, "#f06aae04");
    glow.addColorStop(0.78, "#6662ff13");
    glow.addColorStop((r / outer) * 0.18 + 0.79, "#40bcffab");
    glow.addColorStop(1, "#438bff00");
    c.fillStyle = glow;
    c.beginPath();
    c.arc(0, 0, outer, 0, Math.PI * 2);
    c.fill();
    ring(c, r, 9, "#406fff");
    ring(c, r - 2, 6, "#72eeff");
    ring(c, r - 4, 1, "#fff");
    // Short fragments fall behind the wave front as it loses energy.
    for (let i = 0; i < 38; i++) {
      const a = i * 2.4;
      const d = r * (0.94 - (0.17 + 0.13 * Math.sin(i * 13)) * progress);
      const length = 2 + Math.round(5 * (1 - progress) + Math.sin(i * 4));
      c.fillStyle = i % 3 ? "#76eaff" : "#fff9c9";
      for (let j = 0; j < length; j++) {
        const x = 4 * Math.round(Math.cos(a) * (d / 4 - j));
        const y = 4 * Math.round(Math.sin(a) * (d / 4 - j));
        c.fillRect(x - 2, y - 2, 4, 4);
      }
    }
  }
  c.restore();
}
