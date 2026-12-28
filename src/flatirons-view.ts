import { BOSS_ARRIVAL_TICK } from "./boss";
import { drawEruption } from "./eruption-view";
import { easeBetween } from "./motion";
import { drawPortal } from "./portal-view";
import { fxRandom } from "./rng";

export const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

// The skyline and sandstone faces are authored
// in the same coordinate system, so their silhouettes always stay together.
const W = 640,
  H = 320;
const approachWidth = 192; // Extra foothills to the left of the Chautauqua view.
type Context = CanvasRenderingContext2D;
type Point = [number, number];

const dusk = {
  sky: ["#843b73", "#ce517a", "#ff756c", "#ff9a65", "#ffbf7d"],
  cloud: ["#ff94bb", "#ffbfad", "#ffe2be"],
  ridge: ["#684780", "#4c3966", "#372c54"],
  stone: ["#ffe5b0", "#ffbc91", "#dd8c82", "#995f74", "#57365b"],
  forest: ["#3c4266", "#27455b", "#143249", "#0a1b35"],
  tips: ["#826787", "#4a8384", "#26817b", "#194456"],
  field: ["#508e84", "#326d70", "#24545e", "#143047"],
  veil: "#0b0a304d",
};
const dawn = {
  sky: ["#a74680", "#e9617c", "#ff8570", "#ffaa71", "#ffcd8c"],
  cloud: ["#ffbed7", "#ffe0ce", "#fff0ce"],
  ridge: ["#996487", "#684f76", "#47385c"],
  stone: ["#fff2ca", "#ffdbac", "#e7ae90", "#b57778", "#754661"],
  forest: ["#605777", "#386574", "#19515b", "#0a3047"],
  tips: ["#a88488", "#73ac96", "#4ca983", "#217269"],
  field: ["#a7d783", "#72bc89", "#499988", "#28696e"],
  veil: "#160e414d",
};
type Palette = typeof dawn;

function layer(width = W) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = H;
  return canvas.getContext("2d")!;
}

function shape(c: Context, ink: string, points: Point[]) {
  c.fillStyle = ink;
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.closePath();
  c.fill();
}

function atmosphere(p: Palette) {
  const sky = layer(),
    night = layer(),
    clouds = layer();
  const wash = sky.createLinearGradient(0, 0, 0, 203);
  p.sky.forEach((ink, i) => wash.addColorStop(i / 4, ink));
  sky.fillStyle = wash;
  sky.fillRect(0, 0, W, H);
  // Broken highlights at the top edges of wind-sheared clouds.
  for (const [left, base, size] of [
    [18, 98, 93],
    [96, 56, 62],
    [382, 77, 108],
    [504, 112, 126],
    [8, 146, 147],
    [272, 139, 128],
    [463, 29, 80],
  ]) {
    // Overlapping stepped lobes leave flat bottoms and a lit edge.
    clouds.globalAlpha = 0.24;
    for (let i = 0; i < 10; i++) {
      const x = Math.floor(left + size * (0.05 + 0.09 * i));
      const r = Math.round(size * (0.03 + Math.sin(i * 0.35) * (0.05 + fxRandom() * 0.08)));
      for (let y = 0; y < r; y++) {
        const half = Math.floor(Math.sqrt(r * r - y * y) * 1.4);
        clouds.fillStyle = p.cloud[y > r - 3 ? 2 : 0];
        clouds.fillRect(x - half, base - y, half * 2, 1);
      }
    }
    for (let i = 0; i < 24; i++) {
      const t = fxRandom();
      const x = Math.round(left + t * size),
        y = base - Math.floor(Math.sin(t * Math.PI) * fxRandom() * size * 0.18);
      const w = 2 + Math.floor(fxRandom() * size * 0.23);
      clouds.fillStyle = p.cloud[i % 3];
      clouds.globalAlpha = 0.08 + fxRandom() * 0.16;
      clouds.fillRect(x, y, Math.min(w, W - x), 1 + Math.floor(fxRandom() * 4));
    }
  }
  const twilight = night.createLinearGradient(0, 0, 0, 206);
  ["#060923", "#151549", "#303073", "#764788", "#ec7790"].forEach((ink, i) =>
    twilight.addColorStop(i / 4, ink),
  );
  night.fillStyle = twilight;
  night.fillRect(0, 0, W, H);
  for (let i = 0; i < 340; i++) {
    const x = Math.floor(fxRandom() * W),
      y = Math.floor(fxRandom() * 146);
    night.fillStyle = i % 4 === 0 ? "#94dfff" : "#fff8db";
    night.globalAlpha = 0.3 + fxRandom() * 0.7;
    night.fillRect(x, y, 1, 1);
    if (i % 17 === 0) {
      night.fillRect(x - 1, y, 3, 1);
      night.fillRect(x, y - 2, 1, 5);
    }
  }
  // Keep a separate warm light on the clouds so the original sliver
  // of cool cloud still shows under the stars at night.
  const litClouds = layer();
  litClouds.drawImage(clouds.canvas, 0, 0);
  litClouds.globalCompositeOperation = "source-in";
  const rim = litClouds.createLinearGradient(0, 22, 0, 155);
  rim.addColorStop(0, "#ff5660");
  rim.addColorStop(0.65, "#ffa163");
  rim.addColorStop(1, "#ffd48c");
  litClouds.fillStyle = rim;
  litClouds.fillRect(0, 0, W, H);
  return { sky: sky.canvas, night: night.canvas, clouds: clouds.canvas, litClouds: litClouds.canvas };
}

