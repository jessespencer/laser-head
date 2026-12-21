import { reducedMotion } from "./flatirons-view";
import { REFINERY_BOSS_TICK } from "./refinery";
import { fxRandom } from "./rng";

type Context = CanvasRenderingContext2D;

// Two seamless strips, drawn once on the same coarse grid as the mountains.
// Keep the skyline subdued so the hot fuel cells and attack warnings read.
const width = 1280;
const height = 160;
const pavement = 140;
const night = {
  ink: "#100e29",
  rooftops: "#221939",
  roofs: "#605078",
  brick: ["#512942", "#433059", "#452444", "#203557", "#583044"],
  trim: ["#9e5360", "#80577e", "#814766", "#45718b", "#986358"],
  glass: ["#fbab67", "#cd7154", "#8392b4", "#44345b"],
  distant: "#202044",
  soft: "#905675",
  awning: ["#b84a56", "#375381", "#77437a", "#2a746e", "#aa6552"],
  canvas: ["#e79871", "#6482a7", "#b3678d", "#4ba28d", "#ebb575"],
};
const moonlight = {
  ...night,
  brick: ["#673451", "#553b70", "#512e55", "#314872", "#69394a"],
  trim: ["#c16c72", "#a26b8e", "#ab587a", "#5489a0", "#c27a67"],
  distant: "#24284f",
  soft: "#af6380",
};
type Palette = typeof night;

function strip() {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext("2d")!;
}

