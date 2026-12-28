import { glow, type Context } from "./denver-sky-view";
import { reducedMotion } from "./flatirons-view";
import { mirror, pixelSprite } from "./guardians-view";
import { renderX, renderY } from "./motion";
import type { Sentinel, Sentinels } from "./sentinels";
import { CANVAS_W as W } from "./types";

// Snow caps sit above the two distinct ridgelines. The eye is the origin of
// each telegraph and projectile, at the center of the 36-cell face.
const horns = [
  "....##............",
  "....#W#...........",
  "....#WW#........##",
  ".....#WL#......#WW",
  ".....#WWL#....#WWW",
  "..##.#WLML#..#WWLL",
  "..#W##LWMM###WLMLB",
  "..#WW#LMBMBS#LMBBB",
  "...#WLLMBBBS#MBSSE",
];
const spires = [
  ".............#....",
  "............#W#...",
  "...........#WW#...",
  "..........#WWWL#.#",
  "......#...#WLWL##W",
  ".....#W#.#WLMLMB#W",
  "....#WWW##WMMBMB#L",
  "..##WWLL#LMBMBSS#M",
  "..#WLLM#LMMBBSS#SE",
];
const face = [
  "....#LMBBS#BSS#EPE",
  "#...#MMBB#SS##BSEE",
  "#W##LMMLLLLMBBSS##",
  "#LWLLMMBBBBLLMBBS#",
  ".#LMBBBBSSSS#LLMBS",
  ".#MMBSS######S#LLM",
  "..#BS#EPEES#######",
  "..#LS#SEPE##HHHPPP",
  ".#LMBB##EE#HPPWWWW",
  ".#MBB#SS##SEPWWWWW",
  "#WMBS#BMB#SEPPWWWW",
  "#LB##LMBB#SSEPPPPP",
  "##SLMBBBSB##SEEEEE",
  ".#LMBSS#MBBS######",
  ".#MBS##E#BMBBBSLLM",
  ".#BS#LMEP#SMBS#LMB",
  ".##.#MBSE#SBS#LMBS",
  "....#BBSS#BB#LMB#E",
  "....#BS#SLM#BSS#EP",
  ".....##.#MBBS##SEE",
  "........#BSS#LM#SB",
  "........#BS#LMB#SB",
  ".........###MBSS#B",
  "...........#BS#S#B",
  "...........#S#.##S",
  "............#...#S",
  "................##",
];
const gem = [
  "...........#",
  "..........#W",
  ".........#WW",
  "........#WPL",
  ".......#WPPL",
  "......#WPPLE",
  ".....#WPPLLE",
  "....#WPPLEHH",
  "...#WPPLEHPS",
  "..#WPPLEHPSS",
  ".#WPPLEHPSSW",
  "#WPPLEHPSSWW",
];
const core = [...gem, ...gem.slice().reverse()].map(mirror);
const shard = ["..#.", ".#W#", ".#P#", "#LP#", "#EH#", "#H#.", ".#.."];

function palette(red: boolean) {
  const colors = red
    ? { L: "#ffb788", M: "#dd6656", B: "#90354f", S: "#422043", E: "#ff4749", H: "#da1721", P: "#ffd553" }
    : { L: "#afcdff", M: "#6478bf", B: "#434487", S: "#242259", E: "#3acaff", H: "#2165ff", P: "#74ffff" };
  const inks = { ...colors, W: "#fffef6" };
  return {
    ...inks,
    shell: pixelSprite([...(red ? horns : spires), ...face].map(mirror), inks),
    heart: pixelSprite(core, inks),
    shard: pixelSprite(shard, inks),
  };
}

export const red = palette(true), blue = palette(false);
const material = (u: Sentinel) => u.kind === "crimson" ? red : blue;

function guardian(c: Context, b: Sentinels, u: Sentinel) {
  const ink = material(u), other = ink === red ? blue : red;
  const heart = b.phase === 3;
  const scale = u.half / 11;
  const pulse = reducedMotion.matches ? 0 : Math.sin(b.tick / 6);
  c.save();
  c.translate(Math.round(renderX(u)), Math.round(renderY(u)));
  c.scale(scale, scale);
  glow(c, ink.E + "99", 0, 0, 27);
  if (heart) {
    const r = 12 + pulse * 0.65;
    c.drawImage(ink.heart, -r, -r, 2 * r, 2 * r);
  } else c.drawImage(ink.shell, -18, -18);
  if (b.phase > 1) {
    const source = b.bodies.find(body => !body.hp)!;
    const gather = b.phase === 2 && !reducedMotion.matches ? Math.max(0, 1 - b.age / 42) : 0;
    // Spin the fallen twin's fragments into a second layer of armor.
    for (let i = 0; i < 8; i++) {
      const angle = Math.PI * i / 4 + (reducedMotion.matches ? 0 : b.age * (heart ? 0.025 : 0.009));
      const radius = heart ? 14 + pulse : 19;
      const dx = ((source.x - u.x) / scale) * gather;
      const dy = ((source.y - u.y) / scale) * gather - 12 * Math.sin(gather * Math.PI);
      c.save();
      c.translate(dx + Math.cos(angle) * radius, dy + Math.sin(angle) * radius);
      c.rotate(angle + Math.PI / 2);
      c.drawImage(other.shard, -2, -4);
      c.restore();
    }
  }
  if (u.flash || u.charging || heart) glow(c, u.flash ? "#ffffffcd" : ink.P + "ad", 0, 0, 9 + pulse);
  c.restore();

  if (u.charging) {
    c.fillStyle = ink.P;
    for (const offset of u.fan) {
      const angle = u.aim + offset;
      for (let i = 0; i < 7; i++) {
        const d = u.half * 1.55 + i * 14;
        c.fillRect(Math.round(renderX(u) + Math.cos(angle) * d) - 2, Math.round(renderY(u) + Math.sin(angle) * d) - 2, 5, 5);
      }
    }
  }
}

export function drawSentinels(c: Context, b: Sentinels) {
  if (b.dead) return;
  c.save();
  c.imageSmoothingEnabled = false;
  const alive = b.bodies.filter(u => u.hp);
  for (const u of alive) guardian(c, b, u);
  const width = Math.min(W - 213, 330), left = (W - width) / 2;
  c.fillStyle = "#090822ed";
  c.fillRect(left, 65, width, 36);
  c.textAlign = "center";
  c.font = "12px Circuit, monospace";
  c.fillStyle = "#fff6db";
  const survivor = alive[0].kind === "crimson" ? "CRIMSON" : "AZURE";
  c.fillText(b.phase === 1 ? "MAROON SENTINELS" : b.phase === 2 ? survivor + " ASCENDANT" : "HEART OF THE MOUNTAIN",
    W / 2, 82, width - 10);
  const span = (width - 14) / alive.length - 4;
  alive.forEach((u, i) => {
    const x = left + 9 + i * (span + 4);
    c.fillStyle = "#463a62";
    c.fillRect(x, 88, span, 7);
    c.fillStyle = material(u).E;
    c.fillRect(x, 88, span * u.hp / u.maxHp, 7);
  });
  c.restore();
}