// A stepped, striped sun drops behind the foothills. The moon uses
// the same grid, cutting a smaller disc out of the lit side.
function skyDisc(moon: boolean) {
  const c = layer(128);
  c.canvas.height = 128;
  const halo = c.createRadialGradient(64, 64, 10, 64, 64, 64);
  halo.addColorStop(0, moon ? "#97bbff70" : "#ffcb67c4");
  halo.addColorStop(1, moon ? "#537bff00" : "#ff7d3400");
  c.fillStyle = halo;
  c.fillRect(0, 0, 128, 128);
  const r = moon ? 13 : 25;
  for (let y = -r; y <= r; y++) {
    if (!moon && y > 2 && (y % 6 === 0 || (y > 12 && y % 6 === 1))) continue;
    const half = Math.round(Math.sqrt(r * r - y * y));
    const cut = r * r - (y + 5) ** 2;
    const right = moon && cut > 0 ? Math.min(half, 8 - Math.round(Math.sqrt(cut))) : half;
    c.fillStyle = moon ? "#d6eeff" : y < 0 ? "#fff7bc" : y < 11 ? "#ffdc88" : "#ffab72";
    c.fillRect(64 - half, 64 + y, Math.max(0, half + right + 1), 1);
  }
  return c.canvas;
}

// Chautauqua meadow view, looking west. Each face has its own outline.
// Strata are clipped to the rock, leaving forest in the gaps between fins.
function sandstone(c: Context, p: Palette, outline: Point[], beds: Point[][], slope: number) {
  const [rim, light, mid, shade, deep] = p.stone;
  shape(c, light, outline);
  c.save();
  c.clip();
  const xs = outline.map(([x]) => x),
    ys = outline.map(([, y]) => y);
  const left = Math.min(...xs),
    top = Math.min(...ys),
    w = Math.max(...xs) - left,
    h = Math.max(...ys) - top;
  for (const [i, points] of beds.entries()) shape(c, [rim, mid, shade, deep][i % 4], points);
  // Broken diagonal seams and flecks of feldspar.
  for (let i = 0; i < w * 2; i++) {
    const x = left + fxRandom() * w,
      y = top + fxRandom() * h;
    const length = 2 + fxRandom() * 22;
    c.globalAlpha = 0.15 + fxRandom() * 0.46;
    c.fillStyle = [rim, mid, shade, rim][i % 4];
    for (let j = 0; j < length; j++) {
      c.fillRect(
        Math.floor(x - slope * j + fxRandom() * 2),
        Math.floor(y + j),
        1 + Math.floor(fxRandom() * 2),
        1,
      );
    }
  }
  c.restore();
}

