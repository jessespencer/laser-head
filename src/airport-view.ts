import {
  airportScroll, BOARD, BOARDING, BLACKOUT, dropSight, EXIT, muzzleY, MUSTANG,
  onPlane, runway, TAKEOFF, UNDERGROUND, type GroundUnit,
} from "./airport";
import { drawAirportBunker } from "./airport-bunker-view";
import { drawAirportLandscape } from "./airport-landscape-view";
import { drawPlane } from "./airport-plane-view";
import { drawRaider } from "./airport-raiders-view";
import { drawAirportTerminal } from "./airport-terminal-view";
import { BEAM_RADIUS, DUEL, EJECT, hoof, horseEye, MUSTANG_HP, type Mustang } from "./blucifer";
import { drawBlucifer, drawStatue } from "./blucifer-view";
import { drawPlayer } from "./player-view";
import { drawPortal } from "./portal-view";
import { glow, rect, type Context } from "./denver-sky-view";
import { spriteFor } from "./enemies-view";
import { reducedMotion } from "./flatirons-view";
import { wingGunner } from "./formations";
import { mirror, pixelSprite } from "./guardians-view";
import { easeBetween, renderX, renderY } from "./motion";
import type { Sim } from "./sim";
import { CANVAS_W as W, CANVAS_H as H } from "./types";

const ink = "#100921", ice = "#9cfaff", gold = "#ffdf6a", mint = "#60ffad";
const paint = {
  W: "#fffde3", S: "#473e75", L: "#9094cc", P: "#d977ff", V: "#8442c1",
  B: "#2089c4", T: "#148976", C: ice, M: mint, Y: gold, O: "#ff8829", R: "#ff224e", A: "#91254c",
};
const cart = pixelSprite([
  "...########################...",
  "..#WWWWWWWWWWWWWWWWWWWWWWWW#..",
  ".#YYYYYYYYYYYYYYYYYYYYYYYYYO#.",
  ".#WWO#OO#OO#OO#OO#OO#OO#OORR#.",
  "#LLLOO#OO#OO#OO#OO#OO#OO#OSS#.",
  "#SSS######################SSS#",
  ".###SSLS#BBBBBBBBBBBB#SLSS###.",
  "....#LSL#SSSSSSSSSSSS#LSL#....",
  "....#SLS##############SLS#....",
  ".....###..............###.....",
], paint);
const alien = pixelSprite([
  "..##......", ".#MM#.....", ".#TM#.....", "..#M######", "..##MMMMMM",
  ".#MMWWMMMM", "#MMWMMMMMM", "#M###MM###", "#M#WR#####", ".#T##RRRRR",
  "..#TT#####", "...##TTMMM", "..#LL#####", ".#WWLLLCCC", ".#SSSSLLBB",
].map(mirror), paint);
const turret = pixelSprite([
  "......####", "....##WPPP", "...#WPPVVV", "..#PPV####", ".#PPV#YYYY",
  ".#PV#YRAAA", ".#PV#YR#WW", "#LVV#YR#WY", "#SVV#YR#YO", "#SLV#YRAAA",
  "#SSLV#YYYY", "#SSSLV####", "##SSSLVVVV", ".#########", "#LLLLLLSSS",
].map(mirror), paint);
const cargo = pixelSprite([
  "....####....", "...#O##O#...", ".##O####O##.", "#YYRYYYYRYY#",
  "#OOROOOOROO#", "#OOROWWOROO#", "#OOROOOOROO#", "#OOROOOOROO#", ".##########.",
], paint);
const redCase = pixelSprite([
  "....########....", "...#LWLLLLLL#...", "...#L######L#...", ".##############.",
  "#ORYYYYYYYYYYRO#", "#ORRRAAAAAARRRO#", "#ORR###WW####RO#", "#ORRA#WWWAARRRO#",
  "#ORR#WWWWWW#RRO#", "#ORRRAA#WW#ARRO#", "#ORRRRA#W#ARRRO#", "#OAAAAAAAAAAAAO#",
  ".##############.",
], paint);
const bomb = pixelSprite([
  "#C#..", "#BC##", ".#CBB", "..###", ".#WCC", "#WCCB", "#WBCS", "#WBSV",
  "#WBSV", "#CBBV", "#YYYY", "#ORRR", ".#SSS", "..###",
].map(mirror), paint);

