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
const chassis = [
  "######################",
  "#WLLLLLLLLLLLLLLLLLLM#",
  "#MDDDDDDDDDDDDDDDDDDM#",
  ".#MM#DDDDDDDDDDDD#MM#.",
  ".#LD#MSSSSSSSSSSM#DL#.",
  "..#M#DMMDDDDDDMMD#M#..",
  "..#D#SSSSSSSSSSSS#D#..",
  "...################...",
  "..#LMM#........#LMM#..",
  "..#MWS#........#MWS#..",
  "...###..........###...",
];
const cart = [
  ".........####.........",
  ".......##YWWY##.......",
  "......#YOYWWYOO#......",
  ".....#YYO####OOF#.....",
  ".....#OOOFFFFFHH#.....",
  "....#YYOOOOOOOOOF#....",
  ".....############.....",
  ".....#D#RRYYRR#D#.....",
  "....#MM#S####S#MM#....",
  "....#LD#DDSSDD#DL#....",
  "....#DD##MMMM##DD#....",
  ...chassis,
];
const coal = [
  "..........#...........",
  "........#.#Y#.........",
  ".........#WO#.........",
  ".........#F#..........",
  "....##############....",
  "....#WRO#WRO#WROA#....",
  "....#ORA#ORA#ORAR#....",
  "....#RRA#RRA#RRAA#....",
  "....#YYYYYYYYYYYO#....",
  "....#RRA#RRA#RRAA#....",
  "....#RAA#RAA#RAAA#....",
  ...chassis,
];
const grate = [
  "....#######",
  "...#LLLMMMM",
  "..#M#######",
  "..#D#ORYYO#",
  "..#D#######",
  "..#M#RYWWY#",
  "..#D#######",
  "..#M#ORYYO#",
  ".#LDM######",
  ".#M#SMMMMMM",
  ".#D#DDSSSSS",
  "#LL########",
  "#M#YY##YY##",
  "#D#O##YO##Y",
  "#S#########",
  "###########",
].map(mirror);
const gun = [
  ".........###########...",
  "........#LLMMMMMMMMD#..",
  "........##DDDDDDDD##...",
  ".......#############...",
  "......#CLLLLLLLLMMM##..",
  ".....#TMDDDDDDDDDDDM#..",
  ".....#MSSS######SSSD#..",
  "##########ROYYOR#SDD#..",
  "#CL#LLLL#RYWWWWYR#DM#..",
  "#RM#MMMM#OYWWWWYO#DM#..",
  "#RD#DDDD#ROYYYYOR#DD#..",
  "#SD#SSSSS#ROOOOR#SDD#..",
  "#########S######SSD#...",
  "......#MDSSSSSSSDM#....",
  ".......#MMMMMMMMM#.....",
  "........#########......",
];
const jaw = [
  "....########.............",
  "...#WCCCLLLM##...........",
  "..#CY####BTTMM#..........",
  ".#CY#....##TBMD#####.....",
  ".#O#.......#BS#WWCLM#....",
  ".#Y#........##CMTTBBM#...",
  "..#.........#CB#####BM#..",
  "...........#LM#PRORP#BD#.",
  "...........#TM#RYWYR#BD#.",
  "...........#TB#OWWWO#SD#.",
];
function pincers(closed: boolean) {
  const half = jaw.map((row, i) => closed && i > 3 ? jaw[i - 2].slice(0, 6) + row.slice(6) : row);
  return [...half, ...half.slice().reverse()];
}

const raiders = {
  cart: { frames: [cart], color: "#ffad29" },
  coal: { frames: [coal], color: "#ff4426" },
  vent: { frames: [grate], color: "#ff8224" },
  turret: { frames: [gun], color: "#ff3943" },
  claw: { frames: [pincers(false), pincers(true)], color: "#399eff" },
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
