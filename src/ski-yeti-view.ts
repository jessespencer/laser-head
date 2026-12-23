import { mirror, pixelSprite } from "./guardians-view";
import type { YetiAttack } from "./ski-route";

type Context = CanvasRenderingContext2D;
const palette = {
  W: "#fffef8", I: "#abf4ff", B: "#62bde8", D: "#4164a5", S: "#2a3672",
  Y: "#fff095", G: "#ffbe42", O: "#b65937", R: "#ff3046", P: "#972455",
};

// Use the guardians' one-cell ink at the scale of the river bosses.
// Center the mirrored pieces on the seam between the two eyes.
function symmetric(rows: string[]) {
  const half = Math.max(...rows.map(row => row.length));
  return pixelSprite(rows.map(row => mirror(row.padStart(half, "."))), palette);
}

const brow = symmetric([
  "..##...........",
  ".#Y#.........##",
  ".#YG#.....###WI",
  "#YGO#...##WWWWW",
  "#GOY#..#WWWIWWW",
  "#OYG###IWWWWWWW",
  ".#YGO#WIW##WWWW",
  "..###IW#SSS##WI",
  "..#YG#I#RYR###B",
  "...#O#I#RWWYR##",
  "....#WB##RRR#SD",
  "....#WIDSS##BBB",
  "....#IWBDD#####",
]);
const dazed = symmetric([
  "#YSY##SB",
  "#SYSS#SS",
  "#YSY##SD",
]);

function muzzle(open: number) {
  return symmetric([
    "#IWB#####",
    ".#B#WW#W#",
    ".#D#WI#P#",
    ...Array<string>(open).fill(".#D#WPPPP"),
    "..##PPRRR",
    "..#IW####",
    "...#IWIIW",
    "....##BIW",
    "......###",
  ]);
}
const jaws = [muzzle(0), muzzle(1), muzzle(2)];

const chest = symmetric([
  "....########",
  "..##WWWWIIII",
  ".#WWWWIIIBBB",
  "#WIWWIIIIIBB",
  "#IWWIBBBBBBB",
  "#IWIBDDDDDDD",
  "#BWIIBBBBBBB",
  ".#IBWIIIBBII",
  ".#B#IWIIWIWI",
  "..#D#IBWIIWI",
  "...#D#BIBIBI",
  "....#DSBDBDB",
  "....#SSDSDSD",
  ".....#######",
]);
const foot = pixelSprite([
  "..######.",
  ".#BIIIB#.",
  ".#IBBBD#.",
  ".#IBBDS#.",
  ".#BBDSD#.",
  ".#######.",
  "#YG#YG#G#",
  "#########",
], palette);
const shoulder = pixelSprite([
  ".....####..",
  "...##WWWI#.",
  "..#WWWIWWI#",
  ".#IWIIIIWB#",
  ".#WWIBWII#.",
  "#IWIB#IBB#.",
  "#BIB#D#B#..",
  ".#B#DD##...",
  "..####.....",
], palette);
const fist = pixelSprite([
  "..######..",
  ".#WIWIIB#.",
  "#IWIBWIB#.",
  "#BI#BIB##.",
  ".##S####D#",
  "#BDBDB#IB#",
  "#DSDSD#DD#",
  "#G#G#G###.",
  "#######...",
], palette);

const poses = new Map<string, HTMLCanvasElement>();
function pose(attack: YetiAttack, step: number, hit: boolean) {
  const key = attack + step + Number(hit);
  const cached = poses.get(key);
  if (cached) return cached;
  const image = document.createElement("canvas");
  image.width = 42;
  image.height = 32;
  const c = image.getContext("2d")!;
  const crash = attack === "crash";
  const swing = [0, 1, 2, 1, 0, -1, -2, -1][step];
  const drop = crash ? 4 : attack === "throw" ? 2 : Math.floor(Math.abs(swing) / 2);
  c.translate(image.width / 2, 0);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.drawImage(foot, -10, 23 - Math.max(0, side * swing));
    c.translate(0, drop);
    if (attack === "run") {
      c.drawImage(fist, -20, 15 + side * swing);
      c.drawImage(shoulder, -20, 9);
    } else {
      c.scale(1, -1);
      c.drawImage(shoulder, -20, -17);
      c.drawImage(fist, crash ? -21 : -19, crash ? -12 : -9);
    }
    c.restore();
  }
  c.translate(0, drop);
  c.drawImage(chest, -chest.width / 2, 11);
  c.drawImage(brow, -brow.width / 2, 0);
  if (crash) c.drawImage(dazed, -dazed.width / 2, 8);
  const jaw = jaws[crash ? 2 : Math.abs(swing)];
  c.drawImage(jaw, -jaw.width / 2, 13);
  if (hit) {
    c.resetTransform();
    c.globalCompositeOperation = "source-atop";
    c.fillStyle = "#ffcab6ad";
    c.fillRect(0, 0, image.width, image.height);
  }
  poses.set(key, image);
  return image;
}

export function drawYeti(
  c: Context, x: number, y: number, size: number, frame: number, hit: boolean, attack: YetiAttack,
) {
  const image = pose(attack, Math.floor(frame / 4) % 8, hit);
  const width = Math.round(size * image.width / image.height);
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(image, Math.round(x - width / 2), Math.round(y - size), width, Math.round(size));
  c.restore();
}
