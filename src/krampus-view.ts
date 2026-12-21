import type { Boss } from "./boss";
import { krampusPhase } from "./krampus";
import { armor, chest, helmet, ring } from "./krampus-sprites-view";
import { renderX, renderY } from "./motion";
import { reducedMotion } from "./flatirons-view";

type Context = CanvasRenderingContext2D;

function glow(c: Context, x: number, y: number, radius: number, color: string) {
  const halo = c.createRadialGradient(x, y, 0, x, y, radius);
  halo.addColorStop(0, color + "b0");
  halo.addColorStop(1, color + "00");
  c.fillStyle = halo;
  c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function drawHeart(c: Context, b: Boss, phase: number, tick: number) {
  const locked = phase === 1;
  const color = locked ? armor.T : b.parts[0].charging ? armor.Y : armor.F;
  c.fillStyle = armor.S;
  c.fillRect(-6, -6, 12, 12);
  c.drawImage(ring, -9, -7);
  c.fillStyle = color;
  if (locked) {
    c.fillRect(-3, 0, 6, 4);
    c.fillRect(-2, -2, 1, 2);
    c.fillRect(1, -2, 1, 2);
    c.fillRect(-1, -3, 2, 1);
    c.fillStyle = armor.D;
    c.fillRect(-1, 1, 2, 2);
  } else {
    const pulse = phase === 3 ? 14 : 9;
    glow(c, 0, 0, pulse + Math.floor(2 * Math.cos(tick * 0.08)), color);
    c.fillStyle = color;
    c.fillRect(-4, -2, 8, 5);
    c.fillRect(-2, -4, 4, 9);
    c.fillStyle = armor.Y;
    c.fillRect(-2, -2, 4, 5);
    c.fillStyle = armor.W;
    c.fillRect(-1, -1, 2, 3);
  }
}

export function drawKrampus(c: Context, b: Boss) {
  if (b.dead && b.deathTicks >= 90) return;
  const phase = krampusPhase(b);
  const tick = reducedMotion.matches ? 0 : b.tick;
  const pixel = 4 * b.scale;
  c.save();
  c.imageSmoothingEnabled = false;
  c.translate(Math.round(renderX(b)), Math.round(renderY(b)));
  c.scale(pixel, pixel);
  glow(c, 0, -10, 37, phase === 3 ? armor.F : armor.T);
  c.drawImage(chest, -22, -11);
  c.drawImage(helmet, -24, -45);
  for (const side of [-1, 1]) glow(c, side * 7, -20, 6, armor.F);
  drawHeart(c, b, phase, tick);
  c.restore();
}
