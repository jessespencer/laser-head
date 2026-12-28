import { glow, layer, type Context } from "./denver-sky-view";
import { guardianSprite, type Guardian } from "./guardians-view";

const engines = {
  scout: "#93ff73", drone: "#71bcff", bomb: "#ff4a29", hunter: "#ffad40", spreader: "#48fbff",
};
const sprites = new Map<string, HTMLCanvasElement>();

// Keep the Flatirons silhouettes and wing poses. Cut a small lit facet into
// the exposed edges of each plate for the nearer passes and the lead alien.
function flightSprite(kind: Guardian, active: boolean) {
  const key = kind + Number(active);
  const cached = sprites.get(key);
  if (cached) return cached;
  const sprite = guardianSprite(kind, active, false);
  const { width, height } = sprite;
  const pixels = sprite.getContext("2d")!.getImageData(0, 0, width, height);
  const color = new Uint32Array(pixels.data.buffer);
  const c = layer(width * 3, height * 3);
  c.imageSmoothingEnabled = false;
  c.drawImage(sprite, 0, 0, c.canvas.width, c.canvas.height);
  for (let i = 0; i < color.length; i++) {
    if (!color[i]) continue;
    const x = i % width * 3, y = Math.floor(i / width) * 3;
    if (color[i] !== color[i - width]) {
      c.fillStyle = !color[i - width] ? "#dcfaff9c" : "#e4faff40";
      c.fillRect(x, y, 3, 1);
    }
    if (color[i] !== color[i + width]) {
      c.fillStyle = "#0b072e58";
      c.fillRect(x, y + 2, 3, 1);
    }
    if (color[i] !== color[i - 1] && color[i] !== color[i - width]) {
      c.fillStyle = "#fffcea77";
      c.fillRect(x, y, 1, 1);
    }
  }
  sprites.set(key, c.canvas);
  return c.canvas;
}

function alien(c: Context, kind: Guardian, size: number, angle: number, beat: number) {
  const image = flightSprite(kind, beat % 1 < (kind === "bomb" ? 0.14 : 0.5));
  c.rotate(angle);
  glow(c, engines[kind] + "8c", 0, 0, size * 0.73);
  c.drawImage(image, -size / 2, -size / 2, size, size);
}

const ranks: Guardian[] = ["scout", "drone", "hunter", "bomb", "scout", "spreader", "drone"];

// Successive pairs split into high, low and center lanes. Leave room for
// the whole formation in frame before it banks past the edges of the shot.
export function drawFleet(c: Context, cx: number, cy: number, w: number, h: number, seconds: number) {
  const unit = Math.min(h, w * 0.73);
  for (let i = 11; i >= 0; i--) {
    for (const side of [-1, 1]) {
      const depth = (seconds - i * 0.47 - (side === 1 ? 0.15 : 0)) / 2.85;
      if (depth <= 0 || depth >= 1.12) continue;
      const kind = ranks[(i + (side === 1 ? 3 : 0)) % ranks.length];
      const d = depth ** 2.1;
      const lane = ((i + side + 1) % 3 - 1) * 0.36;
      const dx = side * w * (depth * 0.1 + d * 0.62);
      const dy = h * (lane * depth + d * 0.09 + depth * Math.sin(seconds * 2 + i * 4 + side) * 0.055);
      const size = unit * (depth * 0.21 + d * 0.18) * (kind === "scout" || kind === "bomb" ? 0.82 : 1);
      if (size < 1) continue;
      c.save();
      c.translate(cx + dx, cy + dy);
      if (depth > 0.25) {
        const trail = c.createLinearGradient(0, 0, -dx * 0.6, -dy * 0.6);
        trail.addColorStop(0, engines[kind] + "be");
        trail.addColorStop(1, engines[kind] + "00");
        c.fillStyle = trail;
        for (const edge of [-1, 1]) {
          c.beginPath();
          c.moveTo(-dx * 0.6, -dy * 0.6 + edge * size * 0.09);
          c.lineTo(0, edge * size * 0.24);
          c.lineTo(0, edge * size * 0.32);
          c.fill();
        }
      }
      alien(c, kind, size, side * (lane * 0.5 + Math.sin(depth * 5 + i) * 0.18), seconds * 2.2 + i * 0.38);
      c.restore();
    }
  }
  // The crystal golem stops in front of the portal on the order to attack.
  if (seconds < 5.1) return;
  const a = Math.min(1, (seconds - 5.1) / 1.8);
  const lead = a * a * (3 - 2 * a);
  c.save();
  c.translate(cx, cy + unit * lead * (0.035 + Math.sin(seconds * 4) * 0.018));
  alien(c, "spreader", unit * lead * 0.46, -0.21 * Math.sin(lead * Math.PI), seconds * 0.76);
  c.restore();
}
