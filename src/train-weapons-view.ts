import { glow, rect, type Context } from "./denver-sky-view";
import { reducedMotion } from "./flatirons-view";
import { disc } from "./locomotive-view";

const ink = "#090d23", steel = "#52678c", ice = "#b7e8f9", snow = "#f4ffff";
const plasma = "#51faff", blue = "#176cf3", ruby = "#ff344e", rust = "#78213e", gold = "#ffba4d";

// The same mark appears on the approach sign and on the sentry's lens.
export function drawCrosshair(c: Context) {
  disc(c, plasma, 0, 0, 11);
  disc(c, ink, 0, 0, 8);
  for (const n of [-13, 5]) {
    rect(c, plasma, n, -1, 8, 3);
    rect(c, plasma, -1, n, 3, 8);
  }
  disc(c, snow, 0, 0, 3);
}

function sentry(c: Context, tick: number) {
  // A pair of splayed landing struts supports the suspended targeting eye.
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    rect(c, ink, 18, -96, 5, 31);
    rect(c, plasma, 19, -97, 3, 10);
    rect(c, ink, 25, -69, 14, 40);
    rect(c, steel, 28, -66, 8, 34);
    for (let i = 0; i < 4; i++) rect(c, plasma, 28, -63 + 8 * i, 8, 4);
    for (let j = 0; j < 6; j++) {
      rect(c, ink, 9 + j * 3, -32 + j * 4, 12, 13);
      rect(c, ice, 11 + j * 3, -31 + j * 4, 6, 9);
    }
    rect(c, ink, 17, -10, 25, 11);
    rect(c, steel, 20, -8, 19, 5);
    rect(c, plasma, 21, -7, 10, 3);
    c.restore();
  }
  disc(c, ink, 0, -50, 34);
  disc(c, steel, 0, -50, 31);
  disc(c, ice, 0, -52, 29);
  disc(c, blue, 0, -50, 28);
  disc(c, ink, 0, -50, 25);
  c.save();
  c.translate(0, -50);
  c.scale(1.65, 1.65);
  drawCrosshair(c);
  glow(c, plasma + "88", 0, 0, 8 + 3 * Math.sin(tick * 0.12));
  c.restore();
}

function barricade(c: Context, tick: number) {
  rect(c, ink, -38, -108, 76, 110);
  rect(c, rust, -34, -101, 68, 97);
  for (const x of [-36, 25]) {
    rect(c, steel, x, -98, 11, 89);
    rect(c, ice, x, -98, 3, 89);
    for (let i = 0; i < 5; i++) disc(c, ink, x + 6, -91 + i * 18, 3);
  }
  for (const y of [-105, -19]) {
    rect(c, ink, -42, y, 84, 18);
    rect(c, steel, -40, y + 2, 80, 3);
    for (let x = -37; x < 29; x += 13)
      for (let i = 0; i < 5; i++) rect(c, gold, x + 8 - i * 2, y + 6 + i * 2, 7, 2);
  }
  // Red powder cartridges echo the dynamite on the bomb sign.
  rect(c, ink, -24, -70, 48, 42);
  for (const x of [-20, -6, 8]) {
    rect(c, ruby, x, -67, 12, 36);
    rect(c, snow, x + 2, -65, 3, 32);
  }
  rect(c, ink, -23, -56, 46, 14);
  rect(c, gold, -22, -53, 44, 8);
  rect(c, snow, -2, -79, 5, 10);
  const spark = 5 + Math.round(2 * Math.sin(tick * 0.36));
  glow(c, gold + "cc", 0, -79, 23);
  rect(c, gold, -spark, -81, spark * 2, 5);
  rect(c, snow, -1, -79 - spark, 3, spark * 2);
}

export function drawRailTarget(c: Context, kind: "sentry" | "barricade", frame: number) {
  const tick = reducedMotion.matches ? 0 : frame;
  if (kind === "sentry") sentry(c, tick);
  else barricade(c, tick);
}