function flatirons(p: Palette) {
  const c = layer(W + approachWidth);
  c.translate(approachWidth, 0);
  // Chautauqua panorama on the 640 x 320 grid. The three main summits
  // fall at 39%, 57% and 71% of the width. The ridge continues east of
  // the First, while the meadow opens below the much lower southern fins.
  const crest: Point[] = [
    [-approachWidth, 147],
    [-144, 161],
    [-120, 160],
    [-87, 178],
    [-46, 187],
    [0, 184],
    [47, 173],
    [67, 157],
    [99, 150],
    [128, 127],
    [135, 136],
    [158, 125],
    [175, 123],
    [186, 114],
    [209, 107],
    [237, 103],
    [251, 99],
    [284, 89],
    [306, 87],
    [349, 86],
    [365, 84],
    [376, 90],
    [397, 82],
    [422, 75],
    [447, 49],
    [467, 52],
    [486, 64],
    [517, 78],
    [535, 76],
    [589, 81],
    [617, 90],
    [640, 99],
  ];
  shape(c, p.ridge[0], [...crest, [W, H], [-approachWidth, H]]);
  shape(c, p.ridge[1], [
    [-approachWidth, 172],
    [-150, 182],
    [-83, 183],
    [0, 199],
    [112, 154],
    [149, 138],
    [212, 116],
    [241, 103],
    [280, 110],
    [339, 93],
    [371, 107],
    [420, 79],
    [450, 56],
    [488, 70],
    [520, 90],
    [535, 81],
    [572, 87],
    [640, 115],
    [W, H],
    [-approachWidth, H],
  ]);
  // Fine, distant pines above the rock faces.
  for (let i = 1; i < crest.length; i++) {
    const [x0, y0] = crest[i - 1],
      [x1, y1] = crest[i];
    for (let x = x0; x < x1; x++) {
      const y = y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
      for (let j = 0; j < 7; j++) {
        const base = Math.round(y + 1 + (j + fxRandom()) * 12);
        pine(c, p, x, base, 4 + Math.floor(fxRandom() * 6), 0);
      }
    }
  }

  // Southern outcrops, Fourth and Fifth. Keep the wooded gaps.
  for (const [x, y, run, rise, w] of [
    [77, 151, 18, 17, 5],
    [97, 148, 42, 46, 20],
    [131, 125, 28, 25, 9],
    [158, 121, 60, 62, 8],
    [171, 120, 53, 58, 10],
    [202, 107, 23, 33, 6],
    [229, 100, 49, 45, 6],
    [291, 109, 19, 17, 6],
  ]) {
    const a = x - run,
      b = y + rise;
    shape(c, p.ridge[2], [
      [x, y],
      [x + 4, y + 9],
      [a + w + 7, b],
      [a, b],
    ]);
    sandstone(
      c,
      p,
      [
        [a, b],
        [a + run * 0.15, b - rise * 0.21],
        [x - 7, y + 6],
        [x, y],
        [x + 2, y + 7],
        [x - run * 0.26, y + rise * 0.46],
        [a + w * 0.82, b - 3],
        [a + w * 0.25, b + 2],
      ],
      [
        [
          [a, b],
          [x, y - 3],
          [x - 3, y + 7],
          [a + w * 0.18, b],
        ],
        [
          [a + w * 0.39, b],
          [x, y + 3],
          [x, y + 14],
          [a + w, b + 4],
        ],
        [
          [a + w * 0.68, b],
          [x, y + 8],
          [x + 5, y + 18],
          [a + w, b + 4],
        ],
      ],
      run / rise,
    );
  }

  // The Third's long knife edge and steep shadowed back wall.
  shape(c, p.ridge[2], [
    [135, 191],
    [249, 91],
    [251, 104],
    [250, 123],
    [254, 146],
    [248, 161],
    [196, 192],
  ]);
  shape(c, p.ridge[1], [
    [173, 183],
    [241, 117],
    [236, 132],
    [249, 125],
    [220, 155],
    [217, 164],
  ]);
  sandstone(
    c,
    p,
    [
      [125, 190],
      [148, 169],
      [158, 157],
      [177, 140],
      [190, 125],
      [203, 117],
      [216, 107],
      [221, 106],
      [231, 101],
      [240, 93],
      [246, 90],
      [249, 92],
      [248, 97],
      [226, 123],
      [214, 133],
      [191, 159],
      [169, 179],
      [153, 183],
      [151, 190],
    ],
    [
      [
        [121, 194],
        [196, 117],
        [235, 94],
        [189, 144],
        [146, 188],
      ],
      [
        [154, 191],
        [190, 152],
        [196, 141],
        [221, 123],
        [249, 90],
        [257, 95],
        [176, 190],
      ],
      [
        [130, 188],
        [211, 110],
        [186, 139],
        [182, 139],
        [152, 174],
      ],
      [
        [153, 190],
        [186, 152],
        [235, 104],
        [202, 143],
        [192, 148],
      ],
      [
        [159, 183],
        [248, 90],
        [251, 90],
        [224, 118],
      ],
    ],
    1.04,
  );

  // The Second has a broad lower shelf, with a second fin on its right.
  sandstone(
    c,
    p,
    [
      [255, 164],
      [261, 147],
      [263, 144],
      [280, 131],
      [291, 125],
      [303, 112],
      [323, 99],
      [333, 96],
      [332, 100],
      [350, 86],
      [364, 75],
      [366, 78],
      [359, 97],
      [350, 105],
      [347, 115],
      [333, 120],
      [322, 137],
      [283, 154],
    ],
    [
      [
        [245, 164],
        [279, 127],
        [338, 90],
        [272, 154],
      ],
      [
        [264, 162],
        [301, 129],
        [346, 93],
        [366, 77],
        [354, 113],
        [313, 148],
      ],
      [
        [288, 155],
        [326, 109],
        [318, 114],
        [351, 87],
        [319, 126],
      ],
      [
        [281, 154],
        [308, 128],
        [320, 112],
        [313, 126],
      ],
      [
        [312, 125],
        [361, 76],
        [366, 75],
        [334, 108],
      ],
      [
        [320, 139],
        [362, 91],
        [352, 117],
      ],
    ],
    1.12,
  );

  // The First: a split crown, an unbroken sunlit face and a short rib.
  shape(c, p.ridge[2], [
    [377, 148],
    [398, 104],
    [436, 62],
    [455, 36],
    [486, 64],
    [505, 94],
    [460, 139],
    [399, 159],
  ]);
  sandstone(
    c,
    p,
    [
      [378, 144],
      [386, 127],
      [393, 115],
      [397, 105],
      [394, 103],
      [401, 98],
      [409, 92],
      [418, 77],
      [424, 66],
      [433, 59],
      [440, 48],
      [446, 41],
      [453, 36],
      [458, 35],
      [459, 40],
      [464, 40],
      [470, 45],
      [471, 54],
      [475, 59],
      [472, 64],
      [461, 76],
      [456, 94],
      [447, 104],
      [442, 117],
      [424, 133],
      [398, 146],
      [389, 154],
    ],
    [
      [
        [371, 148],
        [388, 104],
        [431, 58],
        [455, 34],
        [458, 37],
        [419, 89],
        [413, 101],
      ],
      [
        [381, 153],
        [410, 121],
        [433, 92],
        [426, 105],
        [449, 81],
        [475, 55],
        [471, 112],
        [405, 161],
      ],
      [
        [461, 35],
        [439, 65],
        [449, 57],
        [433, 77],
        [465, 43],
      ],
      [
        [471, 48],
        [459, 62],
        [447, 70],
        [455, 63],
        [442, 74],
        [470, 44],
      ],
      [
        [384, 152],
        [410, 127],
        [438, 91],
        [415, 126],
      ],
      [
        [394, 106],
        [408, 100],
        [411, 91],
        [418, 82],
        [394, 90],
      ],
      [
        [476, 58],
        [458, 80],
        [448, 100],
        [420, 136],
        [437, 109],
        [445, 90],
      ],
      [
        [456, 75],
        [446, 91],
        [436, 100],
        [430, 115],
        [433, 103],
        [438, 94],
        [441, 83],
        [448, 79],
      ],
    ],
    0.79,
  );
  sandstone(
    c,
    p,
    [
      [422, 134],
      [443, 111],
      [458, 88],
      [460, 79],
      [478, 60],
      [484, 67],
      [491, 73],
      [492, 80],
      [486, 85],
      [482, 100],
      [476, 105],
      [470, 122],
      [449, 123],
    ],
    [
      [
        [432, 124],
        [450, 94],
        [484, 55],
        [476, 73],
      ],
      [
        [490, 61],
        [447, 123],
        [453, 142],
        [499, 94],
      ],
      [
        [493, 71],
        [470, 101],
        [480, 94],
        [460, 126],
        [490, 98],
      ],
    ],
    0.75,
  );
  for (const [x, y, h] of [
    [502, 83, 30],
    [511, 124, 15],
    [488, 118, 21],
    [417, 147, 13],
  ]) {
    shape(c, p.stone[3], [
      [x, y],
      [x - 3, y + h - 6],
      [x - 10, y + h],
      [x - 17, y + h + 4],
    ]);
    shape(c, p.stone[2], [
      [x, y],
      [x - 8, y + h - 5],
      [x - 17, y + h + 4],
    ]);
  }
  // An irregular, rising tree line hides the lower edge of each face.
  for (let x = -approachWidth; x < W; x++) {
    const shoulder = Math.max(0, 1 - Math.abs(x - 472) / 141);
    const y = Math.round(
      197 -
        77 * shoulder -
        47 * Math.exp(-(((x - 311) / 60) ** 2)) -
        34 * Math.exp(-(((x - 222) / 35) ** 2)) -
        13 * Math.exp(-(((x - 396) / 31) ** 2)) +
        5 * Math.sin((x * 16 * Math.PI) / W) +
        3 * Math.sin((x * 34 * Math.PI) / W),
    );
    c.fillStyle = p.ridge[2];
    c.fillRect(x, y, 1, H - y);
    for (let row = y; row < 231; row += 7) {
      pine(c, p, x, row + Math.floor(fxRandom() * 10), 4 + Math.round(fxRandom() * 11), 0);
    }
  }
  return c.canvas;
}

