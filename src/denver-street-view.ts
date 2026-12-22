import { glow, rect, round, layer, type Context } from "./denver-sky-view";
import { fxRandom } from "./rng";

export const blockWidth = 480;
export const ground = 163;
const ink = "#100e25", night = "#241831", frost = "#96b4d6", ice = "#51608c";
const warm = "#ffb367";

function snow(c: Context, x: number, y: number, width: number) {
  rect(c, ice, x, y, width, 2);
  rect(c, frost, x + 1, y, width - 3);
  for (let i = 3; i < width - 8; i += round(6 + fxRandom() * 7)) {
    rect(c, frost, x + i, y - 1, 3 + round(fxRandom() * 4));
    rect(c, ice, x + i + 3, y + 1, 1, round(fxRandom() * 4));
  }
}

function windows(c: Context, x: number, y: number, n: number, gap = 13) {
  for (let i = 0; i < n; i++, x += gap) {
    rect(c, ink, x, y, 9, 13);
    rect(c, ink, x + 1, y - 1, 7);
    const light = fxRandom() > 0.55;
    rect(c, light ? "#ce6b4c" : "#404569", x + 1, y + 1, 7, 11);
    rect(c, light ? warm : "#283252", x + 1, y + 5, 7, 7);
    rect(c, ink, x + 4, y, 1, 13);
    rect(c, ink, x + 1, y + 4, 7);
    rect(c, "#94516a", x - 1, y + 13, 11);
    rect(c, ice, x - 1, y - 2, 10);
  }
}

function warehouse(c: Context, x: number, width: number, floors: number, index: number) {
  const palette = ["#522a43", "#363050", "#6f3845", "#28385b"];
  const top = ground - 32 - floors * 18;
  const trim = ["#ab6363", "#8c5881", "#c37056", "#4b7f9b"][index % 4];
  const wall = palette[index % 4];
  rect(c, ink, x, top, width, ground - top);
  rect(c, wall, x + 1, top + 2, width - 5, ground - top - 2);
  for (let i = 0; i < 65; i++) {
    rect(c, night, x + 1 + fxRandom() * (width - 11), top + 7 + 3 * round(fxRandom() * floors * 6), 5);
  }
  rect(c, ink, x + 12, top - 9, 9, 10);
  rect(c, trim, x + 13, top - 8, 4, 8);
  snow(c, x + 10, top - 10, 12);
  for (let i = x; i < x + width; i += 5) rect(c, trim, i, top + 2, 2, 4);
  rect(c, trim, x, top + 1, width - 3, 3);
  snow(c, x, top, width);
  for (let row = 0; row < floors; row++) {
    windows(c, x + 7, top + 9 + row * 18, Math.floor((width - 10) / 13));
  }
  rect(c, ink, x + 4, ground - 19, width - 11, 19);
  for (let i = x + 6; i < x + width - 14; i += 8) {
    rect(c, "#b74c4e", i, ground - 18, 7, 14);
    rect(c, warm, i, ground - 13, 7, 8);
    rect(c, ink, i, ground - 4, 7, -round(fxRandom() * 6));
  }
  for (let i = x + 2; i < x + width - 5; i += 4) {
    const shade = index % 2 ? "#1b635f" : "#a03c59";
    rect(c, (i - x) % 8 === 2 ? "#e49a84" : shade, i, ground - 24, 4, 6);
  }
  snow(c, x + 1, ground - 25, width - 4);
}

const bulbs = ["#ff475b", "#51eca0", "#ffd888", "#4fa7ff", "#fff4bc"];
type Light = { x: number; y: number; color: string };

function bulb(c: Context, lights: Light[], x: number, y: number, i: number) {
  const color = bulbs[i % bulbs.length];
  rect(c, color, x, y, 2, 2);
  glow(c, color + "7a", x + 1, y + 1, 6);
  if (i % 3 === 1) lights.push({ x, y, color });
}

function garland(c: Context, lights: Light[], x: number, y: number, width: number, sag: number) {
  for (let j = 0; j < width; j++) {
    const t = j / width;
    const top = y + round(4 * sag * t * (1 - t));
    rect(c, ink, x + j, top);
    if (j % 5 === 0) bulb(c, lights, x + j, top + 1, j / 5);
  }
}

