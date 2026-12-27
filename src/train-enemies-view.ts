import { rect, glow, type Context } from "./denver-sky-view";
import { scale, track, railDistance, gapWidth, TUNNEL, smashable, duckUnder, smashSpeed, rollOver, railTarget, jumpCue, type Hazard, type Train } from "./train";
import { drawCrosshair, drawRailTarget } from "./train-weapons-view";
import { drawRaider } from "./train-sprites-view";
import { spriteFor } from "./enemies-view";
import { reducedMotion } from "./flatirons-view";
import { venting } from "./train-tunnel";
import { disc } from "./locomotive-view";
import { renderX, renderY } from "./motion";
import { CANVAS_W as W } from "./types";

const ink = "#0b1026", red = "#ff344e", gold = "#ffbe4d", snow = "#e5fcff", blue = "#609ac6";
function dynamite(c: Context, y: number) {
  rect(c, ink, -10, y - 7, 20, 14);
  for (let j = -8; j <= 5; j += 6) {
    rect(c, red, j, y - 5, 5, 10);
    rect(c, snow, j + 1, y - 4, 1, 8);
  }
  rect(c, gold, -11, y - 1, 22, 3);
  rect(c, snow, 1, y - 11, 2, 5);
  glow(c, "#ffb533dd", 2, y - 12, 11);
  rect(c, gold, 0, y - 13, 4, 3);
}
function signal(c: Context, h: Hazard, bomb: boolean) {
  const k = h.kind;
  const duck = duckUnder(k);
  const forward = smashable(k) || k === "snowball" || rollOver(k);
  const fire = k === "sentry", jump = k === "leap";
  const color = duck || bomb ? red : fire ? "#51faff" : forward ? "#71ffc0" : gold;
  const word = bomb ? "BOMB" : fire ? "FIRE" : duck ? "DUCK" : k === "ice" ? "ICE"
    : jump ? "HOLD" : rollOver(k) ? "GO" : "FAST";
  const touch = matchMedia("(pointer: coarse)").matches;
  const key = jump ? (touch ? "JUMP" : "UP") : touch ? "" : fire ? "SPACE" : bomb ? "X" : "";
  rect(c, ink, -4, -133, 8, 132);
  rect(c, "#95624b", -2, -130, 4, 128);
  for (let i = 0; i < 4; i++) rect(c, color, -4, -12 - i * 16, 8, 6);
  const extra = key ? 16 : 0;
  rect(c, ink, -37, -151 - extra, 74, 65 + extra);
  rect(c, color, -34, -148 - extra, 68, 59 + extra);
  rect(c, ink, -31, -145 - extra, 62, 53 + extra);
  c.textAlign = "center";
  c.fillStyle = snow;
  c.font = "12px Circuit, monospace";
  c.fillText(word, 0, -100 - extra, 58);
  if (key) {
    c.fillStyle = fire ? color : gold;
    c.fillText(key, 0, -100, 58);
  }
  c.save();
  c.translate(0, -129 - extra);
  if (bomb) {
    dynamite(c, 2);
  } else if (fire) {
    drawCrosshair(c);
  } else if (k === "ice") {
    for (const a of [0, 1, 2]) {
      c.rotate(a ? Math.PI / 3 : 0);
      rect(c, snow, -2, -13, 4, 26);
    }
  } else if (k === "leap") {
    disc(c, snow, 0, -3, 11);
    rect(c, snow, -7, 3, 14, 7);
    for (const x of [-7, 2]) rect(c, ink, x, -6, 5, 5);
    for (const x of [-4, 2]) rect(c, ink, x, 6, 2, 4);
  } else {
    if (duck) c.rotate(Math.PI);
    if (forward) c.rotate(Math.PI / 2);
    for (const x of forward ? [-8, 4] : [0]) {
      for (let i = 0; i < 6; i++) for (const a of [-1, 1]) rect(c, color, a * i * 2 - 2, x + i * 2 - 9, 5, 6);
      if (!forward) rect(c, color, -3, -4, 6, 17);
    }
  }
  c.restore();
}
function mineCart(c: Context) {
  for (const x of [-21, 21]) {
    disc(c, ink, x, -8, 9);
    disc(c, blue, x, -8, 6);
    disc(c, ink, x, -8, 2);
  }
  for (let i = 0; i < 8; i++) {
    const y = -47 - (i * 11 % 13);
    disc(c, ink, -26 + i * 7, y, 9);
    disc(c, "#526380", -26 + i * 7, y - 3, 5);
  }
  for (let i = 0; i < 9; i++) {
    rect(c, ink, -39 + i, -48 + i * 4, 78 - 2 * i, 5);
    rect(c, i < 6 ? "#db6a31" : "#863845", -35 + i, -46 + i * 4, 70 - 2 * i, 3);
  }
  rect(c, gold, -40, -49, 80, 5);
  for (const x of [-25, 20]) rect(c, ink, x, -44, 5, 29);
  for (let i = 0; i < 4; i++) rect(c, gold, -8 + i * 3, -38 + i * 4, 16 - i * 4, 4);
}

