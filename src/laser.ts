import { rememberPosition, renderX, renderY } from "./motion";
import { type Laser, LASER_SPEED, CANVAS_W, CANVAS_H } from "./types";

let lasers: Laser[] = [];
let ultraLasers: Laser[] = [];

// Stepped trails, white-hot cores and different silhouettes for each tier.
// The leading edge stays near the collision point, most of the light trails it.
const sprites = new Map<string, { shot: HTMLCanvasElement; halo: HTMLCanvasElement }>();
function bolt(tier: "base" | "hot" | "plasma") {
  const cached = sprites.get(tier);
  if (cached) return cached;
  const c = document.createElement("canvas");
  c.width = 96;
  c.height = 36;
  const g = c.getContext("2d")!;
  const color = { base: "#ff264c", hot: "#ff9826", plasma: "#28dfff" }[tier];
  const size = { base: 3, hot: 4, plasma: 5 }[tier];
  const length = size * 12;
  g.translate(76, 18);
  g.fillStyle = color;
  g.shadowColor = color;
  g.shadowBlur = 12;
  g.fillRect(-length, -size, length + 4, size * 2);
  g.shadowBlur = 0;
  g.fillRect(-length - 10, -1, 7, 2);
  if (tier === "plasma") g.fillRect(-12, -9, 6, 18);
  if (tier === "hot") g.fillRect(-18, -7, 14, 14);
  g.fillStyle = tier === "plasma" ? "#a3ffff" : "#ffbe73";
  g.fillRect(-length + 6, -size + 1, length - 4, size * 2 - 2);
  g.fillStyle = "#fff";
  g.fillRect(-length + 10, -1, length - 8, 2);
  g.fillRect(-6, -2, 6, 4);
  // Broader light spill after sunset, independent of the solid bolt.
  const halo = document.createElement("canvas");
  halo.width = 128;
  halo.height = 64;
  const light = halo.getContext("2d")!;
  light.translate(96 - length / 2, 32);
  light.scale(1.6, 1);
  const glow = light.createRadialGradient(0, 0, 0, 0, 0, 32);
  glow.addColorStop(0, color + "ae");
  glow.addColorStop(0.5, color + "50");
  glow.addColorStop(1, color + "00");
  light.fillStyle = glow;
  light.fillRect(-32, -32, 64, 64);
  const sprite = { shot: c, halo };
  sprites.set(tier, sprite);
  return sprite;
}

function drawShots(ctx: CanvasRenderingContext2D, shots: Laser[], glow: number, plasma = false) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  for (const l of shots) {
    const sprite = bolt(plasma ? "plasma" : l.hot ? "hot" : "base");
    ctx.save();
    ctx.translate(Math.round(renderX(l)), Math.round(renderY(l)));
    if (l.vy) ctx.rotate(Math.atan2(l.vy, LASER_SPEED));
    if (glow > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha *= glow;
      ctx.drawImage(sprite.halo, -96, -32);
      ctx.restore();
    }
    ctx.drawImage(sprite.shot, -76, -18);
    ctx.restore();
  }
  ctx.restore();
}

export function getLasers(): Laser[] {
  return lasers;
}

export function clearLasers() {
  lasers = [];
}

export function spawnLaser(x: number, y: number, vy = 0, hot = false) {
  lasers.push({ x, y, vy, hot });
}

export function updateLasers() {
  for (let i = lasers.length - 1; i >= 0; i--) {
    rememberPosition(lasers[i]);
    lasers[i].x += LASER_SPEED;
    lasers[i].y += lasers[i].vy ?? 0;
    if (lasers[i].x > CANVAS_W + 30 || lasers[i].y < -30 || lasers[i].y > CANVAS_H + 30) {
      lasers.splice(i, 1);
    }
  }
}

export function drawLasers(ctx: CanvasRenderingContext2D, glow = 0) {
  drawShots(ctx, lasers, glow);
}

// --- Ultra lasers: separate array, batched rendering ---

export function getUltraLasers(): Laser[] {
  return ultraLasers;
}

export function clearUltraLasers() {
  ultraLasers = [];
}

export function spawnUltraLaser(x: number, y: number, vy = 0) {
  ultraLasers.push({ x, y, vy });
}

export function updateUltraLasers() {
  for (let i = ultraLasers.length - 1; i >= 0; i--) {
    rememberPosition(ultraLasers[i]);
    ultraLasers[i].x += LASER_SPEED;
    ultraLasers[i].y += ultraLasers[i].vy ?? 0;
    if (ultraLasers[i].x > CANVAS_W + 30 || ultraLasers[i].y < -30 || ultraLasers[i].y > CANVAS_H + 30) {
      ultraLasers.splice(i, 1);
    }
  }
}

export function drawUltraLasers(ctx: CanvasRenderingContext2D, glow = 0) {
  drawShots(ctx, ultraLasers, glow, true);
}