function fir(c: Context, lights: Light[], x: number, base: number, height: number) {
  rect(c, ink, x - 2, base - 10, 5, 10);
  for (let y = 0; y < height - 5; y++) {
    const radius = Math.floor(1 + y * 0.23 + y % 9 * 0.68);
    const row = base - height + y;
    rect(c, "#092433", x - radius, row, radius * 2 + 1);
    rect(c, "#176057", x - radius, row, radius + round(fxRandom() * 3));
    if (y % 9 < 2) rect(c, "#78b8b5", x - radius, row, radius + 1);
  }
  for (let y = 5; y < height - 6; y += 7) {
    const radius = Math.floor(y * 0.23 + y % 9 * 0.55);
    for (let j = -radius; j <= radius; j += 6) {
      bulb(c, lights, x + j, base - height + y + round((j + radius) * 0.09), y + j + height);
    }
  }
  const top = base - height;
  glow(c, "#ffbd54b0", x, top, 10);
  rect(c, "#ffdd72", x - 3, top - 1, 7, 2);
  rect(c, "#fff6bc", x, top - 4, 1, 8);
}

export function twinkle(c: Context, lights: Light[], tick: number) {
  for (const { x, y, color } of lights) {
    if ((Math.floor(tick / 22) + x + y) % 5 !== 0) continue;
    rect(c, color, x - 1, y, 4, 1);
    rect(c, "#fff8cb", x + 1, y - 1, 1, 4);
  }
}

export function makeBlock(index: number) {
  const c = layer(blockWidth, 186);
  const lights: Light[] = [];
  const chimneys: { x: number; y: number }[] = [];
  for (let j = 0; j < 6; j++) {
    if ((index <= 1 || index === 5) && j > 0 && j < 5) continue;
    const floors = 1 + ((j + index * 2) % 3);
    warehouse(c, j * 80, 80, floors, j + index);
    if (index !== 3 || j !== 3) chimneys.push({ x: j * 80 + 16, y: ground - 42 - floors * 18 });
    if (index === 2) {
      rect(c, ink, j * 80, 55, 2, 75);
      rect(c, frost, j * 80, 55, 2, 2);
      garland(c, lights, j * 80, 58, 80, 15);
    }
    garland(c, lights, j * 80, ground - 29 - floors * 18, 79, 6);
  }
  if (index === 2) rect(c, ink, blockWidth - 2, 55, 2, 75);
  if (index === 0) coors(c, lights);
  if (index === 5) union(c, lights);
  if (index === 3) {
    for (let i = lights.length - 1; i >= 0; i--) {
      if (lights[i].x >= 210 && lights[i].x < 270) lights.splice(i, 1);
    }
    tower(c, lights);
  }
  if (index === 1) civicCenter(c, lights);
  rect(c, ice, 0, ground, blockWidth, 5);
  rect(c, frost, 0, ground, blockWidth);
  rect(c, ink, 0, ground + 5, blockWidth, 18);
  for (let x = 0; x < blockWidth; x += 24) {
    rect(c, "#423151", x, ground + 13, 12);
    rect(c, ice, x, ground + 21 - fxRandom() * 2, 24, 4);
  }
  for (let j = 0; j < 3; j++) {
    if ((index <= 1 || index === 3 || index === 5) && j === 1) continue;
    fir(c, lights, 25 + j * 160, ground + 2, 30 + j * 6);
    fir(c, lights, 76 + j * 160, ground + 2, 34 - j * 3);
  }
  return { canvas: c.canvas, lights, chimneys };
}

export function steam(c: Context, block: ReturnType<typeof makeBlock>, tick: number) {
  const opacity = c.globalAlpha;
  for (const { x, y } of block.chimneys) {
    for (let i = 0; i < 6; i++) {
      const age = (tick + i * 18 + x) % 108 / 108;
      const radius = 2 + round(age * 5);
      const drift = age * (18 + 9 * Math.sin(tick * 0.04 + x + i));
      c.globalAlpha = opacity * (1 - age) * 0.22;
      rect(c, "#dbcdf4", x - drift - radius, y - 4 - age * 28, radius * 2, radius + 1);
    }
  }
  c.globalAlpha = opacity;
}

