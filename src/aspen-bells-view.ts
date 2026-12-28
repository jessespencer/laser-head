import { rect, layer, round, type Context } from "./denver-sky-view";
import { mulberry32 } from "./rng";

// The view from the lake, laid out on a 600 × 180 grid. The broken towers
// to the left sit behind the lower summit. The nearer ridge cuts across it.
type Profile = [number, number][];
const towers: Profile = [
  [-200, 85], [20, 96], [80, 70], [91, 66], [102, 54], [112, 55], [131, 37],
  [141, 35], [149, 41], [159, 37], [169, 38], [189, 54], [236, 90],
  [420, 76], [449, 53], [467, 34], [477, 39], [483, 33], [495, 36],
  [508, 26], [530, 24], [536, 30], [541, 23], [552, 28], [568, 19], [800, 61],
];
const far: Profile = [
  [50, 139], [125, 100], [173, 63], [185, 38], [194, 29], [215, 26],
  [221, 21], [236, 17], [249, 13], [270, 26], [296, 46], [357, 107], [428, 150],
];
const near: Profile = [
  [131, 167], [206, 122], [237, 95], [251, 88], [273, 57], [291, 40],
  [297, 29], [311, 23], [319, 14], [326, 16], [335, 10], [344, 11],
  [356, 0], [369, 6], [404, 19], [414, 26], [420, 27], [451, 51],
  [467, 57], [482, 83], [512, 95], [565, 147],
];

function height(points: Profile, x: number) {
  for (let i = 1; i < points.length; i++) {
    const [end, y] = points[i];
    if (x <= end) {
      const [start, previous] = points[i - 1];
      return previous + (y - previous) * (x - start) / (end - start);
    }
  }
  return points[points.length - 1][1];
}

const sun = ["#352855", "#50325c", "#733e66", "#9a5273", "#c56a78", "#eb8b89", "#ffb69f"];
const dusk = ["#171e47", "#222958", "#313567", "#424479", "#5b5790", "#8374a0", "#bb95b6"];
const haze = ["#433667", "#53406e", "#68487c", "#805285", "#a16085", "#c97b95", "#ef9b9f"];

