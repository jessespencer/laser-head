import { geode, mirror, pixelSprite, sandstone, scoutColors, scoutPilot } from "./guardians-view";
import { rect, type Context } from "./denver-sky-view";

export const ink = "#101633",
  white = "#fffdeb",
  gold = "#ffcf26",
  red = "#fa3545",
  foam = "#a0fffa";
const colors: Record<string, string> = {
  "#": ink,
  w: white,
  y: gold,
  r: red,
  o: "#ff8438",
  R: "#a42040",
  p: "#ff7394",
  P: "#ff4296",
  c: "#ffe3a0",
  d: "#134759",
  v: "#077f84",
  g: "#29c587",
  l: "#c2f97f",
  f: foam,
  m: "#40517a",
  h: "#7197b2",
  i: "#b4dce0",
  k: "#38213e",
};

function sprite(rows: string[]) {
  const width = Math.max(...rows.map((row) => row.length));
  const pixels: [string, number, number, number][] = [];
  rows.forEach((row, y) => {
    for (let i = 0; i < row.length;) {
      let j = i + 1;
      while (row[j] === row[i]) j++;
      if (row[i] !== ".")
        pixels.push([colors[row[i]], i - Math.floor(width / 2), y - Math.floor(rows.length / 2), j - i]);
      i = j;
    }
  });
  return (c: Context, x = 0, y = 0) => {
    for (const [color, dx, dy, n] of pixels) rect(c, color, x + dx, y + dy, n, 1);
  };
}
export const raft = sprite([
  ".......#############.......",
  ".....##cyyyyyyyyyyyy##.....",
  "...##cyyyyy###yyyyyyyo##...",
  "..#cyyyoooo###ooooooyyyo#..",
  ".#cyyo###############oyyo#.",
  ".#yyokkkkkkkkkkkkkkkkkoyy#.",
  "#cyyo#mmmmmmmmmmmmmmm#oyyo#",
  "#yyyo#mmmmmmmmmmmmmmm#oyyo#",
  "#yyyo#hhhhhhhhhhhhhhh#oyyo#",
  "#mmmk#mmmmmmmmmmmmmmm#kmmm#",
  "#####kmmmmmmmmmmmmmmmk#####",
  "#cyyo#hhhhhhhhhhhhhhh#oyyo#",
  "#cyyo#mmmmmmmmmmmmmmm#oyyo#",
  "#cyyo#kkkkkkkkkkkkkkk#oyyo#",
  ".#yyy################oyyo#.",
  ".#cyyycccc###cccccccyyyyo#.",
  "..#yyyyyyy###yyyyyyyyyyo#..",
  "...#oyyyyy###yyyyyyyyoo#...",
  "....##ooooooooooooooo##....",
  "......###############......",
]);
export const helmet = sprite([
  ".....#######.....",
  "...##prrrrrR##...",
  "..#pwwrrrrrrRR#..",
  ".#pwwrr#r#rrrRR#.",
  ".#prrrr#r#rrrRR#.",
  "#prrrrrrrrrrrRRR#",
  "#rrrRRRRRRRRRRRR#",
  "#RR############R#",
  "#R#...........#R#",
  ".#.............#.",
]);
// The shards and molten eyes use the same palette as the Flatirons guardians.
const invader = {
  ...scoutColors, C: geode.C, T: geode.T,
  A: geode.L, V: geode.M, D: geode.B, S: geode.S,
  H: sandstone.L, F: sandstone.M, K: sandstone.B,
  R: sandstone.R, O: sandstone.O, Y: sandstone.Y, P: colors.P,
  i: colors.i, h: colors.h, m: colors.m,
};
function monster(rows: string[], palette = invader) {
  const image = pixelSprite(rows, palette);
  return (c: Context, x = 0, y = 0) =>
    c.drawImage(image, x - Math.floor(image.width / 2), y - Math.floor(image.height / 2));
}