function warning(c: Context, x: number, y: number, angle: number, length: number) {
  for (let d = 42; d < length; d += 30) {
    const px = x + d * Math.cos(angle), py = y + d * Math.sin(angle);
    if (py < 100 || px < 0 || px > W) break;
    rect(c, ink, px - 4, py - 4, 8, 8);
    rect(c, gold, px - 2, py - 2, 4, 4);
  }
}

function drawCart(c: Context, u: GroundUnit) {
  const x = Math.round(renderX(u)), y = Math.round(u.y);
  if (x > W + 52) return;
  if (u.charge) warning(c, x, muzzleY(u), u.aim, W + H);
  c.save();
  c.translate(x, y);
  c.scale(3, 3);
  const top = u.kind === "gun" ? turret : u.kind === "case" ? redCase : alien;
  rect(c, ink + "aa", -16, -1, 32, 2);
  c.drawImage(top, -top.width / 2, -top.height - 9);
  c.drawImage(cart, -15, -10);
  if (u.kind === "case") glow(c, "#ff244999", 0, -15, 16);
  if (u.charge) glow(c, "#fff779ff", 0, -17, 6 + u.charge * 14);
  c.restore();
}

// The sight closes and gains a second chevron when a drop would hit.
function drawSight(c: Context, sim: Sim) {
  const { x, locked } = dropSight(sim.airport, sim.player);
  const y = runway();
  const ready = !sim.airport.reload;
  const color = !ready ? "#c2c2df" : locked ? mint : gold;
  c.save();
  c.translate(Math.round(x), y);
  for (const side of [-1, 1]) {
    for (const pad of [3, 0]) {
      const fill = pad ? ink : color;
      const edge = (locked ? 48 : 60) * side;
      rect(c, fill, edge - 2 - pad, -8 - pad, 5 + pad * 2, 20 + pad * 2);
      rect(c, fill, edge - (side > 0 ? 17 : 2) - pad, 8 - pad, 20 + pad * 2, 5 + pad * 2);
      for (let n = 0; n < (locked && ready ? 2 : 1); n++) {
        for (let i = 0; i < 5; i++) rect(c, fill, side * i * 4 - 2 - pad,
          -80 - i * 3 - n * 14 - pad, 5 + 2 * pad, 6 + 2 * pad);
      }
    }
  }
  c.restore();
}

export function drawAirportField(c: Context, sim: Sim) {
  const a = sim.airport;
  c.save();
  c.imageSmoothingEnabled = false;
  for (const cart of a.carts) drawCart(c, cart);
  const b = a.boss;
  if (b) drawMustang(c, b, a.finish);
  if (onPlane(sim) && sim.sectorFrame >= TAKEOFF && (b || sim.sectorFrame < BLACKOUT)) drawSight(c, sim);
  for (const r of a.raiders) {
    const x = Math.round(renderX(r)), y = Math.round(renderY(r));
    const flap = !reducedMotion.matches && Math.floor(r.age / 6) % 2 === 0;
    const gunner = wingGunner(r.wing);
    if (r.charge) {
      if (r.kind !== "eye") warning(c, x, y, Math.PI, W);
      glow(c, "#ff4358c0", x, y, 24 + r.charge * 30);
    }
    if (r.kind === "drone") {
      const sprite = spriteFor(gunner ? "drone" : "scout", flap, false, r.hit ? "#fff" : "");
      c.drawImage(sprite, x - sprite.width / 2, y - sprite.height / 2);
    } else drawRaider(c, r.kind, x, y, flap, r.hit, gunner);
  }
  for (const b of a.bags) {
    const x = Math.round(renderX(b)), y = Math.round(renderY(b));
    glow(c, "#ff5129bc", x, y, 35);
    c.drawImage(cargo, x - 18, y - 14, 36, 27);
  }
  for (const d of a.drops) {
    const x = Math.round(renderX(d)), y = Math.round(renderY(d));
    rect(c, "#9cfeff90", x - 3, y - 18 - d.age, 6, d.age);
    c.drawImage(bomb, x - 10, y - 14, 20, 28);
  }
  const age = b?.age ?? 0;
  if ((sim.sectorFrame >= BOARDING && sim.sectorFrame < BOARD) || onPlane(sim) ||
      (b?.pose.phase === 3 && age < EJECT)) drawPlane(c, sim, runway());
  else {
    if (b && age < DUEL && !a.finish) {
      // The pilot leaves the cockpit on the very tick the beam connects.
      const t = (age - EJECT) / (DUEL - EJECT);
      const x = b.wreck.x + t * 170, y = b.wreck.y + t * t * H * 1.6;
      c.save();
      c.translate(x, y);
      c.rotate(reducedMotion.matches ? 0 : 2 * t);
      drawPlane(c, sim, runway() + H, { x: 0, y: 0 });
      for (let i = 0; i < 18; i++) {
        const px = -74 - (age * 6 + i * 18) % 120, py = i * 19 % 47;
        rect(c, i % 3 ? "#ff6136" : gold, px, py, 9, 6);
      }
      c.restore();
    }
    drawPlayer(c, sim);
  }
  c.restore();
}

