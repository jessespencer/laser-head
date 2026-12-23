import { geode } from "./guardians-view";
import { rect, glow, type Context } from "./denver-sky-view";
import { BOSS_Z, parts, riverPoint, submerged, type River } from "./river-route";
import { cannon, riftmaw, trout, ink, red, white, gold, foam } from "./river-sprites-view";
import { reducedMotion } from "./flatirons-view";
import { CANVAS_H as H } from "./types";

export function timber(c: Context, x: number, y: number, w: number) {
  rect(c, ink, x, y, w, 7);
  rect(c, "#9a402a", x + 1, y + 1, w - 2, 5);
  rect(c, "#ed823a", x + 1, y + 1, w - 2, 2);
  rect(c, "#ffcb65", x + 2, y + 1, w - 5, 1);
  rect(c, "#682543", x + 4, y + 4, w * 0.4, 1);
  for (const dx of [1, w - 4]) {
    rect(c, "#632534", x + dx, y + 1, 3, 5);
    rect(c, "#ffb751", x + dx, y + 2, 2, 3);
  }
}
export function saw(c: Context, t: number) {
  c.save();
  c.rotate(t * 0.1);
  for (let j = 0; j < 10; j++) {
    c.rotate(Math.PI / 5);
    rect(c, ink, -3, -9, 5, 9);
    rect(c, white, -2, -8, 3, 7);
    rect(c, "#91c5d3", -2, -6, 2, 5);
  }
  rect(c, ink, -3, -3, 6, 6);
  rect(c, red, -2, -2, 4, 4);
  c.restore();
}
// Curl around the outside of the gun mounts, leaving the targets clear.
function tentacle(c: Context, t: number) {
  const curl = Math.round(2 * Math.sin(t / 13));
  for (let i = 0; i < 20; i++) {
    const x = 13 + i;
    const y = Math.round(-10 - 6 * Math.sin(i * Math.PI / 13) + curl * i / 19);
    const r = i < 8 ? 4 : i < 14 ? 3 : i < 18 ? 2 : 1;
    rect(c, ink, x - 1, y - r - 1, 3, 2 * r + 3);
    rect(c, geode.B, x - 1, y - r, 2, 2 * r + 1);
    rect(c, geode.M, x - 1, y - r, 2, r);
    rect(c, geode.L, x - 1, y - r, 2, 1);
    if (i % 4 < 2) rect(c, geode.C, x - 1, y + r - 1, 1, 2);
  }
}

function gunboat(c: Context, r: River, t: number) {
  const b = r.boss!;
  for (let i = 0; i < 5; i++) timber(c, -35 + i * 2, 2 + i * 5, 70 - i * 4);
  rect(c, ink, -34, -7, 68, 15);
  rect(c, "#465280", -32, -5, 64, 11);
  for (let j = 0; j < 13; j++) rect(c, "#a1ccd6", -30 + j * 5, -4, 2, 2);
  for (const side of [-1, 1]) {
    const x = side * 29;
    rect(c, ink, x - 4, -15, 8, 16);
    rect(c, "#738eaa", x - 3, -13, 6, 13);
    for (let i = 0; i < 3; i++) rect(c, red, x - 3, -13 + i * 5, 6, 2);
    rect(c, ink, x - 5, -18, 10, 4);
    rect(c, "#778aa8", x - 4, -17, 8, 2);
    for (let j = 0; j < 4; j++) {
      const age = (t * 0.25 + j * 6) % 24;
      rect(c, "#f2e6d579", x - 2 + Math.sin(age / 4) * 2, -19 - age * 0.75, 4 + age * 0.2, 5);
    }
    c.save();
    c.scale(side, 1);
    tentacle(c, t + side * 16);
    c.restore();
    rect(c, ink, x - 6, 5, 12, 19);
    for (let j = 0; j < 4; j++) {
      const y = 5 + ((t / 4 + j * 4) % 16);
      rect(c, "#cb4c31", x - 5, y, 10, 3);
      rect(c, "#ffc850", x - 5, y, 10, 1);
    }
    for (let j = 0; j < 8; j++)
      rect(c, j % 2 ? foam : white, x - 6 + ((j * 7) % 12), 24 + ((t / 3 + j * 3) % 9), 2, 2);
  }
  riftmaw(c, 0, -13 + Math.sin(t / 7));
  timber(c, -26, 2, 52);
  for (const x of [-12, 8]) {
    rect(c, ink, x, 0, 6, 5);
    rect(c, "#ee893e", x + 1, 1, 4, 3);
  }
  if (b.phase === "mill") {
    for (const x of [-17, 17]) {
      c.save();
      c.translate(x, 9);
      saw(c, t);
      c.restore();
    }
  }
  if (b.phase === "engine" || b.phase === "mill") {
    rect(c, ink, -9, 4, 18, 19);
    rect(c, "#94ccdb", -8, 5, 16, 17);
    rect(c, ink, -7, 6, 14, 15);
    rect(c, red, -6, 7, 12, 13);
    rect(c, gold, -4, 9, 8, 9);
    rect(c, white, -2, 11, 4, 5);
    glow(c, "#ff5925ac", 0, 13, 14 + 2 * Math.sin(t * 0.2));
  }
}