function pine(c: Context, p: Palette, x: number, y: number, h: number, depth: number) {
  const shade = p.forest[depth];
  c.fillStyle = shade;
  c.fillRect(x, y - h, Math.max(1, Math.floor(h * 0.04)), h);
  for (let j = 1; j < h * 0.91; j++) {
    const branch = ((j * 6) / h) % 1;
    const r = Math.floor(j * (0.09 + branch * 0.14 + fxRandom() * 0.055));
    c.fillStyle = shade;
    c.fillRect(x - r, y - h + j, r * 2 + 1, 1);
    if (c.canvas.width === W && x < r) c.fillRect(x - r + W, y - h + j, r * 2 + 1, 1);
    if (c.canvas.width === W && x + r >= W) c.fillRect(x - r - W, y - h + j, r * 2 + 1, 1);
    if (fxRandom() < (depth === 0 ? 0.26 : 0.56)) {
      c.fillStyle = p.tips[depth];
      c.fillRect(x - r, y - h + j, 1 + Math.floor(r * fxRandom() * 0.72), 1);
    }
  }
}

function foothills(p: Palette, depth: number) {
  const c = layer();
  const meadow = depth >= 2;
  const trees: Point[] = [];
  for (let x = 0; x < W; x++) {
    const phase = (x * Math.PI * 2) / W;
    const y = Math.round(
      [218, 238, 264, 305][depth] +
        12 * Math.sin(phase * 2 - depth * 1.2) +
        8 * Math.cos(phase * 3 + depth) +
        3 * Math.sin(phase * 6 + depth) +
        Math.cos(phase * 13),
    );
    c.fillStyle = meadow ? p.field[depth - 2] : p.forest[depth];
    c.fillRect(x, y, 1, H - y);
    if (meadow) {
      for (let j = y + 1; j < H; j += 1 + Math.floor(fxRandom() * 7)) {
        c.fillStyle = p.field[Math.floor(fxRandom() * 4)];
        c.globalAlpha = 0.35;
        c.fillRect(x, j, 1 + Math.floor(fxRandom() * 6), 1);
      }
      c.globalAlpha = 1;
    }
    const grove = Math.cos(phase * 4 + depth) * 0.5 + Math.sin(phase * 9);
    if (!meadow || (grove > 0.42 && fxRandom() < 0.27)) {
      trees.push([x, y + Math.floor(fxRandom() * 6)]);
    }
  }
  for (const [x, y] of trees) {
    const height = Math.round((0.32 + fxRandom() * 0.68) * [16, 30, 45, 74][depth]);
    if (meadow) {
      c.fillStyle = p.field[3];
      c.fillRect(x - 2, y, Math.floor(height * 0.38), 2);
    }
    pine(c, p, x, y, height, depth);
  }
  return c.canvas;
}