function block(c: Context, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

function skyline(p: Palette) {
  const c = strip();
  for (let x = 0; x < width; x += 40) {
    const y = 44 + Math.floor(fxRandom() * 31);
    block(c, p.distant, x, y, 41, height - y);
    block(c, p.distant, x + 8, y - 4, 16, 4);
    block(c, p.roofs, x, y, 39, 1);
    for (let i = x + 3; i < x + 38; i += 6) {
      for (let j = y + 4; j < 110; j += 7) {
        block(c, fxRandom() < 0.18 ? p.soft : p.rooftops, i, j, 3, 3);
      }
    }
  }
  return c.canvas;
}

function shop(c: Context, p: Palette, x: number, w: number, floors: number, style: number) {
  const trim = p.trim[style];
  const top = pavement - 35 - floors * 19;
  block(c, p.ink, x, top - 1, w, pavement - top + 1);
  block(c, p.brick[style], x + 1, top, w - 5, pavement - top);
  // Staggered brickwork, decorative cornice and a small chimney.
  for (let i = 0; i < 80; i++) {
    const course = Math.floor(fxRandom() * ((pavement - top) / 3 - 1));
    const left = x + 2 + Math.floor(fxRandom() * (w / 8 - 2)) * 8 + (course % 2) * 4;
    block(c, p.rooftops, left, top + course * 3, 5, 1);
  }
  const chimney = x + (style % 2 ? 8 : w - 18);
  block(c, p.ink, chimney, top - 7, 7, 7);
  block(c, p.brick[style], chimney, top - 7, 4, 7);
  block(c, trim, chimney - 1, top - 8, 9, 1);
  block(c, p.rooftops, x + 1, top + 3, w - 5, 4);
  for (let i = x + 3; i < x + w - 3; i += 4) block(c, trim, i, top + 2, 2, 2);
  block(c, trim, x, top, w - 3, 2);
  block(c, trim, x + 2, top + 4, w - 6, 1);
  // Recessed windows with lintels, mullions and occasional light upstairs.
  for (let row = 0; row < floors; row++) {
    const y = top + row * 19 + 9;
    for (let i = x + 6; i < x + w - 10; i += 13) {
      const glass = fxRandom() < 0.5 ? p.glass[Math.floor(fxRandom() * 3)] : p.glass[3];
      block(c, p.ink, i, y, 8, 12);
      if (style % 2) {
        block(c, p.ink, i + 1, y - 1, 6, 1);
        block(c, trim, i + 1, y - 2, 6, 1);
        block(c, trim, i + 2, y - 3, 4, 1);
      } else block(c, trim, i, y - 1, 8, 1);
      block(c, glass, i + 1, y + 2, 6, 9);
      block(c, p.ink, i + 1, y + 5, 6, 1);
      block(c, p.ink, i + 4, y + 2, 1, 9);
      block(c, trim, i - 1, y + 12, 10, 1);
    }
  }
  block(c, trim, x, pavement - 27, w - 3, 1);
  block(c, p.ink, x + 3, pavement - 25, w - 10, 25);
  for (let i = x + 5; i < x + w - 13; i += 8) {
    block(c, p.glass[style % 3], i, pavement - 22, 7, 16);
    block(c, p.ink, i, pavement - 17, 7, 1);
    block(c, p.brick[style], i, pavement - 6, 7, -Math.floor(fxRandom() * 7));
    block(c, p.glass[1], i, pavement + 1, 7, 1);
  }
  const door = x + Math.floor(w / 2) - 7;
  block(c, p.ink, door, pavement - 19, 12, 19);
  block(c, p.glass[1], door + 1, pavement - 17, 9, 14);
  block(c, p.ink, door + 5, pavement - 17, 1, 14);
  if (style === 3) return;
  // Striped canvas shades above the glass storefronts.
  for (let j = 0; j < 6; j++) {
    const start = x + 2 - Math.floor(j / 2);
    const end = x + w - 6 + Math.floor(j / 2);
    for (let left = start; left < end; left += 4) {
      const base = (left - start) % 8 === 0;
      block(
        c,
        base ? p.awning[style] : p.canvas[style],
        left,
        pavement - 26 + j,
        Math.min(4, end - left),
        j === 5 && base ? 3 : 1,
      );
    }
  }
}

// Pearl Street's courthouse tower and a vertical theater marquee. The letters
// sit on the same grid as the brickwork, independent of font load timing.
function courthouse(c: Context, p: Palette, x: number) {
  block(c, p.ink, x - 34, 60, 68, 80);
  for (let tier = 0; tier < 4; tier++) {
    const half = 31 - tier * 7;
    const y = 60 - tier * 10;
    block(c, p.trim[4], x - half, y, half * 2, 11);
    block(c, p.brick[4], x + half - 4, y, 4, 11);
    block(c, p.glass[1], x - half, y, half * 2, 1);
    block(c, p.rooftops, x - half, y + 2, half * 2, 2);
  }
  block(c, p.ink, x - 30, 71, 60, 69);
  for (let i = -27; i <= 27; i += 9) {
    block(c, p.trim[4], x + i - 2, 71, 4, 69);
    block(c, p.brick[4], x + i, 71, 2, 69);
    if (i < 27) {
      for (let y = 74; y < 138; y += 13) block(c, p.glass[1], x + i + 3, y, 3, 9);
    }
  }
  block(c, p.ink, x - 1, 18, 2, 12);
  for (let i = -6; i <= 6; i++) {
    const r = Math.round(Math.sqrt(40 - i * i));
    block(c, p.ink, x - r - 1, 51 + i, 2 * r + 3, 1);
    block(c, p.glass[0], x - r, 51 + i, 2 * r + 1, 1);
  }
  block(c, p.ink, x, 47, 1, 5);
  block(c, p.ink, x, 51, 4, 1);
}

function theater(c: Context, p: Palette, x: number) {
  const letters = ["65756", "25552", "55557", "44447", "65556", "74647", "65655"];
  const neon = "#ff9c8e";
  block(c, p.ink, x - 8, 32, 16, 87);
  block(c, p.awning[0], x - 6, 36, 12, 81);
  for (const dx of [-6, 5]) block(c, neon, x + dx, 36, 1, 81);
  for (let i = 0; i < letters.length; i++) {
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 3; col++) {
        if (Number(letters[i][row]) & (4 >> col)) {
          block(c, neon, x - 3 + col * 2, 37 + i * 11 + row * 2, 2, 2);
        }
      }
    }
  }
  block(c, p.ink, x - 31, 114, 62, 11);
  block(c, p.glass[0], x - 29, 117, 58, 5);
  for (let i = -27; i <= 27; i += 3) {
    block(c, neon, x + i, 115, 1, 1);
    block(c, p.brick[4], x + i, 119, 2, 1);
  }
}

