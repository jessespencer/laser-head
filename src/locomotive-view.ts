import { CANVAS_W as W } from "./types";
import { platformOffset, boarding } from "./train-landscape-view";
import { drawPlayer } from "./player-view";
import { drawHeadBurst } from "./explosion-view";
import { disc, rect, glow, layer, type Context } from "./denver-sky-view";
import { reducedMotion } from "./flatirons-view";
import { scale, track, carriage, phantom, phantomFan, phantomCharging, exposed, railDistance, gapWidth, clamp, DEPART, type Train } from "./train";
import type { Sim } from "./sim";

const ink = "#090d23", gold = "#ffba4d", sun = "#fff3ac", red = "#e74043", rust = "#78213e";
const steel = "#52678c", ice = "#b7e8f9", teal = "#208b99";

// Eight identical spokes repeat every eighth turn. Keep the pixel positions
// for each wheel style on one small sheet instead of repainting ten wheels.
const wheelSheets = new Map<string, HTMLCanvasElement>();
const phases = 16, period = Math.PI / 4;
function wheel(c: Context, x: number, r: number, angle: number, rim: string) {
  const size = 2 * r;
  const key = r + rim;
  let sheet = wheelSheets.get(key);
  if (!sheet) {
    const strip = layer(size * phases, size);
    for (let i = 0; i < phases; i++) {
      drawWheel(strip, i * size + r, r, i * period / phases, rim);
    }
    sheet = strip.canvas;
    wheelSheets.set(key, sheet);
  }
  const frame = Math.round(angle * phases / period) % phases;
  c.drawImage(sheet, frame * size, 0, size, size, x - r, -size, size, size);
}
function drawWheel(c: Context, x: number, r: number, angle: number, rim: string) {
  c.save();
  c.translate(0, 2 * r);
  disc(c, ink, x, -r, r);
  disc(c, rim, x, -r, r - 2);
  disc(c, ink, x, -r, r - 4);
  for (let i = 0; i < 8; i++) {
    const a = angle + i * Math.PI / 4;
    for (let j = 2; j < r - 2; j += 2) rect(c, steel, x + j * Math.cos(a) - 1, j * Math.sin(a) - r - 1, 2, 2);
  }
  disc(c, gold, x, -r, 3);
  c.restore();
}
function phantomSmoke(c: Context, frame: number) {
  if (reducedMotion.matches) return;
  c.save();
  for (let i = 0; i < 13; i++) {
    const a = ((frame + i * 7) % 91) / 91;
    c.globalAlpha *= 0.75 * (1 - a);
    const dx = 59 - a * 177, dy = -76 - a * 94 - 6 * Math.sin(a * 16);
    disc(c, "#e63255", dx, dy, Math.floor(5 + a * 22));
    disc(c, "#69244a", dx + 4, dy - 6, Math.floor(4 + a * 18));
    c.globalAlpha = 1;
  }
  c.restore();
}
function car(c: Context, t: Train, i: number, f: number, burstAge?: number) {
  const at = carriage(t, i), car = t.cars[i];
  if (at.x < -90 && !t.fall) return;
  const s = scale(t), y = track(t, at.x) - car.height * s;
  c.save();
  if (burstAge !== undefined && car.hp) plunge(c, t, burstAge, car.offset, car.height);
  c.translate(at.x, y);
  c.rotate(Math.atan2(track(t, at.x + 24) - track(t, at.x), 24));
  c.scale(s, s);
  const tail = car.hp && !t.cars[i + 1]?.hp;
  if (tail) exhaust(c, f, t);
  coachBody(c, i, car.hp, t.distance, t.finish > 190 ? f : undefined);
  if (tail && t.slide && !t.detached && !t.finish && t.pressure > 0.56) {
    for (let j = 0; j < 8; j++) {
      const r = Math.floor((t.pressure - 0.56) * (34 - j * 3));
      disc(c, pearl, -36 + j * 9, -52, r);
      disc(c, ice, -36, -48 + j * 5, r);
    }
  }
  if (car.flash && car.flash % 12 < 6) rect(c, "#ff335c95", -38, -52, 76, 41);
  if (!car.hp) rect(c, "#17152a99", -38, -52, 76, 41);
  c.restore();
}