// Riftmaw's eye warms from its shielded blue to the same molten colour
// as its two fin crystals. Keep the crown and tentacles in both frames.
const mantle = [
  ".................#",
  "................#W",
  ".........#.....#WC",
  ".........#W#...#WC",
  ".........#WC#.#WCC",
  "....#....#WCC##CCT",
  "....#W#..#WCCT#CTT",
  "....#WC##ACCTTAVVV",
  ".....#CCAVVVVAAVVD",
  ".....#TAVVDDVDDDDD",
  "....#AAVDDSS######",
  "...#AVVDS###RRROOO",
  "...#VVD##ROYHWWYY#",
  "..#AVD##ROYWWHYY##",
  "..#VDC#ROYYWWYYY##",
  "..#DDS#ROYYYYYYY##",
  "..#SDS##ROYYYYYYY#",
  "...#SDD##ROOYYYYYY",
  ".##.#SDDD###ROOOOO",
  "#AC##AVVDSSS######",
  "#CV#AVVD##SDDDDDDD",
  "#TDAVVD#..#S#WW###",
  ".#VVDS#.##AV#W##PP",
  "..###..#AVVD#S#PPP",
  "......#AVVD#SD####",
  ".....#AVVD#SDD#CVV",
  "...##AVVD#SDV#.#CV",
  "..#CCAVD#SDV#...#T",
  "..#TAVD#.#TC#....#",
  "...#SD#...##......",
  "....##............",
].map(mirror);
export const riftmaw = monster(mantle);
export const shielded = monster(mantle, {
  ...invader, R: geode.S, O: geode.B, Y: geode.T, H: geode.C,
});

// Right fin. The long swept point curls forward around a glowing organ.
export const fin = monster([
  "................................#.",
  "..............................##C#",
  "............................##WCT#",
  "..........................##WCCTT#",
  "........................##WCCTTA#.",
  ".....................###WCCTTAAV#.",
  "..................###WWCCCTAAAVD#.",
  "...............###AACCTTTAAAVVVD#.",
  "............###AAVVTTTTAVVVVVVD#..",
  "..........##AACCTVVVVAVVVDVDDSD#..",
  ".......###AACCTVVVDVVDVDDDCSDD#...",
  ".....##AAAAVVVDVDDDDDDDDDCTDSD#...",
  "..###AAVVVVVVDDDSSSSSSSSCTDDS#....",
  "##AAVVVVVVVDDSSSSSSSSSSSTVVS#.....",
  "AVVVVDDDDDDSSSSSSSSSSSSVVDDS#.....",
  "VDDDDSSSSSSSSSSSSSSSSSVVDDD#......",
  "DDDDDTCTSSSSSSSSSSSSSAVVDS#.......",
  "DDDSSTCTSSSSSSSSSSSSAVDDSS#.......",
  "SSSDDDDDSSSSSSSSSSSVVDDSS#........",
  "##SSDDVDSSSSSSSSSSAVDDSS#.........",
  "..##SSDDVDSSSSSSAVVDDS##..........",
  "....##SSDDVDSSAVVVDDSS#...........",
  "......##SSSDAVVVDDSS#.............",
  "........##SSDDDDSS##..............",
  "..........########................",
]);

export const finCrystal = monster([
  ".........#",
  "........#W",
  ".......#WH",
  "......#WHV",
  ".....#AHV#",
  "....#AVV#R",
  "...#AVV#RO",
  "..#AVD#ROY",
  ".#AVD#ROYW",
  "#CVD#ROYYW",
  ".#TVD#ROYW",
  "..#TVD#ROY",
  "...#TVD#RO",
  "....#DVD#R",
  ".....#DVD#",
  "......#DVD",
  ".......#DD",
  "........#S",
  ".........#",
].map(mirror));

export const riftling = monster([
  ".........#..", "...#....#W#.", "...#W#..#WC#", "...#WC##WCC#", "....#CTACTTA",
  "...#AAVVVVVD", "..#AVVDD####", "..#VD##ROYY#", ".#VD#ROYWWY#", ".#DS#ROYYYY#",
  ".#SD##ROOOYY", "..#SDD######", ".#AVVDSDDDDD", "#AVV#DV#W##P", "#VV#AVD####P",
  "#VD#VD#SDVVV", ".#CTD#.#CTD#", "..###...###.",
].map(mirror));

