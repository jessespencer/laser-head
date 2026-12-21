import { CANVAS_H as H, CANVAS_W as W } from "./types";
import { rect, type Context } from "./denver-sky-view";
import { project, type Gate, type Ski } from "./ski-route";
const ink = "#101941",
  white = "#fcffff",
  amber = "#ffb83d";

export function board(
  c: Context,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  max = W - 14,
) {
  const width = Math.min(max, (text.length + 2) * size);
  rect(c, ink, x - width / 2, y - size * 1.2, width, size * 1.8);
  rect(c, color, x - width / 2, y - size * 1.2, width, Math.max(2, size * 0.16));
  c.fillStyle = white;
  c.font = size + "px Circuit, monospace";
  c.textAlign = "center";
  c.fillText(text, x, y + size * 0.1, width - size * 0.7);
}
// Put the split on the piste so the choice remains legible when the
// skier covers a sign. Draw before the obstacles, in world coordinates.
export function drawSplit(c: Context, s: Ski, z: number) {
  const top = project(s, 0, z + 95);
  const bottom = project(s, 0, z);
  if (bottom.half < 18) return;
  c.save();
  for (const side of [-1, 1]) {
    const active = side === (s.x > 0 ? 1 : -1);
    const color = side < 0 ? "#00856a" : "#dd4316";
    c.save();
    c.fillStyle = color;
    c.globalAlpha = active ? 0.3 : 0.12;
    c.beginPath();
    c.moveTo(top.x + top.half * side * 0.38, top.y);
    c.lineTo(top.x + top.half * side, top.y);
    c.lineTo(bottom.x + bottom.half * side, bottom.y);
    c.lineTo(bottom.x, bottom.y);
    c.fill();
    c.restore();
    const width = Math.min(bottom.half * 0.055, H * 0.037);
    for (let i = 0; i < 3; i++) {
      const x = bottom.x + bottom.half * side * (0.25 + 0.12 * i);
      const y = bottom.y + width * 1.2;
      c.beginPath();
      c.moveTo(x, y - width * 0.72);
      c.lineTo(x + width * side * 0.82, y);
      c.lineTo(x, y + width * 0.72);
      c.lineWidth = Math.max(2, width * 0.5);
      c.strokeStyle = active ? color : "#6c88aa";
      c.stroke();
    }
  }
  c.restore();
}

export function drawGate(c: Context, s: Ski, g: Gate) {
  const z = g.at - s.distance,
    p = project(s, g.x, z);
  const radius = p.half * g.width;
  if (radius < 1) return;
  c.save();
  c.translate(p.x, p.y);
  if (g.kind === "fork") {
    const y = -Math.min(H * 0.19, W * 0.19) * p.scale;
    for (const side of [-1, 1]) {
      const x = side * radius * 0.53;
      rect(c, ink, x - 3, y, 6, -y);
      board(
        c,
        side < 0 ? "< SCENIC" : "EXPERT >",
        x,
        y,
        Math.max(8, Math.min(W / 35, H / 28) * p.scale),
        side < 0 ? "#49ffb1" : "#ff6334",
        radius * 0.92,
      );
    }
  } else if (g.kind === "tree") {
    const unit = Math.min(radius / 14, H * 0.006 * p.scale);
    c.scale(unit, unit);
    rect(c, "#5e82b1", -14, -1, 32, 3);
    rect(c, ink, -3, -20, 6, 20);
    for (let k = 0; k < 4; k++) {
      const r = 14 - k * 2,
        y = -7 - 9 * k;
      for (let j = 0; j < r; j += 2) {
        const d = r - j;
        rect(c, ink, -d - 1, y - j * 1.5, d * 2 + 2, 4);
        rect(c, j > r * 0.55 ? white : "#007c74", -d, y - j * 1.5, 2 * d, 2);
      }
    }
    rect(c, ink, -7, -11, 14, 9);
    rect(c, "#ff3f35", -6, -10, 12, 7);
    rect(c, white, -4, -8, 8, 3);
  } else if (g.kind === "star") {
    const r = Math.min(W * 0.037, H * 0.046) * p.scale;
    c.scale(r / 10, r / 10);
    rect(c, "#7c9bcd", -8, -1, 16, 2);
    c.translate(0, -16 + Math.sin(g.at + s.frame / 13) * 2);
    for (let i = -9; i <= 9; i++) {
      const half = 10 - Math.abs(i);
      rect(c, ink, -half, i, 2 * half, 1);
      if (half > 2) rect(c, amber, -half + 2, i, 2 * half - 4, 1);
    }
    rect(c, white, -1, -5, 2, 11);
    rect(c, white, -4, -1, 8, 3);
  } else if (g.kind === "mogul") {
    for (let j = 0; j < 8; j++) {
      const r = radius * Math.sqrt(1 - (j / 8) ** 2);
      rect(
        c,
        j < 2 ? "#628ad4" : j < 5 ? "#a4cef6" : white,
        -r,
        -j * radius * 0.05,
        2 * r,
        0.05 * radius + 1,
      );
    }
  } else {
    const height = Math.min(radius * 0.55, p.scale * H * 0.2);
    const color = g.kind === "kicker" ? "#ed3c55" : "#005abd";
    for (let j = 0; j < 18; j++) {
      const r = radius * (1 - j / 55);
      rect(c, ink, -r, (-j * height) / 18, 2 * r, height / 18 + 1);
      rect(c, color, -r * 0.94, (-j * height) / 18, 1.88 * r, height / 18 + 1);
    }
    rect(c, amber, -radius * 0.72, -height, radius * 1.44, height * 0.16);
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < 6; i++)
        for (const side of [-1, 1]) {
          rect(
            c,
            white,
            (side * i * 0.078 - 0.052) * radius,
            height * (-0.68 + 0.33 * k + i * 0.04),
            radius * 0.115,
            height * 0.13,
          );
        }
  }
  c.restore();
}