// Keep the left tower clear of the small crossing and both approach signs.
const leftSpan = 450, rightSpan = 250, cableY = -196;
function liftTower(c: Context, height: number) {
  const steel = "#394f76";
  // A steel column with a service ladder, a flared footing and a sheave at the top.
  rect(c, ink, -9, 0, 18, height);
  rect(c, steel, -6, 0, 11, height);
  rect(c, blue, -6, 0, 3, height);
  rect(c, ink, 14, 11, 3, height - 12);
  for (let y = 18; y < height - 10; y += 10) rect(c, steel, 7, y, 10, 3);
  rect(c, ink, -16, height - 19, 32, 19);
  rect(c, steel, -13, height - 16, 26, 14);
  rect(c, blue, -14, height - 16, 27, 3);
  rect(c, ink, -21, height - 7, 42, 8);
  rect(c, blue, -18, height - 5, 36, 3);
  rect(c, ink, -22, 4, 44, 11);
  rect(c, blue, -19, 6, 38, 4);
  rect(c, snow, -22, 3, 44, 3);
  disc(c, ink, 0, 0, 13);
  disc(c, blue, 0, 0, 9);
  disc(c, ink, 0, 0, 6);
  disc(c, gold, 0, 0, 3);
}

function liftRigging(c: Context, t: Train, x: number, s: number) {
  // Keep each tower in view even when the cabin has scrolled offscreen.
  if (x + (rightSpan + 22) * s < 0 || x - (leftSpan + 22) * s > W) return;
  const y = track(t, x);
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  for (const span of [-leftSpan, rightSpan]) {
    const rise = span < 0 ? 44 : 54;
    // The cable sags under the grip. Its ends meet the tops of the wheels.
    for (let dx = Math.min(0, span); dx < Math.max(0, span); dx += 5) {
      const u = dx / span;
      const cy = cableY - rise * u * (1 + u) / 2;
      rect(c, ink, dx, cy - 3, 6, 6);
      rect(c, blue, dx, cy - 2, 6, 2);
    }
    const top = cableY - rise + 10;
    const ground = (track(t, x + span * s) - y) / s;
    c.save();
    c.translate(span, top);
    liftTower(c, ground - top);
    c.restore();
  }
  // Clamp and hanger overlap both the cable and the cabin roof.
  rect(c, ink, -6, cableY, 12, -cableY - 140);
  rect(c, blue, -3, cableY, 5, -cableY - 140);
  rect(c, ink, -18, cableY - 4, 36, 13);
  rect(c, blue, -15, cableY + 2, 30, 4);
  for (const dx of [-11, 11]) {
    disc(c, ink, dx, cableY - 3, 7);
    disc(c, snow, dx, cableY - 3, 3);
  }
  rect(c, ink, -17, -153, 34, 9);
  rect(c, blue, -14, -151, 28, 4);
  c.restore();
}