const clamp = (x: number) => Math.min(1, Math.max(0, x));

export function drawAirportBackground(c: Context, sim: Sim) {
  const { sectorFrame: tick, airport: { boss, finish } } = sim;
  const scroll = airportScroll(tick);
  const ground = runway();
  const still = reducedMotion.matches;
  if (tick < BOARD) return drawAirportTerminal(c, tick);

  // The portal passes across the picture while combat carries on. Only the
  // scenery changes planes, leaving the sight and projectiles in world space.
  const portal = tick < (UNDERGROUND + EXIT) / 2 ? UNDERGROUND : EXIT;
  const progress = still ? easeBetween(tick, portal - 18, portal + 18) : (tick - portal + 53) / 106;
  const fraction = portal === UNDERGROUND ? progress : 1 - progress;
  const edge = Math.round(W * (1 - progress));
  if (fraction < 1) {
    const night = portal === UNDERGROUND ? 0 : 1 - clamp((finish - 30) / 120);
    const red = !boss || boss.pose.phase === 1 ? 0 : boss.pose.phase === 2 ? clamp(boss.pose.tick / 63) : 1;
    drawAirportLandscape(c, tick, scroll, ground, {
      night, red, outage: tick - BLACKOUT, sunrise: finish > 60,
      remaining: portal === EXIT ? airportScroll(MUSTANG) - scroll : undefined,
    });
  }
  if (fraction > 0) {
    c.save();
    if (still) c.globalAlpha *= fraction;
    else if (fraction < 1) {
      c.beginPath();
      c.rect(portal === UNDERGROUND ? edge : 0, 0, portal === UNDERGROUND ? W - edge : edge, H);
      c.clip();
    }
    drawAirportBunker(c, Math.max(0, Math.min(EXIT, tick) - UNDERGROUND), scroll, ground);
    c.restore();
  }
  // Let the outer rail travel offscreen instead of cutting it off at the seam.
  const girder = Math.min(88, W * 0.08);
  const reach = girder / 2 + 42;
  if (!still && edge > -reach && edge < W + reach) {
    for (const side of [-1, 1]) {
      const x = edge + side * girder / 2;
      for (let i = 1; i <= 6; i++)
        rect(c, ink + "12", x + side * 8, 0, side * i * 5, H);
      rect(c, ink, x - 9, 0, 18, H);
      rect(c, "#516185", x - 6, 0, 9, H);
      for (let y = 0; y < H; y += 32) rect(c, gold, x - 4, y, 6, 14);
    }
    rect(c, "#10102ef2", edge - girder / 2, 0, girder, H);
    // One light travels down the column on entry and back up on exit.
    const lit = fraction * H;
    for (let y = 100; y < H; y += 100) {
      const pulse = 1 - easeBetween(Math.abs(y - lit), 0, 125);
      glow(c, "#ff3c46bf", edge, y, 42 + pulse * 18);
      rect(c, "#ff613c", edge - 12, y - 4, 24, 8);
      if (pulse > 0) rect(c, gold, edge - 9 * pulse, y - 2, 18 * pulse, 4);
    }
  }
  if (tick > BLACKOUT + 175 && tick < MUSTANG) {
    const t = clamp((tick - BLACKOUT - 175) / 150);
    const x = W * 0.78, y = ground - H * (0.28 + t * 0.21);
    for (const side of [-1, 1]) {
      const px = x + side * (9 + t * 24);
      glow(c, "#f70d2de3", px, y, 16 + 60 * t);
      for (let i = -3; i <= 3; i++) rect(c, "#ff1939", px + i * 5 * t, y - side * i * t * 2, 6, 10);
      rect(c, "#fffabb", px - 3, y, 7, 6);
    }
  }
}

