import { horseEye, horseHoof, horseJoints, type HorsePose } from "./blucifer";
import { glow, layer, rect, round, type Context } from "./denver-sky-view";
import { reducedMotion } from "./flatirons-view";
import { pixelSprite } from "./guardians-view";
import { CANVAS_W } from "./types";

const ink = "#100921";
const blue = {
  I: "#ddffff", C: "#73efff", L: "#2abaff", B: "#1670fa", D: "#2439cf",
  S: "#1e218c", N: "#18134d", M: "#39305a", V: "#77679b",
  O: "#b75b34", G: "#ffa92c", Y: "#ffed83", W: "#fffdea", R: "#ff2945",
};
const side = { ...blue, I: blue.L, C: blue.B, L: blue.B, B: blue.D, D: blue.S, S: blue.N };

// The eye socket is the pivot. Keep the luminous center locked to the beam
// emitter even while the neck compresses from a rear into a gallop.
const head = pixelSprite([
  ".............#.......##....",
  ".............##.....#C#....",
  ".............#L#...#LC#....",
  ".............#BD#.#LNS#....",
  ".............#LS##LNNB#....",
  "............#####CBND#.....",
  "..........##OGY##LLDB#.....",
  "........##GY##M#CCLBB#.....",
  "......##Y##NM##ILBBBD#.....",
  "....####NMM##ICLBBLLLD#....",
  "...##..###ICLLBBLLLDSSD#...",
  "......##ICLLBBBDDDDBLLB#...",
  ".....####BCLBDDD##BLLLLD#..",
  ".........#CLD####NLLLBBD#..",
  ".........#LB#####BLBBDDS#..",
  "........#ICLDNN#DCLBDDNS#..",
  ".......#ICBDDS#DCLBDDSS#...",
  "......#ICBDSDBBLBBDSSN#....",
  ".....#ILBDDDBSLDBDSNN#.....",
  "....#CLBDDBBS#SBNNN##......",
  "...#CLBDLLDS#D#####........",
  "..#LLLCLBDS#DB#............",
  ".#LCBBDDS#NLB#.............",
  "#LBN#NSS##BB#..............",
  "#LB##N##W#DS#..............",
  "#BDSS#IW#NS#...............",
  ".#NNNW#RNS#................",
  "..###RRSB#.................",
  "....#WLL#..................",
  "....#BD#...................",
  ".....##....................",
], blue);

const neck = pixelSprite([
  "........#########........",
  ".....###LLLLLBBBB##......",
  "....#BLLLLCCCLLLLBB#.....",
  "...#BBBBDDDBBLLCCCLB#....",
  "..#BBDDSNNSSDBBLLCLLB#...",
  "..#DSSSNNNSDDBBBBLLLB#...",
  "..#SSNNNSSDBBLLBBBLBBD#..",
  "..#NNSNSDBBLLLLLBBDBBD#..",
  "...#NSSDBLLLLLBBDBBDBD#..",
  "...#NSDBLLLCCLBBDSDBBD#..",
  "...#SDBLLLCCLBBDSSDBBD#..",
  "...#SDBLLCLLBBDDSNDBBD#..",
  "...#DBLLCLLBBDDSNDSBBD#..",
  "..#DBLCLLBBDDSSNDSDBBD#..",
  "..#BLLLBBBDSNNSDSDBBDD#..",
  ".#BLLLBBDSNSSDDDBBBDS#...",
  ".#LLLBDSNSSDDDBLLBBDD#...",
  "#CLBBDSNSDDBLLBLBBDD#....",
  "#LBBDSSDDBLLLLBBBDS#.....",
  "#LBBDDDBLLCCCLBBDD#......",
  "#BBDDDBLLLCCLBBDS#.......",
  "#DBDDBLLLLLBBDDS#........",
  "#DDDBBBBBBBDDSS#.........",
  ".#SDDDDDDDDSSN#..........",
], blue);