function coachBody(c: Context, i: number, hp: number, distance: number, cheerFrame?: number) {
  rect(c, ink, -39, -50, 78, 40);
  rect(c, [teal, rust, "#465684"][i], -37, -47, 74, 33);
  rect(c, pearl, -38, -51, 76, 7);
  rect(c, pearl, -38, -27, 76, 5);
  rect(c, red, -38, -26, 76, 3);
  rect(c, ink, -35, -43, 70, 16);
  for (let j = -32; j <= 27; j += 12) {
    rect(c, hp ? gold : steel, j, -41, 9, 12);
    rect(c, hp ? plasma : ink, j, -41, 9, 4);
    if (hp) {
      const bob = cheerFrame === undefined ? 0 : 3 * Math.sin(j + cheerFrame * 0.2);
      rect(c, rust, j + 2, -35 + bob, 5, 5);
      rect(c, ink, j + 1, -31 + bob, 7, 3 - bob);
    }
  }
  for (const x of [-26, 26]) wheel(c, x, 10, distance / 10, ice);
  for (let j = 0; j < 3; j++) rect(c, j < hp ? "#6effbd" : ink, j * 10 - 14, -21, 8, 4);
  if (i === 2) {
    for (let j = 0; j < 2; j++) {
      rect(c, j ? gold : red, -31, -58 - j * 4, 62, 3);
      rect(c, j ? gold : red, 28, -60 - j * 4, 5, 3);
    }
  } else if (i === 1) rect(c, steel, -10, -58, 20, 6);
  rect(c, cobalt, -38, -17, 76, 10);
  rect(c, plasma, -38, -16, 76, 3);
}

export function phantomEngine(c: Context, t: Pick<Train, "distance">, f: number) {
  const paint = "#30243f", trim = "#ff5535";
  phantomSmoke(c, f);
  rect(c, ink, -39, -55, 60, 45);
  rect(c, paint, -36, -51, 54, 34);
  rect(c, ink, -31, -48, 46, 19);
  for (let i = 0; i < 3; i++) rect(c, "#ff4d2c", -28 + i * 15, -46, 11, 14);
  rect(c, ink, -42, -59, 66, 9);
  rect(c, steel, -40, -60, 62, 4);
  rect(c, trim, -38, -54, 60, 2);
  rect(c, ink, 16, -50, 68, 35);
  rect(c, "#452d49", 19, -47, 62, 25);
  rect(c, steel, 19, -46, 61, 7);
  rect(c, "#b593a0", 19, -46, 61, 2);
  for (let x = 22; x < 80; x += 16) {
    rect(c, ink, x - 1, -50, 6, 32);
    rect(c, trim, x, -49, 3, 31);
    rect(c, sun, x, -46, 3, 3);
  }
  rect(c, ink, 50, -73, 19, 24);
  rect(c, steel, 53, -71, 6, 20);
  rect(c, trim, 50, -59, 19, 3);
  rect(c, ink, 46, -77, 27, 8);
  rect(c, paint, 49, -76, 21, 5);
  disc(c, trim, 33, -54, 6);
  rect(c, paint, 30, -54, 8, 6);
  rect(c, ink, -41, -25, 129, 12);
  rect(c, trim, -39, -24, 125, 4);
  for (let i = -34; i < 84; i += 9) rect(c, sun, i, -23, 2, 2);
  for (let i = 0; i < 7; i++) {
    rect(c, ink, 77, -23 + i * 3, 13 + i * 2, 4);
    rect(c, paint, 80 + i * 2, -22 + i * 3, 8, 3);
    rect(c, "#ffdfba", 81 + i * 2, -22 + i * 3, 7 - i % 3 * 2, 2);
  }
  const angle = t.distance / 14;
  for (const x of [-22, 9, 40]) wheel(c, x, 15, angle, trim);
  wheel(c, 68, 10, angle, steel);
  const dx = Math.cos(angle) * 7, dy = Math.sin(angle) * 7;
  rect(c, ink, dx - 26, dy - 18, 70, 7);
  rect(c, ice, dx - 25, dy - 17, 68, 3);
  for (const x of [-22, 9, 40]) rect(c, steel, x + dx - 2, dy - 18, 5, 5);
  // Serrated roof, armored cab and two furnace eyes.
  for (let i = -32; i < 20; i += 13) {
    for (let j = 0; j < 5; j++) rect(c, steel, i - j, -70 + j * 2, 2 * j + 1, 3);
  }
  rect(c, ink, -32, -49, 46, 22);
  for (const side of [-1, 1]) {
    const x = -9 + 11 * side;
    for (let j = 0; j < 5; j++) rect(c, red, x - side * (j - 2) * 3, -46 + j, 4, 6);
    rect(c, sun, x, -41, 3, 4);
    glow(c, "#ff3518a0", x, -40, 14);
    for (let j = 0; j < 4; j++) rect(c, ice, x + 5 - j * 4, -33, 2, j % 2 ? 4 : 6);
  }
  rect(c, ink, 68, -51, 18, 13);
  for (let i = 0; i < 5; i++) rect(c, red, 70 + 3 * i, -48 + i, 4, 4);
  for (let i = 0; i < 6; i++) rect(c, sun, 72 + i * 2, -35, 1, 6 - i % 2 * 3);
  const lamp = "#ff4137";
  disc(c, ink, 83, -39, 8);
  disc(c, lamp, 83, -39, 5);
  glow(c, lamp + "af", 84, -39, 23);
  const beam = c.createLinearGradient(84, 0, 330, 0);
  beam.addColorStop(0, lamp + "6c");
  beam.addColorStop(1, lamp + "00");
  c.fillStyle = beam;
  c.beginPath(); c.moveTo(84, -42); c.lineTo(330, -95); c.lineTo(330, 5); c.lineTo(84, -36); c.fill();
}
const plasma = "#51faff", cobalt = "#176cf3", pearl = "#f4ffff";

