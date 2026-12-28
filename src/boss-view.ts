import { mirror, pixelSprite, sandstone, geode } from "./guardians-view";
import { bossPhase, type Boss, type BossPart } from "./boss";
import { renderX, renderY } from "./motion";
import { CANVAS_W } from "./types";
import { reducedMotion } from "./flatirons-view";

// The hulls are drawn on a six-unit grid. Keep the gun sprites anchored to
// the actual moving targets so the tell and the projectile always line up.
const deep = "#0c0b27",
  steel = "#373464",
  amber = "#ffb547";
type Brush = (x: number, y: number, w: number, h: number, ink: string) => void;

// A living sandstone shell, with two floating claws tracking the gun hitboxes.
const crown = [
  "...............##",
  ".....##.......#LM",
  ".....#L#....##LLM",
  ".....#LM#..#LMMM#",
  "......#LM##LMBB#O",
  "..##..#LMM#MMB#OB",
  "..#L#.#MLMBBBSBBB",
  "..#LM##BMLMBBBSBM",
  "...#LM#SBMLMMBBMM",
  "...#LMBBSBMLLMMLL",
  "#...#LMBSBBBMMMLM",
  "##..#LMMBSBBBBMBB",
  "#L###MLMMBBS#BBS#",
  "#MLLMBBLLMMBSS###",
  ".#MMLLMBLLMMB####",
  ".#BMMMMLMBBBB####",
  "..#BBMBBMMBS#####",
  "..#SBBSBMBS##OOO#",
  ".#MBSS#BBS##OYYY#",
  ".#LMBBS#BS##OYWY#",
  ".#LMBBSS#B##OYYY#",
  "..#MBSS#BS##OOOO#",
  "..#MB#LMBBS######",
  "...###MLLMBB#####",
  "...#LB#MLLMMBB###",
  "...#MB#BBBMMBBBBB",
  "....#B#SS#BBMMLLM",
  "....#S#BY##SBBBBB",
  ".....##BY#O###SBS",
  ".....#SB#OROO####",
  "......##SRRROYOOO",
  ".......#BSSRRROYO",
  ".......#MBSS#RROO",
  "........#MB#S####",
  "........#BS#MBSSB",
  ".........##.xMBBS",
  "............#MBSS",
  ".............#BS#",
  "..............##.",
].map(mirror);

const claw = [
  "...........#####......",
  ".......####LLLMM##....",
  ".....##LLMMMBBMMMM#...",
  "...##LLMBBSBBBMBBBS#..",
  "..#LMBBS#######BBSS#..",
  ".#LMB###BBBBBMM#SSS##.",
  "#LMB#..#MLLLMMMB#BSMB#",
  "#MB#..#LMBBSSBBBM#BMB#",
  "#B#...#MBS####SBM#SB#.",
  "##...#LMB#BBBB#BBS#S#.",
  ".....#MBS#BBBB#BBS##..",
  "##...#BSS#BBBB#BSS#...",
  "#B#...#BS######SS#....",
  "#MB#..#SSSBBBBSSS##...",
  "#LMB#..#BBSSSSSS#MB#..",
  ".#LMB###SBBBBBB#MMB#..",
  "..#LMMBB#######MMBB#..",
  "...##LLMMBSSBBMMBS#...",
  ".....##MMLMMMBBSS#....",
  ".......###BBBB###.....",
  "..........####........",
];
export const titan = pixelSprite(crown, { ...sandstone, x: sandstone.S });
const moltenTitan = pixelSprite(crown, {
  ...sandstone,
  S: "#ae2641",
  B: "#de4227",
  O: "#ffcf40",
  R: "#ff5818",
  x: "#ffe576",
});
export const stoneClaw = pixelSprite(claw, sandstone);

function drawTitan(c: CanvasRenderingContext2D, exposed: boolean) {
  c.imageSmoothingEnabled = false;
  c.drawImage(exposed ? moltenTitan : titan, -17, -19);
}