// Reverse the opening shot. The original portal winds back into the
// statue’s eye, extinguishing just as the runway lights give way to dawn.
function lastPortal(c: Context, eye: { x: number; y: number }, finish: number) {
  const pull = easeBetween(finish, 24, 92);
  const size = Math.min(W * 0.19, H * 0.22);
  const x = W * 0.32, y = H * 0.32;
  const scale = size / 56;
  const arc = (f: number) => ({
    x: x + (eye.x - x) * f,
    y: y + (eye.y - y) * f - size * 0.88 * Math.sin(f * Math.PI),
  });
  c.save();
  c.globalAlpha = easeBetween(finish, 0, 10) * (1 - easeBetween(finish, 93, 106));
  // Successive coils travel along the same arc as the collapsing center.
  for (let i = 0; i < 100; i++) {
    const f = pull + (1 - pull) * i / 100;
    const p = arc(f);
    const wave = size * 0.32 * Math.sin(f * Math.PI) * Math.sin(18 * f - finish * 0.19);
    for (const side of [-1, 1]) {
      const d = scale * (1.6 + (1 - f) * 2.5);
      rect(c, side > 0 ? "#ff385f" : "#fe9ffa", p.x, p.y + side * wave, d + 2, d);
      rect(c, "#fffbd3", p.x, p.y + side * wave, d + 1);
    }
  }
  const center = arc(pull);
  c.save();
  c.translate(center.x, center.y);
  c.scale(scale * (1 - pull * 0.45), scale);
  drawPortal(c, 0, 0, 56 * (1 - pull), -finish / 122 - pull * 0.8, true);
  c.restore();
  const flare = Math.max(0, 1 - Math.abs(finish - 92) / 14);
  glow(c, "#ff1939", eye.x, eye.y, size * (0.22 + flare * 0.6));
  glow(c, "#fff7d3", eye.x, eye.y, size * (0.08 + flare * 0.31));
  c.restore();
}

function drawMustang(c: Context, b: Mustang, finish: number) {
  const pose = b.pose;
  if (finish) {
    const scale = pose.scale * (1 - 0.48 * easeBetween(finish, 0, 106));
    const statue = { ...pose, scale, phase: 1 as const, run: 0, sleeping: finish < 379 || finish > 399,
      charge: 0, tick: 0 };
    drawStatue(c, statue, pose.scale);
    if (finish < 106 && !reducedMotion.matches) lastPortal(c, horseEye(statue), finish);
    if (!reducedMotion.matches) {
      c.globalAlpha = Math.sin(Math.PI * clamp(finish / 122)) * 0.48;
      rect(c, "#70ddff", 0, 0, W, H);
      c.globalAlpha = 1;
    }
    return;
  }
  drawBlucifer(c, pose);
  const eye = horseEye(pose);
  if (pose.phase < 3) {
    const at = hoof(b);
    glow(c, "#ffb637aa", at.x, at.y - 9, 56);
    for (const side of [-1, 1]) {
      const x = at.x + side * 33;
      rect(c, gold, x - 2, at.y - 25, 4, 30);
      for (const y of [at.y - 25, at.y + 3]) rect(c, gold, x - (side > 0 ? 10 : 2), y, 13, 4);
    }
  }
  for (const wave of b.waves) {
    for (let y = wave.y; y < runway(); y += 6) {
      const x = wave.x + Math.sin(y * 0.13 + pose.tick) * 6;
      rect(c, "#ff1248", x - 11, y, 22, 6);
      rect(c, "#ffdc73", x - 5, y, 10, 6);
    }
  }
  if (b.stun) {
    glow(c, "#6efaffad", eye.x, eye.y, 60);
    for (let i = 0; i < 4; i++) {
      const angle = b.stun / 10 + i * Math.PI / 2;
      const x = eye.x + 43 * Math.cos(angle), y = eye.y + 43 * Math.sin(angle);
      rect(c, ice, x - 9, y - 2, 18, 4);
      rect(c, ice, x - 2, y - 9, 4, 18);
    }
  }
  c.save();
  c.beginPath();
  c.rect(0, 65, W, H - 65);
  c.clip();
  for (const beam of b.beams) {
    if (beam.warning) {
      warning(c, eye.x, eye.y, beam.angle, W + H);
      continue;
    }
    c.save();
    c.translate(eye.x, eye.y);
    c.rotate(beam.angle);
    const length = pose.phase === 3 && b.age < DUEL ? Math.hypot(eye.x - b.wreck.x, eye.y - b.wreck.y) : W + H;
    for (const [width, fill] of [[34, "#ff0c4233"], [20, "#fa13368c"], [BEAM_RADIUS, "#ff1940"],
      [7, "#ffad58"], [4, "#fffdd0"]] as const) rect(c, fill, 0, -width, length, width * 2);
    c.restore();
  }
  c.restore();
}

