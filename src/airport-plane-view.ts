import { BOARD, EXIT, parkedJet, UNDERGROUND } from "./airport";
import { terminalExit } from "./airport-terminal-view";
import { glow, rect, type Context } from "./denver-sky-view";
import { reducedMotion } from "./flatirons-view";
import { pixelSprite } from "./guardians-view";
import { easeBetween, renderX, renderY } from "./motion";
import { drawPlayer } from "./player-view";
import type { Sim } from "./sim";
import { CANVAS_W } from "./types";

const paint = {
  W: "#fffde5", L: "#c1e4ff", M: "#7393ce", S: "#3a4a83", D: "#201f48",
  C: "#83fcff", T: "#29b7f4", B: "#2060da", N: "#273790",
  Y: "#ffe55a", O: "#ff9839", R: "#ff3847", A: "#a91c40",
};

const tail = pixelSprite([
  ".########..............",
  ".#WYYYYYY##............",
  "..#OOOOOOOR#...........",
  "..#RRRRRRRRR#..........",
  "..#RRRRRWWWRR#.........",
  "...#RRRWWWRRRR#........",
  "...#RRWWWWWWWRR#.......",
  "...#RRRRRWWRRRRA##.....",
  "....#RRRWWRRRAAWWL##...",
  "....#RRWRRAAWWWLLMM###.",
  "....#AARRRWWWLLMMBBBNN#",
  ".....#WWWLLMMBBBNNDDDD#",
  "######LLMBBBNND########",
  "#WYYYRRRRRRRRAA#.......",
  ".##AAAASSSSSS##........",
  "...##########..........",
], paint);

const jet = pixelSprite([
  "...............######.........................................",
  "...........####WLLLLL##########################...............",
  "......#####WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW###............",
  "..####LLWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW##..........",
  ".#MSML#LOOOOOOOOYYYYYYYYYYYYYYYYYYYYYYYYYYYYYOOOOOOOO##.......",
  ".#LSWL#LARRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRR##......",
  ".#WMLM#MARAAAAAAAAAAAAAAAAAAAAAAAARRRRRRRRRRRRRRRRRRRRRRO##...",
  ".#MSMS#SLLMMMMMMMMMMMMMMMMMMMMMLLLLLLLLLLLLLLLLLLLWWWWRRROO##.",
  ".#SDSS#DSSBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBLLLARRRRRY#",
  "..#######DNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNBBBBMAAAA##.",
  ".........######DDDDDDDDDDDDDDDDDDDDDDDDDDDDNNNNNNNNNSS#####...",
  "...............#######################################........",
], paint);

const canopy = pixelSprite([
  "...................###.....",
  "...................#WC##...",
  "...................#LTCC##.",
  "...................#TBTTCC#",
  "####################WLLLLL#",
  "#WLLLLLLLLLLLLLLLLLM#######",
  ".#MMMMMMMMMMMMMMMMM#.......",
  "..#################........",
], paint);

const wing = pixelSprite([
  "..................###############",
  "..............####WWWWWWWWWWWLL##",
  "............##WWLLLLLLLLLLLMM##..",
  "..........##WWLLLMMMMMMMMMS##....",
  "........##WWLLLMMBBBBBBSS##......",
  "......##WWLLLMMBBBBBNNS##........",
  "....##YYOOOMMBBBNNNSS##..........",
  "..##YYOOORRRRNNNNSS##............",
  "##WOOORRRRRAAASSS##..............",
  "#RRRRRRRRAAA###..................",
  ".###########.....................",
], paint);

const gear = pixelSprite([
  "..#L#..",
  "..#M#..",
  "..#W#..",
  ".#####.",
  "#DSSSD#",
  "#SLWMS#",
  "#SMMSS#",
  "#DSSSD#",
  ".#####.",
], paint);

function exhaust(c: Context, tick: number, thrust: number) {
  const length = 4 + thrust * 25;
  glow(c, "#ff7029c9", -35, 9, 5 + 9 * thrust);
  for (let i = -2; i <= 2; i++) {
    const width = Math.round(length * (1 - Math.abs(i) * 0.31 + Math.sin(i * 4 + tick * 0.4) * 0.09));
    rect(c, paint.R, -34 - width, 9 + i, width);
    const hot = Math.ceil(width * 0.78);
    rect(c, Math.abs(i) === 2 ? paint.O : paint.Y, -34 - hot, 9 + i, hot);
    if (Math.abs(i) < 2) rect(c, paint.W, -34 - Math.ceil(width / 2), 9 + i, Math.ceil(width / 2));
  }
}

export function drawPlane(c: Context, sim: Sim, ground: number, empty?: { x: number; y: number }) {
  const boarding = sim.sectorFrame < BOARD;
  const player = empty ?? (boarding ? parkedJet() : sim.player);
  const tick = Math.max(0, sim.sectorFrame - BOARD);
  const motion = !reducedMotion.matches;
  const reveal = boarding ? terminalExit(sim.sectorFrame) : 1;
  const x = Math.round(renderX(player) + (motion ? (1 - reveal) * CANVAS_W : 0));
  const y = Math.round(renderY(player));
  const altitude = Math.max(0, ground - y - 65);
  const thrust = Math.min(1, tick / 95, Math.max(0.39, (246 - tick) / 62));
  const climb = tick > 120 && tick < 240 ? Math.sin((tick - 120) * Math.PI / 120) : 0;
  const dive = (at: number) => 1 - easeBetween(Math.abs(sim.sectorFrame - at - 12), 0, 78);
  const pitch = motion ? sim.airport.bank * 0.13 - climb * 0.23 + 0.21 * (dive(UNDERGROUND) - dive(EXIT)) : 0;
  const light = document.documentElement.dataset.theme === "light";
  c.save();
  c.imageSmoothingEnabled = false;
  if (!motion) c.globalAlpha *= reveal;
  if (altitude < 230) {
    c.save();
    c.translate(x - 14, Math.round(ground));
    c.globalAlpha *= (1 - altitude / 230) * (light ? 0.52 : 0.72);
    for (let i = -3; i <= 3; i++) {
      const half = 89 - i * i * 6;
      rect(c, paint.D, -half, 2 * i, 2 * half, 2);
    }
    c.restore();
  }

  // Pitch the airframe around the pilot. Keep the portrait and the eye
  // flashes in world coordinates, exactly where the lasers originate.
  const airframe = () => {
    c.translate(x, y);
    c.rotate(pitch);
    c.scale(3, 3);
  };
  c.save();
  airframe();
  exhaust(c, motion ? tick : 0, thrust);
  c.drawImage(tail, -36, -8);
  if (tick < 170) {
    const retract = Math.round(Math.max(0, tick - 134) / 4);
    for (const axle of [-9, 13]) c.drawImage(gear, axle - 3 - retract, 38 / 3 - retract);
  }
  c.drawImage(jet, -36, 3);
  c.restore();
  if (!empty) {
    c.save();
    if (boarding && !motion) c.globalAlpha = 1;
    drawPlayer(c, sim);
    c.restore();
  }
  airframe();
  c.drawImage(canopy, -11, 3);
  c.drawImage(wing, -29, 9);
  glow(c, light ? "#ff6047a8" : "#ff3d50eb", -27, 18, 4);
  rect(c, paint.W, -28, 18, 2);
  c.restore();
}