// The barrel runs from the withers to the croup, with its long axis
// horizontal in the gallop. Rotate it about the hip when rearing.
const barrel = pixelSprite([
  "....#######..............######....",
  "..##CCLLLLB####....######CLLLLB##..",
  ".#CLLLLLLLBBLLL####CCCCLLBBBBBBBD#.",
  "#CLLLBBBBBBLLCCCCLLLLBBBBBDDDDBBBD#",
  "#LLBBBBBDDBBLLLLLBBBBBDDDSDDDBBBDD#",
  "#LBBBBDDSDBBBBBBBDDDSNSSDDDBBBBBDD#",
  "#BBBBDSSDBBBBBBDDDSSNSSDDBLLBBBDDS#",
  "#BBBDSNDBBLLLLLLBBBDDDDBLLBBBDDDDS#",
  "#BBDSNDBLLLCCCLLLLBBDBBLLBBBDDDDSS#",
  "#BDSNDBLLLLLCCCLLLBBBDBLBBBDDDSSSN#",
  "#DDSDBLLLLLLLLLLBBBBBDBBBBBDSSNNNS#",
  "#DSDBLLLLLLBBBBBBBBBDDBBBDDSNNNSDS#",
  "#DSDBLLLBBDDBBBBDDDBDBBDDSSNNSSDBD#",
  "#SDBBBBDDBBDBBBDDBBDBBBDSSNNSSDBBD#",
  "#SDDBDDDBBDBBDDBBDBDBDDSNNNSSDBBDS#",
  "#SDDDDSDBDDBDDBDBDBDDSNNNSSDBBBDSN#",
  "#SSDDSDDDDDDDDBDDDSNNNNSSDBBBDSSN#.",
  "#NSSSDDDSDDDDDDSSNNNSSSDBBBDDSNN#..",
  ".#NSSSSSDSDSSSSNNSSSDBBBBDDSSNN#...",
  "..#NSSSSSSSSNNNSSSDBBBBDDSSNN##....",
  "...##NSSNNNNSSSDDDDDDSSSSNN##......",
  ".....##NNSSSSSSSSSSSNNN####........",
  ".......###NNNNNNNNN####............",
  "..........#########................",
], blue);

const shoulder = pixelSprite([
  "..........#######...",
  "........##ICLLLBB#..",
  "......##ICLLBBBBD#..",
  ".....#ICLBBBDDDDD#..",
  "....#CCLBBDSDBBDDS#.",
  "...#CLBBDDSDBLLBDS#.",
  "..#CLBBDSSDBLLBDS#..",
  ".#CLBBDSSDBCLLBDS#..",
  "#ILBBDSNDBCLLBDS#...",
  "#CLBDSNDBCLLBBDS#...",
  "#LBDSNDBCLLBDSN#....",
  "#BDSNDBLLLBDSN#.....",
  "#DSNDBLLLBDSN#......",
  "#SNDBLLLBDSN#.......",
  ".#DBLLLBDSN#........",
  ".#BBLBBDSN#.........",
  "..#BBDDSN#..........",
  "...#DSNN#...........",
  "....####............",
], blue);

const haunch = pixelSprite([
  "........#########....",
  "......##ICCCLLLLB##..",
  ".....#ICLLLLLBBBBBB#.",
  "....#CLLBBBBDDBLLLB#.",
  "...#LLBBBDDDBBLLLBBB#",
  "...#BBBDDSSDBLLBBDBB#",
  "..#BBBDSSDDBLLBBDSDB#",
  "..#DDSNSDDBLLLBDSNSD#",
  ".#DSNSSDBBLCLBDSNSSD#",
  ".#SSSDBBLLCLBBDSNDSD#",
  "#SDBBLLLCCLBBDSSDBDS#",
  "#BLLLCCCLLBBDSSDBBDS#",
  "#CCCLLLLBBBDSSDBBDS#.",
  "#LLLBBBBBDSSSDBBDSN#.",
  "#BBBBBDDSSSSDBBDSN#..",
  "#DDDDDSSSNSSDBBDSN#..",
  ".#SSSSNNSSDBBDSNN#...",
  "..#NNSSDDDBBDSNN#....",
  "...#SDDBBBDSSNN#.....",
  "....#DDBDSSSNN#......",
  ".....#SSSNNNN#.......",
  "......#######........",
], blue);

const hoof = pixelSprite([
  "...#####.", "..#LBDN#.", ".#######.", ".#VVMMN#.", "#VMMNNNN#", "#NNNNNNN#", "#########",
], blue);
const plated = pixelSprite([
  "...######..", "..#WIYGGO#.", "..#YGGGOO#.", "..#######..", ".#WYYYGGO#.",
  ".#YYGGGOO#.", "#WYGGGOOOO#", "#GOOOONNNN#", "###########",
], blue);

const thigh = [
  "..######..", ".#CLLBBD#.", "#ILBBBBDD#", "#CLBBDDBD#", "#LLBDSDBD#", "#LBDSNDBD#",
  "#LBDSNDBD#", "#LBDNSDD#.", "#LBDNSDD#.", ".#BDNSD#..", ".#BDNSD#..", ".#LBDSD#..",
  ".#CLBDS#..", ".#LLBDS#..", "..#BDS#...", "...###....",
];
const shin = [
  "..###..", ".#BLD#.", "#CLBDS#", "#LBDSD#", ".#LDS#.", ".#LDS#.", ".#BDS#.", ".#LDS#.",
  ".#LDS#.", ".#BDS#.", ".#LDS#.", "#CLBDS#", "#LBDSD#", "#BBDDS#", ".#####.",
];
const legs = [blue, side].map(p => ({ upper: pixelSprite(thigh, p), lower: pixelSprite(shin, p) }));