function exhaust(c: Context, f: number, t: Train) {
  if (!t.overdrive || t.fall) return;
  const tick = reducedMotion.matches ? 0 : f;
  c.save();
  c.globalAlpha *= t.overdrive;
  if (t.surge) {
    c.translate(-40, 0);
    c.scale(1.55, 1.15);
    c.translate(40, 0);
  }
  glow(c, "#37cfffbb", -50, -28, 59);
  for (let i = 0; i < 13; i++) {
    const width = 25 + (6 - Math.abs(i - 6)) * 19 + 13 * Math.sin(tick * 0.32 + i);
    rect(c, "#287dff91", -40 - width, -42 + i * 2, width, 3);
    rect(c, plasma, -40 - width * 0.7, -42 + i * 2, width * 0.7, 2);
    if (i > 2 && i < 10) rect(c, pearl, -40 - width * 0.48, -42 + i * 2, width * 0.48, 2);
  }
  c.restore();
}

// The profile, glass and trim share the same two-pixel contour.
function streamliner(c: Context) {
  const profile = (i: number) => 28 + Math.round(108 * Math.min(1, i / 18) ** 0.79) - Math.max(0, i - 18) ** 2;
  for (let i = 0; i < 24; i++) rect(c, ink, -41, -58 + i * 2, profile(i) + 44, 6);
  for (let i = 0; i < 24; i++) {
    const y = -56 + i * 2, tip = profile(i);
    rect(c, i < 15 ? pearl : i < 19 ? "#9fd9f7" : cobalt, -38, y, tip + 38, 2.5);
    if (i > 1 && i < 12) {
      const end = tip - 12;
      rect(c, ink, -38, y, end + 38, 2);
      if (i > 2 && i < 10) {
        rect(c, i < 6 ? "#2274bb" : "#133b78", 6 + i, y, end - 11 - i, 2);
        rect(c, plasma, end - 12, y, 5, 2);
      }
    }
  }
  for (const x of [-33, -17]) {
    rect(c, "#1a4f88", x, -49, 12, 13);
    rect(c, plasma, x, -49, 12, 4);
  }
  for (let i = 0; i < 7; i++) {
    rect(c, red, -38, -30 + i, 57 + i * 8, 1);
    rect(c, cobalt, 25 + i * 8, -30 + i, 34, 1);
  }
  rect(c, ink, -39, -17, 158, 8);
  rect(c, plasma, -39, -16, 157, 3);
  for (const x of [-22, 10, 77]) {
    rect(c, ink, x, -10, 23, 8);
    rect(c, cobalt, x + 2, -7, 19, 3);
  }
  rect(c, ink, 95, -25, 23, 7);
  rect(c, pearl, 98, -24, 18, 4);
  glow(c, "#4efaffdd", 114, -22, 37);
  const beam = c.createLinearGradient(115, 0, 365, 0);
  beam.addColorStop(0, "#82faffaa");
  beam.addColorStop(1, "#82faff00");
  c.fillStyle = beam;
  c.beginPath();
  c.moveTo(115, -24); c.lineTo(365, -69); c.lineTo(365, 1); c.lineTo(115, -20);
  c.fill();
}

