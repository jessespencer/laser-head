import { CANVAS_W as W, CANVAS_H as H } from "./types";
import { rect, glow, type Context } from "./denver-sky-view";
import { project, type Ski } from "./ski-route";
import { reducedMotion } from "./flatirons-view";
import type { Player } from "./types";

const ink = "#101535",
  red = "#fc3451",
  gold = "#ffb736",
  white = "#fffde2";
export const skiSize = () => Math.min(H * 0.095, W * 0.108, 112);
export function pilotY(s: Ski) {
  return project(s, s.x, 0).y - skiSize() * (0.15 + s.lift * 0.32);
}

function gear(c: Context, s: Ski) {
  const tilt = -s.vx * 185;
  for (const side of [-1, 1]) {
    c.save();
    c.translate(side * 9, 19);
    c.rotate(tilt * 0.025 + side * (s.speed < 0.82 ? -0.21 : 0.07) + s.lift * side * 0.23);
    rect(c, ink, -4, -14, 9, 34);
    rect(c, ink, -3, -17, 7, 39);
    rect(c, side === 1 ? gold : red, -2, -14, 5, 33);
    rect(c, white, -2, 15, 5, 2);
    rect(c, white, -2, -7, 5, 2);
    rect(c, white, -2, 6, 5, 3);
    rect(c, "#46517b", -3, 0, 7, 5);
    rect(c, ink, -2, 1, 5, 3);
    c.restore();
  }
  // Scarf tails flutter behind the carving line.
  const side = s.vx > 0 ? -1 : 1;
  for (let i = 0; i < 12; i++) {
    const y = 11 - i * 1.9 + Math.sin(i * 0.8 + (reducedMotion.matches ? 0 : s.frame * 0.28)) * 2.4;
    rect(c, ink, (9 + i * 1.65) * side, y, 5, 8);
    rect(c, i % 4 ? red : gold, (9 + i * 1.65) * side, y + 1, 4, 5);
  }
  rect(c, ink, -14, 11, 29, 10);
  rect(c, red, -13, 12, 26, 7);
  rect(c, gold, -10, 14, 19, 2);
}

function goggles(c: Context, firing: boolean) {
  rect(c, ink, -17, -5, 34, 6);
  for (const x of [-14, 1]) {
    rect(c, ink, x, -7, 13, 12);
    rect(c, ink, x + 2, -8, 9, 14);
    rect(c, gold, x + 1, -6, 11, 10);
    rect(c, "#064685", x + 2, -5, 9, 8);
    rect(c, "#10d1ef", x + 2, -5, 9, 4);
    rect(c, white, x + 3, -5, 5, 2);
    rect(c, white, x + 3, -3, 2, 2);
    if (firing) {
      glow(c, "#ff214cf5", x + 6, 0, 11);
      rect(c, white, x + 4, -2, 5, 3);
    }
  }
}

export function drawSkier(c: Context, s: Ski, p: Player, immune: number) {
  const at = project(s, s.x, 0),
    size = skiSize(),
    y = pilotY(s);
  c.save();
  // Two tracks follow the actual path. Break both lines while airborne.
  if (!reducedMotion.matches) {
    c.strokeStyle = "#508fbd80";
    c.lineWidth = Math.max(2, size / 22);
    c.beginPath();
    for (const side of [-1, 1]) {
      let start = true;
      for (const mark of s.tracks) {
        if (mark.air) {
          start = true;
          continue;
        }
        const pos = project(s, mark.x, mark.at - s.distance);
        const x = pos.x + side * size * 0.24;
        if (start) c.moveTo(x, pos.y);
        else c.lineTo(x, pos.y);
        start = false;
      }
    }
    c.stroke();
  }
  c.translate(at.x, at.y + size * 0.38);
  c.scale(size / 36, size / 36);
  for (let i = -2; i <= 2; i++) {
    const r = (23 - i * i * 2) * (1 - s.lift * 0.35);
    rect(c, "#3157a75c", -r, i * 2, r * 2, 2);
  }
  if (!s.air && !reducedMotion.matches) {
    for (let i = 0; i < 32; i++) {
      const age = ((s.frame * 2 + i * 11) % 37) / 37,
        side = i % 2 ? 1 : -1;
      const x = (10 + age * (7 + (i % 14))) * side - s.vx * age * 435;
      const h = -age * (28 + (i % 14)) * s.speed;
      rect(c, i % 4 ? "#fff" : "#86c4f4", x, h - 3 + Math.sin(i) * 5, 2 + (i % 3), 2 + (i % 4));
    }
  }
  c.restore();
  c.save();
  c.translate(at.x, y);
  const turn = s.spin ? Math.sign(s.spin) * (1 - s.air / Math.abs(s.spin)) * Math.PI * 2 : 0;
  if (!reducedMotion.matches) c.rotate(turn - s.vx * 9);
  const lift = 1 + s.lift * 0.23;
  c.scale(lift, lift);
  c.scale(size / 36, size / 36);
  if (immune && immune % 10 < 5) c.globalAlpha = 0.58;
  gear(c, s);
  if (p.firing || immune) glow(c, immune ? "#53eeffbb" : "#ff154faf", 0, 0, 28);
  c.drawImage(p.image, -18, -18, 36, 36);
  goggles(c, p.firing);
  c.restore();
}