function massif(c: Context, w: number, shore: number, scale: number, scaleX: number) {
  const rand = mulberry32(604);
  const px = (x: number) => round(w / 2 + (x - 302.5) * scaleX);
  const py = (y: number) => shore + round((y - 180) * scale);
  // Tilt the thin rock layers down the long shaded faces. Give the
  // sunlit buttresses their own gentler pitch and occasional dark fissures.
  function rock(ridge: Profile, summit: number, lean: number) {
    const left = Math.max(0, px(ridge[0][0]));
    const right = Math.min(w, px(ridge[ridge.length - 1][0]));
    let chip = 0;
    for (let col = left; col < right; col++) {
      const x = (col - w / 2) / scaleX + 302.5;
      chip = chip * 0.73 + rand() * 2.7 - 1.35;
      const top = height(ridge, x) + chip;
      const foot = 101 + 8 * Math.cos(x / 14) + 0.16 * (356 - x) + 3 * Math.cos(x / 4);
      for (let row = py(top); row < shore; row++) {
        const y = 180 + (row - shore) / scale;
        const d = x - summit;
        const rib = d + y * lean + 2 * Math.sin(y / 6) + chip;
        const east = rib > 0 || (rib > -13 && rib < -8 && y > 83 + chip);
        const strata = y - d * (east ? 0.41 : -0.1) + 0.9 * Math.sin(rib / 7) + chip * 0.45;
        const ledge = (strata + 500 + Math.sin(strata / 2.5) * 0.75) % 5;
        const fold = Math.sin(rib / 6) + Math.sin(rib / 2.8) * 0.55 + Math.cos(rib / 16);
        const shelf = ledge < 1.2 ? 1.7 : ledge > 4 ? -0.85 : 0;
        const depth = Math.min(1, Math.max(0, (y - 47) / 82));
        const light = 2.9 + fold * 0.76 + shelf + rand() * 1.5 - 2.5 * depth;
        const palette = ridge === towers ? haze : east ? dusk : sun;
        let ink = palette[Math.max(0, Math.min(6, Math.floor(light)))];
        if (ridge !== towers && ((y < top + 1.2 && y < 50) || (ledge < 1 && y < 44 + fold * 9 && rand() > 0.2)))
          ink = east ? "#bfc9f4" : "#ffe2ce";
        if (y > foot + chip) {
          // Loose rock breaks the bedding at the foot of the cliff.
          const talus = Math.floor(2 + fold * 0.54 + rand() * 1.5 - depth);
          ink = (east || y > foot + 16 + fold * 5 ? dusk : haze)[Math.max(0, talus)];
        }
        rect(c, ink, col, row);
      }
    }
  }
  rock(towers, 146, 0.21);
  rock(far, 249, 0.27);
  rock(near, 356, 0.05);

  // Snow collects in the deep clefts and spreads into fans below the cliffs.
  function snow(points: Profile) {
    c.beginPath();
    let [x, y] = points[points.length - 1];
    for (const [end, bottom] of points) {
      const length = Math.ceil(Math.hypot(end - x, bottom - y));
      for (let i = 0; i < length; i += 2) {
        c.lineTo(px(x + (end - x) * i / length + rand() * 3), py(y + (bottom - y) * i / length + rand() * 3));
      }
      [x, y] = [end, bottom];
    }
    c.closePath();
    c.fillStyle = "#bbc9f2";
    c.fill();
    c.save();
    c.clip();
    const left = Math.min(...points.map(([u]) => u)), right = Math.max(...points.map(([u]) => u));
    const top = Math.min(...points.map(([, v]) => v)), base = Math.max(...points.map(([, v]) => v));
    for (let i = 0; i < (right - left) * (base - top) / 6; i++) {
      const r = rand();
      const ink = r < 0.55 ? "#8799cc" : "#efedff";
      rect(c, ink, px(left + rand() * (right - left)), py(top + r * (base - top)), 1 + round(4 * rand()), 1);
    }
    c.restore();
  }
  snow([
    [132, 52], [144, 71], [151, 70], [173, 48], [160, 77], [156, 79], [157, 87], [149, 95],
    [130, 98], [118, 91], [138, 90], [141, 83], [148, 76],
  ]);
  snow([[184, 79], [195, 88], [210, 72], [201, 86], [197, 94], [176, 97], [187, 94]]);
  snow([[255, 78], [242, 100], [229, 109], [217, 117], [221, 109], [235, 102]]);
  snow([
    [392, 77], [409, 85], [430, 86], [419, 75], [443, 80], [450, 77], [437, 64], [458, 76],
    [463, 68], [478, 83], [493, 87], [453, 86], [434, 93], [401, 94],
  ]);
  snow([[361, 94], [375, 100], [395, 98], [387, 104], [365, 104]]);
}