function promenade(c: Context, p: Palette) {
  for (let x = 32; x < width; x += 80) {
    const tree = x + 27;
    const top = pavement - 37 - Math.floor(fxRandom() * 22);
    block(c, p.ink, tree - 1, top, 3, pavement - top);
    // Irregular, moonlit clusters of foliage along the pedestrian mall.
    for (let i = 0; i < 17; i++) {
      const left = tree + Math.floor(fxRandom() * 20) - 10;
      const y = top + Math.floor(fxRandom() * 22) - 11;
      const radius = 4 + Math.floor(fxRandom() * 6);
      for (let j = -radius; j <= radius; j++) {
        const r = Math.round(Math.sqrt(radius * radius - j * j) + fxRandom() * 2);
        block(c, j < 1 ? "#193354" : "#111a37", left - r, y + j, r * 2, 1);
        if (j < 1) block(c, "#315368", left - r, y + j, Math.floor(fxRandom() * r), 1);
      }
    }
    block(c, p.ink, x, pavement - 34, 2, 34);
    block(c, p.ink, x - 2, pavement - 4, 6, 4);
    block(c, p.ink, x - 4, pavement - 33, 10, 1);
    for (const dx of [-4, 4]) {
      const y = pavement - 36;
      const halo = c.createRadialGradient(x + dx, y, 0, x + dx, y, 14);
      halo.addColorStop(0, "#ff99478c");
      halo.addColorStop(1, "#ff994700");
      c.fillStyle = halo;
      c.fillRect(x + dx - 14, y - 14, 28, 28);
      block(c, p.glass[0], x + dx - 1, y - 2, 4, 5);
      block(c, "#ffe7ab", x + dx, y - 2, 2, 4);
    }
  }
}

function street(p: Palette) {
  const c = strip();
  block(c, p.ink, 0, pavement, width, height - pavement);
  block(c, p.roofs, 0, pavement, width, 1);
  const floors = [2, 3, 2, 1, 2, 1, 2, 3, 1, 1, 2, 2, 3, 1, 1, 2];
  const widths = [54, 80, 93, 93, 67, 54, 106, 93, 54, 106, 67, 93, 93, 67, 54, 106];
  let x = 0;
  for (let i = 0; i < floors.length; i++) {
    shop(c, p, x, widths[i], floors[i], (i * 3) % p.brick.length);
    x += widths[i];
  }
  theater(c, p, 97);
  courthouse(c, p, 593);
  theater(c, p, 1007);
  promenade(c, p);
  return c.canvas;
}

let cache: { p: Palette; far: HTMLCanvasElement; near: HTMLCanvasElement } | undefined;
export function drawBoulder(c: Context, tick: number, w: number, h: number) {
  const p = document.documentElement.dataset.theme === "light" ? moonlight : night;
  if (cache?.p !== p) cache = { p, far: skyline(p), near: street(p) };
  const scale = Math.min(3, h / 320, w / 190);
  const span = Math.round(width * scale);
  const size = Math.round(height * scale);
  const time = reducedMotion.matches ? 0 : tick;
  function scroll(layer: HTMLCanvasElement, speed: number) {
    const start = -Math.round((time * speed) % span);
    for (let x = start; x < w; x += span) c.drawImage(layer, x, h - size, span, size);
  }
  c.save();
  c.imageSmoothingEnabled = false;
  // Let the streetlights dim as the guardian enters the city.
  const arrival = Math.max(0, Math.min(1, (tick - REFINERY_BOSS_TICK) / 100));
  c.globalAlpha = 0.9 - arrival * 0.32;
  scroll(cache.far, 0.85);
  scroll(cache.near, 1.8);
  c.restore();
}
