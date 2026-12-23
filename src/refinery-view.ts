import { geode, mirror, pixelSprite, sandstone } from "./guardians-view";
import { drawBoulder } from "./boulder-view";
import { drawNightRange, reducedMotion } from "./flatirons-view";
import type {Refinery} from './refinery';
import { CANVAS_H, CANVAS_W } from './types';
import {renderX,renderY} from './motion';

export function drawRefineryBackground(c:CanvasRenderingContext2D,t:number,w:number,h:number,bossAge:number) {
  drawNightRange(c, w, h, t);
  drawBoulder(c, t, w, h, bossAge);
}
// Fuel, the supply ship and the turret still use their original collision boxes.
const supply = pixelSprite([
  ".....####..",
  "....#LMC#.#",
  "...#LMC###C",
  "..#LMC#WCCW",
  ".#LLM#WCTTW",
  "#LMMM#CTB#W",
  "#MBBM#TBWWW",
  "#MBSB#BBWWW",
  "#BSSB#BB##W",
  ".#BBM#TBB#W",
  "..##BM#CTTB",
  "....#SB#CCT",
  ".....##S###",
  ".......#BBB",
  "........###",
].map(mirror), { ...geode, C: "#56ffc6", T: "#1a9b82" });

const fuelRows = [
  "..######..",
  ".#LLMMMM#.",
  ".#BBOOBB#.",
  "..#OYYO#..",
  ".#ROYWWO#.",
  ".#ROYWYO#.",
  ".#ROYYYO#.",
  ".#RORYYO#.",
  ".#ROYYYO#.",
  "..#OYYO#..",
  ".#BBRRBB#.",
  ".#MLMMMM#.",
  "..######..",
];
const fuelCell = pixelSprite(fuelRows, sandstone);
const litCell = pixelSprite(fuelRows, { ...sandstone, O: "#ffef87", R: "#ffbe44", Y: "#fff" });
const turret = pixelSprite([
  "...#####.",
  "..#LLMML#",
  ".#LMMBB#C",
  ".#MLBB#CT",
  "#LMB##BBB",
  "#MB#SS###",
  "#B#BS#RRR",
  "#CTB#ROYY",
  "#CTB#RYWW",
  "#TBS#RYWW",
  "#BBS#ROYY",
  "#BB#S#RRR",
  ".#MBSS###",
  ".#LMB#BBB",
  "..#B#CTTS",
  "...#CCTBB",
  "....#BSS#",
  ".....###.",
].map(mirror), { ...sandstone, C: geode.C, T: geode.T });

const wreckage = pixelSprite([
  "...##..........",
  "..#BB#..##..#..",
  ".#MTB###MB##T#.",
  "#BB#R#BBO#RBB#.",
  "#B#O#B#R#BB#B##",
  ".#BB#TB###BB##.",
  "..##BBB#BB##...",
  "....######.....",
], { ...geode, R: sandstone.R, O: sandstone.O });

const skiff = pixelSprite([
  "..##########",
  ".#MMMLLLLLLL",
  "#CBBB#BMMB##",
  "#TTTBB#BB#BB",
  ".##BBTTB#BBB",
  "...#########",
  "...#TCCCT#..",
  "....#####...",
].map(mirror), geode);

function mount(c: CanvasRenderingContext2D, high: boolean, tick: number) {
  if (high) {
    // Upper banks ride little crystal skiffs, each with two exhaust ports.
    c.drawImage(skiff, -36, 21, 72, 24);
    const thrust = reducedMotion.matches ? 6 : 6 + Math.round(3 * Math.sin(tick * 0.3));
    for (const x of [-17, 17]) {
      c.fillStyle = geode.T;
      c.fillRect(x - 5, 43, 10, thrust);
      c.fillStyle = geode.C;
      c.fillRect(x - 2, 43, 4, thrust + 3);
    }
    return;
  }
  c.fillStyle = "#100e29";
  c.fillRect(-22, 23, 44, 62);
  c.fillStyle = "#433059";
  c.fillRect(-19, 30, 38, 52);
  c.fillStyle = "#80577e";
  c.fillRect(-22, 27, 44, 3);
  for (let y = 44; y <= 68; y += 8) {
    c.fillStyle = "#100e29";
    c.fillRect(-12, y, 24, 5);
    c.fillStyle = "#80577e";
    c.fillRect(-12, y, 24, 1);
  }
}

