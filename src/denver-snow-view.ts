import { reducedMotion } from "./flatirons-view";
import { round, type Context } from "./denver-sky-view";
import { fxRandom } from "./rng";

type Flake = { x: number; y: number; rate: number; phase: number };
const banks: Flake[][] = [[], [], []];

// Tick-based positions keep snow still during pauses. A gradual gust moves
// flakes in the same direction without changing collision coordinates.
export function snowfall(c: Context, tick: number, w: number, h: number, midnight: boolean, depth: number) {
  const reduced = reducedMotion.matches;
  const n = round(Math.min(2, (w * h) / (1280 * 720)) * [190, 120, 66][depth] * (midnight ? 1.7 : 1));
  const bank = banks[depth];
  while (bank.length < n) {
    bank.push({ x: fxRandom(), y: fxRandom(), rate: 0.66 + 0.7 * fxRandom(), phase: 6.28 * fxRandom() });
  }
  const t = reduced ? 0 : tick;
  const gust = Math.sin(t / 110) * 42 + Math.cos(t / 64) * 24;
  const speed = [0.57, 1.16, 2.47][depth];
  const size = depth === 2 ? 4 : depth + 1;
  c.save();
  c.fillStyle = "#dbf9ff";
  c.globalAlpha *= [0.46, 0.65, 0.72][depth];
  for (let i = 0; i < n; i++) {
    const f = bank[i];
    const y = (f.y * h + t * speed * f.rate) % h;
    const sway = 13 * Math.cos(t / 52 + f.phase);
    const raw = f.x * w + speed * (sway + gust - t * (0.44 + f.rate * 0.27));
    const x = ((raw % w) + w) % w;
    c.fillRect(round(x), round(y), size, size);
    if (depth === 2 && i % 3 === 0) {
      c.fillRect(round(x) - 2, round(y) + 1, 8, 2);
      c.fillRect(round(x) + 1, round(y) - 2, 2, 8);
    }
  }
  c.restore();
}
