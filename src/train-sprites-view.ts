import { glowingSprite } from "./enemies-view";
import { mirror, pixelSprite } from "./guardians-view";
import { reducedMotion } from "./flatirons-view";

const palette = {
  W: "#fffeea", C: "#83ffff", T: "#14bcec", B: "#2760b3", S: "#24214e",
  L: "#c4def8", M: "#7384ad", D: "#424367", Y: "#fff374", O: "#ff9d32",
  R: "#fd3636", A: "#a41e3d", H: "#843826", F: "#d06529", P: "#ff48a2",
  V: "#9928b1", G: "#78fc77",
};

// Mirror individual feathers around the white hood and hooked beak.
const eagle = [
  "..............", "..............", "..............", "..............",
  "...........###", "..........#WWW", ".........#WWWW", ".........#LWWW",
  ".........##LLW", ".........#O##L", ".........##Y#Y", "........#LW#YO",
  "........#WWL#O", ".......#LLWWL#", ".......#H#LL#L", "........#H#LM#",
  "........#FH#MH", ".........#HHHH", ".........#O###", "........#YO#..",
  "........#O#O#.", ".........#.#..",
];
const feathers = [
  "#", "#Y##", "#OOF###", ".#YOFFH##", ".#OOOFFHH#",
  "..#OOFFHF#", ".#OFFHFHH#", "..##FHFHH#", "...#HFHHH#",
  "....##HHD#", "......###",
];
function wings(raised: boolean) {
  return eagle.map((row, y) => {
    const wing = feathers[raised ? y : 20 - y];
    return mirror(wing ? wing + row.slice(wing.length) : row);
  });
}

const bandit = [
  "........#######.........",
  ".......#FOOFFFH#........",
  ".......#OFHHHHH#........",
  "......#RRYOYRRRA#.......",
  "...###HHHHHHHHHHH###....",
  "...#FOOOFFFFFFHHHHH#....",
  "....###############.....",
  "......#DD#####DD#.......",
  "......##YY###YY##...#...",
  "......#S##SSS##S#..#Y#..",
  ".....##RRRRORRRA#.#OR#..",
  "....#HH#ARRRRRA#H##WW#..",
  "...#FOHH#AARRA#HF#RRRA#.",
  "...#FFHHH#AA#HHHF#RYRA#.",
  "...#DMM#HH##HH#MM#RRRA#.",
  "....###SS#YO#SS###S##...",
  "..####################..",
  ".#WYYYYYYYYYYYYYYYYYYO#.",
  ".#FOOOO#DDDDD#OOOOOFFH#.",
  "..####################..",
  "...#MMD#........#MMD#...",
  "...#DWS#........#DWS#...",
  "....###..........###....",
];
const boarder = [
  "..........#####.........",
  ".........#WPPPP##.......",
  "........#WPPPPPVV#......",
  ".......#PPPVVVVVVV#.....",
  ".......##########V#.....",
  "......#WWCCCTTTS###.....",
  "......#WCCCTTTBB##......",
  ".......########SS#...##.",
  "........#SSDDSSS##..#P#.",
  ".......##PPPPPPPP###PV#.",
  "....###CC#VVV###VVVV##..",
  "..##WCCTTT#V#CTT####....",
  ".#SS#TTB#TT#TT##SS#.....",
  "..#######TTTBB####......",
  "......##SSBSSS#.........",
  ".....#VDDS#VVVD#........",
  ".....#SSS#.#VVD#....###.",
  "....#WWM#..#SSS#...#CG#.",
  ".##.#####..#WLM####CG#..",
  "#WG#########CCCGGGGG#...",
  ".#CCCCGGGGGG########....",
  "..##########............",
];
const raiders = {
  eagle: { frames: [wings(true), wings(false)], color: "#ff9933" },
  bandit: { frames: [bandit], color: "#ff5031" },
  boarder: { frames: [boarder], color: "#26dfff" },
};

const cache = new Map<string, HTMLCanvasElement>();
export function drawRaider(c: CanvasRenderingContext2D, kind: keyof typeof raiders, tick: number, hit = false, size = 1) {
  const { frames, color } = raiders[kind];
  const pose = reducedMotion.matches ? 0 : Math.floor(tick / 9) % frames.length;
  const key = kind + pose + (hit ? "-hit" : "");
  let sheet = cache.get(key);
  if (!sheet) {
    sheet = glowingSprite(pixelSprite(frames[pose], palette), color, hit ? "#fff" : "");
    cache.set(key, sheet);
  }
  // Two route units per pixel cell match Level 1 at desktop scale.
  const w = sheet.width * size / 1.5, h = sheet.height * size / 1.5;
  c.drawImage(sheet, -w / 2, -h / 2, w, h);
}
