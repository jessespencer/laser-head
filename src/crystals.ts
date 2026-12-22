import { CANVAS_W as W, CANVAS_H as H } from "./types";
import { rememberPosition } from "./motion";

type Point = { x: number; y: number };
export type Crystal = Point & {
  vx: number; vy: number;
  // Zero until struck. Neighbours charge for a few frames before bursting.
  fuse: number; depth: number;
  embedded: boolean;
};
export type Shatter = Point & { depth: number; age: number; radius: number };
export const crystalRadius = () => Math.min(245, Math.max(140, W * 0.21));
export const CRYSTAL_HALF = 20;
const DELAY = 8;
export const SHARD_LIFE = 42;

export function seedCrystals(field: Crystal[], index: number) {
  const radius = crystalRadius();
  const y = H * [0.51, 0.69, 0.38, 0.56][index % 4];
  const count = index % 3 === 0 ? 3 : 2;
  for (let i = 0; i < count; i++) {
    const offset = (index % 2 ? -1 : 1) * Math.min(radius * 0.38, H * 0.11);
    field.push({
      x: W + 30 + i * radius * 0.68, y: y + (i % 2) * offset,
      vx: -W / 320, vy: 0, fuse: 0, depth: 0,
      embedded: index % 4 === 1 && i === 0,
    });
  }
}

// The core sheds crystals into the player's firing lanes. A quick shot
// catches the guardian in the blast before the fragments drift out of reach.
export function shedCrystal(field: Crystal[], core: Point, side: number) {
  field.push({
    x: core.x - 48, y: core.y + side * 36, vx: -W / 220,
    vy: side * 0.65, fuse: 0, depth: 0, embedded: false,
  });
}

export function ignite(c: Crystal) {
  if (!c.fuse) {
    c.fuse = 1;
    c.depth = 1;
  }
}

// Resolve on a separate pass so propagation never depends on array order.
// A ray crossing a glowing neighbour cannot reset its existing chain bonus.
export function advanceCrystals(field: Crystal[], bursts: Shatter[], blast: (s: Shatter) => void) {
  for (let i = bursts.length - 1; i >= 0; i--) {
    if (++bursts[i].age >= SHARD_LIFE) bursts.splice(i, 1);
  }
  for (const c of field) {
    rememberPosition(c);
    c.x += c.vx;
    c.y += c.vy;
    if (c.fuse) c.fuse--;
  }
  for (let i = field.length - 1; i >= 0; i--) {
    const c = field[i];
    if (!c.fuse && c.depth) {
      field.splice(i, 1);
      const radius = crystalRadius();
      const s = { x: c.x, y: c.y, depth: c.depth, age: 0, radius };
      bursts.push(s);
      for (const other of field) {
        if (!other.depth && Math.hypot(other.x - c.x, other.y - c.y) <= radius) {
          other.fuse = DELAY;
          other.depth = c.depth + 1;
        }
      }
      blast(s);
    } else if (!c.fuse && (c.x < -30 || c.y < 50 || c.y > H + 30)) field.splice(i, 1);
  }
}
