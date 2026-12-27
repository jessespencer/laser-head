import { glow, layer, rect, round, type Context } from "./denver-sky-view";
import { reducedMotion } from "./flatirons-view";
import { mirror, pixelSprite } from "./guardians-view";
import { CANVAS_H as H, CANVAS_W as W } from "./types";

const night = { shadow: "#080c23", wall: "#131d3a", face: "#203051", rim: "#455881", deck: "#242a4a" };
const day = { shadow: "#101635", wall: "#1a2b4a", face: "#304369", rim: "#58759b", deck: "#333963" };
type Palette = typeof night;
const amber = "#f1b362", green = "#5ce6b0", red = "#fc685d";

// Small station lettering and the big illuminated numerals use the same grid.
const glyphs: Record<string, number[]> = {
  A: [2,5,7,5,5], B: [6,5,6,5,6], C: [3,4,4,4,3], D: [6,5,5,5,6],
  G: [3,4,5,5,3], I: [7,2,2,2,7], L: [4,4,4,4,7], M: [5,7,7,5,5],
  O: [2,5,5,5,2], S: [3,4,2,1,6], Y: [5,5,2,2,2],
  0: [7,5,5,5,7], 1: [2,6,2,2,7], 2: [7,1,7,4,7], 3: [7,1,7,1,7],
  4: [5,5,7,1,1], 5: [7,4,7,1,7], 6: [7,4,7,5,7], 7: [7,1,2,2,2],
  8: [7,5,7,5,7], 9: [7,5,7,1,7], ":": [0,2,0,2,0],
};

function stencil(c: Context, text: string, x: number, y: number, size: number, color: string) {
  const left = x - round((text.length * 4 - 1) * size / 2);
  [...text].forEach((ch, i) => glyphs[ch]?.forEach((row, j) => {
    for (let k = 0; k < 3; k++) if (row & (4 >> k))
      rect(c, color, left + (i * 4 + k) * size, y + j * size, size, size);
  }));
}

// The cable trays, slack wire loops and gantry repeat above all three chambers.
function overhead(h: number, p: Palette) {
  const c = layer(160, h);
  rect(c, p.shadow, 0, 0, 160, h);
  for (let y = h - 13; y > -40; y -= 38) {
    rect(c, p.wall, 0, y, 160, 34);
    for (const x of [0, 80]) rect(c, p.shadow, x, y, 4, 34);
    for (const y1 of [y + 6, y + 16]) {
      rect(c, p.face, 0, y1, 160, 8);
      rect(c, p.rim, 0, y1 + 1, 160);
      rect(c, p.shadow, 54, y1 - 1, 5, 10);
      rect(c, p.rim, 55, y1, 2, 8);
    }
  }
  for (let i = 0; i < 160; i++) {
    const sag = Math.sin(i * Math.PI / 160);
    rect(c, p.shadow, i, h - 78 + 36 * sag, 1, 5);
    rect(c, p.shadow, i, h - 78 + 28 * sag, 1, 2);
    rect(c, p.shadow, i, h - 31 + 19 * sag, 1, 3);
  }
  // A second gallery is visible only in the tall flight corridor on phones.
  if (h > 116) {
    rect(c, p.shadow, 0, h - 128, 160, 50);
    for (let x = 0; x < 160; x++) {
      const rise = Math.abs(x % 80 - 40);
      rect(c, p.face, x, h - 125 + rise, 1, 6);
      rect(c, p.face, x, h - 85 - rise, 1, 6);
    }
    rect(c, p.rim, 0, h - 128, 160, 2);
    rect(c, p.rim, 0, h - 80, 160, 2);
    rect(c, "#6389ae", 63, h - 86, 34, 3);
    glow(c, "#509fef57", 80, h - 84, 47);
  }
  return c.canvas;
}