// Let the board adapt to speed on approach, then leave it planted beside the rails.
const passedSigns = new WeakMap<Hazard, { offset: number; bomb: boolean }>();
function railArt(c: Context, t: Train, h: Hazard, f: number, armed: boolean) {
  const k = h.kind,
    d = railDistance(t, h),
    s = scale(t),
    x = W * t.cab + d * s;
  if (k === "lift") liftRigging(c, t, x, s);
  const passed = passedSigns.get(h);
  const offset = passed?.offset ?? (k === "leap" ? jumpCue(t.speed) : railTarget(k) ? 190 : 118);
  const sign = x - offset * s;
  if (sign >= -37 * s && sign <= W + 37 * s) {
    const bomb = passed?.bomb ?? (k === "barricade" || (k === "waterfall" && t.speed < smashSpeed(k) && armed));
    if (!passed && (d <= offset || h.broken)) passedSigns.set(h, { offset, bomb });
    if (k === "leap") {
      for (let i = -3; i <= 3; i++) {
        const px = sign + i * 9 * s;
        rect(c, ink, px, track(t, px) - 5 * s, 9 * s, 10 * s);
        rect(c, gold, px, track(t, px) - 3 * s, 5 * s, 6 * s);
      }
    }
    c.save();
    c.translate(sign, track(t, sign));
    c.scale(s, s);
    signal(c, h, bomb);
    c.restore();
  }
  if (h.broken && !reducedMotion.matches) {
    const age = f - h.brokenAt;
    if (age < 39) {
      for (let i = 0; i < 18; i++) {
        c.save();
        c.translate(x + ((i - 8.5) * (5 + age * 0.65) + age * 4) * s,
          track(t, x) - (28 + age * (4 + (i * 5) % 7) - age * age * 0.27) * s);
        c.rotate(age * (i % 2 ? 0.21 : -0.28));
        c.scale(s, s);
        if (k === "cart" && i === 8) {
          mineCart(c);
        } else if (k === "pine") {
          rect(c, i % 3 ? "#e09b54" : "#188581", -12, -2, 24, 5);
          rect(c, i % 3 ? "#ffda88" : snow, -10, -3, 14, 2);
        } else {
          disc(c, i % 3 ? snow : "#79deff", 0, 0, 2 + i % 7);
          if (k === "waterfall") rect(c, snow, -2, -11, 4, 21);
        }
        c.restore();
      }
    }
  }
  if (h.broken || x < (k === "ice" ? -405 : -200) * s || x > W + 230 * s) return;
  const span = gapWidth(k),
    at = track(t, x);
  c.save();
  c.translate(x, at);
  c.scale(s, s);
  if (railTarget(k)) {
    drawRailTarget(c, k, f);
  } else if (span) {
    for (const dir of [-1, 1]) {
      const lip = (dir * span) / 2;
      c.save();
      c.translate(0, (track(t, x + lip * s) - at) / s);
      rect(c, ink, lip - 4, -8, 8, 42);
      rect(c, rollOver(k) ? "#71ffc0" : gold, lip - 3, -8, 6, 16);
      glow(c, rollOver(k) ? "#71ffc088" : "#ffa72baa", lip, -6, 17);
      for (let i = 0; i < 4; i++) rect(c, rollOver(k) ? blue : red, lip - 4, i * 7, 8, 3);
      c.restore();
    }
    if (k === "bridge") {
      for (let dx = -span / 2; dx < span / 2; dx += 12) {
        const y = (track(t, x + dx * s) - at) / s;
        rect(c, "#79536a", dx, y, 11, 14);
        rect(c, snow, dx, y, 11, 3);
      }
    }
  } else if (k === "waterfall") {
    for (let i = 0; i < 13; i++) {
      const x = i * 7 - 44, height = 42 + Math.round(24 * Math.sin(i / 4)) + i * 7 % 12;
      rect(c, ink, x - 2, -height - 3, 12, height + 4);
      rect(c, "#2c83cd", x, -height, 8, height);
      rect(c, "#61e9ff", x, -height, 5, height * 0.86);
      rect(c, snow, x, -height, 7, 6);
      rect(c, snow, x + 1, -height, 2, 9 + i * 13 % 36);
      disc(c, i % 2 ? blue : snow, x, -5, 7);
    }
    for (let j = 0; j < 6; j++) rect(c, snow, -32 + j * 6, -26 - j * 4, 7, 3);
  } else if (k === "cart") {
    mineCart(c);
  } else if (k === "pine") {
    c.rotate(-0.18);
    rect(c, ink, -42, -26, 91, 26);
    rect(c, "#884236", -40, -23, 86, 20);
    disc(c, "#ffbb76", -36, -13, 12);
    disc(c, "#743931", -36, -13, 6);
    for (let i = 0; i < 4; i++) rect(c, "#207771", 7 + i * 7, -39 + i * 8, 26, 17);
    rect(c, snow, -39, -28, 53, 6);
  } else if (k === "drift") {
    for (let i = 0; i < 11; i++) {
      const y = 11 + Math.sin(i * 0.31) * 52;
      rect(c, blue, i * 9 - 49, -y, 11, y);
      rect(c, snow, i * 9 - 49, -y, 11, y * 0.62);
    }
  } else if (k === "ice") {
    for (let j = 0; j < 22; j++)
      rect(c, j % 3 ? "#88f5ff" : "#fff", j * 18, -3 + track(t, x + j * 18 * s) / s - at / s, 19, 7);
  } else if (k === "icicle") {
    rect(c, ink, -35, -173, 70, 24);
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 6; j++) {
        rect(c, i % 2 ? snow : "#85e7ff", -34 + i * 12 + j, -151 + j * (i % 2 ? 12 : 15), 12 - 2 * j, 15);
      }
  } else if (k === "lift") {
    rect(c, ink, -40, -145, 80, 54);
    rect(c, "#d6304c", -37, -142, 74, 47);
    rect(c, snow, -40, -147, 80, 6);
    for (const side of [-1, 1]) {
      rect(c, ink, side * 17 - 15, -137, 30, 26);
      rect(c, "#69cfee", side * 17 - 12, -135, 24, 20);
      for (const dx of [-5, 5]) {
        const x = side * 17 + dx;
        rect(c, ink, x - 3, -98, 7, 26);
        rect(c, gold, x - 7, -75 + dx / 2, 22, 3);
        rect(c, gold, x + 13, -78 + dx / 2, 5, 5);
      }
    }
  } else if (k === "snowball") {
    rect(c, "#ff4d5888", -47, -6, 94, 9);
    c.translate(0, -49 + (h.age - 129) * 2);
    c.rotate(reducedMotion.matches ? 0 : h.age * 0.09);
    disc(c, ink, 0, 0, 49);
    disc(c, blue, 0, 0, 46);
    disc(c, "#a4eaff", -3, -4, 42);
    disc(c, snow, -6, -9, 36);
    for (let i = 0; i < 9; i++) disc(c, blue, 29 * Math.cos(i * 3), 24 * Math.sin(i * 2), 3 + i % 3);
  }
  c.restore();
}

