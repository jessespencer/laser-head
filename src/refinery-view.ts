import { geode, mirror, pixelSprite, sandstone } from "./guardians-view";
import { drawBoulder } from "./boulder-view";
import { drawNightRange } from "./flatirons-view";
import type {Refinery} from './refinery';
import {CANVAS_H} from './types';
import {renderX,renderY} from './motion';

export function drawRefineryBackground(c:CanvasRenderingContext2D,t:number,w:number,h:number) {
  drawNightRange(c, w, h, t);
  drawBoulder(c, t, w, h);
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

export function drawFacilities(c:CanvasRenderingContext2D,r:Refinery) {
  c.save();
  for(const wreck of r.wrecks) {
    c.fillStyle='#111a21';c.fillRect(wreck.x-30,wreck.y-24,60,48);
    c.strokeStyle='#614332';c.lineWidth=2;c.beginPath();c.moveTo(wreck.x-23,wreck.y-18);c.lineTo(wreck.x+12,wreck.y+8);c.lineTo(wreck.x-14,wreck.y+20);c.stroke();
    if(wreck.life>660){c.fillStyle='rgba(255,144,67,0.6)';c.fillRect(wreck.x+8,wreck.y-5,4,3);}
  }
  for(const u of r.units) {
    const x=renderX(u),y=renderY(u);
    // High banks hover over town. Low banks sit on the roof line.
    if (u.kind !== "carrier" && y > CANVAS_H / 2) {
      c.fillStyle = "#100e29";
      c.fillRect(x - 18, y + 24, 36, 51);
      c.fillStyle = "#433059";
      c.fillRect(x - 16, y + 30, 32, 41);
      c.fillStyle = "#80577e";
      c.fillRect(x - 18, y + 27, 36, 2);
    }
    c.save();
    c.translate(Math.round(x), Math.round(y));
    c.imageSmoothingEnabled = false;
    if (u.kind === "carrier") {
      c.drawImage(supply, -44, -30, 88, 60);
      c.fillStyle = "#baffdf";
      c.textAlign = "center";
      c.font = "10px Circuit, monospace";
      c.fillText("SUPPLY", 0, -40);
    } else if (u.kind === "fuel") {
      c.drawImage(u.fuse ? litCell : fuelCell, -20, -26, 40, 52);
    } else {
      c.drawImage(turret, -31, -31, 63, 63);
      // Track the locked trajectory with the eye, then flare before firing.
      c.fillStyle = u.charging ? "#fff" : "#100921";
      c.fillRect(Math.round(u.aimX * 4) - 3, Math.round(u.aimY * 4) - 5, 6, 10);
      if (u.charging) {
        c.fillStyle = "#fff29f";
        for (let d = 12; d < 160; d += 12)
          c.fillRect(Math.round(u.aimX * d) - 2, Math.round(u.aimY * d) - 2, 4, 4);
      }
    }
    if(u.kind!=='fuel') {c.fillStyle='#101821';c.fillRect(-28,36,56,3);c.fillStyle='#a5d0b6';c.fillRect(-28,36,56*u.hp/u.maxHp,3);}
    c.restore();
  }
  if(r.pickup) {
    const p=r.pickup;c.save();c.translate(p.x,p.y);c.rotate(Math.PI/4);c.fillStyle='#153e32';c.strokeStyle='#a3ffca';c.lineWidth=3;c.fillRect(-19,-19,38,38);c.strokeRect(-19,-19,38,38);c.restore();
    c.fillStyle='#c3ffdb';c.font='bold 12px monospace';c.textAlign='center';c.fillText('SPREAD + REPAIR',p.x,p.y-36);
    for(const dy of [-8,0,8]) {c.beginPath();c.moveTo(p.x-9,p.y);c.lineTo(p.x+10,p.y+dy);c.strokeStyle='#afffd0';c.stroke();}
  }
  c.restore();
}
