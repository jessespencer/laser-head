import { glow, rect, type Context } from "./denver-sky-view";
import { wingGunner, type Wing } from "./formations";
import { mirror, pixelSprite } from "./guardians-view";

// The scarabs share the Sandwyrm's glazed plates and ivory hooks. Each row
// is the left half of a sprite. The wings beat behind a stationary face.
const wings = [
  [
    "##...........", "#W##.........", "#WCC##.......", "#CCCTB##.....",
    ".#CTTTTB#....", ".#TBCCCTB#...", "..#B#TTBB#...", "...#T#BB#....",
    "....#B##.....", ".....##......",
  ],
  [
    "....###......", "..##WCC##....", ".#WCCTTTB#...", "#CCTBBBCCT#..",
    "#TB##CTTB#...", "##.#TTBB#....", "...#BB##.....", "...###.......",
  ],
  [
    "......###....", "....##WCT#...", "...#WCTTB#...", "..#WCCTBB#...",
    ".#WCTBTB#....", ".#CT#BB#.....", ".#TB#B#......", ".#B#.#.......",
    ".##..........",
  ],
];
const escort = [
  ".......#", "......#C", ".....#WC", "....#CTB",
  "..##CTTB", ".#WCCT#T", ".#TTBBB#", "..###BBB",
  ".#B#WY##", ".#T#WYY#", "..#B#AO#", ".##TB###",
  ".#C#B#WT", "#C#.#Y#B", "##..#W##", "....#W#.",
  ".....#Y#", "......##",
];
const gunner = [
  "#..........#", "#W#.......#W", "#WY#.....#WC", "#WYA#...#CTT",
  ".#YAO###CTTB", ".#AO#WWCCBB#", "..#R#CTTB###", ".#YA#BB###RP",
  "#WO#TB##RPPP", "#A#CTB#RPLLP", "#O#TB##RPLLP", "##.#BC#RPLLP",
  "...#CTB#RPPP", "..#W#TB##RPP", ".#WY#BB#####", ".#Y##YW#CCTB",
  ".##.#WW#TB##", "....#WY###..", ".....#WY#...", "......###...",
];

function sprites(light: boolean) {
  const colors = {
    W: "#fffbe2", Y: "#ffe263", A: "#ff9c34", O: "#e04a25", R: "#770f3e",
    P: "#ff2160", L: "#ff9bb5", C: light ? "#55ffed" : "#72fff2",
    T: light ? "#009eac" : "#07b7bf", B: light ? "#144177" : "#215790",
  };
  return {
    fins: wings.map(rows => pixelSprite(rows.map(mirror), colors)),
    escort: pixelSprite(escort.map(mirror), colors),
    gunner: pixelSprite(gunner.map(mirror), colors),
    firing: pixelSprite(gunner.map(mirror), { ...colors, P: "#ff5586", L: "#fffde6", R: "#e01d5a" }),
  };
}
const daylight = sprites(true), dusk = sprites(false);
const wingHeight = [-10, -4, -1];

export function drawScarab(c: Context, wing: Wing, t: number, charge: number) {
  const art = document.documentElement.dataset.theme === "light" ? daylight : dusk;
  const armed = wingGunner(wing);
  const beat = Math.floor(t / 5) % 4;
  const frame = charge ? 0 : beat === 3 ? 1 : beat;
  c.drawImage(art.fins[frame], -13, wingHeight[frame]);
  if (!armed) {
    c.drawImage(art.escort, -8, -9);
    return;
  }
  c.drawImage(charge > 0.5 ? art.firing : art.gunner, -12, -10);
  // Look down the firing lane. Keep the pupil sharp inside the charge glow.
  if (charge) glow(c, "#ff1b6fb5", 0, 0, 5 + 6 * charge);
  const x = charge ? -3 : -2;
  rect(c, "#100921", x, -2, 2, 5);
  rect(c, "#fffbe2", x - 1, -2, 2, 2);
}
