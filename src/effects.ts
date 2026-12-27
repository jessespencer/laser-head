import { drawFireball } from "./explosion-view";
import { rememberPosition, renderX, renderY } from "./motion";
import { fxRandom } from "./rng";
import { type Star, type Particle, CANVAS_W, CANVAS_H } from "./types";

// --- Starfield ---

const STAR_LAYERS = [
  { count: 40, speed: 0.5, size: 1, alpha: 0.3 },
  { count: 30, speed: 1.2, size: 1.5, alpha: 0.5 },
  { count: 20, speed: 2.5, size: 2, alpha: 0.8 },
];

let stars: Star[] = [];

export function initStarfield() {
  stars = [];
  // Scale star count with screen area so a fullscreen field isn't sparse.
  const areaFactor = Math.min(4, Math.max(1, (CANVAS_W * CANVAS_H) / (800 * 600)));
  for (const layer of STAR_LAYERS) {
    const count = Math.round(layer.count * areaFactor);
    for (let i = 0; i < count; i++) {
      stars.push({
        x: fxRandom() * CANVAS_W,
        y: fxRandom() * CANVAS_H,
        speed: layer.speed,
        size: layer.size,
        alpha: layer.alpha,
      });
    }
  }
}

export function updateStarfield() {
  for (const s of stars) {
    rememberPosition(s);
    s.x -= s.speed * 2.4;
    if (s.x < 0) {
      s.x = CANVAS_W;
      s.y = fxRandom() * CANVAS_H;
      rememberPosition(s);
    }
  }
}

export function drawStarfield(ctx: CanvasRenderingContext2D) {
  for (const s of stars) {
    ctx.globalAlpha = s.alpha;
    ctx.fillStyle = "#fff";
    ctx.fillRect(renderX(s), renderY(s), s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

// --- CRT Overlay ---
// A tiny repeating texture samples every pixel on software Canvas. A cached
// path paints only the dark rows and still follows the canvas DPR transform.
let scanlines: { width: number; height: number; path: Path2D } | undefined;

export function drawCRT(ctx: CanvasRenderingContext2D) {
  if (scanlines?.width !== CANVAS_W || scanlines.height !== CANVAS_H) {
    const path = new Path2D();
    for (let y = 0; y < CANVAS_H; y += 3) path.rect(0, y, CANVAS_W, 1);
    scanlines = { width: CANVAS_W, height: CANVAS_H, path };
  }
  ctx.fillStyle = "rgba(0,0,0,0.06)";
  ctx.fill(scanlines.path);
}

// --- Explosions (Particle Systems) ---

let particles: Particle[] = [];

export function spawnSparks(x: number, y: number, color: string, count = 8) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count;
    const speed = 2 + fxRandom() * 3;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      alpha: 1,
      color,
      size: 3 + fxRandom() * 3,
    });
  }
}

export function spawnExplosion(x: number, y: number, color: string) {
  spawnSparks(x, y, color);
  // Central flash
  particles.push({
    x,
    y,
    vx: 0,
    vy: 0,
    alpha: 1,
    color: "#fff",
    size: 12,
  });
}

// Record the origin once. The renderer derives each tumbling piece from age,
// so even a long chain reaction needs only a handful of effect records.
export const HOLIDAY_TICKS = 52;
const bursts: { x: number; y: number; age: number; phase: number; count: number }[] = [];

export function holidayBursts() {
  return bursts;
}

export function spawnHolidayBurst(x: number, y: number, kind: "smart" | "intercept" | "chain") {
  const count = kind === "smart" ? 24 : kind === "intercept" ? 12 : 6;
  if (bursts.length >= 5) {
    const oldest = bursts.findIndex(b => b.count <= count);
    if (oldest < 0) return;
    bursts.splice(oldest, 1);
  }
  bursts.push({ x, y, age: 0, phase: fxRandom() * Math.PI * 2, count });
}

export function updateParticles() {
  for (let i = bursts.length - 1; i >= 0; i--) {
    if (++bursts[i].age >= HOLIDAY_TICKS) bursts.splice(i, 1);
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    rememberPosition(p);
    p.x += p.vx;
    p.y += p.vy;
    // Gravity and drag bend the ejecta back down after the initial kick.
    if (p.vx || p.vy) {
      p.vx *= 0.965;
      p.vy = p.vy * 0.965 + 0.14;
    }
    p.alpha -= 0.025; // ~40 frames to fade
    p.size *= 0.97;
    if (p.alpha <= 0) {
      particles.splice(i, 1);
    }
  }
  // Hard cap: drop the oldest if simultaneous blasts pile up.
  if (particles.length > 700) {
    particles.splice(0, particles.length - 700);
  }
}