function cannon(c: Context, cooldown: number) {
  const kick = reducedMotion.matches ? 0 : Math.max(0, cooldown - 6);
  // The rails recoil inside a fixed cradle on the nose.
  c.save();
  c.translate(75, -45);
  rect(c, ink, -18, -8, 31, 19);
  rect(c, steel, -16, -6, 26, 14);
  rect(c, ice, -16, -6, 26, 3);
  rect(c, ink, -12, 8, 29, 6);
  rect(c, cobalt, -9, 9, 24, 3);
  c.translate(-kick, 0);
  rect(c, ink, 2, -7, 47, 14);
  for (const y of [-5, 2]) rect(c, y < 0 ? ice : steel, 4, y, 42, 3);
  rect(c, plasma, 4, -1, 42, 2);
  for (const x of [12, 20, 40]) {
    rect(c, ink, x, -9, 10, 18);
    rect(c, cobalt, x + 2, -7, 6, 14);
    rect(c, pearl, x + 2, -7, 6, 3);
    rect(c, plasma, x + 2, -2, 6, 4);
  }
  disc(c, ink, 0, 0, 12);
  disc(c, cobalt, 0, 0, 9);
  disc(c, plasma, 0, 0, 6);
  disc(c, pearl, -1, -1, 3);
  if (kick >= 3) {
    glow(c, plasma + "bb", 53, 0, 31);
    rect(c, plasma, 49, -kick, 16, kick * 2);
    rect(c, pearl, 49, -2, 24, 4);
    rect(c, pearl, 54, -kick * 2, 3, kick * 4);
  }
  c.restore();
}

// On straight track the nose and rear coach sit on either side of the cab.
// The map holds this pose while the victory scene rolls the wheels.
export const skiTrainBounds = { nose: 139, tail: 279 };
export function drawSkiTrain(c: Context, distance = 0, cheerFrame?: number) {
  rect(c, ink, -240, -22, 210, 6);
  for (let i = 2; i >= 0; i--) {
    c.save();
    c.translate(-80 * (i + 1), 0);
    coachBody(c, i, 3, distance, cheerFrame);
    c.restore();
  }
  streamliner(c);
  cannon(c, 0);
}

function cannonFire(c: Context, t: Train, s: number) {
  for (const shot of t.rounds) {
    const x = W * t.cab + shot.d * s, y = track(t, x);
    c.save();
    c.translate(x, y - shot.height * s);
    c.rotate(Math.atan2(y - track(t, x - 24 * s), 24 * s));
    c.scale(s, s);
    if (!reducedMotion.matches) {
      glow(c, plasma + "ae", 0, 0, 24);
      rect(c, cobalt, -34, -3, 34, 6);
      rect(c, plasma, -26, -2, 26, 4);
    }
    disc(c, ink, 0, 0, 9);
    disc(c, plasma, 0, 0, 7);
    disc(c, pearl, 0, 0, 4);
    c.restore();
  }
}

export const FALL_TICKS = 15;

// Each coach rolls to the broken edge before tipping in. A short landing
// can already have several cars over open air when the engine drops.
function plunge(c: Context, t: Train, age: number, offset = 0, height = 0) {
  if (!t.fall) return;
  const s = scale(t), d = railDistance(t, t.fall);
  const elapsed = Math.max(0, age + FALL_TICKS);
  const run = Math.max(0, offset + d - gapWidth(t.fall.kind) / 2 + 10);
  const forward = Math.min(run, elapsed * 8);
  const drop = Math.max(0, elapsed - run / 8);
  const x = W * t.cab - offset * s, y = track(t, x) - (height + 20) * s;
  const drift = clamp(d + offset - run - 18, 0, 100) * clamp(drop / 28);
  const railY = track(t, x + forward * s) - (height + 20) * s;
  c.translate(x + (forward + drift) * s, railY + 0.18 * drop * drop * s);
  c.rotate(1.42 * clamp(drop / 21));
  c.translate(-x, -y);
}

