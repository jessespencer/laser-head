import { route, type Sector } from "./campaign";
import { mulberry32 } from "./rng";

type Point = [number, number];
export const width = 336;
export const height = 232;

// Stretch the Front Range so neighboring stops are distinct even at phone size.
// Each leg starts at its predecessor, bends around the terrain and ends on a stop.
const legs: Record<Sector, Point[]> = {
  1: [[161, 51]],
  2: [[182, 51], [200, 37], [224, 37]],
  3: [[241, 37], [252, 48], [252, 90], [239, 103], [224, 103]],
  4: [[156, 103]],
  5: [[133, 103], [119, 89], [119, 72], [109, 62], [93, 62]],
  6: [[70, 62], [43, 89], [43, 113], [54, 124]],
  7: [[79, 124], [111, 156], [125, 156]],
  8: [[125, 181], [146, 202], [164, 202]],
  9: [[197, 202], [221, 178], [250, 178], [292, 136], [292, 73]],
};

export function stopPoint(level: Sector) {
  const leg = legs[level];
  return leg[leg.length - 1];
}

export function journey(from: Sector, to: Sector): Point[] {
  const low = Math.min(from, to) as Sector;
  const high = Math.max(from, to);
  const points = [stopPoint(low), ...route.slice(low, high).flatMap(level => legs[level])];
  return from > to ? points.reverse() : points;
}

const meadow = {
  grass: ["#b7db75", "#98c967", "#78b868", "#539c6c", "#397a69"],
  plains: ["#f8d475", "#e9bf64", "#cda453"],
  pine: ["#95df86", "#379670", "#186563", "#16475b"],
  rock: ["#bac5ed", "#909acf", "#706db0", "#4a4886", "#32325f"],
  snow: ["#fffce3", "#c4edff", "#86c8ea"],
  water: ["#ccfff4", "#57daec", "#259ddc", "#1a689f"],
  sand: ["#fff0a0", "#ffbd58", "#e58248", "#ad504c"],
};
const moonlit = {
  grass: ["#66c596", "#42ae8e", "#319183", "#236e78", "#205069"],
  plains: ["#c6bf74", "#aa9e63", "#99805c"],
  pine: ["#68dca4", "#28a588", "#156071", "#142f53"],
  rock: ["#a39ada", "#817acb", "#655aaa", "#433c86", "#272859"],
  snow: ["#e2faff", "#9ad9ff", "#749cd9"],
  water: ["#adfaff", "#47d9ec", "#2c98d4", "#2054a2"],
  sand: ["#ffdd88", "#fca060", "#dc6755", "#93445f"],
};
const trim = {
  road: "#302142", dash: "#fff2c0", open: "#ffe358", wall: "#482d5a", edge: "#140f33",
  roof: "#f26455", light: "#fff1a9", white: "#fffaff", steel: "#4c67a8",
};

