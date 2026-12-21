import { holidayBursts, HOLIDAY_TICKS } from "./effects";
import { reducedMotion } from "./flatirons-view";
import { pixelSprite } from "./guardians-view";

const cane = pixelSprite([
  "...#####...",
  "..#WWRRW#..",
  ".#RRWWRRW#.",
  "#WWR###WWR#",
  "#WW#...#RR#",
  "#RR#...#WW#",
  ".##....#WW#",
  ".......#RR#",
  ".......#WR#",
  ".......#WW#",
  ".......#RW#",
  ".......#RR#",
  ".......#WW#",
  ".......#WW#",
  "........##.",
], { W: "#fffdf1", R: "#ff2449" });

// Small gold bows distinguish the tumbling boxes from labeled supply drops.
function present(L: string, M: string, D: string) {
  return pixelSprite([
    "..##...##..",
    ".#YY#.#YY#.",
    "..#GGYGG#..",
    "###########",
    "#LLLLYLLLL#",
    "#MMMGYGMMM#",
    ".#########.",
    ".#LLLYMMM#.",
    ".#LMMYMMD#.",
    ".#MMMYMMD#.",
    ".#DDDGDDD#.",
    "..#######..",
  ], { L, M, D, Y: "#fff895", G: "#ffad28" });
}

const holly = present("#6fffc1", "#0ecc83", "#0b765e");
const plum = present("#f9a5ff", "#ba54f1", "#7824af");
const star = pixelSprite([
  "...Y...",
  "...W...",
  "..YWY..",
  "YWWWWWY",
  "..YWY..",
  "...W...",
  "...Y...",
], { Y: "#ffb322", W: "#fff69f" });
const pieces = [cane, holly, star, cane, plum, star];

export function drawHolidayBursts(ctx: CanvasRenderingContext2D) {
  const bursts = holidayBursts();
  if (!bursts.length) return;
  const still = reducedMotion.matches;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  for (const burst of bursts) {
    const { x, y, age, phase, count } = burst;
    const n = still ? 6 : count;
    const t = still ? 9 : age;
    // Air drag slows the radial spray while gravity pulls the pieces down.
    const travel = (1 - 0.96 ** t) * (count === 24 ? 375 : 235);
    const fall = 0.105 * t * t - 2.2 * t;
    ctx.globalAlpha = still ? Math.max(0, 1 - age / 20) : Math.min(1, (HOLIDAY_TICKS - age) / 18);
    for (let i = 0; i < n; i++) {
      const sprite = pieces[i % pieces.length];
      const angle = phase + (2 * Math.PI * i) / n;
      const d = travel * (0.79 + 0.25 * Math.sin(phase + i * 4));
      const spin = (i % 2 ? 1 : -1) * (0.055 + (i % 5) * 0.011);
      const size = count === 24 ? 2.5 : 2;
      ctx.save();
      ctx.translate(Math.round(x + Math.cos(angle) * d), Math.round(y + Math.sin(angle) * d + fall));
      ctx.rotate(0.35 * Math.sin(i) + t * spin);
      ctx.scale(size, size);
      ctx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
      ctx.restore();
    }
  }
  ctx.restore();
}