function beam(c: Context, x: number, y: number, h: number, lamp: string, p: Palette) {
  for (let i = 0; i < 32; i++) {
    rect(c, p.shadow, x - 42 + i, y + i, 84 - i * 2);
    rect(c, p.face, x - 35 + i, y + i, 70 - i * 2);
  }
  rect(c, p.shadow, x - 11, y, 22, h);
  rect(c, p.face, x - 7, y, 14, h);
  rect(c, p.rim, x - 7, y, 1, h);
  for (let j = 3; j < h; j += 24) {
    rect(c, p.shadow, x - 6, y + j, 13);
    rect(c, p.rim, x - 3, y + j + 4, 2, 2);
    rect(c, p.rim, x + 2, y + j + 4, 2, 2);
  }
  rect(c, p.shadow, x - 19, y + 6, 38, 12);
  rect(c, lamp, x - 14, y + 10, 28, 4);
  glow(c, lamp + "8a", x, y + 12, 50);
}

function station(p: Palette) {
  const c = layer(220, 200);
  rect(c, p.shadow, 0, 0, 220, 200);
  for (let i = 0; i < 13; i++) {
    for (let j = -1; j < 5; j++) rect(c, p.wall, 44 * j + (i % 2) * 22, i * 16, 43, 15);
  }
  for (const y of [68, 78, 149, 154, 186]) {
    rect(c, p.face, 0, y, 220, 5);
    rect(c, p.rim, 0, y, 220);
  }
  rect(c, p.shadow, 42, 19, 136, 32);
  rect(c, p.rim, 44, 20, 132);
  rect(c, amber, 53, 30, 12, 9);
  rect(c, amber, 56, 27, 6, 3);
  rect(c, p.shadow, 57, 28, 4, 2);
  for (const x of [55, 62]) rect(c, p.shadow, x, 30, 1, 9);
  stencil(c, "BAG CLAIM", 108, 29, 2, amber);
  for (let i = -6; i <= 6; i++) rect(c, amber, 165 - Math.abs(i), 34 + i, 3);
  rect(c, amber, 151, 33, 14, 3);
  glow(c, "#ef904326", 110, 35, 86);
  return c.canvas;
}

function train(p: Palette) {
  const c = layer(207, 57);
  rect(c, p.shadow, 0, 38, 207, 10);
  for (const x of [18, 154]) {
    rect(c, p.shadow, x, 46, 30, 11);
    rect(c, p.rim, x + 4, 52, 22, 2);
  }
  for (let y = 0; y < 48; y++) {
    const inset = Math.max(0, 9 - y, y - 43);
    rect(c, y < 4 ? "#8391ae" : "#525f87", 2 + inset, y, 202 - inset * 2);
  }
  rect(c, "#1b2346", 2, 10, 202, 22);
  rect(c, "#3375a2", 2, 34, 202, 4);
  rect(c, "#dc8c53", 2, 38, 202, 2);
  for (const x of [10, 76, 105, 171]) {
    rect(c, "#367094", x, 13, 25, 15);
    rect(c, "#70b6c7", x, 13, 25, 2);
    for (let i = 0; i < 15; i++) rect(c, "#90bfd335", x + 16 - i, 13 + i, 6);
  }
  for (const x of [39, 134]) {
    rect(c, p.face, x, 7, 33, 41);
    for (const dx of [1, 17]) {
      rect(c, "#63709a", x + dx, 8, 15, 38);
      rect(c, "#223b65", x + dx + 2, 13, 11, 15);
      rect(c, "#4994ad", x + dx + 2, 13, 11, 2);
    }
    rect(c, amber, x + 12, 4, 9, 2);
  }
  return c.canvas;
}

function baggage(p: Palette) {
  const c = layer(200, 43);
  rect(c, p.shadow, 0, 22, 200, 21);
  rect(c, p.rim, 0, 22, 200, 3);
  rect(c, p.face, 0, 28, 200, 11);
  for (let i = 0; i < 200; i += 10) rect(c, p.shadow, i, 30, 8, 7);
  for (const [i, x] of [0, 20, 64, 112, 142].entries()) {
    const top = 4 + i % 3 * 4, w = 16 + i % 3 * 5;
    rect(c, p.rim, x + w / 2 - 4, top - 3, 8, 4);
    rect(c, p.shadow, x + w / 2 - 3, top - 2, 6, 2);
    rect(c, ["#8f655c", "#316e79", "#6a508e"][i % 3], x, top, w, 22 - top);
    for (const dx of [3, w - 6]) rect(c, "#191f3a99", x + dx, top, 3, 22 - top);
    rect(c, "#aeafbd", x + w - 9, top + 2, 4, 3);
  }
  return c.canvas;
}