// The high walls of the U-shaped valley are closer than the red peaks.
// Keep their opening centered even when the screen is tall and narrow.
function valley(c: Context, w: number, shore: number, pad: number, top: number) {
  const rand = mulberry32(616);
  const gold = ["#633748", "#934843", "#ce733d", "#f8b552"];
  const slopes: Profile[] = [
    [[0, 19], [63, 47], [83, 49], [136, 77], [171, 99], [239, 128], [310, 139],
      [382, 127], [454, 93], [495, 64], [522, 58], [600, 31]],
    [[0, 58], [88, 90], [125, 109], [227, 144], [325, 155], [435, 130],
      [488, 105], [530, 90], [600, 51]],
    [[0, 94], [56, 111], [89, 132], [186, 155], [278, 170], [391, 163],
      [470, 144], [517, 118], [548, 115], [600, 90]],
  ];
  const scale = Math.min(1.25, shore / 245);
  const rise = Math.min(shore, (shore - top) * 1.45);
  function fir(x: number, y: number, h: number, base: string, lit: string) {
    for (let j = 0; j < h; j++) {
      const r = Math.floor(j * (rand() * 0.11 + 0.12));
      rect(c, base, x - r, y - h + j, r * 2 + 1);
      if (r && rand() > 0.38) rect(c, lit, x - r, y - h + j, r);
    }
  }
  for (let i = 0; i < slopes.length; i++) {
    const base = ["#34305c", "#18274d", "#0b1833"][i];
    const lit = ["#59406b", "#37426b", "#1a3151"][i];
    let noise = 0;
    for (let x = 0; x < c.canvas.width; x++) {
      const u = (x - pad) / w * 600;
      noise = noise * 0.78 + rand() * 2 - 1;
      const ridge = height(slopes[i], Math.max(0, Math.min(600, u)));
      const y = shore - round(rise * (1 - ridge / 180) + noise + 2 * Math.cos(u / 10));
      rect(c, base, x, y, 1, shore - y);
      if (rand() < 0.6) fir(x, y + 2, round((3 + rand() * (5 + i * 3)) * scale), base, lit);
      // Amber groves spill down the slopes between stands of dark firs.
      const grove = Math.sin(u / 27 + i * 4) + 0.6 * Math.cos(u / 9) + noise * 0.3;
      if (i && (u > 370 || u < 220) && grove > 0) {
        const crown = y + round(4 + 3 * Math.sin(u / 5) - rand() * 7);
        const depth = round((6 + grove * 13) * scale);
        for (let j = 0; j < depth; j += 2) {
          const tone = Math.floor(rand() * 2) + (j < depth * 0.35 ? 2 : j < depth * 0.7 ? 1 : 0);
          rect(c, gold[tone], x, crown + j, 2, 2);
        }
      }
      for (let j = y + 14; j < shore; j += 7) {
        if (rand() < 0.36) fir(x, j, round(4 + rand() * (6 + i * 3)), base, lit);
      }
    }
  }
  // Larger conifers on the two headlands give the lake a near edge.
  for (let x = 0; x < c.canvas.width; x += 3) {
    const edge = Math.min(1, Math.abs((x - pad) / w - 0.5) * 2);
    const h = round(Math.pow(edge, 3) * (36 + rand() * 78) * scale);
    if (h > 4) fir(x, shore, h, "#071227", "#142348");
  }
}

// Mirror each layer separately so the reflections follow the pan.
function reflect(c: Context, shore: number, top: number) {
  const rand = mulberry32(917);
  const { width: w, height: h } = c.canvas;
  const water = h - shore;
  const reflection = layer(w, shore);
  reflection.drawImage(c.canvas, 0, 0);
  for (let j = 0; j < water; j++) {
    const y = shore - 1 - round(j / water * (shore - top + 15));
    const shift = round((rand() - 0.5) * (1 + 7 * j / water));
    c.drawImage(reflection.canvas, 0, y, w, 1, shift, shore + j, w, 1);
  }
  c.globalCompositeOperation = "source-atop";
  rect(c, "#0819448a", 0, shore, w, water);
  for (let i = 0; i < w / 2; i++)
    rect(c, "#b5bcfc2e", rand() * w, shore + rand() * water, 1 + round(rand() * 12));
}

export function bells(w: number, h: number, framing = 1) {
  const shore = round(h * 0.81);
  const pan = round(w * 0.19), sweep = round(w * 0.32);
  const peaks = layer(w + 2 * pan, h), hills = layer(w + 2 * sweep, h);
  const rand = mulberry32(917);
  // Leave space for the boss bar. Keep both summits in the gap on phones.
  const top = round(shore - Math.min(shore - h * 0.24, w * 0.84) * framing);
  const scale = (shore - top) / 180;
  const wash = peaks.createLinearGradient(0, top - 50, 0, top + 85 * scale);
  wash.addColorStop(0, "#c13e7800");
  wash.addColorStop(0.53, "#eb698475");
  wash.addColorStop(1, "#ff9c8e");
  peaks.fillStyle = wash;
  peaks.fillRect(0, 0, peaks.canvas.width, shore);
  for (let i = 0; i < 80; i++) {
    const x = rand() * peaks.canvas.width, y = top - 17 + rand() * 87;
    rect(peaks, "#ffd1b424", x, y, round(rand() * 48 + 8), 1);
    rect(peaks, "#ff93a326", x - 8, y - 2, round(rand() * 73), 2);
  }
  massif(peaks, peaks.canvas.width, shore, scale, Math.min(scale, w * framing / 284));
  valley(hills, w, shore, sweep, top);
  rect(hills, "#9388ab", 0, shore - 1, hills.canvas.width);
  rect(peaks, "#202344", 0, shore, peaks.canvas.width, h - shore);
  reflect(peaks, shore, top);
  reflect(hills, shore, top);
  return { peaks: peaks.canvas, hills: hills.canvas, pan, sweep, shore };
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