// Pixel sign lettering at architectural scale, independent of font loading.
const letters: Record<string, string> = {
  A: "25755", C: "34443", D: "65556", E: "74647", F: "74644", I: "72227", L: "44447",
  B: "65656", Y: "55222", N: "57775", O: "25552", R: "65655", S: "34216", T: "72222", U: "55552", V: "55552",
};
function sign(c: Context, text: string, x: number, y: number, shade: string, scale = 1) {
  const left = x - (text.length * 2 - 1) * scale;
  for (let i = 0; i < text.length; i++) {
    const glyph = letters[text[i]];
    if (!glyph) continue;
    for (let j = 0; j < 5; j++) {
      for (let k = 0; k < 3; k++) {
        if (Number(glyph[j]) & (4 >> k)) rect(c, shade, left + (4 * i + k) * scale, y + j * scale, scale, scale);
      }
    }
  }
}

function arch(c: Context, x: number, y: number, r: number, h: number) {
  for (let i = -r; i <= r; i++) {
    const dy = round(Math.sqrt(r * r - i * i));
    rect(c, ink, x + i, y - dy, 1, h + dy);
    if (Math.abs(i) < r - 1) rect(c, warm, x + i, y + 2 - dy, 1, h + dy - 4);
  }
  for (let i = -1; i <= 1; i++) rect(c, night, x + i * 4, y - r + 2, 1, h + r - 2);
  rect(c, night, x - r, y, r * 2);
  rect(c, night, x - r, y + 10, r * 2);
  glow(c, "#ff9d5e55", x, y + 6, r * 2);
}

function union(c: Context, lights: Light[]) {
  const stone = "#987481", trim = "#d59880";
  for (const x of [80, 291]) {
    rect(c, stone, x, 103, 109, 60);
    snow(c, x, 101, 109);
    for (let i = 0; i < 3; i++) windows(c, x + 4, 110 + i * 18, 8);
    garland(c, lights, x, 104, 109, 7);
  }
  rect(c, ink, 176, 75, 129, 88);
  rect(c, stone, 178, 78, 125, 85);
  for (let i = 0; i < 17; i++) {
    rect(c, "#50324c", 180, 79 + i * 5, 122);
    rect(c, trim, 177 + i * 7, 80, 4, 6);
  }
  for (const x of [201, 240, 279]) {
    arch(c, x, 111, 14, 25);
    rect(c, ink, x - 12, 141, 25, 22);
    for (let k = -1; k <= 1; k++) rect(c, warm, x + k * 7 - 2, 144, 5, 16);
    for (const dx of [-18, 17]) rect(c, trim, x + dx, 91, 3, 72);
  }
  rect(c, trim, 174, 136, 133, 3);
  snow(c, 173, 135, 135);
  rect(c, ink, 178, 88, 125, 3);
  garland(c, lights, 175, 76, 130, 10);
  snow(c, 173, 74, 135);
  for (let x = 189; x <= 291; x += 17) rect(c, ink, x, 49, 2, 25);
  rect(c, ink, 181, 48, 118, 15);
  rect(c, night, 198, 64, 84, 9);
  sign(c, "UNION STATION", 240, 50, "#ff495e", 2);
  sign(c, "TRAVEL BY TRAIN", 240, 66, "#ffceb0");
  for (let x = 194; x < 300; x += 22) glow(c, "#ff344031", x, 56, 22);
  fir(c, lights, 314, 163, 99);
}

