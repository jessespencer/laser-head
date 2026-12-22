import { tankCharging, tankShotDirections } from "./tank";
import { getEnemies } from "./enemies";
import { guardianSprite, type Guardian } from "./guardians-view";
import { renderX, renderY } from "./motion";
import { ENEMY_TYPES, BOMB_EYE_BLINK_CYCLE, BOMB_EYE_BLINK_DURATION } from "./types";

const glow = {
  scout: "#39e556",
  drone: "#357beb",
  bomb: "#ff382c",
  hunter: "#ff632a",
  spreader: "#2ddcff",
};
const GLOW_PAD = 20;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

// Cache at display size, including the glow and hit flashes. Every drawing
// uses three screen pixels per cell and the same center as its collision box.
const cache = new Map<string, HTMLCanvasElement>();
export function spriteFor(kind: Guardian, active: boolean, damaged: boolean, flash: string) {
  const key = `${kind}-${active}-${damaged}-${flash}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const color = active && (kind === "hunter" || kind === "spreader") ? "#fff6ac" : glow[kind];
  const canvas = glowingSprite(guardianSprite(kind, active, damaged), color, flash);
  cache.set(key, canvas);
  return canvas;
}

export function glowingSprite(sprite: HTMLCanvasElement, color: string, flash: string) {
  if (flash) {
    const c = sprite.getContext("2d")!;
    c.globalCompositeOperation = "source-atop";
    c.fillStyle = flash;
    c.fillRect(0, 0, sprite.width, sprite.height);
  }
  const canvas = document.createElement("canvas");
  canvas.width = sprite.width * 3 + GLOW_PAD * 2;
  canvas.height = sprite.height * 3 + GLOW_PAD * 2;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  ctx.shadowColor = flash || color;
  ctx.shadowBlur = 15;
  ctx.drawImage(sprite, GLOW_PAD, GLOW_PAD, sprite.width * 3, sprite.height * 3);
  return canvas;
}

export function drawEnemies(ctx: CanvasRenderingContext2D, frame: number) {
  for (const e of getEnemies()) {
    if (e.flight && e.flight.age < 0) continue;
    const kind = e.type === "tank" ? (e.attack?.variant ?? "hunter") : e.type;
    const x = renderX(e);
    const y = renderY(e);
    const charging = !!e.attack && tankCharging(e.attack);
    const active =
      e.type === "tank"
        ? charging
        : !reducedMotion.matches &&
          (kind === "bomb"
            ? e.detonateTimer === undefined && frame % BOMB_EYE_BLINK_CYCLE < BOMB_EYE_BLINK_DURATION
            : Math.floor((frame + e.sineOffset * 10) / (kind === "drone" ? 9 : 5)) % 2 === 0);
    const yellow = kind === "bomb" && e.detonateTimer !== undefined && e.detonateTimer % 6 >= 3;
    const flash = e.flashFrames > 0 ? (yellow ? "#ff0" : "#fff") : "";
    const sprite = spriteFor(kind, active, !!e.attack && e.hp <= e.maxHp / 2, flash);
    const size = sprite.width - GLOW_PAD * 2;
    const alpha = kind === "bomb" && e.bombLifetime !== undefined ? Math.min(1, e.bombLifetime / 60) : 1;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, Math.round(x - sprite.width / 2), Math.round(y - sprite.height / 2));

    if (kind === "bomb") {
      ctx.globalAlpha *= 0.45 + Math.sin(frame * 0.08) * 0.2;
      ctx.strokeStyle = "#ffc879";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, size * 0.65, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (e.attack && charging) {
      ctx.strokeStyle = "#ffad50";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const aim of tankShotDirections(e.attack)) {
        ctx.moveTo(x + aim.x * 30, y + aim.y * 30);
        ctx.lineTo(x + aim.x * 100, y + aim.y * 100);
      }
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, size * 0.6, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (e.maxHp > 1) {
      const pipY = Math.round(y + size / 2 + 6);
      const startX = Math.round(x - (e.maxHp - 1) * 4);
      const color =
        kind === "hunter" ? "#ffbe53" : kind === "spreader" ? "#6bffff" : ENEMY_TYPES[e.type].color;
      ctx.fillStyle = "#100921";
      ctx.fillRect(startX - 5, pipY - 4, e.maxHp * 8 + 2, 8);
      for (let p = 0; p < e.maxHp; p++) {
        ctx.fillStyle = p < e.hp ? color : "#4a375a";
        ctx.fillRect(startX + p * 8 - 3, pipY - 2, 6, 4);
      }
    }
    ctx.restore();
  }
}
