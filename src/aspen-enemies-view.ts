import { CANVAS_H as H, CANVAS_W as W } from "./types";
import { renderX, renderY } from "./motion";
import { reducedMotion } from "./flatirons-view";
import { spread, cableSlope, type AspenUnit } from "./aspen-waves";
import { aspenSprite, aura } from "./aspen-sprites-view";

type Context = CanvasRenderingContext2D;
const ink = "#100921", gold = "#ffcd55";

// Mark both the locked bearing and the point where a shell will burst.
function warning(c: Context, u: AspenUnit) {
  c.setLineDash([6, 6]);
  c.strokeStyle = gold;
  c.lineWidth = 2;
  if (u.aim !== null) {
    c.beginPath();
    for (const delta of u.kind === "hunter" ? spread : [0]) {
      const a = u.aim + delta;
      const length = u.lock ? Math.hypot(u.lock.x - u.x, u.lock.y - u.y) : 130;
      c.moveTo(34 * Math.cos(a), 34 * Math.sin(a));
      c.lineTo(length * Math.cos(a), length * Math.sin(a));
    }
    c.stroke();
  }
  if (u.kind === "mine") {
    c.beginPath();
    c.arc(0, 0, 27, 0, 2 * Math.PI);
    c.stroke();
  }
  c.setLineDash([]);
  const shell = u.shell;
  if (u.lock || shell) {
    const x = shell ? shell.x + shell.fuse * shell.dx : u.lock!.x;
    const y = shell ? shell.y + shell.fuse * shell.dy : u.lock!.y;
    c.beginPath();
    c.arc(x - u.x, y - u.y, 28, 0, 2 * Math.PI);
    c.stroke();
  }
  if (shell) {
    const x = renderX(shell) - renderX(u), y = renderY(shell) - renderY(u);
    c.fillStyle = ink;
    c.fillRect(x - 11, y - 11, 22, 22);
    c.fillStyle = "#ff4b1f";
    c.fillRect(x - 8, y - 8, 16, 16);
    c.fillStyle = gold;
    c.fillRect(x - 4, y - 4, 8, 8);
  }
}

export function drawAspenEnemies(c: Context, units: AspenUnit[], tick: number) {
  for (const u of units) {
    const x = Math.round(renderX(u)), y = Math.round(renderY(u));
    c.save();
    c.translate(x, y);
    c.imageSmoothingEnabled = false;
    c.fillStyle = ink;
    if (u.kind === "gondola") {
      const slope = cableSlope();
      c.beginPath();
      c.moveTo(-x, -31 + x * slope);
      c.lineTo(W - x, -31 - (W - x) * slope);
      c.strokeStyle = ink;
      c.lineWidth = 4;
      c.stroke();
    } else if (u.kind === "cannon") {
      c.fillRect(-23, 12, 46, H - y);
      c.fillStyle = "#43528c";
      c.fillRect(-19, 14, 38, H - y);
      c.save();
      c.rotate(u.aim ?? -2.5);
      c.fillStyle = ink;
      c.fillRect(0, -10, 45, 20);
      c.fillStyle = u.aim !== null ? gold : "#7187be";
      c.fillRect(0, -6, 42, 12);
      c.restore();
    }
    if (u.aim !== null || u.kind === "mine" || u.shell) warning(c, u);
    const period = u.kind === "scout" ? 5 : u.kind === "mine" ? 23 : 9;
    const active = u.aim !== null || (u.kind !== "hunter" && !reducedMotion.matches &&
      Math.floor((tick + u.age) / (period * 2)) % 2 === 0);
    const sprite = aspenSprite(u.kind, active, !!u.hit);
    c.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
    if (u.maxHp > 1) {
      const top = (sprite.height - 40) / 2 + 3;
      c.fillStyle = ink;
      c.fillRect(-4 * u.maxHp - 1, top, 8 * u.maxHp + 2, 8);
      for (let i = 0; i < u.maxHp; i++) {
        c.fillStyle = i < u.hp ? aura[u.kind] : "#4a375a";
        c.fillRect(-4 * u.maxHp + i * 8 + 1, top + 2, 6, 4);
      }
    }
    c.restore();
  }
}