export function drawParticles(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalCompositeOperation = "lighter";
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.alpha);
    ctx.fillStyle = p.color;
    const x = Math.round(renderX(p)), y = Math.round(renderY(p));
    const size = Math.ceil(p.size);
    if (!p.vx && !p.vy) {
      const age = Math.round((1 - p.alpha) * 40);
      drawFireball(ctx, x, y, age, p.size > 15);
    } else {
      ctx.fillRect(x, y, size, size);
      if (p.alpha > 0.6) {
        ctx.globalAlpha = p.alpha * 0.55;
        ctx.fillRect(Math.round(x - p.vx), Math.round(y - p.vy), size, size);
        ctx.globalAlpha *= 0.5;
        ctx.fillRect(Math.round(x - 2 * p.vx), Math.round(y - 2 * p.vy), size, size);
      }
    }
  }
  ctx.restore();
}

export function particleCount(): number {
  return particles.length;
}

export function clearParticles() {
  bursts.length = 0;
  particles = [];
  shakeFrames = shakeX = shakeY = 0;
}

export function spawnBombExplosion(x: number, y: number) {
  const colors = ["#f44", "#f80", "#ff0", "#fa0", "#f22", "#ff4", "#fff"];
  // Outer ring — fast, wide spread
  for (let i = 0; i < 40; i++) {
    const angle = (Math.PI * 2 * i) / 40 + (fxRandom() - 0.5) * 0.2;
    const speed = 5 + fxRandom() * 8;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      alpha: 1,
      color: colors[i % colors.length],
      size: 5 + fxRandom() * 8,
    });
  }
  // Mid ring — medium speed
  for (let i = 0; i < 20; i++) {
    const angle = (Math.PI * 2 * i) / 20 + 0.1;
    const speed = 2 + fxRandom() * 4;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      alpha: 1,
      color: "#fff",
      size: 6 + fxRandom() * 6,
    });
  }
  // Inner cluster — slow, big, bright
  for (let i = 0; i < 10; i++) {
    const angle = fxRandom() * Math.PI * 2;
    const speed = fxRandom() * 2;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      alpha: 1,
      color: colors[Math.floor(fxRandom() * colors.length)],
      size: 8 + fxRandom() * 10,
    });
  }
  // Massive central flash
  particles.push({ x, y, vx: 0, vy: 0, alpha: 1, color: "#fff", size: 60 });
}

// --- Blast Rings ---

interface BlastRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

let blastRings: BlastRing[] = [];

export function spawnBlastRing(x: number, y: number, maxRadius: number) {
  blastRings.push({ x, y, radius: 10, maxRadius, alpha: 1 });
}

export function updateBlastRings() {
  for (let i = blastRings.length - 1; i >= 0; i--) {
    const r = blastRings[i];
    const expandSpeed = r.maxRadius / 20;
    r.radius += expandSpeed;
    r.alpha = Math.max(0, 1 - r.radius / r.maxRadius);
    if (r.alpha <= 0) {
      blastRings.splice(i, 1);
    }
  }
}

export function drawBlastRings(ctx: CanvasRenderingContext2D) {
  for (const r of blastRings) {
    const progress = r.radius / r.maxRadius;
    ctx.save();
    ctx.globalAlpha = r.alpha;
    ctx.strokeStyle = `rgb(255, ${Math.floor(100 + 155 * (1 - progress))}, 0)`;
    ctx.lineWidth = 4 * (1 - progress) + 1;
    ctx.shadowColor = "rgba(255, 60, 0, 0.8)";
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export function clearBlastRings() {
  blastRings = [];
}

// --- Screen Shake ---

let shakeFrames = 0;
let shakeDuration = 15;
let shakeX = 0;
let shakeY = 0;

export function triggerShake(frames = 15) {
  shakeFrames = frames;
  shakeDuration = frames;
}

export function updateShake() {
  if (shakeFrames > 0) {
    const intensity = shakeFrames / shakeDuration;
    shakeX = (fxRandom() - 0.5) * 14 * intensity;
    shakeY = (fxRandom() - 0.5) * 14 * intensity;
    shakeFrames--;
  } else {
    shakeX = 0;
    shakeY = 0;
  }
}

export function getShakeOffset(): { x: number; y: number } {
  return { x: shakeX, y: shakeY };
}
