import { glowingSprite } from "./enemies-view";
import { pixelSprite } from "./guardians-view";
import { reducedMotion } from "./flatirons-view";
import { renderX, renderY } from "./motion";
import { crystalRadius, SHARD_LIFE, type Crystal, type Shatter } from "./crystals";

const gem = [
  ".......#.......",
  "......#W#......",
  ".....#WLC#.....",
  "....#WWLCT#....",
  "...#WWLWCTB#...",
  "..#WWLLWWTBB#..",
  ".#WLLLCWWCTVB#.",
  ".#LLCWWWWWWVB#.",
  "..#CCTCWWTPB#..",
  "..#TCTTWWVPB#..",
  "...#BTTWVVP#...",
  "....#BTVVP#....",
  ".....#BVP#.....",
  "......#P#......",
  ".......#.......",
];
const ice = { W: "#fffffd", L: "#bdfeff", C: "#37edff", T: "#00adc9", B: "#2546aa", V: "#8450de", P: "#ffa3ff" };
const normal = glowingSprite(pixelSprite(gem, ice), ice.C, "");
const charged = glowingSprite(pixelSprite(gem, ice), ice.P, ice.W);

export function drawCrystals(c: CanvasRenderingContext2D, field: Crystal[], tick: number) {
  c.save();
  c.imageSmoothingEnabled = false;
  const t = reducedMotion.matches ? 0 : tick;
  // Only neighbours close enough to trigger one another have a dotted link.
  for (let i = 0; i < field.length; i++) {
    const a = field[i], x = renderX(a), y = renderY(a);
    for (let j = i + 1; j < field.length; j++) {
      const b = field[j], dx = renderX(b) - x, dy = renderY(b) - y;
      if (Math.hypot(dx, dy) > crystalRadius()) continue;
      for (let k = 1; k < 10; k++) {
        const lit = Math.floor(t / 5) % 9 === k - 1;
        c.fillStyle = lit ? ice.W : "#6af7f9ad";
        c.fillRect(Math.round(x + dx * k / 10) - 2, Math.round(y + dy * k / 10) - 2, lit ? 5 : 3, lit ? 5 : 3);
      }
    }
  }
  for (const a of field) {
    const x = Math.round(renderX(a)), y = Math.round(renderY(a));
    if (a.embedded) {
      for (let k = -10; k <= 10; k++) {
        const h = 30 - Math.abs(k) * 2;
        c.fillStyle = k % 3 ? "#272143" : "#4b4878";
        c.fillRect(x + k * 3, y + 30 - h, 3, h);
        c.fillStyle = ice.L;
        c.fillRect(x + k * 3, y + 30 - h, 3, 5);
      }
    }
    c.drawImage(a.fuse ? charged : normal, x - 42, y - 42);
    c.fillStyle = ice.W;
    const size = Math.round(4 + 2 * Math.sin(t / 8));
    c.fillRect(x - 14 - size, y - 14, size * 2, 2);
    c.fillRect(x - 15, y - 13 - size, 2, size * 2);
  }
  c.restore();
}

const colors = [ice.W, ice.C, ice.L, ice.P, ice.T];
export function drawShards(c: CanvasRenderingContext2D, bursts: Shatter[]) {
  c.save();
  for (const b of bursts) {
    const t = b.age / SHARD_LIFE;
    c.globalAlpha = (1 - t) ** 2;
    c.strokeStyle = ice.C;
    c.lineWidth = 3;
    c.beginPath();
    c.arc(b.x, b.y, b.radius * Math.min(1, t * 4), 0, Math.PI * 2);
    c.stroke();
    if (reducedMotion.matches) continue;
    const r = b.radius * (1 - (1 - t) ** 3);
    for (let k = 0; k < 96; k++) {
      const a = k * 2.4, d = r * (0.24 + ((k * 47) % 75) / 100);
      const x = Math.round(b.x + Math.cos(a) * d);
      const y = Math.round(b.y + Math.sin(a) * d + 110 * t * t);
      c.globalAlpha = Math.min(1, (1 - t) * 2) * ((b.age + k) % 7 < 3 ? 1 : 0.55);
      c.fillStyle = colors[k % colors.length];
      c.fillRect(x, y, 2 + k % 5, 3);
      if (k % 4 === 0) c.fillRect(x + 1, y - 3, 2, 9);
    }
  }
  c.restore();
}