const locks = [blue, { ...blue, V: blue.G, M: "#ff612e", N: "#971541" },
  { ...blue, V: blue.Y, M: "#ff481d", N: "#d21341" }].map(p => pixelSprite([
  "...............###",
  ".............##G#.",
  "..........###YG#..",
  ".......###YGG##...",
  "....###YGOO###....",
  "..##YGOO###N#.....",
  ".#VOO###NMM#......",
  "#MM##NMMVV#.......",
  "#NNMMVVMM#........",
  "#MMVNMM##.........",
  "#MMNN##...........",
  ".####.............",
], p));

// Draw complete pieces at sprite resolution. Rotating into a nearest-neighbor
// buffer keeps the joints on the same pixel grid as the hand-drawn cells.
const sprite = layer(136, 116);
sprite.imageSmoothingEnabled = false;

function span(image: HTMLCanvasElement, x: number, y: number, endX: number, endY: number, horizontal = false) {
  const dx = endX - x, dy = endY - y;
  const length = Math.hypot(dx, dy);
  sprite.save();
  sprite.translate(round(x), round(y));
  sprite.rotate(Math.atan2(dy, dx) - (horizontal ? 0 : Math.PI / 2));
  if (horizontal) sprite.drawImage(image, -2, -12, length + 4, image.height);
  else sprite.drawImage(image, -Math.floor(image.width / 2), -2, image.width, length + 4);
  sprite.restore();
}

// Three overlapping locks share a root. The wind gets to the tips last.
function tail(x: number, y: number, time: number, p: HorsePose) {
  // Let the tail fall closer to the hindquarters on narrow runways.
  const sweep = Math.min(1, CANVAS_W / (p.scale * 910)) ** 1.5;
  for (let lock = 1; lock >= -1; lock--) {
    const length = 30 - lock * 3;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i <= length; i++) {
        const f = i / length;
        const a = x + i * sweep;
        const b = y + (1 - p.run) * (i * 0.67 - 7 * Math.sin(f * Math.PI * 1.8)) +
          f * (4 * Math.sin(i / 4 - time / 9 + lock / 2) + 7 * lock);
        const r = round(4 * Math.sin(f * Math.PI) + 2 - 2 * f);
        if (!pass) {
          rect(sprite, ink, a - 1, b - r - 1, 3, r * 2 + 3);
          continue;
        }
        rect(sprite, blue.N, a, b - r, 1, r * 2);
        const fire = p.phase > 1 && i > 11 + 4 * Math.sin(lock + time / 11);
        rect(sprite, fire ? "#ba143d" : blue.M, a, b - r, 1, r);
        if (fire) rect(sprite, "#ff652f", a, b - r, 1, round(r * f));
        if (i % 12 < 8) rect(sprite, fire ? blue.Y : blue.O, a, b - r);
        if (i % 12 < 5) rect(sprite, blue.G, a, b + 1);
      }
    }
  }
}

function drawLeg(
  p: HorsePose, far: boolean, front: boolean, x: number, y: number, stride: number,
) {
  const { run, armor } = p;
  const { upper, lower } = legs[Number(far)];
  // Front then rear hooves plant and push back against the tarmac. Bend
  // the knee and hock only on the recovery stroke.
  const reach = Math.sin(stride), tuck = Math.max(0, (front ? -1 : 1) * Math.cos(stride));
  const gallop = p.phase === 2 && !reducedMotion.matches ? run : 0;
  const rest = 1 - run;
  const at = horseHoof(p, !far);
  const footX = front ? (at.x - p.x) / (4 * p.scale) + gallop * ((far ? 0 : 10) + 16 * reach)
    : (far ? -7 : 7) + gallop * (6 - 15 * reach);
  const lift = 10 * tuck + Math.max(0, 8 * reach ** 2 - 3);
  const footY = (front ? (at.y - p.ground) / (4 * p.scale) : 0) - gallop * lift;
  const kneeX = front ? rest * (far ? -28 : -39) + run * (far ? -30 : -42) + gallop * (10 * reach - 6 * tuck)
    : x + 4 - 7 * reach * gallop;
  const kneeY = front ? rest * (far ? -42 : -55) - 17 * run - gallop * 9 * tuck : -16 - gallop * 5 * tuck;
  if (!front) {
    const stifle = x - 9 - gallop * 5 * reach;
    span(upper, x, y, stifle, y + 7);
    span(upper, stifle, y + 7, kneeX, kneeY);
  } else span(upper, x, y, kneeX, kneeY);
  const shoe = front && armor >= (far ? 1 : 2) ? plated : hoof;
  const tilt = front ? -0.54 * rest - 0.4 * tuck * gallop : 0;
  span(lower, kneeX, kneeY, footX + 1 + 4 * tilt, footY - 5);
  sprite.save();
  sprite.translate(round(footX), round(footY));
  sprite.rotate(tilt);
  sprite.drawImage(shoe, -Math.floor(shoe.width / 2), -shoe.height);
  sprite.restore();
}

