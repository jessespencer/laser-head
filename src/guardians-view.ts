import type { TankAttack } from "./tank";
import type { EnemyType } from "./types";

export type Guardian = Exclude<EnemyType, "tank"> | TankAttack["variant"];

export function mirror(row: string) {
  return row + [...row].reverse().join("");
}

export function pixelSprite(rows: string[], palette: Record<string, string>) {
  const canvas = document.createElement("canvas");
  canvas.width = rows[0].length;
  canvas.height = rows.length;
  const c = canvas.getContext("2d")!;
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const key = row[x];
      if (key === ".") continue;
      c.fillStyle = key === "#" ? "#100921" : palette[key];
      c.fillRect(x, y, 1, 1);
    }
  });
  return canvas;
}

const firefly = [
  "....#..",
  "....L#.",
  ".....##",
  "....#LM",
  "....#MB",
  "...#B##",
  "...#WW#",
  "...#BY#",
  "....#B#",
  "....#LY",
  "....#YW",
  ".....#Y",
  "......#",
  ".......",
];
const bat = [
  ".........",
  ".....#...",
  ".....C#..",
  ".....#T##",
  ".....#LLM",
  ".....#MBB",
  "....#B###",
  "....##WC#",
  "....#B#C#",
  ".....#BB#",
  ".....#W##",
  "......#TS",
  ".......#B",
  "........#",
  ".........",
  ".........",
  ".........",
  ".........",
];
const wings = {
  scout: ["##..", "#WL.", "#WLL", ".#LM", ".#MB", "..#B"],
  drone: ["..###", ".#LCM", "#LCTM", "#CTMB", "#TMB#", "#MB#.", "#B#..", "#...."],
};

function flyingSprite(kind: "scout" | "drone", raised: boolean) {
  const wing = wings[kind];
  const top = raised ? 1 : kind === "drone" ? 6 : 4;
  return (kind === "scout" ? firefly : bat).map((row, y) => {
    const feathers = wing[y - top];
    if (!feathers) return mirror(row);
    const span = raised || kind === "drone" ? feathers.length : feathers.length - 1;
    return mirror(feathers.slice(0, span) + row.slice(span));
  });
}

const mine = [
  "......#......",
  "..#..#Y#..#..",
  ".#R##ROR##R#.",
  "..#ORYRYRO#..",
  "..#RBBYBBR#..",
  ".#OB#####BO#.",
  "#YRR#WWW#RRY#",
  ".#OB#WWW#BO#.",
  "..#RB###BR#..",
  "..#ORYRYRO#..",
  ".#R##ROR##R#.",
  "..#..#Y#..#..",
  "......#......",
];

// Each cell is three pixels at game scale. The sentinel's tilted sandstone
// plates echo the ridge. The golem's wider silhouette frames its fan of shards.
const sentinel = [
  "..............###.......",
  ".........##..#LM#.......",
  "........#L#.#LMB#..##...",
  ".......#LM##LMMB###L#...",
  "......#LMB#LMMBB#LMB#...",
  "....##LMBxLMMBBBMMBB#...",
  "...#LLMMMLMMBBxMMBBS#...",
  "..#LMMMMMMBBBxxMBBS#....",
  "..#MLLMMBBBBxBBBBSS#....",
  "..#BMMB########BSSS##...",
  "...#BB##RYYYYR##S#BBS#..",
  "...#x##RYWYYWYR###MBS#..",
  "..#MB#RYWW##WWYR#MBB#...",
  "..#BS#RYWW##WWYR#BBS#...",
  "..#SS##RYWWWWYR##SS#....",
  "...##S##RYYYYR##S##.....",
  ".....#BS######SxB#......",
  "....#LMBBOOOOBBMBS#.....",
  "....#MBBxBBBBSBxSS#.....",
  ".....#BS#MBBSS#SS#......",
  "......##.xMBS#.##.......",
  ".........#BS#...........",
  "..........##............",
  "........................",
];

// Left half, reflected around the central crystal.
const golem = [
  "...........#",
  "..........#W",
  ".....##..#WC",
  "..##.#W#.#WC",
  "..#W##WC##CT",
  "..#CW#CT##CT",
  "...#CTCT#TTL",
  "...#CTB#LLMM",
  "....#B#LMMxM",
  "..###S#MBBSB",
  ".#LLM##S####",
  "#LMMBS##WCC#",
  "#MMxBS##STWC",
  "#MBxS#MB####",
  "#BBS##BS#TTW",
  ".###.#S#TCWW",
  ".#LL#.#STCWW",
  "#LMMB##BSTCC",
  "#MMBS##BxSTT",
  "#BxBS#.#BS##",
  "#BSS#...#BSS",
  ".###.....###",
  "............",
  "............",
].map(mirror);

export const sandstone = {
  L: "#ffdc91",
  M: "#ff9954",
  B: "#b74b3b",
  S: "#602843",
  R: "#ff341f",
  Y: "#ffbf1d",
  W: "#fffed7",
  O: "#ff6c1b",
};
export const geode = {
  L: "#c6a3ff",
  M: "#8462ba",
  B: "#503887",
  S: "#2f205b",
  T: "#1983ed",
  C: "#23f5ff",
  W: "#eeffff",
};

export const scoutColors = {
  L: "#adff94", M: "#48de66", B: "#139069", Y: "#faff3b", W: "#ffffd6",
};

// The small, front-facing scouts riding the invaded ski and river equipment.
export const scoutPilot = [
  ".##.....", "#YY#....", ".##B####", "..#BLLLL", "..#LLMMM", ".#LMMYMM",
  "#LM###MM", "#BM#WW##", ".#B##YY#", "..#BM###", "...#BMMM", "....#BBB", ".....###",
].map(mirror);

// The alternate frame is a wingbeat, a geode blink or a charge, never
// a change to position, hitbox or attack timing.
export function guardianSprite(kind: Guardian, active: boolean, damaged: boolean) {
  if (kind === "bomb") return pixelSprite(mine, { ...sandstone, W: active ? "#ff2635" : "#fff9ad" });
  if (kind === "scout") return pixelSprite(flyingSprite(kind, active), scoutColors);
  if (kind === "drone")
    return pixelSprite(flyingSprite(kind, active), {
      ...geode,
      L: "#9fcfff",
      M: "#4866da",
      B: "#343290",
    });
  const hunter = kind === "hunter";
  const palette: Record<string, string> = hunter ? { ...sandstone } : { ...geode };
  palette.x = damaged ? (hunter ? "#ffbe38" : "#78ffff") : palette.S;
  if (active) {
    if (hunter) Object.assign(palette, { R: "#ff991a", Y: "#ffff8a", O: "#fff790" });
    else Object.assign(palette, { T: "#25efff", C: "#eeffff" });
  }
  return pixelSprite(hunter ? sentinel : golem, palette);
}
