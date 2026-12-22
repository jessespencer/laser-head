import { rect, layer, round, type Context } from "./denver-sky-view";
import { spruce } from "./aspen-forest-view";
import { mulberry32 } from "./rng";

// Broken shelves of red shale. Each facet has its own pitch and snow load.
// Light comes from the left, grazing the ledges and leaving indigo gullies.
function summit(c: Context, x: number, top: number, base: number, width: number, seed: number) {
  const rand = mulberry32(seed);
  const light = ["#523555", "#79425e", "#ad606e", "#dfa0a4", "#f8d2c7"];
  const shade = ["#232146", "#37305d", "#564576", "#706695", "#9196c0"];
  let edge = 0, seam = 0;
  for (let y = top; y <= base; y++) {
    const t = (y - top) / (base - top);
    const r = width * (0.03 + 0.96 * t ** 1.26 + 0.02 * Math.sin(t * 31));
    edge = edge * 0.83 + rand() * 2 - 1;
    seam = seam * 0.74 + rand() * 2 - 1;
    const west = -round(r * 1.26 + edge), east = round(r - edge);
    const spine = r * (-0.21 + 0.21 * Math.cos(t * 7)) + edge;
    for (let i = west; i <= east; i++) {
      const u = (i - spine) / r;
      const fold = Math.sin(u * 12 + seam * 0.14 + t * 6) + 0.48 * Math.sin(u * 36 + edge * 0.3);
      const ledge = (y + 5 * fold * t + Math.abs(i - spine) * 0.28 + rand()) % 8;
      const lit = (u < 0 ? 0.6 : -0.77) + fold * 0.82 > 0;
      const tone = fold > 0.4 ? 2 : fold < -0.6 ? 0 : 1;
      const snow = Math.max(0, 5 - 7 * t + fold * 2);
      const color = ledge < snow || t < 0.04 ? (lit ? "#ffe5da" : "#acb4d8")
        : (lit ? light : shade)[tone + (ledge < snow + 1 ? 2 : 0)];
      rect(c, color, x + i, y);
    }
  }
}

export function bells(w: number, h: number) {
  const c = layer(w, h), y = round(h * 0.68);
  const rand = mulberry32(616);
  const size = Math.min(w * 0.62, h * 0.47);
  const center = w * 0.53;
  summit(c, center - size * 0.48, round(y - size * 0.87), y, size * 0.96, 124);
  summit(c, center + size * 0.24, round(y - size), y, size * 1.02, 345);
  for (let z = 0; z < 3; z++) {
    for (let x = 0; x < w; x++) {
      const rise = Math.abs(x / w - 0.5) * 2;
      const top = round(y - size * (0.7 - z * 0.19) * rise ** 1.8 - (3 - z) * 7 - 4 * Math.sin(x / 17 + z));
      rect(c, ["#494a78", "#253663", "#0b183b"][z], x, top, 1, y - top);
      if (x % 3 === 0) spruce(c, x, top + 3, round(4 + (5 + rise * 15) * rand()));
    }
  }
  rect(c, "#a5d3f0", 0, y - 1, w, 2);
  // Fit the reflection into the shallower expanse of visible water.
  c.save();
  c.translate(0, h);
  c.scale(1, -1);
  c.drawImage(c.canvas, 0, 0, w, y, 0, 0, w, h - y);
  c.restore();
  rect(c, "#071e49aa", 0, y, w, h - y);
  for (let i = 0; i < w / 2; i++)
    rect(c, "#abd8ff30", rand() * w, y + rand() * (h - y), 1 + round(rand() * 14));
  return c.canvas;
}

// A close shoreline masks the lower reflection until the last wave clears.
export function shoreline() {
  const c = layer(960, 124), rand = mulberry32(175);
  for (let x = 0; x < 960; x++) {
    const a = x * Math.PI / 480;
    const y = round(99 + 12 * Math.cos(3 * a) + 6 * Math.sin(7 * a));
    rect(c, "#101d40", x, y, 1, 124 - y);
    rect(c, "#496195", x, y, 1, 2);
    if (rand() < 0.19) spruce(c, x, y + 7, round(18 + rand() * (93 - y * 0.54)));
  }
  c.globalCompositeOperation = "source-atop";
  rect(c, "#07143286", 0, 0, 960, 124);
  return c.canvas;
}

export function aurora(c: Context, w: number, h: number, time: number) {
  for (let i = 0; i < 2; i++) {
    const color = i ? "#52ffda" : "#c085ff";
    const wash = c.createLinearGradient(0, -69, 0, 9);
    wash.addColorStop(0, color + "00");
    wash.addColorStop(0.87, color + "36");
    wash.addColorStop(0.94, color + "68");
    wash.addColorStop(1, color + "00");
    c.fillStyle = wash;
    for (let x = 0; x < w; x += 2) {
      const a = x * 0.02 + time / 96 + i;
      const fold = Math.sin(3 * a + time / 82) + 0.34 * Math.cos(7 * a);
      const y = round(h * 0.22 + 19 * Math.sin(a + 0.32 * fold) + 7 * fold);
      const ray = 0.5 + 0.5 * Math.sin(x * 1.32 + Math.sin(a * 6) * 4);
      const height = round(47 + 11 * fold + ray * 16);
      c.translate(x, y);
      c.fillRect(0, -height, 2, height + 9);
      if (ray > 0.68) c.fillRect(0, -height + 11, 1, height - 15);
      c.translate(-x, -y);
    }
  }
}