export function reactor(rect: Brush, tick: number, exposed: boolean) {
  const edge = exposed ? "#ff754d" : "#64eccb";
  // A hollow torus with copper clamps and a rotating turbine.
  for (let y = -36; y <= 36; y++) {
    const width = Math.round(24 * Math.sqrt(1 - (y / 37) ** 2));
    const gap = Math.abs(y) < 27 ? Math.round(15 * Math.sqrt(1 - (y / 27) ** 2)) : 0;
    for (const side of [-1, 1]) {
      const x = side === 1 ? gap : -width;
      rect(x, y, width - gap, 1, deep);
      rect(x + 1, y, width - gap - 2, 1, geode.B);
      rect(x + 2, y, 2, 1, geode.M);
      rect(side === 1 ? width - 2 : -width + 1, y, 1, 1, edge);
    }
  }
  for (let j = 0; j < 16; j++) {
    const a = (j * Math.PI) / 8;
    const x = Math.round(Math.cos(a) * 20),
      y = Math.round(Math.sin(a) * 32);
    // Copper clamps alternate with faceted shards along the rim.
    const copper = j % 2 !== 0;
    rect(x - 2, y - 4, 5, 9, deep);
    rect(x - 3, y - 2, 7, 5, deep);
    rect(x - 1, y - 3, 3, 7, copper ? sandstone.B : geode.T);
    rect(x - 2, y - 2, 5, 5, copper ? sandstone.M : edge);
    rect(x, y - 2, 3, 4, copper ? sandstone.B : geode.T);
    rect(x - 1, y - 3, 1, 4, copper ? sandstone.L : geode.W);
    for (let r = 8; r <= 14; r++) {
      const angle = a + tick * 0.012 + r * 0.07;
      rect(
        Math.round(Math.cos(angle) * r),
        Math.round(Math.sin(angle) * r * 1.6),
        2,
        2,
        r === 14 ? edge : geode.B,
      );
    }
  }
}