// The ridge and first moving forest share the same source inks. Give each
// distance its own sunset silhouette and a quieter highlight on the branches.
const sunsetPines = [
  [
    [145, 62, 122],
    [184, 81, 133],
  ],
  [
    [100, 48, 116],
    [122, 60, 125],
  ],
  [
    [51, 27, 80],
    [72, 39, 92],
  ],
  [
    [36, 20, 61],
    [60, 32, 78],
  ],
  [
    [18, 11, 44],
    [37, 21, 58],
  ],
];

// Tint the same pixels once so all the fine details stay registered
// during sunset, including the randomly placed trees and rock seams.
function lighting(day: HTMLCanvasElement, p: Palette, depth = -1) {
  const c = layer(day.width);
  c.drawImage(day, 0, 0);
  const pixels = c.getImageData(0, 0, day.width, H);
  const data = pixels.data;
  const warm = c.createImageData(day.width, H);
  const sunset = warm.data;
  const exposure = p === dawn ? 0.92 : 1;
  const ink = Math.max(depth, 0);
  const trunk = parseInt(p.forest[ink].slice(1), 16);
  const tip = parseInt(p.tips[ink].slice(1), 16);
  // Portrait layouts lift the ridge enough to expose the ground under the last trees.
  const ground = parseInt(p.ridge[2].slice(1), 16);
  const ridgeFoot = 210 * day.width * 4;
  const [shadow, highlight] = sunsetPines[depth + 1];
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const red = data[i],
      green = data[i + 1],
      blue = data[i + 2];
    // Sandstone takes direct apricot light. The original cool pine and
    // meadow colors become successively deeper layers of plum silhouette.
    sunset[i + 3] = data[i + 3];
    const rgb = (red << 16) | (green << 8) | blue;
    if (rgb === trunk || (depth === -1 && i >= ridgeFoot && rgb === ground)) {
      sunset.set(shadow, i);
    } else if (rgb === tip) {
      sunset.set(highlight, i);
    } else if (red > green && red > blue * 1.15) {
      sunset[i] = red * 1.1;
      sunset[i + 1] = green * 0.96 - 46;
      sunset[i + 2] = 115 - (green - 92) * 0.14;
    } else {
      sunset[i] = (red * 0.65 + green * 0.65) * exposure;
      sunset[i + 1] = green * 0.43 + red * 0.16;
      sunset[i + 2] = blue * 0.9 + red * 0.33;
    }
    data[i] = red * 0.35;
    data[i + 1] = green * 0.44 + blue * 0.04;
    data[i + 2] = blue * 0.63 + red * 0.21 + 6;
  }
  day.getContext("2d")!.putImageData(warm, 0, 0);
  c.putImageData(pixels, 0, 0);
  return { day, night: c.canvas };
}