function chapter(tick: number) {
  if (tick < BOARDING) return "JEPPESEN TERMINAL";
  if (tick < TAKEOFF) return "CLEARED FOR TAKEOFF";
  if (tick < BOARD + 870) return "FLIGHT 2094";
  if (tick < UNDERGROUND) return "BAGGAGE TRAINS";
  if (tick < UNDERGROUND + 680) return "BUNKER 09";
  if (tick < UNDERGROUND + 1340) return "RESTRICTED LAB";
  if (tick < EXIT) return "DOOMSDAY CLOCK";
  if (tick < BLACKOUT) return "FINAL APPROACH";
  return "BLACKOUT";
}

function hint(tick: number, b: Mustang | null, touch: boolean) {
  if (b) {
    if (b.pose.phase === 1) return b.age < 300 || b.age % 600 < 150 ? "SHOOT THE EYE  +  BOMB THE HOOVES" : "";
    if (b.pose.phase === 2) {
      const t = b.age % 340;
      return t >= 126 && t < 227 ? "FLY HIGH!" : t < 126 ? "BOMB TO STUN  +  SHOOT THE EYE" : "";
    }
    return b.age < EJECT ? "WARNING  -  LOCK ON" : b.age < DUEL ? "EJECT!" : b.age < DUEL + 220 ? "SHOOT THE RED EYE" : "";
  }
  if (tick >= BOARD + 203 && tick < BOARD + 486) return touch ? "TAP BOMB ON GREEN" : "PRESS X ON GREEN TO DROP";
  if (tick >= BOARD + 486 && tick < BOARD + 675) return touch ? "DRAG TO FLY AND FIRE" : "SPACE - SHOOT THE RAIDERS";
  if (tick >= BOARD + 900 && tick < BOARD + 1140) return "BOMB RED CASES TO CHAIN";
  if (tick >= BOARD + 1450 && tick < BOARD + 1620) return "SHOOT THE FLYING BAGS";
  if (tick >= UNDERGROUND + 635 && tick < UNDERGROUND + 940) return "SHOOT PYRAMIDS TO STOP UFOS";
  return "";
}

export function drawAirportHUD(c: Context, sim: Sim) {
  const { sectorFrame: tick, airport: { boss: b, finish } } = sim;
  if (tick < 108) return;
  const touch = matchMedia("(pointer:coarse)").matches;
  c.save();
  c.textAlign = "center";
  c.font = "13px Circuit, monospace";
  if (finish) {
    if (finish > 102) {
      c.globalAlpha = clamp((finish - 102) / 40);
      const y = H * 0.21;
      c.font = "42px Circuit, monospace";
      c.lineWidth = 9;
      c.strokeStyle = ink;
      c.strokeText("COLORADO SAVED", W / 2, y, W * 0.84);
      c.fillStyle = gold;
      c.fillText("COLORADO SAVED", W / 2, y, W * 0.84);
      c.font = "15px Circuit, monospace";
      c.lineWidth = 6;
      const credit = finish < 260 ? "FLIGHT 2094  /  MISSION COMPLETE" : "LASER HEAD  BY  JESSE SPENCER";
      c.strokeText(credit, W / 2, y + 47);
      c.fillStyle = ice;
      c.fillText(credit, W / 2, y + 47);
    }
    c.restore();
    return;
  }
  const label = b ? "BLUCIFER  " + ["", "I", "II", "III"][b.pose.phase] : chapter(tick);
  const width = Math.min(W - 210, b ? 456 : label.length * 13 + 30);
  const x = (W - width) / 2;
  rect(c, "#090822ed", x, 65, width, b ? 41 : 28);
  c.fillStyle = b ? "#ffb4ac" : ice;
  c.fillText(label, W / 2, 84, width - 12);
  if (b) {
    rect(c, "#573058", x + 10, 91, width - 20, 8);
    rect(c, "#ff355e", x + 10, 91, (width - 20) * b.hp / MUSTANG_HP, 8);
    for (const mark of [0.3, 0.65]) rect(c, "#ffe996", x + 10 + (width - 20) * mark, 90, 3, 10);
  }
  const tip = hint(tick, b, touch);
  if (tip) {
    const narrow = touch && W < 680;
    const w = Math.min(tip.length * 13 + 28, W - (touch && !narrow ? 315 : 32));
    const y = H - (narrow ? 110 : touch ? 32 : 24);
    rect(c, "#090822ed", (W - w) / 2, y - 18, w, 26);
    c.fillStyle = mint;
    c.fillText(tip, W / 2, y, w - 12);
  }
  c.restore();
}