// The insignia is painted onto the concrete. Keep its unblinking iris
// monochrome so the armed eyes in front of it read separately.
function pyramid(c: Context, x: number, y: number, color: string, p: Palette) {
  for (let i = 0; i < 46; i++) {
    const half = round(i * 0.74);
    rect(c, color, x - half - 1, y + i, 3);
    rect(c, color, x + half - 1, y + i, 3);
    if (i % 6 === 3) rect(c, color, x - half, y + i, half * 2);
  }
  rect(c, color, x - 34, y + 46, 69, 2);
  rect(c, p.shadow, x - 18, y + 18, 37, 17);
  for (let i = -16; i <= 16; i++) {
    const r = round(8 * Math.cos(i * Math.PI / 32));
    rect(c, color, x + i, y + 26 - r, 1, r * 2 + 1);
    if (Math.abs(i) <= 6) {
      const iris = round(Math.sqrt(36 - i * i));
      rect(c, p.shadow, x + i, y + 26 - iris, 1, iris * 2 + 1);
    }
  }
  rect(c, color, x - 2, y + 23, 3, 3);
  glow(c, color + "47", x, y + 26, 52);
}

function lab(p: Palette) {
  const c = layer(280, 200);
  const patient = pixelSprite([
    "...DD.....", "..DTTD....", "..DTLD....", "...DTTDDDD", "...DDTTMMM",
    "..DTMMLLMM", ".DTMLLMMTT", ".DMMTTDDDD", ".DMTDDDDSD", ".DTDDDDDDD",
    "..DTTTTTDD", "...DDTTTTT", ".....DDTTT", "......DDTT", ".....DTTTT",
    "....DTTMTD", "....DTDMTT", "...DTD.DMT", "...DTD.DTT", "..DTTDDDTM",
    "..DMD..DTM", "..D.D..DTT", ".......DTT", "......DTTD", "......DMTD",
    ".....DTTD.", ".....DTD..", "....DTTD..", "....DDD...",
  ].map(mirror), { D: "#0a283a", T: "#17605f", M: "#2b967c", L: "#68ce92", S: "#419c86" });
  rect(c, p.wall, 0, 0, 280, 200);
  for (let i = 0; i < 280; i += 14) {
    rect(c, p.shadow, i, 0, 5, 200);
    rect(c, p.face, i + 5, 0, 2, 200);
  }
  for (const y of [40, 48, 153, 168]) rect(c, p.shadow, 0, y, 280, 5);
  rect(c, p.shadow, 90, 57, 100, 77);
  pyramid(c, 140, 71, "#339d91", p);
  for (const x of [56, 224]) {
    glow(c, "#19f19b44", x, 92, 92);
    for (let i = -20; i <= 20; i += 10) {
      rect(c, p.shadow, x + i, 0, 7, 200);
      rect(c, "#397075", x + i, 0, 2, 200);
    }
    rect(c, p.shadow, x - 34, 29, 68, 134);
    for (let i = -31; i < 32; i++) {
      const edge = Math.abs(i);
      rect(c, edge < 23 ? "#125255" : edge > 29 ? "#51ccae" : "#248b7e", x + i, 46, 1, 101);
    }
    glow(c, "#29ff99a8", x, 99, 58);
    c.imageSmoothingEnabled = false;
    c.drawImage(patient, x - 20, x === 56 ? 63 : 72, 40, 58);
    for (let i = 0; i < 61; i++) rect(c, "#a6ffcb22", x + 30 - i, 54 + i, 1, 12);
    rect(c, "#a9ffe59c", x - 27, 48, 2, 92);
    for (const y of [30, 145]) {
      rect(c, p.shadow, x - 37, y, 75, 17);
      rect(c, p.rim, x - 34, y + 2, 69, 10);
      rect(c, p.face, x - 32, y + 3, 65, 10);
      rect(c, green, x - 20, y + 7, 41, 2);
      glow(c, "#41fab575", x, y + 8, 42);
    }
  }
  return c.canvas;
}