export function drawEngines(c: Context, sim: Sim, burstAge?: number) {
  const { train: t, sectorFrame: f, player: p } = sim;
  const s = scale(t),
    x = W * t.cab,
    y = track(t, x) - t.height * s;
  if (t.phase && t.finish < 105) {
    const b = phantom(t);
    c.save();
    c.translate(b.x, b.y + 64 * s);
    c.scale(t.phase === 3 ? -2 * s : 2 * s, 2 * s);
    c.translate(-22, 0);
    phantomEngine(c, t, f);
    c.restore();
    if (!t.finish) {
      if (t.aim !== null && phantomCharging(t)) {
        for (const angle of phantomFan(t)) {
          const dx = Math.cos(t.aim + angle), dy = Math.sin(t.aim + angle);
          for (let i = 3; i <= 9; i++) {
            const d = i * 16 * s;
            disc(c, ink, b.x + dx * d, b.y + dy * d, 4);
            disc(c, sun, b.x + dx * d, b.y + dy * d, 2);
          }
        }
      }
      for (const part of t.targets) {
        if (!["wheel", "core", "furnace"].includes(part.kind)) continue;
        if (!exposed(t, part)) {
          rect(c, steel, part.x - s * 19, part.y - s * 21, 38 * s, 42 * s);
          for (let i = -3; i <= 3; i++) rect(c, ink, part.x - s * 18, part.y + i * s * 5, 36 * s, 3 * s);
          continue;
        }
        const r = Math.ceil(s * (part.kind === "wheel" ? 17 : 23));
        glow(c, "#ff4824ce", part.x, part.y, r * 2.4);
        disc(c, part.hit ? "#fff" : red, part.x, part.y, r);
        disc(c, gold, part.x, part.y, Math.round(r * (0.6 + 0.15 * Math.sin(f / 6))));
        disc(c, sun, part.x, part.y, Math.round(r * 0.33));
      }
    }
  }
  c.save();
  c.translate(0, platformOffset(t));
  // Articulated couplers stretch between the changing heights of the coaches.
  let frontX = x - 34 * s,
    frontY = y - 19 * s;
  for (const [i, coach] of t.cars.entries()) {
    if (t.fall) break;
    if (!coach.hp) continue;
    const pos = carriage(t, i);
    const tailX = pos.x + 34 * s,
      tailY = pos.y + 21 * s;
    const count = Math.ceil(Math.hypot(tailX - frontX, tailY - frontY) / (5 * s));
    for (let j = 0; j < count; j++) {
      const px = frontX + ((tailX - frontX) * j) / count;
      const py = frontY + ((tailY - frontY) * j) / count;
      rect(c, ink, px - 4 * s, py - 4 * s, 8 * s, 8 * s);
      rect(c, j % 2 ? gold : steel, px - 2 * s, py - 2 * s, 4 * s, 4 * s);
    }
    frontX = pos.x - 34 * s;
    frontY = tailY;
  }
  if (t.sparks && !t.fall && !reducedMotion.matches) {
    for (let i = 0; i < 15; i++) {
      const age = (14 - t.sparks) / 14;
      const sx = x + (i * 7 - age * (80 + ((i * 23) % 75))) * s;
      const sy = track(t, sx) - Math.sin(age * Math.PI) * (6 + i * 2) * s;
      rect(c, i % 2 ? sun : gold, sx, sy, 6 * s, 2 * s);
    }
  }
  for (let i = 2; i >= 0; i--) car(c, t, i, f, burstAge);
  c.save();
  if (burstAge !== undefined) plunge(c, t, burstAge);
  c.translate(x, y);
  c.rotate(Math.atan2(track(t, x + 42) - track(t, x), 42));
  c.scale(s, s);
  if (!t.cars[0].hp) exhaust(c, f, t);
  streamliner(c);
  const armed = t.route >= DEPART && !t.finish && !t.detached;
  if (armed) cannon(c, t.cannon);
  c.restore();
  c.restore();
  if (armed && !t.fall) cannonFire(c, t, s);
  if (burstAge !== undefined) {
    c.save();
    // Leave the blast at impact while the train continues down.
    plunge(c, t, Math.min(0, burstAge));
    drawHeadBurst(c, p.image, burstAge, p.x, p.y, p.width);
    c.restore();
    return;
  }
  if (sim.damageImmunity && f > 130 && f % 8 < 4) glow(c, "#75ebffaa", p.x, p.y, p.width);
  c.save();
  c.globalAlpha *= Math.min(1, boarding(t) * 3);
  drawPlayer(c, sim);
  c.restore();
  if (t.finish > 292) {
    const u = p.width / 30;
    c.save();
    c.translate(p.x, p.y);
    c.scale(u, u);
    rect(c, ink, -14, -4, 28, 8);
    for (const a of [-11, 1]) {
      rect(c, "#f58c31", a, -3, 10, 7);
      rect(c, "#1f718c", a + 1, -2, 8, 5);
      rect(c, ice, a + 2, -2, 5, 2);
    }
    for (let j = 0; j < 2; j++) {
      const a = -19 - Math.max(0, 328 - t.finish) * 1.7;
      rect(c, j ? gold : red, a, 13 + j * 3, 38, 2);
      rect(c, j ? gold : red, a + 37, 12 + j * 3, 3, 2);
    }
    c.restore();
  }
}
