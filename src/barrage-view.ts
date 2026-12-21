import { ICE_RELEASE, ICE_STOP, type Ornament } from "./barrage";
import { pixelSprite } from "./guardians-view";
import { renderX, renderY } from "./motion";
import { reducedMotion } from "./flatirons-view";

const lacquer = {
  red: ["#ff4b48", "#a11238", "#520e38"],
  split: ["#ff9625", "#d34b0c", "#621930"],
  homing: ["#de68ff", "#8437d6", "#3d176d"],
  ice: ["#48deff", "#2479ef", "#182579"],
  mortar: ["#c6efff", "#5aa9ea", "#4143a3"],
  present: ["#ef4864", "#b81647", "#601035"],
};
function shell(kind: Ornament["kind"]) {
  const [A, B, C] = lacquer[kind];
  const rows = [
    "....###....",
    "...#YGY#...",
    "..##AAA##..",
    ".#AWAAAAA#.",
    "#AWWAAAAAB#",
    "#AAAAAAABB#",
    "#AAAAAABBB#",
    "#BAAABBBBC#",
    ".#BBBBBCC#.",
    "..#CCCCG#..",
    "...#####...",
  ];
  if (kind === "split") rows.splice(4, 3, "#AAWAAAWAB#", "#AYYYAYYYB#", "#AAAAYABBB#");
  if (kind === "ice") rows.splice(4, 4, "#AAWAWAWAB#", "#AAAWYWABB#", "#AAWAWAWBB#", "#BAAAWBBBC#");
  if (kind === "homing") rows.splice(4, 4, "#AAA###AAB#", "#AA#YWY#BB#", "#AAA###BBB#", "#BAAABBBBC#");
  if (kind === "mortar") rows.splice(3, 3, ".#WWWWAAA#.", "#WWAAAAAAB#", "#WAAAABAAB#");
  if (kind === "present") rows.splice(0, rows.length,
    "..##...##..", ".#YG#.#GY#.", "..#YYYGY#..", "###########", "#AAAAYGAAB#",
    "###########", ".#AAAYGAB#.", ".#AAAYGAB#.", ".#BAAYGBB#.", ".#BCCYGCC#.", ".#########.");
  return pixelSprite(rows, { A, B, C, W: "#ffffff", Y: "#fff278", G: "#ff9d29" });
}
const shells = new Map<Ornament["kind"], HTMLCanvasElement>();
export function drawBarrage(ctx: CanvasRenderingContext2D, flight: Ornament[], frozen: boolean) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  for (const b of flight) {
    const x = Math.round(renderX(b)), y = Math.round(renderY(b));
    const held = b.kind === "ice" && b.age >= ICE_STOP && b.age < ICE_RELEASE;
    const size = b.small ? 22 : 36;
    const flash = !reducedMotion.matches && (b.age % (held ? 6 : 16)) < 4;
    const color = frozen ? "#72faff" : lacquer[b.kind][0];
    const sprite = shells.get(b.kind) ?? shell(b.kind);
    shells.set(b.kind, sprite);
    ctx.fillStyle = color;
    if (!held && !frozen) {
      for (let i = 1; i <= 3; i++) {
        ctx.globalAlpha = 0.72 - 0.16 * i;
        const length = 14 - i * 3;
        ctx.fillRect(x - b.dx * i * 2 - length / 2, y - b.dy * i * 2 - length / 2, length, length);
      }
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = flash ? 18 : 8;
    ctx.shadowColor = color;
    ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
    ctx.shadowBlur = 0;
    if (!b.small && b.kind !== "present" && b.kind !== "mortar") {
      ctx.fillStyle = flash ? "#fff" : "#ff5233";
      ctx.fillRect(x - 3, y - 21, 6, 6);
      if (flash) ctx.fillRect(x - 6, y - 19, 12, 2);
    }
    if (frozen || held || b.kind === "homing") {
      const r = size / 2 + (held ? Math.ceil((ICE_RELEASE - b.age) / 4) : 5);
      ctx.fillStyle = frozen || held ? "#b9ffff" : "#fd96ff";
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        ctx.fillRect(x + sx * r, y + sy * r, -sx * 8, -sy * 3);
        ctx.fillRect(x + sx * r, y + sy * r, -sx * 3, -sy * 8);
      }
    }
  }
  ctx.restore();
}