// Interlocking bunker doors followed by the countdown panel on the far wall.
function vault(p: Palette, clock: boolean) {
  const c = layer(228, 200);
  for (let i = 0; i < 200; i++) {
    const inset = Math.max(0, 32 - i, i - 168);
    rect(c, p.shadow, inset, i, 228 - inset * 2);
    rect(c, p.rim, inset + 4, i, 220 - inset * 2);
    rect(c, p.face, inset + 9, i, 210 - inset * 2);
    rect(c, p.wall, inset + 18, i, 192 - inset * 2);
    if ((i % 18) < 8) {
      rect(c, "#c48154", inset + 4, i, 5);
      rect(c, "#c48154", 219 - inset, i, 5);
    }
    const split = 114 + Math.min(9, Math.abs(22 - i % 44)) - 6;
    rect(c, p.shadow, split, i, 4);
    rect(c, p.face, split + 4, i, 2);
  }
  for (const y of [11, 17, 173, 179]) {
    rect(c, p.shadow, 43, y, 142, 4);
    rect(c, p.face, 43, y + 4, 142);
  }
  for (const y of [32, 87, 142]) for (const x of [13, 189]) {
    rect(c, p.shadow, x, y, 26, 19);
    rect(c, p.rim, x + 1, y + 2, 24, 4);
    rect(c, p.face, x + 1, y + 6, 24, 11);
    rect(c, red, x + 8, y + 9, 10, 2);
    glow(c, "#ff514ab0", x + 13, y + 10, 24);
  }
  if (clock) {
    rect(c, p.shadow, 41, 59, 146, 79);
    rect(c, p.rim, 41, 58, 146);
    stencil(c, "DOOMSDAY", 114, 71, 2, red);
    glow(c, "#ef253741", 114, 106, 98);
    for (const y of [44, 148]) for (let x = 49; x < 175; x += 9)
      rect(c, "#833f51", x, y, 5, 4);
  } else {
    rect(c, p.shadow, 76, 28, 76, 64);
    pyramid(c, 114, 36, "#bc655f", p);
    stencil(c, "2094", 114, 106, 8, "#a599a6");
    for (let i = 108; i < 146; i += 8) rect(c, p.wall + "79", 54, i, 120);
  }
  return c.canvas;
}

function road(h: number, p: Palette) {
  const c = layer(216, h);
  rect(c, p.shadow, 0, 0, 216, h);
  rect(c, p.rim, 0, 3, 216, 4);
  rect(c, p.deck, 0, 12, 216, h - 21);
  for (let i = 0; i < h - 21; i++) rect(c, p.shadow, 30 - i * 0.4, 12 + i, 2);
  for (let i = 0; i < 216; i += 12) {
    for (let j = 0; j < 5; j++) rect(c, "#ac7748", i + j, h - 14 + j, 6);
  }
  rect(c, "#8d88a4", 51, 32, 72, 3);
  return c.canvas;
}

function panorama(w: number, h: number, y: number, p: Palette) {
  return {
    w, h, y, p, frame: layer(w, h), ceiling: overhead(y - 222, p),
    station: station(p), train: train(p), baggage: baggage(p), lab: lab(p),
    door: vault(p, false), clock: vault(p, true), road: road(h - y + 22, p),
  };
}
let cached: ReturnType<typeof panorama> | undefined;