export const trout = sprite([
  "....................#######..............",
  "..................##lvvgvdd#.............",
  ".................#lvvgvgvddd#............",
  "...........########dddddddddd#####.......",
  ".........##llgggggggggggggggggvvdd##.....",
  ".......##llggdgggdggdggggdggdgggvvvd#....",
  "......#llggggggdggggggdgggggggggggvvd#...",
  ".....#lgggg####ggggdgggggggggggggggvd#...",
  "....#lgggggwwww###ggggggggggdgggggggv#...",
  "...#lggggggwrr##ww#gggggggggggggggvvvd#..",
  "..#fgggggggwrr##ww#ggg#pppppppppppppvv#..",
  ".#fggg#ggggwwwwww#gggg#pPPPPPPPPPPPppp#..",
  ".#pggggggggg####ggpppp#PPpPPpPPpPPpPPP#..",
  "..#pppppppppppppppPPPP#ppppppppppppppp#..",
  "...#############ppppp#fff#####fffffffi#...",
  "......#w#w#w#w##fffff#ff#ivvvd##ffffi#....",
  ".....#Rkkkkkkkk#ffff#ffff#ivvvvd#wwi#.....",
  "....#rrrRRRRR#ffffff#wwwww#######wi#......",
  "...#w#w#w#w##ffffff#wwwwwwwwwwwwii#.......",
  "..#wwwwwwwwwwwwwwwwwwwwwwwwwwiii##........",
  "...##wwwwwwwwwwwwwwwwwwwwiiii###..........",
  ".....########################.............",
]);
export const fish = monster([
  ".......#..#.....",
  "......#C##T#...#",
  "....##AVVDD#..#C",
  "..##AVVDDDDD##CT",
  ".#AV###DSSSSD#TT",
  "#VD#WY#VPPPPPDD#",
  "#SS###PPVVVD#CTT",
  ".#W#W#CCTT##.#CT",
  "..#######.....##",
]);

// A crag golem hurls fish and a horned sandstone sentinel casts boulders.
export const golem = monster([
  "..#...#.", "..#W.#W#", ".#WC##WC", ".#CCT#CT", "..#TAAVV", ".#AVVDDD",
  ".#VD####", "#VD#CWCC", "#DS##TCC", ".#AVD###", "#AV#SVDT", "#VD#DS#C",
  "#SD#SVVD", ".##.#DD#", ".....##.",
].map(mirror));
export const ram = monster([
  "...###...", "..#WHF##.", ".#HF#KFH#", "#HF#.#KF#", "#FK#.#HFH", ".#K##HF##",
  "..##FK#RY", "....#K#OY", "...#FKK##", "..#HK#SFF", "..#K#.#KS", "...#...##",
].map(mirror));
export const raider = monster([
  ...scoutPilot,
  "...#SSRRSS#...",
  "..#BM#OO#MB#..",
  "...##SSSS##...",
  ".....####.....",
], { ...invader, ...scoutColors });
export const turtle = monster([
  "......##.", ".....#LM#", ".##.#B#YY", "#LC##BB##", "#MT#AVVVA", ".#BVD#CC#",
  "..#D#CWWC", ".#BVD#CC#", "#MT#SVVVD", "#L#.#SSSS", ".#...####",
].map(mirror));
export const rock = sprite([
  "......######.....",
  "....##iiihhh#....",
  "...#iihhhmmm##...",
  "..#ihhhhmmmmmm#..",
  ".#ihhhmmmmmmmmd#.",
  ".#hhhmmhhmmmdmd#.",
  "#hhmmmhmmmmdmddd#",
  "#hmmmmmmmddddddd#",
  ".#mmmmmdddddddd#.",
  "..#############..",
]);
export const nugget = sprite([
  "...###..",
  ".##cyy#.",
  "#cwwyyy#",
  "#cwyyyo#",
  ".#yyyo#.",
  "..#oo#..",
  "...##...",
]);

export function timber(c: Context, x: number, y: number, w: number) {
  rect(c, ink, x, y, w, 7);
  rect(c, "#9a402a", x + 1, y + 1, w - 2, 5);
  rect(c, "#ed823a", x + 1, y + 1, w - 2, 2);
  rect(c, "#ffcb65", x + 2, y + 1, w - 5, 1);
  rect(c, "#682543", x + 4, y + 4, w * 0.4, 1);
  for (const dx of [1, w - 4]) {
    rect(c, "#632534", x + dx, y + 1, 3, 5);
    rect(c, "#ffb751", x + dx, y + 2, 2, 3);
  }
}