const reward = pixelSprite([
  "......#####......",
  ".....#WCCCT#.....",
  "....#WCBBBCT#....",
  "...#WCBBBBBCT#...",
  "..#WCBBBBBWWCT#..",
  ".#WCBBBBWWBBBCT#.",
  "#WCBBBWWBBBBBBCT#",
  "#CBBWWBBBBBBBBBC#",
  "#CWWWWWWWWWWWWWC#",
  "#CBBWWBBBBBBBBBC#",
  "#TCBBBWWBBBBBBCT#",
  ".#TCBBBBWWBBBCT#.",
  "..#TCBBBBBWWCT#..",
  "...#TCBBBBBCT#...",
  "....#TCBBBCT#....",
  ".....#TCCCT#.....",
  "......#####......",
], { ...geode, T: "#1b846d", C: "#56ffc6", B: "#154d49" });

function caption(c: CanvasRenderingContext2D, text: string, x: number, y: number) {
  c.font = "12px Circuit, monospace";
  c.textAlign = "center";
  const half = Math.ceil(c.measureText(text).width / 2) + 6;
  const mid = Math.round(Math.max(half, Math.min(CANVAS_W - half, x)));
  c.fillStyle = "#100921";
  c.fillRect(mid - half, y - 13, half * 2, 17);
  c.fillStyle = "#baffdf";
  c.fillText(text, mid, y);
}

export function drawFacilities(c:CanvasRenderingContext2D,r:Refinery) {
  c.save();
  c.imageSmoothingEnabled = false;
  for (const wreck of r.wrecks) {
    c.save();
    c.translate(Math.round(wreck.x), Math.round(wreck.y));
    c.globalAlpha = Math.min(1, wreck.life / 800);
    c.drawImage(wreckage, -30, -6, 60, 32);
    if (wreck.life > 780) {
      c.fillStyle = sandstone.O;
      for (let i = 0; i < 3; i++) {
        const rise = reducedMotion.matches ? 4 : (900 - wreck.life + i * 11) % 23;
        c.fillRect(i * 11 - 10, -rise, 3, 3);
      }
    }
    c.restore();
  }
  for(const u of r.units) {
    const x=renderX(u),y=renderY(u);
    c.save();
    c.translate(Math.round(x), Math.round(y));
    if (u.kind !== "carrier") mount(c, y < CANVAS_H / 2, u.tick);
    if (u.kind === "carrier") {
      c.drawImage(supply, -44, -30, 88, 60);
      if (u.hp <= u.maxHp / 3) {
        c.fillStyle = sandstone.O;
        c.fillRect(-28, 8, 8, 4);
        c.fillRect(20, -4, 8, 4);
      }
    } else if (u.kind === "fuel") {
      if (u.fuse > 0) {
        c.shadowBlur = 12;
        c.shadowColor = sandstone.Y;
      }
      c.drawImage(u.fuse ? litCell : fuelCell, -20, -26, 40, 52);
    } else {
      c.drawImage(turret, -31, -31, 63, 63);
      // Track the locked trajectory with the eye, then flare before firing.
      c.fillStyle = u.charging ? "#fff" : "#100921";
      c.fillRect(Math.round(u.aimX * 4) - 3, Math.round(u.aimY * 4) - 5, 6, 10);
      if (u.charging) {
        for (let d = 12; d < 160; d += 12) {
          const dx = Math.round(u.aimX * d), dy = Math.round(u.aimY * d);
          c.fillStyle = "#100921";
          c.fillRect(dx - 3, dy - 3, 6, 6);
          c.fillStyle = "#fff29f";
          c.fillRect(dx - 2, dy - 2, 4, 4);
        }
      }
    }
    if (u.kind !== "fuel") {
      c.fillStyle = "#101821";
      c.fillRect(-30, 34, 60, 7);
      c.fillStyle = u.hp <= u.maxHp / 3 ? sandstone.M : "#baffdf";
      c.fillRect(-28, 36, Math.round(56 * u.hp / u.maxHp), 3);
    }
    c.restore();
    if (u.kind === "carrier" && x > 0 && x < CANVAS_W) caption(c, "SUPPLY", x, Math.round(y - 40));
  }
  if (r.pickup) {
    const x = Math.round(r.pickup.x), y = Math.round(r.pickup.y);
    c.drawImage(reward, x - 25, y - 25, 51, 51);
    if (x > 0 && x < CANVAS_W) caption(c, "SPREAD + REPAIR", x, y - 36);
  }
  c.restore();
}
