import { drawPilotHead } from "./dialog-portrait-view";
import { CANVAS_W as W, CANVAS_H as H } from "./types";
import { rect, glow, type Context } from "./denver-sky-view";
import { project, type Ski } from "./ski-route";
import { reducedMotion } from "./flatirons-view";
import { drawHeadBurst } from "./explosion-view";
import type { Player } from "./types";

const ink = "#101535",
  red = "#fc3451",
  gold = "#ffb736",
  white = "#fffde2";
export const skiSize = () => Math.min(H * 0.095, W * 0.108, 112);
// Keep the ground contact point fixed. The nearer the skier gets to the
// overhead camera, the larger the pilot and the farther away the shadow.
function zoom(lift: number) {
  return 1 / (1 - lift * (reducedMotion.matches ? 0.16 : 0.47));
}
export function pilotY(s: Ski, lift = s.lift) {
  const size = skiSize();
  const ground = project(s, s.x, 0).y - size * 0.15;
  const room = Math.max(0, ground - 112 - size * 1.23);
  return ground - lift * Math.min(room, size * (reducedMotion.matches ? 0.4 : 1.6));
}

function gear(c: Context, s: Ski) {
  const tilt = -s.vx * 185;
  for (const side of [-1, 1]) {
    c.save();
    c.translate(side * (9 + s.lift * 2), 19 - s.lift * 4);
    c.rotate(tilt * 0.025 + side * (s.speed < 0.82 ? -0.21 : 0.07) - s.lift * side * 0.68);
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

export function drawSkier(c: Context, s: Ski, p: Player, immune: number, burstAge?: number) {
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
  c.translate(at.x + size * s.lift * 0.68, at.y + size * (0.38 + s.lift * 2.2));
  c.scale(size / 36, size / 36);
  for (let i = -2; i <= 2; i++) {
    const r = (23 - i * i * 2) * (1 - s.lift * 0.51);
    rect(c, "#2f508d89", -r, i * 2, r * 2, 2);
  }
  if (!s.air && !reducedMotion.matches) {
    // Two thin sprays as the edges bite. Fan out briefly on touchdown.
    const burst = s.landing / 14;
    for (let i = 0; i < 14; i++) {
      const age = ((s.frame * 2 + i * 11) % 29) / 29;
      const side = i % 2 ? 1 : -1;
      const x = side * (9 + age * (9 + burst * 42)) - s.vx * age * 270;
      const h = -age * (15 + (i % 8)) * s.speed;
      rect(c, i % 3 ? "#fff" : "#86c4f4", x, h, 2 + burst * 3, 3 + burst * 2);
    }
  }
  c.restore();
  c.save();
  c.translate(at.x, y);
  const turn = s.spin ? Math.sign(s.spin) * (1 - s.air / Math.abs(s.spin)) * Math.PI * 2 : 0;
  const scale = size * zoom(s.lift) / 36;
  const compression = reducedMotion.matches ? 0 : Math.sin(Math.PI * s.landing / 14) * 0.2;
  c.scale(scale * (1 + compression * 0.4), scale * (1 - compression));
  if (!reducedMotion.matches) {
    // Spin around the skier's center of mass rather than the goggles.
    c.translate(0, 10);
    c.rotate(turn - s.vx * 9);
    c.translate(0, -10);
  }
  if (burstAge !== undefined) {
    drawHeadBurst(c, p.image, burstAge, 0, 0, 36);
    c.restore();
    return;
  }
  if (immune && immune % 10 < 5) c.globalAlpha = 0.58;
  gear(c, s);
  if (p.firing || immune) glow(c, immune ? "#53eeffbb" : "#ff154faf", 0, 0, 28);
  drawPilotHead(c, p, -18, -18, 36, 36);
  goggles(c, p.firing);
  c.restore();
}