function coors(c: Context, lights: Light[]) {
  // Banks of floodlights over terraced blue seats.
  for (let x = 110; x < 400; x += 86) {
    rect(c, ink, x - 4, 66, 8, 54);
    for (let dy = 0; dy < 42; dy += 6) rect(c, "#655576", x - 2, 74 + dy, 4, 3);
    rect(c, ink, x - 18, 57, 36, 15);
    for (let i = -15; i <= 15; i += 4) {
      for (let j = 0; j < 3; j++) rect(c, "#a9d3fa", x + i, 59 + 4 * j, 3, 3);
    }
    glow(c, "#84c8ff70", x, 68, 34);
  }
  for (let row = 0; row < 10; row++) {
    const y = 90 + row * 3;
    rect(c, "#27305b", 80, y, 320, 3);
    for (let x = 80; x < 400; x += 5) {
      rect(c, fxRandom() < 0.45 ? frost : ice, x, y, 4);
    }
  }
  for (const x of [80, 304]) {
    rect(c, "#763744", x, 111, 96, 52);
    snow(c, x, 110, 96);
    windows(c, x + 4, 119, 7);
    windows(c, x + 4, 138, 7);
    garland(c, lights, x, 114, 96, 6);
  }
  // Ballpark clock over the red brick home plate entrance.
  rect(c, ink, 175, 89, 130, 74);
  rect(c, "#974550", 178, 92, 124, 71);
  for (let x = 188; x < 305; x += 26) {
    arch(c, x, 130, 11, 33);
    rect(c, "#162845", x - 9, 132, 19, 31);
    for (let i = -8; i <= 8; i += 4) rect(c, ice, x + i, 132, 1, 31);
  }
  rect(c, ink, 184, 98, 112, 15);
  sign(c, "COORS FIELD", 240, 100, "#c1f9ee", 2);
  snow(c, 175, 88, 130);
  rect(c, "#90404c", 222, 65, 36, 27);
  rect(c, ink, 220, 62, 40, 4);
  snow(c, 219, 61, 42);
  clock(c, 240, 78, 10, 55);
  garland(c, lights, 173, 90, 134, 4);
}

function clock(c: Context, x: number, y: number, radius: number, minute: number) {
  for (let j = -radius; j <= radius; j++) {
    const r = round(Math.sqrt(radius ** 2 - j ** 2));
    rect(c, ink, x - r - 2, y + j - 1, r * 2 + 5, 3);
  }
  for (let j = -radius; j <= radius; j++) {
    const r = round(Math.sqrt(radius ** 2 - j ** 2));
    rect(c, "#ffce83", x - r, y + j, r * 2 + 1);
  }
  for (let i = 0; i < 12; i++) {
    rect(c, night, x + (radius - 1) * Math.sin(i * Math.PI / 6), y + (radius - 1) * Math.cos(i * Math.PI / 6));
  }
  const angle = minute * Math.PI / 30;
  for (let i = 0; i < radius - 1; i++) rect(c, ink, x + i * Math.sin(angle), y - i * Math.cos(angle), 2);
  rect(c, ink, x - 1, y - round(radius * 0.55), 2, round(radius * 0.55) + 1);
}

// The Daniels & Fisher tower with open belfry, arched setbacks and
// pyramidal copper roof. The hands move only while passing 16th Street.
function tower(c: Context, lights: Light[]) {
  const copper = "#469191";
  rect(c, ink, 210, 51, 60, 112);
  rect(c, "#af655d", 212, 52, 56, 111);
  rect(c, "#703553", 254, 52, 14, 111);
  for (let x = 216; x <= 256; x += 10) {
    rect(c, "#e6936e", x - 3, 94, 2, 69);
    for (let y = 97; y < 158; y += 14) {
      rect(c, night, x, y, 6, 12);
      rect(c, "#df7b50", x + 1, y + 3, 4, 8);
    }
  }
  for (let i = 0; i < 5; i++) rect(c, "#54304b", 212, 61 + i * 6, 55);
  for (const y of [53, 88]) {
    rect(c, ink, 207, y, 66, 4);
    snow(c, 206, y, 68);
    garland(c, lights, 208, y + 2, 65, 3);
  }
  rect(c, ink, 218, 34, 44, 19);
  for (let x = 219; x < 259; x += 10) {
    rect(c, "#e18a6b", x, 34, 4, 19);
    rect(c, warm, x + 4, 40, 5, 13);
  }
  rect(c, "#b97054", 214, 31, 52, 5);
  snow(c, 213, 30, 54);
  for (let i = 0; i < 23; i++) {
    rect(c, copper, 240 - i, 8 + i, i * 2 + 1);
    rect(c, "#265571", 240 + round(i * 0.27), 8 + i, round(i * 0.73));
    rect(c, frost, 240 - i, 8 + i, 2);
  }
  rect(c, warm, 240, 2, 1, 7);
  glow(c, "#ffc86cd6", 240, 5, 10);
}