export function bossView(c: Context, r: River) {
  const b = r.boss!;
  const p = riverPoint(b.x, BOSS_Z);
  const t = reducedMotion.matches ? 0 : r.frame;
  const size = Math.min(p.half / 77, H / 154);
  c.save();
  c.translate(p.x, p.y);
  c.scale(size, size);
  if (r.finish) {
    const y = -Math.min(45, r.finish * 0.32);
    c.translate(24 + Math.sin(t / 25) * 11, y);
    c.scale(0.57, 0.57);
    // The defeated alien retreats in a scout saucer.
    riftmaw(c);
    rect(c, ink, -19, 10, 38, 9);
    rect(c, ink, -24, 12, 48, 5);
    rect(c, geode.M, -22, 13, 44, 3);
    rect(c, geode.L, -17, 11, 34, 2);
    for (let x = -16; x <= 16; x += 8) rect(c, geode.C, x - 2, 14, 4, 2);
    rect(c, geode.T, -10, 19, 20, 2);
    rect(c, geode.C, -6, 21, 12, 2);
    c.restore();
    return;
  }
  const fish = b.phase === "trout";
  const cycle = b.age % 238;
  for (let i = -5; i <= 5; i++) {
    const w = 38 - i * i * 0.6;
    rect(c, "#05254da9", -w, i * 2 + 12, w * 2, 2);
  }
  if (submerged(b)) {
    c.globalAlpha = 0.39;
    c.scale(1.55, 1.55);
    trout(c);
    c.globalAlpha = 1;
    for (let i = 0; i < 24; i++)
      rect(c, foam, Math.sin(i * 73) * 18, 10 - ((i * 3 + t * 0.34) % 22), 1 + (i % 3), 1);
    c.restore();
    return;
  }
  if (b.hit) c.globalAlpha = 0.82;
  if (fish) {
    const jump = Math.sin((Math.PI * (cycle - 66)) / 172);
    c.save();
    c.translate(0, 6 - jump * 11);
    c.scale((Math.cos(b.age * 0.018) > 0 ? -1 : 1) * 1.72, 1.72);
    trout(c);
    rect(c, ink, 4, -10, 5, 20);
    rect(c, "#808caa", 5, -9, 3, 18);
    rect(c, ink, 1, -6, 12, 10);
    rect(c, "#7b9ebc", 2, -5, 10, 8);
    rect(c, red, 3, -4, 8, 6);
    rect(c, white, 5, -3, 4, 4);
    glow(c, "#ff263dce", 7, -1, 8);
    c.restore();
    for (let i = 0; i < 45; i++)
      rect(
        c,
        i % 2 ? foam : white,
        Math.sin(47 * i) * 33,
        15 + Math.sin(i * 12 + t * 0.18) * 6,
        2 + (i % 6),
        2 + (i % 4),
      );
  } else gunboat(c, r, t);
  c.restore();

  if (!fish && b.age % 100 >= 36 && b.age % 100 < 75) {
    const mark = riverPoint(b.target, 0);
    c.save();
    c.strokeStyle = "#811132";
    c.lineWidth = 4;
    c.setLineDash([7, 6]);
    c.beginPath();
    c.moveTo(p.x, p.y);
    c.lineTo(mark.x, mark.y);
    c.stroke();
    c.setLineDash([]);
    c.beginPath();
    c.arc(mark.x, mark.y, p.half * 0.14, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }
  for (const part of parts(b)) {
    if (!part.hp || (b.phase !== "guns" && b.phase !== "dam")) continue;
    const spot = riverPoint(part.x, BOSS_Z);
    c.save();
    c.translate(spot.x, spot.y);
    if (b.phase === "dam") {
      c.scale(p.half / 62, size);
      for (let j = 0; j < 5; j++) timber(c, -16, j * 5 - 8, 33);
      for (const x of [-11, 8]) {
        rect(c, ink, x, -10, 4, 29);
        rect(c, "#677393", x + 1, -9, 2, 27);
      }
      rect(c, ink, -6, -2, 12, 12);
      rect(c, red, -5, -1, 10, 10);
      rect(c, white, -3, 1, 6, 6);
      rect(c, red, -1, 3, 2, 2);
    } else {
      c.scale(size * 1.6, size * 1.6);
      cannon(c, 0, 2);
      if (b.age % 100 >= 36 && b.age % 100 < 75) glow(c, "#ffac22eb", 0, 1, 10);
    }
    c.restore();
  }
}