export function drawRaiders(c: Context, t: Train, f: number, armed = false) {
  const s = scale(t);
  if (t.route < TUNNEL) {
    for (const h of t.hazards) railArt(c, t, h, f, armed);
  }
  for (const u of t.targets) {
    if (u.kind === "wheel" || u.kind === "core" || u.kind === "furnace") continue;
    c.save();
    c.translate(renderX(u), renderY(u));
    if (u.kind === "scout" || u.kind === "drone") {
      const active = !reducedMotion.matches && Math.floor(f / (u.kind === "drone" ? 9 : 5)) % 2 === 0;
      const sheet = spriteFor(u.kind, active, false, u.hit ? "#fff" : "");
      if (u.charge) {
        glow(c, "#ff543edb", -17, 0, 14 + 22 * u.charge);
        for (let i = 0; i < 6; i++) rect(c, gold, -35 - i * 13, -1, 7, 3);
      }
      c.drawImage(sheet, -sheet.width / 2, -sheet.height / 2);
      if (u.charge) disc(c, snow, -17, 0, 2 + Math.ceil(4 * u.charge));
      c.restore();
      continue;
    }
    c.scale(s, s);
    if (u.kind === "turret") {
      const mount = Math.max(120, Math.ceil(u.y / s));
      rect(c, ink, -2, -mount, 19, mount - 12);
      rect(c, "#374060", 1, -mount, 13, mount - 12);
      rect(c, "#778bb1", 2, -mount, 3, mount - 12);
      for (let i = 0; 24 + i * 22 <= mount; i++) {
        rect(c, ink, -4, -24 - i * 22, 23, 8);
        rect(c, blue, -2, -23 - i * 22, 18, 2);
      }
      if (u.age % 75 >= 35 && u.age % 75 < 52) {
        glow(c, "#ff582baa", -24, 2, 20);
        rect(c, gold, -26, 0, 5, 5);
      }
    } else if (u.kind === "vent") {
      if (venting(u)) {
        for (let i = 0; i < 20; i++) {
          const dx = reducedMotion.matches ? 0 : Math.sin(f * 0.25 + i) * 8;
          disc(c, "#c4edffad", dx, -i * 11, 13 + i % 8);
        }
      } else if (u.age < 85) {
        for (let i = 0; i < 18; i++) rect(c, red, -3, -i * 21 - 28, 6, 11);
      }
      rect(c, ink, -23, 10, 46, 12);
    }
    drawRaider(c, u.kind, f, !!u.hit);
    c.restore();
  }
}