function drawPart(c: CanvasRenderingContext2D, p: BossPart, b: Boss, locked: boolean) {
  if (p.hp <= 0 && b.variant !== "refinery") return;
  const x = renderX(p),
    y = renderY(p);
  const core = p.kind === "core";
  const shield = core && locked;
  const glow = p.charging ? "#fff297" : shield ? "#71ecff" : core ? "#ff435d" : amber;
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(p.half / 6, p.half / 6);
  const rect: Brush = (x, y, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  function octagon(size: number, color: string) {
    rect(-size, -size + 2, 2 * size, 2 * size - 4, color);
    rect(-size + 2, -size, 2 * size - 4, 2 * size, color);
    rect(-size + 1, -size + 1, 2 * size - 2, 2 * size - 2, color);
  }
  if (!core && b.variant !== "refinery") {
    c.imageSmoothingEnabled = false;
    c.drawImage(stoneClaw, -17, -13, 27, 26);
  }
  if (b.variant === "refinery" && !core) {
    // Copper jaws frame each orbiting node. Leave the broken socket dark.
    for (const side of [-1, 1]) {
      const x = side < 0 ? -10 : 6;
      rect(x, -4, 4, 8, deep);
      rect(x + 1, -3, 2, 6, p.hp <= 0 ? steel : p.charging ? sandstone.Y : sandstone.B);
      if (p.hp > 0) rect(x + 1, -3, 2, 2, p.charging ? sandstone.W : sandstone.L);
    }
  }
  octagon(7, deep);
  if (p.hp <= 0) {
    rect(-3, -3, 2, 2, "#bd493e");
    rect(1, 2, 3, 1, amber);
    c.restore();
    return;
  }
  octagon(6, glow);
  octagon(5, shield ? "#164785" : b.variant === "refinery" ? geode.B : sandstone.S);
  rect(-3, -6, 6, 1, "#fffce0");
  rect(-5, -4, 2, 1, glow);
  rect(3, 3, 2, 1, glow);
  if (shield) {
    rect(-3, -1, 6, 5, glow);
    rect(-2, -4, 4, 1, glow);
    rect(-3, -3, 1, 2, glow);
    rect(2, -3, 1, 2, glow);
    rect(-1, 0, 2, 2, deep);
  } else {
    octagon(4, deep);
    const r = p.charging ? 4 : 3;
    rect(-r, -r + 1, r * 2, r * 2 - 2, glow);
    rect(-r + 1, -r, r * 2 - 2, r * 2, glow);
    rect(-2, -2, 4, 4, "#fff7d4");
    if (!p.charging) rect(-1, -2, 2, 4, deep);
    rect(-2, -2, 1, 1, "#ffffff");
  }
  rect(-6, 7, 12, 1, deep);
  rect(-6, 7, (12 * p.hp) / p.maxHp, 1, glow);
  c.restore();
  if (!p.charging) return;
  const angles =
    b.variant === "refinery"
      ? locked
        ? [-0.12, 0, 0.12]
        : [-0.48, -0.24, 0, 0.24, 0.48]
      : core
        ? [-0.34, -0.17, 0, 0.17, 0.34]
        : bossPhase(b) === 1
          ? [-0.18, 0, 0.18]
          : [0];
  c.fillStyle = glow;
  for (const a of angles) {
    const dx = p.aimX * Math.cos(a) - p.aimY * Math.sin(a);
    const dy = p.aimX * Math.sin(a) + p.aimY * Math.cos(a);
    for (let d = p.half + 6; d < 145; d += 10) {
      const px = x + dx * d, py = y + dy * d;
      if (b.variant === "refinery") {
        c.fillStyle = deep;
        c.fillRect(Math.round(px) - 3, Math.round(py) - 3, 6, 6);
        c.fillStyle = glow;
      }
      c.fillRect(px - 2, py - 2, 4, 4);
    }
  }
}

export function drawBoss(c: CanvasRenderingContext2D, b: Boss) {
  const locked = bossPhase(b) > 0,
    second = b.variant === "refinery";
  c.save();
  if (b.dead) c.globalAlpha = Math.max(0, 1 - b.deathTicks / 90);
  c.save();
  c.translate(Math.round(renderX(b)), Math.round(renderY(b)));
  c.scale(6 * b.scale, 6 * b.scale);
  if (second) {
    // Cool light behind the turbine turns red when the last node breaks.
    c.save();
    c.scale(1, 1.5);
    const halo = c.createRadialGradient(0, 0, 5, 0, 0, 36);
    halo.addColorStop(0, locked ? "#1565aaba" : "#e3334abb");
    halo.addColorStop(0.7, "#130c3599");
    halo.addColorStop(1, "#130c3500");
    c.fillStyle = halo;
    c.fillRect(-36, -36, 72, 72);
    c.restore();
    reactor(
      (x, y, w, h, color) => {
        c.fillStyle = color;
        c.fillRect(x, y, w, h);
      },
      reducedMotion.matches ? 0 : b.tick,
      !locked,
    );
  } else drawTitan(c, !locked);
  c.restore();
  for (const p of b.parts) drawPart(c, p, b, locked);
  c.restore();

  const w = Math.min(380, CANVAS_W * 0.6),
    left = (CANVAS_W - w) / 2;
  const total = b.parts.reduce((sum, p) => sum + p.maxHp, 0);
  const hp = b.parts.reduce((sum, p) => sum + p.hp, 0);
  const target = locked ? (second ? "BREAK THE NODES" : "BREAK THE CLAWS") : "CORE EXPOSED";
  const name = second ? "HELIOFORGE" : "FLATIRON TITAN";
  c.save();
  c.textAlign = "center";
  c.font = "13px Circuit,monospace";
  c.fillStyle = "#fff9d8";
  c.fillText(name + " - " + (b.dead ? "DESTROYED" : target), CANVAS_W / 2, 87, w);
  c.fillStyle = steel;
  c.fillRect(left, 96, w, 6);
  c.fillStyle = second ? "#64eccb" : "#dc91ff";
  c.fillRect(left, 96, (w * hp) / total, 6);
  c.restore();
}