export function drawColorado(c: CanvasRenderingContext2D, light: boolean, cleared: number) {
  c.save();
  const { grass, plains, pine, rock, snow, water, sand } = light ? meadow : moonlit;
  function box(color: string, x: number, y: number, w: number, h: number) {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), w, h);
  }
  // Stepped polygon edges keep the same pixel grid as the pilot.
  function shape(color: string, ...points: Point[]) {
    c.fillStyle = color;
    c.beginPath();
    for (const [i, [x, y]] of points.entries()) {
      if (i === 0) c.moveTo(x, y);
      else {
        const [a, b] = points[i - 1];
        for (let h = 0; h < Math.abs(y - b); h++) {
          const row = b + h * Math.sign(y - b);
          const col = Math.round(a + (x - a) * h / Math.abs(y - b));
          c.lineTo(col, row);
          c.lineTo(col, row + Math.sign(y - b));
        }
        c.lineTo(x, y);
      }
    }
    c.fill();
  }

  // Seed the patches independently so both themes share the same details.
  function patches(paint: (x: number, y: number, rand: () => number) => void) {
    for (let y = -64; y < height; y += 64) {
      for (let x = -64; x < width; x += 64) {
        paint(x, y, mulberry32(157 * x + y));
      }
    }
  }
  box(plains[0], 0, 0, width, height);
  patches((x, y, rand) => {
    if (x < 192) return;
    for (let i = 0; i < 20; i++) {
      const a = x + Math.floor(rand() * 64), b = y + Math.floor(rand() * 64);
      if (a < 326 && b > 39 && b < 131) continue;
      box(plains[1 + i % 2], a, b, 9 + Math.floor(rand() * 12), 4 + Math.floor(rand() * 8));
      box(plains[0], a + 2, b + 2, 5, 1);
    }
  });
  shape(grass[1], [0, 0], [284, 0], [294, 37], [272, 96], [282, 141], [263, 162], [259, 194], [217, 232], [0, 232]);
  shape(grass[2], [0, 0], [196, 0], [178, 33], [209, 69], [195, 111], [220, 161], [192, 232], [0, 232]);
  shape(grass[3], [0, 0], [94, 0], [53, 69], [80, 105], [37, 164], [99, 216], [84, 232], [0, 232]);
  patches((x, y, rand) => {
    for (let i = 0; i < 38; i++) {
      const a = x + rand() * 64, b = y + rand() * 64;
      const color = a > 282 ? plains[1] : grass[i % 4];
      box(color, a, b, 1 + i % 4, 1);
      if (i % 5 === 1) box(color, a + 3, b - 1, 1, 2);
    }
  });

  // Start each stream under a foothill and keep the valleys open downstream.
  // Stroke all branches together so a bank never cuts across a confluence.
  const rivers: Point[][] = [
    [[56, 34], [56, 46], [38, 64], [18, 64], [-8, 90]],
    [[227, 90], [266, 51], [266, 32], [283, 15], [317, 15], [340, -8]],
    [[277, -8], [277, 21]],
    [[94, 108], [94, 120], [100, 126], [107, 126], [144, 163], [165, 163],
      [177, 151], [235, 151], [265, 181], [305, 181], [332, 208], [344, 208]],
    [[56, 186], [56, 195], [72, 211], [72, 221], [89, 238]],
  ];
  c.lineJoin = "round";
  c.beginPath();
  for (const [source, ...course] of rivers) {
    c.moveTo(...source);
    for (const point of course) c.lineTo(...point);
  }
  for (const [index, size] of [8, 6, 4, 2].entries()) {
    c.strokeStyle = index === 0 ? grass[4] : water[3 - index];
    c.lineWidth = size;
    c.stroke();
  }

  function peak(x: number, y: number, h: number) {
    const half = Math.round(h * 0.83);
    const top = y - h;
    const ridge = Math.round(half / 3);
    const mid = y - Math.round(h * 0.44);
    shape(rock[4], [x - half - 2, y], [x - 1, top - 2], [x + 1, top - 2], [x + half + 3, y]);
    shape(rock[2], [x - half, y - 1], [x, top], [x + half, y - 1]);
    shape(rock[0], [x - half, y - 1], [x, top], [x - ridge, mid], [x - ridge, mid - 2],
      [x - half + 3, y - 1]);
    shape(rock[1], [x - half + 2, y - 1], [x - ridge, mid - 2], [x - ridge, mid + 2],
      [x, mid - 2], [x - 2, y - 1]);
    shape(rock[3], [x + 2, y - 1], [x, top + 2], [x + ridge, mid],
      [x + ridge, mid - 3], [x + half, y - 1]);
    if (h < 16) return;
    const cap = Math.round(half * 0.54);
    shape(snow[0], [x - cap, top + cap + 2], [x, top], [x + cap, top + cap + 2],
      [x + 3, top + cap - 1], [x, top + cap + 3], [x - 2, top + cap - 2]);
    shape(snow[2], [x, top], [x + cap, top + cap + 2], [x + 3, top + cap - 1], [x, top + cap + 3]);
  }
  // Paint each range from its distant ridgeline to the nearest foothills.
  for (const [x, y, h] of [
    [73, 20, 15], [118, 21, 16], [94, 26, 23], [0, 30, 20], [36, 32, 26],
    [17, 37, 19], [56, 40, 18], [111, 48, 13], [90, 51, 16],

    [13, 100, 21], [-5, 109, 18], [79, 111, 22], [26, 112, 14],
    [64, 113, 16], [94, 116, 15], [112, 119, 12], [162, 144, 14],

    [208, 173, 14], [191, 180, 20], [207, 236, 27],

    [10, 190, 16], [56, 194, 17], [29, 199, 29], [43, 215, 16], [11, 226, 25],
    [90, 198, 15], [108, 204, 18], [95, 212, 16], [113, 235, 19],
  ]) peak(x, y, h);
  // Flatirons, sandstone mesas and the San Luis Valley.
  for (const [x, h] of [[146, 15], [162, 26], [174, 18]]) {
    shape(sand[3], [x - 15, 44], [x + 3, 44 - h], [x + 6, 44]);
    shape(sand[1], [x - 15, 44], [x + 3, 44 - h], [x - 4, 44]);
  }
  for (const [x, y, h] of [
    [4, 145, 27], [19, 154, 16], [35, 162, 14], [5, 167, 12],
  ]) {
    box(sand[3], x, y - h, 14, h);
    box(sand[2], x, y - h, 9, h);
    box(sand[1], x - 2, y - h, 18, 4);
    box(sand[0], x - 2, y - h, 18, 1);
    box(sand[1], x + 2, y - h + 7, 2, h - 9);
  }
  shape(sand[1], [123, 220], [141, 184], [164, 175], [194, 206], [177, 232], [165, 255], [151, 246], [143, 232]);
  for (const [x, y, h] of [[149, 196, 10], [164, 195, 18], [179, 198, 12], [142, 222, 12], [165, 228, 14]]) {
    shape(sand[0], [x - 20, y], [x, y - h], [x + 17, y]);
    shape(sand[2], [x - 9, y], [x, y - h], [x + 17, y]);
  }
  // Each grove starts at a column and follows the foothills, five pixels
  // between trunks. Leave the riverbanks, summit outlines and signs clear.
  for (const [start, ...bases] of [
    [1, 52, 55, 51, 52, 49], [28, 49, 53, 51],
    [139, 18, 19, 16, 12, 14, 9], [182, 18, 20, 15, 16, 10, 12],
    [233, 7, 11, 9, 13, 12], [263, 9, 6],
    [26, 80, 78, 81], [131, 57, 55, 58],
    [126, 79, 76], [192, 75, 79, 77, 73],
    [61, 160, 158, 159, 162, 160, 164], [69, 176, 173, 176],
    [190, 135, 137, 134, 138], [217, 142, 139, 142, 140],
    [248, 113, 117, 115, 120, 118], [265, 83, 79],
    [220, 211, 208, 209], [247, 207, 203, 204, 201, 202],
    [28, 228, 232, 229, 231, 228, 231, 227, 230],
    [307, 154, 152, 156, 155, 159, 157], [304, 128, 132, 129],
  ]) {
    for (const [i, y] of bases.entries()) {
      const x = start + i * 5;
      box(pine[3], x - 1, y - 2, 2, 4);
      box(pine[0], x, y - 11, 1, 2);
      for (let r = 0; r < 3; r++) {
        box(pine[3], x - r - 1, y - 9 + r * 3, 3 + 2 * r, 3);
        box(pine[1], x - r - 1, y - 9 + r * 3, r + 2, 2);
        box(pine[0], x - r - 1, y - 9 + r * 3, r + 1, 1);
      }
    }
  }

  for (const level of route.slice(1)) {
    const path = journey((level - 1) as Sector, level);
    c.beginPath();
    for (const [x, y] of path) c.lineTo(x, y);
    c.lineWidth = 5;
    c.strokeStyle = trim.road;
    c.stroke();
    const open = level <= cleared + 1;
    c.strokeStyle = open ? trim.open : trim.dash;
    c.lineWidth = 2;
    if (!open) c.setLineDash([3, 3]);
    c.stroke();
    c.setLineDash([]);
  }

  // Pearl Street clock tower, Denver skyline, and Jeppesen's tent roof.
  for (const [x, y, h] of [[209, 32, 8], [219, 32, 17], [229, 32, 11],
    [206, 97, 14], [214, 97, 20], [222, 97, 26], [230, 97, 16], [238, 97, 11]]) {
    box(trim.edge, x, y - h, 9, h);
    box(trim.steel, x + 1, y - h + 1, 5, h - 1);
    for (let i = 3; i < h; i += 4) box(trim.light, x + 2, y - i, 4, 1);
  }
  box(trim.white, 221, 17, 5, 5);
  box(trim.edge, 223, 18, 1, 3);
  shape(trim.roof, [216, 16], [223, 9], [231, 16]);
  box(trim.steel, 221, 72, 9, 6);
  box(trim.white, 223, 71, 5, 1);
  box(trim.steel, 274, 62, 37, 7);
  box(trim.edge, 307, 45, 3, 19);
  box(trim.wall, 304, 45, 9, 5);
  box(trim.light, 305, 45, 7, 2);
  for (let i = 0; i < 3; i++) {
    const x = 279 + 12 * i;
    shape(trim.white, [x - 8, 64], [x, i === 1 ? 43 : 51], [x + 8, 64]);
    box(water[1], x - 3, 65, 6, 2);
  }
  // Gondola, Ski Train and the Royal Gorge bridge.
  box(trim.edge, 70, 29, 40, 1);
  for (const [x, y] of [[74, 36], [97, 33]]) {
    box(trim.edge, x + 4, 29, 2, y - 29);
    box(trim.edge, x - 1, y - 1, 12, 11);
    box(trim.roof, x, y, 10, 9);
    box(water[0], x + 1, y + 1, 8, 4);
  }
  box(trim.edge, 132, 94, 48, 2);
  for (const x of [132, 141, 150]) {
    box(trim.edge, x, 85, 9, 9);
    box(trim.white, x + 1, 85, 8, 1);
    box(water[1], x + 1, 87, 7, 2);
    box(trim.roof, x + 1, 90, 8, 1);
    box(water[3], x + 1, 91, 8, 2);
  }
  shape(trim.edge, [159, 84], [167, 84], [180, 91], [180, 94], [159, 94]);
  shape(trim.white, [160, 85], [167, 85], [178, 91], [160, 91]);
  shape(water[3], [160, 86], [166, 86], [172, 89], [160, 89]);
  box(trim.roof, 160, 90, 9, 1);
  box(water[2], 160, 91, 18, 2);
  box(water[0], 176, 91, 3, 1);
  box(trim.edge, 106, 143, 39, 3);
  for (let x = 107; x < 145; x += 4) box(trim.roof, x, 139, 1, 4);
  box(trim.wall, 106, 138, 39, 1);
  for (const x of [110, 139]) box(trim.wall, x, 132, 2, 21);
  // A prairie farmhouse and silo.
  for (const [x, y] of [[355, 55], [421, 150], [282, 273]]) {
    box(trim.wall, x - 9, y - 7, 18, 10);
    box(trim.light, x - 8, y - 6, 11, 7);
    box(trim.wall, x - 4, y - 3, 3, 5);
    box(trim.steel, x + 4, y - 13, 5, 14);
    box(snow[1], x + 4, y - 13, 2, 13);
    box(trim.roof, x + 3, y - 14, 7, 2);
    shape(trim.roof, [x - 11, y - 6], [x - 5, y - 11], [x + 1, y - 11], [x + 5, y - 6]);
  }
  // Wind pumps on the high plains.
  for (const [x, y] of [[320, 103], [262, 136], [237, 218], [376, 34], [422, 126], [334, 265]]) {
    box(trim.wall, x - 1, y, 3, 13);
    box(trim.white, x - 1, y, 1, 12);
    for (const side of [-1, 1]) {
      for (let i = 1; i < 6; i++) {
        box(trim.white, x + side * i, y + side * i, 3, 2);
        box(trim.white, x - side * i, y + side * i, 3, 2);
      }
    }
    box(trim.roof, x - 1, y - 1, 4, 4);
  }
  // A small four-point compass on the open prairie.
  for (let i = 0; i < 4; i++) {
    c.save();
    c.translate(300, 204);
    c.rotate(i * Math.PI / 2);
    shape(trim.edge, [-4, 0], [0, -14], [5, 0]);
    shape(i === 0 ? trim.roof : trim.light, [-3, 0], [0, -11], [0, 0]);
    c.restore();
  }
  box(trim.light, 298, 202, 4, 4);
  c.restore();
}
