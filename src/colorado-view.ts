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

  function river(...points: Point[]) {
    for (const [index, size] of [9, 7, 5, 2].entries()) {
      c.strokeStyle = index === 0 ? grass[4] : water[3 - index];
      c.lineJoin = "round";
      c.lineWidth = size;
      c.beginPath();
      for (const [x, y] of points) c.lineTo(x, y);
      c.stroke();
    }
  }
  river([99, 13], [76, 34], [64, 34], [33, 65], [16, 65], [-15, 96]);
  river([231, 92], [266, 57], [266, 32], [283, 15], [317, 15], [347, -15]);
  river([109, 104], [103, 110], [103, 128], [138, 163], [184, 163],
    [192, 155], [235, 155], [263, 183], [293, 183], [320, 210], [361, 210]);
  river([57, 173], [80, 196], [80, 216], [110, 246]);
  river([244, -58], [277, -25], [277, 21]);

  function peak(x: number, y: number, h: number) {
    const half = Math.round(h * 0.83);
    const top = y - h;
    shape(rock[3], [x - half - 2, y], [x - 1, top - 2], [x + 1, top - 2], [x + half + 3, y]);
    shape(rock[2], [x - half, y], [x, top], [x + half, y]);
    shape(rock[0], [x - half, y], [x, top], [x - 3, y - 8], [x - 9, y - 6], [x - 8, y]);
    shape(rock[1], [x - half + 3, y], [x - 6, y - 12], [x - 7, y - 5], [x, y - 10], [x - 3, y]);
    shape(rock[3], [x + 3, y], [x, top + 3], [x + 7, y - 6], [x + 10, y - 8], [x + half, y]);
    if (h < 15) return;
    const cap = Math.round(half * 0.54);
    shape(snow[0], [x - cap, top + cap + 2], [x, top], [x + cap, top + cap + 2],
      [x + 3, top + cap - 1], [x, top + cap + 3], [x - 2, top + cap - 2]);
    shape(snow[2], [x, top], [x + cap, top + cap + 2], [x + 3, top + cap - 1], [x, top + cap + 3]);
  }
  for (const [x, y, h] of [
    [-25, 21, 30], [-8, 112, 20],
    [0, 31, 24], [17, 39, 22], [36, 34, 27], [52, 44, 19], [71, 18, 23],
    [94, 25, 29], [125, 19, 26], [113, 33, 20], [143, 20, 15], [82, 52, 19], [99, 51, 24],
    [15, 100, 22], [32, 111, 18], [68, 116, 25], [48, 116, 18], [56, 117, 33],
    [89, 114, 24], [123, 126, 17], [141, 137, 23], [161, 143, 27], [174, 144, 17],
    [191, 172, 26], [207, 179, 17], [203, 204, 25], [182, 221, 19], [207, 236, 27],
    [7, 194, 33], [39, 194, 20], [26, 201, 34], [56, 212, 23], [9, 227, 28],
    [-23, 206, 27],
    [88, 193, 19], [106, 202, 25], [97, 214, 17], [125, 235, 30],
    [22, 257, 27],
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
  function grove(a: number, b: number, count: number) {
    for (let i = 0; i < count; i++) {
      const x = a + (i * 13 + Math.abs(b)) % 35 - 17;
      const y = b + (i * 5 + Math.abs(a)) % 13;
      box(pine[3], x - 1, y - 2, 2, 4);
      box(pine[0], x, y - 11, 1, 2);
      for (let r = 0; r < 3; r++) {
        box(pine[3], x - r - 1, y - 9 + r * 3, 3 + 2 * r, 3);
        box(pine[1], x - r - 1, y - 9 + r * 3, r + 2, 2);
        box(pine[0], x - r - 1, y - 9 + r * 3, r + 1, 1);
      }
    }
  }

  for (const [a, b, count] of [
    [-12, 46, 12], [140, -10, 15], [262, 3, 9], [227, -11, 16],
    [24, 45, 10], [45, 51, 10], [53, 18, 9], [145, 12, 9], [181, 20, 11], [210, 9, 9],
    [14, 61, 5], [78, 78, 13], [126, 49, 10], [140, 69, 10], [184, 77, 7],
    [60, 148, 10], [87, 160, 7], [90, 177, 12], [149, 144, 6], [182, 123, 7],
    [228, 135, 11], [264, 111, 6], [267, 70, 4], [74, 227, 18], [135, 225, 6],
    [227, 213, 12], [248, 199, 8], [43, 225, 22], [315, 163, 9], [306, 124, 5],
    [353, 63, 6],
  ]) grove(a, b, count);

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
  box(trim.edge, 70, 32, 40, 1);
  for (const [x, y] of [[74, 38], [97, 35]]) {
    box(trim.edge, x + 4, 32, 2, y - 32);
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
  for (const [x, y] of [[314, 91], [269, 140], [237, 218], [376, 34], [422, 126], [334, 265]]) {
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
