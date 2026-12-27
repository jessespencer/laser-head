// Bake each frame on first use. The simulation owns the age and position,
// so pauses, interpolation and chains all share the same particle budget.
const frames: HTMLCanvasElement[] = [];
function fireball(index: number) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 80;
  const c = tile.getContext("2d")!;
  c.translate(40, 40);
  const t = index / 18;
  const distance = 26 * (1 - (1 - t) ** 3);
  function puff(x: number, y: number, r: number, ink: string) {
    if (r < 1) return;
    c.fillStyle = ink;
    for (let j = -Math.floor(r); j <= r; j++) {
      const w = Math.round(Math.sqrt(r * r - j * j));
      c.fillRect(Math.round(x) - w, Math.round(y) + j, w * 2 + 1, 1);
    }
  }

  // Dark outer edges keep the blast readable in daylight. Hot highlights
  // peel off the inner rim and leave broken curls of rising smoke.
  for (let layer = 0; layer < 3; layer++) {
    for (let j = 0; j < 11; j++) {
      const a = j * 2.4;
      const d = distance * (0.83 + 0.18 * Math.sin(13 * j));
      const x = Math.cos(a) * d, y = Math.sin(a) * d - t * t * 8;
      const radius = (9 + 3 * Math.sin(j * 7) + 4 * Math.sin(t * Math.PI)) * (1 - t ** 2);
      if (layer === 0) puff(x, y, radius + 1, t < 0.45 ? "#a02341" : "#321e46");
      if (layer === 1) puff(x, y, radius, t < 0.42 ? "#ff5421" : t < 0.65 ? "#a94140" : "#685175");
      if (layer === 2) {
        puff(x * 0.82, y * 0.82 - 1, radius * 0.8, t < 0.4 ? "#ffb427" : t < 0.56 ? "#ff7427" : "#49334f");
        puff(x * 0.72, y * 0.72 - 2, radius * (1 - t * 1.7), t < 0.27 ? "#fffeda" : "#ffea5f");
      }
    }
  }
  if (t < 0.41) {
    puff(0, 0, 16 - t * 19, t < 0.23 ? "#ffffef" : "#ffed76");
    c.fillStyle = "#fffef3";
    const flare = Math.round(36 * (1 - t * 2.4));
    c.fillRect(-flare, -1, 2 * flare, 3);
    c.fillRect(-1, -flare, 3, 2 * flare);
  }
  return tile;
}

let reduce: MediaQueryList | undefined;
export function drawFireball(c: CanvasRenderingContext2D, x: number, y: number, age: number, large: boolean) {
  const index = large ? Math.floor(age / 2) : age;
  if (index >= 18) return;
  reduce ??= matchMedia("(prefers-reduced-motion: reduce)");
  const frame = frames[index] ??= fireball(index);
  const r = (large ? 114 : 37) * (reduce.matches ? 0.6 : 1);
  c.globalCompositeOperation = "source-over";
  c.globalAlpha = Math.min(reduce.matches ? 0.6 : 1, (18 - index) / 8);
  c.drawImage(frame, x - r, y - r, r * 2, r * 2);
  c.globalCompositeOperation = "lighter";
}

export const HEAD_BURST_TICKS = 36;

// Break up the actual portrait in local sprite coordinates. The same burst
// fits a pilot in the cab, a skier in mid-spin and a full-size flying head.
export function drawHeadBurst(c: CanvasRenderingContext2D, image: HTMLImageElement, age: number,
  x: number, y: number, size: number) {
  if (age >= HEAD_BURST_TICKS) return;
  c.save();
  c.imageSmoothingEnabled = false;
  c.translate(x, y);
  if (age < 0) {
    // Still aboard the falling locomotive until impact.
    c.drawImage(image, -size / 2, -size / 2, size, size);
    c.restore();
    return;
  }
  const t = age / HEAD_BURST_TICKS;
  const travel = 1 - (1 - t) ** 3;
  const tile = image.naturalWidth / 6;
  const side = size * (1 - t * t) / 6;
  c.globalAlpha = Math.min(1, (1 - t) * 3);
  for (let i = 0; i < 36; i++) {
    const col = i % 6, row = Math.floor(i / 6);
    const dx = col - 2.5, dy = row - 2.5;
    const angle = Math.atan2(dy, dx) + 0.22 * Math.sin(i * 41);
    const radius = size * travel * (1.3 + (i * 17 % 19) / 16);
    c.save();
    c.translate(dx * size / 6 + Math.cos(angle) * radius,
      dy * size / 6 + Math.sin(angle) * radius + size * (2.5 * t * t - t));
    c.rotate((i % 2 ? 1 : -1) * (3 + i % 5) * t);
    c.drawImage(image, col * tile, row * tile, tile, tile, -side / 2, -side / 2, side, side);
    c.restore();
  }
  c.scale(size / 86, size / 86);
  drawFireball(c, 0, 0, age, true);
  c.restore();
}