function paint(p: Palette) {
  return {
    p,
    ...atmosphere(p),
    sun: skyDisc(false),
    moon: skyDisc(true),
    ridge: lighting(flatirons(p), p),
    layers: Array.from({ length: 4 }, (_, i) => lighting(foothills(p, i), p, i)),
  };
}

export function nightfall(tick: number) {
  const t = Math.min(1, Math.max(0, (tick / BOSS_ARRIVAL_TICK - 0.08) / 0.87));
  return t * t * (3 - 2 * t);
}

let cache: ReturnType<typeof paint> | undefined;
function landscape() {
  const p = document.documentElement.dataset.theme === "light" ? dawn : dusk;
  if (cache?.p !== p) cache = paint(p);
  return cache;
}

// West from Pearl Street. Pull the ridge back, leaving space for rooftops
// below and a clear band of stars above the flight path. Always midnight.
export function drawNightRange(c: Context, width: number, height: number, tick: number) {
  const scene = landscape();
  const time = reducedMotion.matches ? 0 : tick;
  const span = Math.round(Math.max(width, Math.min(width * 1.75, height * 1.55)));
  const terrain = Math.round(Math.min(height * 0.71, span * 0.64));
  const left = Math.round((width - span) / 2);
  const extension = Math.round((approachWidth * span) / W);
  const moon = Math.round(Math.min(width * 0.47, height * 0.42));
  c.save();
  c.imageSmoothingEnabled = false;
  // Cool the band of sunset glow that usually hides behind the closer peaks.
  // Crop a wider section of sky on portrait phones. Stretching a narrow
  // slice to the full canvas height turns the stars into vertical streaks.
  const skyWidth = Math.max(span, Math.round(height * 2));
  c.drawImage(scene.night, Math.round((width - skyWidth) / 2), 0, skyWidth, Math.round(height * 1.28));
  c.drawImage(scene.moon, Math.round(width * 0.24 - moon / 2), Math.round(height * 0.28 - moon / 2), moon, moon);
  c.globalAlpha = 0.18;
  const cloudX = -Math.round(((time * 0.025 * skyWidth) / W) % skyWidth);
  c.drawImage(scene.clouds, cloudX, 0, skyWidth, height);
  c.drawImage(scene.clouds, cloudX + skyWidth, 0, skyWidth, height);
  c.globalAlpha = 1;
  c.drawImage(scene.ridge.night, left - extension, height - terrain, span + extension, terrain);
  // Two speeds separate the wooded foothills from the rooftops. Use
  // the same cached pines as the first sector, with the meadows cropped.
  for (let i = 0; i < 2; i++) {
    const forest = scene.layers[i + 1].night;
    const offset = -Math.round(((time * (i ? 0.36 : 0.12) * span) / W) % span);
    const top = Math.round(height * (i ? 0.77 : 0.69) - terrain * (i ? 0.825 : 0.74));
    c.drawImage(forest, offset, top, span, terrain);
    c.drawImage(forest, offset + span, top, span, terrain);
  }
  c.fillStyle = scene.p.veil;
  c.fillRect(0, 0, width, height);
  c.restore();
}