export function drawAirportBunker(screen: Context, age: number, scroll: number, ground: number) {
  const scale = Math.min(4, H / 360, W / 240);
  const w = Math.ceil(W / scale), h = Math.ceil(H / scale), y = round(ground / scale);
  const p = document.documentElement.dataset.theme === "light" ? day : night;
  if (!cached || cached.w !== w || cached.h !== h || cached.y !== y || cached.p !== p)
    cached = panorama(w, h, y, p);
  const { frame: c, ceiling, station, train, baggage, lab, door, clock, road } = cached;
  const still = reducedMotion.matches, d = still ? 0 : scroll / scale;
  const floor = y - 22, top = floor - 200;
  function tile(sheet: HTMLCanvasElement, x: number, at: number) {
    for (let i = round(x % sheet.width) - sheet.width; i < w; i += sheet.width)
      if (i + sheet.width > 0) c.drawImage(sheet, i, at);
  }

  // Keep whole pairs of tubes between the steel pillars, regardless of aspect.
  // Each threshold passes mid-screen at the same tick on a phone and desktop.
  const length = Math.max(1, round(w / 215)) * lab.width;
  const room = Math.max(264, round(w * 0.73));
  const tick = still ? age < 680 ? 300 : age < 1340 ? 1010 : age < 1700 ? 1520 : 1880 : age;
  // Ease the wall to a stop with the clock in view through the escape.
  const travel = Math.max(0, tick - 1340) / 360;
  const offset = travel < 1 ? travel : 1.5 - Math.max(0, 2 - travel) ** 2 / 2;
  const end = round(w / 2 + (tick < 1340 ? (1340 - tick) * length / 660 : -room * offset));
  const start = end - length;
  tile(ceiling, -d * 0.52, 0);
  rect(c, p.wall, 0, top, w, 200);
  if (start > 0) {
    c.save();
    c.beginPath();
    c.rect(0, top, start, 200);
    c.clip();
    tile(station, start, top);
    tile(train, -d * 1.4, top + 92);
    tile(baggage, d * 0.25, floor - 43);
    for (let x = start - station.width; x > -42; x -= station.width) beam(c, x, top, 200, amber, p);
    c.restore();
  }
  for (let x = start; x < Math.min(end, w); x += lab.width) {
    if (x + lab.width <= 0) continue;
    c.drawImage(lab, x, top);
    for (const tube of [56, 224]) for (let i = 0; i < 15; i++) {
      const rise = (i * 41 + tube + (still ? 0 : age / 5)) % 94;
      rect(c, "#70ddae98", x + tube - 20 + (i * 27 + tube) % 42, top + 142 - rise, 2, 2);
    }
    beam(c, x, top, 200, green, p);
  }
  if (end < w) {
    for (let x = end; x < w; x += 30) {
      rect(c, p.face, x, top, 6, 200);
      rect(c, p.shadow, x + 6, top, 2, 200);
    }
    for (const at of [26, 31, 167, 172]) rect(c, p.shadow, end, top + at, w - end, 3);
    for (let i = 0; i < 2; i++) {
      const x = end + room * i, mid = x + round(room / 2);
      glow(c, "#e9354044", mid, top + 80, 174);
      c.drawImage(i ? clock : door, mid - 114, top);
      if (i) {
        const seconds = Math.max(0, Math.floor((2100 - age) / 60));
        stencil(c, "00:" + String(seconds).padStart(2, "0"), mid, top + 96, 6, red);
      }
      beam(c, x, top, 200, red, p);
    }
    beam(c, end + room * 2, top, 200, red, p);
  }
  tile(road, -d, floor);
  for (let x = 54 - round(d % 108); x < w + 12; x += 108) {
    const lamp = x < start ? amber : x < end ? green : red;
    rect(c, lamp, x - 5, floor + 3, 10, 3);
    glow(c, lamp + "99", x, floor + 4, 13);
  }
  if (age > 1450) {
    c.globalAlpha = Math.min(1, (age - 1450) / 480) * (still ? 0.20 : 0.20 + 0.04 * Math.sin(age / 17));
    rect(c, "#db1932", 0, 0, w, h);
    c.globalAlpha = 1;
  }
  screen.save();
  screen.imageSmoothingEnabled = false;
  screen.drawImage(c.canvas, 0, 0, w * scale, h * scale);
  screen.restore();
}