const faces = new Map<number, HTMLCanvasElement>();
export function drawClock(c: Context, tick: number) {
  const progress = Math.max(0, Math.min(1, (tick - 2780) / 660));
  const minute = 45 + round(progress * 15);
  let face = faces.get(minute);
  if (!face) {
    const ctx = layer(32, 32);
    clock(ctx, 16, 16, 13, minute);
    face = ctx.canvas;
    faces.set(minute, face);
  }
  c.drawImage(face, 223, 57);
}

function dome(c: Context, x: number, y: number, radius: number, gold: boolean) {
  const lit = gold ? "#ffe79e" : "#b2c8db", side = gold ? "#cb7544" : "#6572a2";
  rect(c, lit, x - 1, y - radius - 18, 2, 18);
  rect(c, side, x - 4, y - radius - 10, 9, 11);
  rect(c, lit, x - 3, y - radius - 9, 5, 8);
  for (let k = 0; k <= radius; k++) {
    const half = round(Math.sqrt(radius ** 2 - k ** 2));
    rect(c, side, x - half, y - k, half * 2 + 1);
    rect(c, gold ? "#edac47" : "#8ca5c7", x - half, y - k, half);
    for (const facet of [-0.84, -0.53, -0.16, 0.31, 0.74]) rect(c, lit, x + facet * half, y - k, 2);
  }
  rect(c, lit, x - radius - 2, y + 1, radius * 2 + 5, 2);
  glow(c, gold ? "#ffa34350" : "#a6cdff50", x, y, radius * 2);
}

function civicCenter(c: Context, lights: Light[]) {
  // Colorado State Capitol behind the east side of the plaza.
  rect(c, "#60537b", 278, 89, 101, 74);
  rect(c, "#453967", 296, 61, 65, 30);
  for (let i = 299; i <= 360; i += 6) {
    rect(c, "#b79089", i, 65, 3, 26);
    rect(c, "#ffb879", i + 3, 68, 2, 14);
  }
  snow(c, 273, 89, 110);
  dome(c, 328, 61, 29, true);
  // Rows of holiday-lit limestone columns radiate from City Hall.
  for (let i = 0; i < 31; i++) {
    const x = 85 + i * 10;
    const shade = ["#d74669", "#23b79f", "#7762ce", "#dc6f60"][Math.floor(i / 4) % 4];
    const y = 109 - round(10 * Math.cos(i / 15 * Math.PI));
    rect(c, "#47334e", x, y, 11, ground - y);
    rect(c, shade, x, y + 6, 4, ground - y - 7);
    rect(c, "#ffedcc", x, y + 6, 1, ground - y - 7);
    rect(c, warm, x + 5, y + 8, 4, 12);
    rect(c, warm, x + 5, y + 25, 4, 10);
    snow(c, x, y, 11);
    bulb(c, lights, x + 4, y + 3, i);
  }
  rect(c, "#d37c61", 215, 76, 50, 42);
  rect(c, night, 220, 78, 40, 22);
  for (let i = 0; i < 5; i++) {
    rect(c, "#f3b787", 220 + i * 9, 79, 4, 22);
    rect(c, "#fd625e", 224 + i * 9, 80, 3, 18);
  }
  dome(c, 240, 75, 21, false);
  rect(c, ink, 185, 115, 110, 48);
  for (let j = 0; j <= 18; j++) {
    rect(c, "#ce6469", 240 - j * 3, 98 + j, j * 6 + 1);
    rect(c, frost, 240 - j * 3, 98 + j, 4);
    rect(c, frost, 237 + j * 3, 98 + j, 4);
  }
  snow(c, 181, 117, 118);
  for (let j = 0; j < 9; j++) {
    const x = 189 + j * 12;
    rect(c, "#c7a38e", x, 121, 6, 33);
    rect(c, j % 2 ? "#ff566b" : "#00d6ae", x, 121, 3, 33);
    rect(c, "#f3cb99", x - 2, 120, 10, 3);
    if (j < 8) rect(c, warm, x + 7, 135, 4, 18);
  }
  for (let i = 0; i < 5; i++) rect(c, ice, 187 - i * 2, 154 + 2 * i, 107 + 4 * i);
  fir(c, lights, 163, 163, 63);
  fir(c, lights, 342, 163, 52);
}