export function drawFlatirons(
  c: Context,
  width: number,
  height: number,
  tick: number,
  defeat: number,
  blast: number,
) {
  const cache = landscape();
  const p = cache.p;
  const time = reducedMotion.matches ? 0 : tick;
  // The First starts on the right and settles in the Chautauqua
  // composition by the boss fight, regardless of how long the fight lasts.
  const span = Math.round(Math.max(width * 1.03, Math.min(height * 1.38, width * 1.48)));
  const available = Math.max(1, height - 65);
  const terrainH = Math.round(Math.min(available, span * 0.68));
  const lift = Math.round(Math.min(available - terrainH, terrainH * 0.2));
  const remaining = reducedMotion.matches ? 0 : Math.max(0, 1 - time / BOSS_ARRIVAL_TICK);
  const centered = (width - span) / 2;
  // Keep the summit at 86% on desktop, allowing for the crop on phones.
  const opening = width * 0.86 + (span - width) * 0.1 - (span * 456) / W;
  const left = centered + (opening - centered) * remaining ** 2;
  const tilt = reducedMotion.matches ? 0 : Math.round(terrainH * 0.23 * defeat * defeat * (3 - 2 * defeat));
  // Shift the whole landscape together, including the blast behind the ridge.
  const terrainTop = height - terrainH + Math.round(terrainH * 0.04) + tilt;
  const base = terrainTop - lift + terrainH * 0.31;
  c.save();
  c.imageSmoothingEnabled = false;
  const night = nightfall(tick);
  if (night < 1) c.drawImage(cache.sky, 0, 0, span, height);
  c.globalAlpha = night;
  if (night > 0) c.drawImage(cache.night, 0, 0, span, height);
  const diameter = Math.round(Math.min(width * 0.45, height * 0.48));
  const motion = reducedMotion.matches ? 0 : night;
  function disc(img: HTMLCanvasElement, alpha: number, x: number, y: number) {
    if (alpha <= 0) return;
    c.globalAlpha = alpha;
    c.drawImage(
      img,
      Math.round(x * width - diameter / 2),
      Math.round(y * height - diameter / 2),
      diameter,
      diameter,
    );
  }
  disc(cache.sun, 1 - night * 1.7, 0.225, 0.45 + motion * 0.38);
  disc(cache.moon, (night - 0.48) * 1.9, 0.29, 0.27 + (reducedMotion.matches ? 0 : (1 - night) * 0.27));
  c.globalAlpha = 1 - night;
  function scroll(strip: HTMLCanvasElement, speed: number, top: number, h: number) {
    const x = Math.round((centered - (time * speed * span) / W) % span);
    c.drawImage(strip, x, top, span, h);
    if (x > 0) c.drawImage(strip, x - span, top, span, h);
    if (x + span < width) c.drawImage(strip, x + span, top, span, h);
  }
  if (night < 1) scroll(cache.litClouds, 0.025, 0, height);
  c.globalAlpha = night * 0.21;
  if (night > 0) scroll(cache.clouds, 0.025, 0, height);
  c.globalAlpha = 1;
  const blastX = Math.min(left + span * 0.61, width * 0.58);
  const blastWidth = Math.min(width * 1.16, height * (reducedMotion.matches ? 0.54 : 0.95));
  // As the Titan falls away, reveal the portal behind the sandstone.
  // Pull its rim down into the source of the existing eruption.
  if (!reducedMotion.matches && defeat > 0 && blast < 0.22) {
    const fall = easeBetween(blast, 0, 0.22);
    const scale = blastWidth / 256;
    c.save();
    c.globalAlpha = easeBetween(defeat, 0, 0.25);
    const center = Math.max(0.29 * height, base - blastWidth * 0.34);
    c.translate(blastX, center + (base - center) * fall * 0.65);
    c.scale(scale, scale * (1 - 0.6 * fall));
    drawPortal(c, 0, 0, 55 * (1 - fall), defeat * 0.72 + fall, true);
    c.restore();
  }
  if (blast > 0) drawEruption(c, blastX, base, blastWidth, blast, reducedMotion.matches);
  const extension = Math.round((approachWidth * span) / W);
  const speeds = [0.18, 0.36, 0.66, 1.12];
  // The fireball briefly brings the warm sandstone colors back.
  const reflection = reducedMotion.matches ? 0 : Math.min(1, blast * 12) * Math.exp(-blast * 3.5);
  const shade = night * (1 - reflection);
  function blend(strip: ReturnType<typeof lighting>, draw: (layer: HTMLCanvasElement) => void) {
    if (shade < 1) {
      c.globalAlpha = 1;
      draw(strip.day);
    }
    if (shade > 0) {
      c.globalAlpha = shade;
      draw(strip.night);
    }
  }
  blend(cache.ridge, (ridge) =>
    c.drawImage(ridge, Math.round(left) - extension, terrainTop - lift, span + extension, terrainH),
  );
  cache.layers.forEach((strip, i) => {
    // Lift the distant range on phones, keeping the nearest meadow grounded.
    const offset = lift * Math.max(0, 1 - (i + 1) / 3);
    blend(strip, (layer) => scroll(layer, speeds[i], Math.round(terrainTop - offset), terrainH));
  });
  if (blast > 0) {
    const r = blastWidth * 0.65;
    const light = c.createRadialGradient(blastX, base, 0, blastX, base, r);
    light.addColorStop(0, "#ffe179");
    light.addColorStop(0.6, "#ff6a2060");
    light.addColorStop(1, "#ff481300");
    c.globalCompositeOperation = "screen";
    c.globalAlpha = reducedMotion.matches
      ? Math.min(1, blast * 6) * 0.15
      : Math.min(blast * 12, 1) * Math.exp(-blast * 2.7);
    c.fillStyle = light;
    c.fillRect(0, 0, width, height);
    c.globalCompositeOperation = "source-over";
  }
  c.globalAlpha = (1 - defeat) * (0.28 - 0.08 * night);
  c.fillStyle = p.veil;
  c.fillRect(0, 0, width, height);
  c.restore();
}