// Resolve the joints once at a fixed scale so a half-pixel hoof can't
// flip between rows during a zoom. Keep the runway's narrow-screen tail.
export function drawStatue(c: Context, pose: HorsePose, baseScale = 0.25) {
  const zoom = pose.scale / baseScale;
  c.save();
  c.translate(pose.x, pose.ground);
  c.scale(zoom, zoom);
  drawBlucifer(c, { ...pose, x: 0, ground: 0, scale: baseScale });
  c.restore();
}

export function drawBlucifer(c: Context, p: HorsePose) {
  const { run, phase } = p;
  const time = reducedMotion.matches || p.sleeping ? 0 : p.tick;
  const stride = time * 0.32;
  const impact = phase === 2 ? run * 2 * Math.sin(stride * 2) : p.stomp;
  const bob = round((1 - run) * Math.sin(time / 14) + impact);
  const eye = horseEye(p);
  const unit = p.scale * 4;
  const joints = horseJoints(p);
  const shoulderX = (joints.shoulder.x - p.x) / unit, shoulderY = (joints.shoulder.y - p.ground) / unit + bob;
  const hipX = (joints.hip.x - p.x) / unit, hipY = (joints.hip.y - p.ground) / unit + bob;
  const eyeX = (eye.x - p.x) / unit, eyeY = (eye.y - p.ground) / unit;
  const crestX = eyeX + 10;

  sprite.clearRect(0, 0, sprite.canvas.width, sprite.canvas.height);
  sprite.save();
  sprite.translate(76, 108);
  tail(hipX + 7, hipY - 3, time, p);
  drawLeg(p, true, false, -5, hipY, stride + 1.5);
  drawLeg(p, true, true, shoulderX + 4, shoulderY + 6, stride + 1.5);
  span(barrel, shoulderX, shoulderY, hipX, hipY, true);
  drawLeg(p, false, false, hipX, hipY, stride);
  sprite.drawImage(haunch, hipX - 10, hipY - 11);
  for (let i = 6; i >= 0; i--) {
    const f = i / 6;
    const x = crestX - 2 + (shoulderX - crestX) * f + 10 * Math.sin(f * Math.PI) + i % 2 * 2;
    const y = eyeY - 12 + f * (shoulderY - eyeY + 4);
    sprite.drawImage(locks[phase - 1], round(x + 2 * Math.sin(i - time / 7)), round(y));
  }
  span(neck, crestX, eyeY - 3, shoulderX, shoulderY);
  drawLeg(p, false, true, shoulderX, shoulderY + 2, stride);
  sprite.drawImage(shoulder, round(shoulderX) - 10, round(shoulderY) - 10);
  sprite.drawImage(head, round(eyeX) - 13, round(eyeY) - 14);
  if (p.hit) {
    sprite.globalCompositeOperation = "source-atop";
    rect(sprite, reducedMotion.matches || p.hit <= 3 ? "#ffc9ab52" : "#ffcab6b0", -76, -108, 136, 116);
  }
  sprite.restore();

  c.save();
  c.translate(p.x, p.ground);
  c.scale(unit, unit);
  c.imageSmoothingEnabled = false;
  const shadow = round(18 + run * 36);
  rect(c, "#10092169", -shadow, -1, shadow + 17, 3);
  rect(c, "#1009218c", 4 - shadow, 0, shadow + 9);
  c.drawImage(sprite.canvas, -76, -108);
  if (!p.sleeping) {
    const heat = p.charge + (phase - 1) / 4;
    c.translate(eyeX, eyeY);
    glow(c, "#ff1128dd", 0, 0, 6 + heat * 5);
    rect(c, "#fa0529", -2, -1, 4, 2);
    rect(c, blue.R, 1, -2, 2);
    rect(c, blue.W, -1, -1, 2, 2);
  }
  c.restore();
}
