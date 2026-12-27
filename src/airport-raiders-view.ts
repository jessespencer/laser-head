import { glowingSprite } from "./enemies-view";
import { mirror, pixelSprite } from "./guardians-view";

// The agents have a reptile's snout above a suit and tie, with jet packs
// keeping them aloft. The same hot lamps mark gunners in each formation.
function lizard(flap: boolean) {
  return [
    "......##..##..",
    ".....#LL##MT#.",
    "....#LLLMMMT#.",
    "..##MM###MMB#.",
    ".#LMM#Y#Y#MB#.",
    "#LMMM#W#Y#TB#.",
    "#T#TTT###BTB#.",
    ".#######MMB##.",
    flap ? "R#W#W#MTTB#V##" : "..#WW#MMTB#V##",
    ".#######W#VSL#",
    "..#MM#VWRWBSB#",
    ".#LL##V#R#B##.",
    "..##.#BV#BV#..",
    flap ? ".....##Y##Y#.." : ".....#O###O#..",
    flap ? "......#O..O#.." : "..............",
  ];
}

function gargoyle(flap: boolean) {
  const wings = flap
    ? ["##..", "#L##", "#WLL", "#LSS", "#SLV", "#VV#", "#V#.", ".#.."]
    : ["..##", ".#LL", "#LSV", "#SV#", "#V#.", "##..", "#..."];
  return [
    "....#...", "....#L#.", "....#WS#", "....#LLS", "....#SVL", "....#R#S",
    "....#RR#", "....#SSV", "....##W#", "....#VW#", "....#LSV", "...#WL#S",
    "...#SV##", "....##..",
  ].map((row, y) => {
    const wing = wings[y - (flap ? 1 : 4)];
    return mirror(wing ? wing + row.slice(4) : row);
  });
}

function eye(flap: boolean) {
  return [
    ".......##.......",
    "......#YY#......",
    "......#WO#......",
    flap ? "..Y..#WYYO#..Y.." : ".....#WYYO#.....",
    "....#WY##YO#....",
    "...#WY#CC#YO#...",
    flap ? "..#WY#C#WC#YO#.." : "..#WY#CW#C#YO#..",
    "..#Y#WT##TW#O#..",
    "..#OY#WTTC#OO#..",
    ".#WYYO####OYYO#.",
    ".#YOYYYYYYYYOO#.",
    "#WO##OO##OO##OO#",
    "#YYRRYYRRYYRRYY#",
    ".##############.",
  ];
}

function ufo(flap: boolean) {
  return [
    "......##", "....##WC", "...#WC##", "...#C#GG", "...#B#M#",
    "...#V#MM", "..#WSV#T", ".#WSSLL#", flap ? "#WSLLSRR" : "#WSRRSLV", "#VV##VVR",
    ".###SLLS", "...#####", flap ? "....#C#." : "....#W#.", flap ? ".....#.." : "........",
  ].map(mirror);
}

const sprites = { lizard, gargoyle, eye, ufo };
type Kind = keyof typeof sprites;
const glow = { lizard: "#38e460", gargoyle: "#a997ff", eye: "#ffba39", ufo: "#29ebfc" };
const cache = new Map<string, HTMLCanvasElement>();

export function drawRaider(
  c: CanvasRenderingContext2D, kind: Kind, x: number, y: number, flap: boolean, hit: number, gunner: boolean,
) {
  const key = `${kind}-${flap}-${!!hit}-${gunner}`;
  let art = cache.get(key);
  if (!art) {
    const sprite = pixelSprite(sprites[kind](flap), {
      W: "#ffffed", Y: "#ffeb56", O: "#ef8327", R: gunner ? "#ff3957" : "#7bfffd",
      G: "#b0ff8c", T: "#05946d", C: "#3feaff", B: "#24488e", V: "#42366f",
      L: kind === "lizard" ? "#b0ff8c" : "#ceceff",
      M: "#57df5c", S: "#817fbd",
    });
    art = glowingSprite(sprite, gunner ? "#ff633c" : glow[kind], hit ? "#fff" : "");
    cache.set(key, art);
  }
  c.drawImage(art, Math.round(x - art.width / 2), Math.round(y - art.height / 2));
}