// Duplicate each strip for a seamless CSS drift.
export function drawTitleSky(backdrop: HTMLElement) {
  const width = Math.max(1, Math.round((H * backdrop.clientWidth) / Math.max(1, backdrop.clientHeight)));
  function strip(name: string, paint: (c: Context) => void) {
    const c = layer(width * 2);
    c.canvas.className = name;
    paint(c);
    c.globalAlpha = 1;
    c.drawImage(c.canvas, 0, 0, width, H, width, 0, width, H);
    backdrop.append(c.canvas);
  }

  const stars = layer(width * 2);
  stars.canvas.className = "stars";
  backdrop.append(stars.canvas);
  const points = Array.from({ length: Math.max(80, Math.round(width * 0.34)) }, () => ({
    x: Math.floor(fxRandom() * width),
    y: Math.floor(fxRandom() * (H - 30)),
    brightness: 0.25 + fxRandom() * 0.55,
  }));
  for (let depth = 0; depth < 2; depth++) {
    strip(depth === 0 ? "far-pines" : "near-pines", (c) => {
      c.fillStyle = dusk.forest[depth + 2];
      for (let x = 0; x < width; x++) {
        const phase = (2 * Math.PI * x) / width;
        const y = Math.round(H - 34 + depth * 14 - 9 * Math.cos(phase) + 5 * Math.cos(phase * 3 + depth));
        c.fillRect(x, y, 1, H - y);
        if (fxRandom() > 0.28) continue;
        const h = Math.floor(6 + fxRandom() * (14 + depth * 11));
        for (let j = 0; j < h; j++) {
          const r = Math.floor(j * (0.12 + (((j * 4) / h) % 1) * 0.17));
          c.fillRect(x - r, y - h + j, 2 * r + 1, 1);
        }
      }
    });
  }

  return (t: number) => {
    stars.clearRect(0, 0, width * 2, H);
    points.forEach(({ x, y, brightness }, i) => {
      const pulse = Math.sin(t * 2.3 + i * 38);
      const glint = i % 6 === 0 && pulse > 0.67;
      stars.globalAlpha = glint ? pulse : brightness * (0.78 + 0.22 * pulse);
      stars.fillStyle = glint ? dawn.stone[0] : dawn.cloud[i % 3];
      stars.fillRect(x, y, 1, 1);
      if (glint) {
        stars.fillRect(x - 1, y, 3, 1);
        stars.fillRect(x, y - 2, 1, 5);
      }
    });
    stars.globalAlpha = 1;
    stars.drawImage(stars.canvas, 0, 0, width, H, width, 0, width, H);
  };
}
