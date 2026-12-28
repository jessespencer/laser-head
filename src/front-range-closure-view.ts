import { fireworks } from "./denver-fireworks-view";
import { disc, glow, rect, round, type Context } from "./denver-sky-view";
import { pixelSprite } from "./guardians-view";
import { drawPortal } from "./portal-view";

type Stage = { width: number; height: number; ground: number };
const ink = "#090b25", ice = "#a5dafa", white = "#fffdec", gold = "#ffbc44", red = "#ea384a";
const progress = (t: number, start: number, end: number) => Math.max(0, Math.min(1, (t - start) / (end - start)));

// The two rooftop arcs meet at the portal. Power runs back down the
// street, one pair of lamps at a time, uncovering the lit storefronts.
export function pearlPower(c: Context, t: number, { width: w, height: h }: Stage) {
  if (t >= 0.92) return;
  const x = round(w / 2), y = round(h * 0.4);
  const size = Math.min(w, h) * 0.29;
  const scale = Math.min(3, h / 320, w / 190);
  const lamp = h - 56 * scale, step = 80 * scale;
  const collapse = progress(t, 0.24, 0.46);
  const surge = progress(t, 0.43, 0.77);
  const shadow = c.createLinearGradient(0, lamp - step, 0, lamp);
  shadow.addColorStop(0, ink + "00");
  shadow.addColorStop(1, ink + "ed");
  c.globalAlpha = (1 - surge) * 0.38;
  rect(c, ink, 0, 0, w, h);
  for (let left = -8 * scale; left < w; left += step) {
    const px = left + step / 2;
    const charge = progress(t - Math.abs(px - x) / w * 0.62, 0.43, 0.58);
    c.fillStyle = shadow;
    c.globalAlpha = 1 - Math.min(1, charge * 2);
    c.fillRect(round(left), 0, round(left + step) - round(left), h);
    if (charge > 0 && charge < 1) {
      c.globalAlpha = Math.sin(charge * Math.PI);
      glow(c, gold, px, lamp, step);
      rect(c, white, px - step / 4, lamp, round(step / 2));
      rect(c, white, px, lamp - 6, 1, 13);
    }
  }
  c.globalAlpha = 1;
  if (t < 0.53) {
    c.globalAlpha = 1 - progress(t, 0.45, 0.53);
    c.lineJoin = "bevel";
    c.beginPath();
    for (const side of [-1, 1]) {
      const start = x + side * w * 0.41;
      const stop = 11 * progress(t, side < 0 ? 0 : 0.07, 0.27);
      glow(c, "#359fff", start, lamp, size * (0.23 + stop * 0.02));
      disc(c, white, start, lamp, 2);
      c.moveTo(start, lamp);
      for (let i = 1; i <= stop; i++) {
        const f = i / 11;
        const jitter = Math.sin(i * 13.2 + side * t * 41) * 0.1 + (i % 2 ? 0.16 : -0.16);
        c.lineTo(round(start + (x - start) * f), round(lamp + (y - lamp) * f + size * jitter * Math.sin(Math.PI * f)));
      }
    }
    for (const [color, width] of [["#2572ff60", 12], ["#12d8fa", 5], [white, 2]] as const) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    }
    c.globalAlpha = 1;
    drawPortal(c, x, y, size * (1 - collapse ** 3), 0.7 * t + collapse ** 2, true);
  }
  if (surge > 0 && surge < 1) {
    const flash = Math.sin(Math.PI * Math.sqrt(surge));
    glow(c, "#32fcff", x, y, size * flash * 1.4);
    c.globalAlpha = flash;
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8;
      for (let j = 0; j < 12; j++) {
        const d = Math.sqrt(surge) * size * (i % 2 ? 1.1 : 1.65) - j;
        rect(c, j < 5 ? white : ice, x + Math.cos(a) * d, y + Math.sin(a) * d, 2, 2);
      }
    }
  }
}

const star = pixelSprite([
  ".......o.......", "......oYo......", "......oYo......", ".....oYwYo.....", "ooooooYwYoooooo",
  "oYwwwwwwwwwwYYo", ".oYwwwwwwwwwYo.", "..oYYwwwwwYYo..", "...oYYwwwYYo...", "...oYYwwwYYo...",
  "..oYYYwwwYYYo..", "..oYYYoYoYYYo..", "..oYYo...oYYo..", ".oYoo.....ooYo.", ".oo.........oo.",
], { o: "#ff882a", Y: "#ffe15b", w: white });

// A star climbs out of Union Station and fills the opening. Two
// strings of holiday bulbs chase outward from its points.
export function unionLights(c: Context, t: number, { width: w, height: h }: Stage) {
  const x = round(w / 2), y = round(h * 0.31);
  const size = Math.min(w, h) * 0.235;
  const rise = progress(t, 0, 0.38);
  const close = progress(t, 0.28, 0.46);
  const lift = y + (1 - rise ** 2) * (h - 144 * Math.min(h / 320, w / 250) - y);
  drawPortal(c, x, y, size * (1 - close ** 2), t * 0.7 + close * 0.4, true);
  if (t > 0.39 && t < 0.9) fireworks(c, w, h, 0.62 + t - 0.39);
  const colors = [gold, "#6af6b6", "#ff3663", "#90dcff"];
  const length = x * progress(t, 0.4, 0.7);
  for (const side of [-1, 1]) {
    for (let i = 0; i < length; i++) {
      const px = x + side * i, py = y + round(Math.sin(i / x * Math.PI) * h * 0.16);
      rect(c, ink, px, py);
      if (i % 12) continue;
      const color = colors[i / 12 % 4];
      glow(c, color, px, py + 3, 7);
      disc(c, color, px, py + 3, 2);
      rect(c, white, px - 1, py + 2, 1, 2);
    }
  }
  const radius = round(size * (0.15 + 0.38 * rise + 0.53 * Math.sin(progress(t, 0.34, 0.68) * Math.PI)));
  glow(c, gold, x, lift, radius * 2.2);
  c.drawImage(star, x - radius, round(lift - radius), radius * 2, radius * 2);
}

const boiler = pixelSprite([
  ".............................#######......",
  "..############...............#YYYYY#......",
  ".#bbbbbbbbbbbb#...............#bbb#.......",
  ".##############......###......#iii#.......",
  "..#rrrrrrrrrr#......#YYY#.....#bbb#.......",
  "..#R########R#......#rrr#.....#YYY#...##..",
  "..#R#YYY#YY#R#########################YY#.",
  "..#R#wwY#wY#R#bbb#Y#bbbb#Y#bbbbb#Y#bb#ww#.",
  "..#R#wwY#wY#R#iii#Y#iiii#Y#iiiii#Y#ii#YY#.",
  "..#R#YYY#YY#R#bbb#Y#bbbb#Y#bbbbb#Y#bb###..",
  "..#R########R#BBB#Y#BBBB#Y#BBBBB#Y#BB#....",
  "..#rRRRYYRRRr#BBB#Y#BBBB#Y#BBBBB#Y#BB#....",
  ".######################################...",
  ".#YYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYY#...",
  "#######################################...",
  ".................................#rYrrr#..",
  "..................................#rrYrr#.",
  "..................................#######.",
], { Y: gold, i: ice, w: white, b: "#3885aa", B: "#173859", r: "#a01240", R: red });

function wheel(c: Context, x: number, r: number, angle: number) {
  disc(c, ink, x, -r, r);
  disc(c, gold, x, -r, r - 1);
  disc(c, ink, x, -r, r - 3);
  for (let i = 0; i < 6; i++) {
    const a = angle + i * Math.PI / 3;
    rect(c, ice, x + 0.4 * r * Math.cos(a) - 1, -r + 0.4 * r * Math.sin(a) - 1, 2, 2);
  }
  disc(c, red, x, -r, 3);
}

// The last coach draws the mouth of the tunnel shut. Distance, exhaust
// and wheel rotation share a single clock so their speeds stay in sync.
export function freedomTrain(c: Context, t: number, { width: w, ground }: Stage) {
  if (t >= 0.88) return;
  const r = Math.min(w * 0.22, ground * 0.41);
  const scale = Math.min(w / 220, ground / 110);
  const x = round(Math.max(r * 1.3, w * 0.22)), y = round(ground - r * 0.84);
  const coaches = Math.ceil((w - x) / (80 * scale));
  const length = 84 + 70 * coaches;
  const travel = length + (w - x) / scale;
  const distance = travel * progress(t, 0.05, 0.85);
  const pull = progress((distance - length) / travel, -0.15, 0.08);
  if (pull < 1) {
    c.save();
    c.translate(x, y);
    c.scale(1 - pull ** 2, 1);
    drawPortal(c, 0, 0, r * (1 - pull ** 4), t + pull ** 2, true);
    c.restore();
  }
  if (pull > 0) {
    const age = progress((distance - length) / travel, -0.15, 0.36);
    for (let i = 0; i < 20; i++) {
      const d = r * (1 - age) * 0.8;
      const px = x + d * Math.cos(i * 2.4) + age * age * (i - 10) * 5;
      const py = y + d * Math.sin(i * 2.4) - age ** 2 * r * (i % 4);
      const size = round(Math.sin(age * Math.PI) * r * (0.22 + i % 3 * 0.07));
      c.globalAlpha = 1 - age ** 2;
      disc(c, ice, px, py, size);
      disc(c, white, px - 2, py - 3, size);
    }
    c.globalAlpha = 1;
  }
  c.beginPath();
  c.rect(x, 0, w, ground);
  c.clip();
  c.translate(round(x + (distance - 84) * scale), ground);
  c.scale(scale, scale);
  for (let i = 0; i < 16; i++) {
    const age = (i / 16 + distance / 104) % 1;
    const radius = round(4 + age * 11);
    const px = 64 - age * 104, py = -48 - age * 40 + Math.sin(i) * 4;
    c.globalAlpha = 1 - age;
    disc(c, ice, px, py, radius);
    disc(c, white, px, py - 3, radius);
  }
  c.globalAlpha = 1;
  for (let i = 1; i <= coaches; i++) {
    const px = -i * 70;
    rect(c, ink, px, -36, 66, 27);
    rect(c, "#234573", px + 2, -35, 62, 3);
    rect(c, red, px + 2, -30, 62, 19);
    for (let j = 4; j < 60; j += 10) {
      rect(c, ink, px + j, -29, 9, 12);
      rect(c, gold, px + j + 1, -28, 7, 10);
      rect(c, white, px + j + 1, -28, 7, 6);
    }
    rect(c, gold, px + 2, -15, 62, 2);
    rect(c, ink, px + 3, -12, 68, 4);
    for (const offset of [10, 55]) wheel(c, px + offset, 6, distance / 6);
  }
  c.drawImage(boiler, 0, -44, 84, 36);
  glow(c, gold, 78, -29, 22);
  const angle = distance / 9;
  for (const axle of [12, 32, 52]) wheel(c, axle, 9, angle);
  wheel(c, 70, 6, distance / 6);
  rect(c, ice, 10 + 4 * Math.cos(angle), -11 + 4 * Math.sin(angle), 44, 3);
}

// The giant snowball packs the rift with ice before shattering into powder.
export function snowball(c: Context, t: number, { width: w, ground }: Stage) {
  if (t >= 0.9) return;
  const radius = Math.min(w * 0.2, ground * 0.31);
  const x = round(w * 0.32), y = round(ground - radius - 4);
  const roll = progress(t, 0, 0.45);
  const burst = progress(t, 0.45, 0.89);
  drawPortal(c, x, y, radius * (1 - progress(t, 0.36, 0.46)), t * 0.7, true);
  if (burst < 0.23) {
    const r = round(radius * (0.36 + 0.69 * roll) * (1 - burst / 0.23));
    const px = round(w + radius * 0.35 - (w + radius * 0.35 - x) * roll ** 1.3);
    const py = round(ground - r - 4 - Math.sin(roll * Math.PI) * radius * 0.85);
    for (let i = 0; i < 34; i++) {
      const age = (roll * 4 + i * 0.618) % 1;
      disc(c, i % 2 ? ice : white, px + r * (0.6 + age * 3),
        py + r * (1 - Math.sin(age * Math.PI) * (i % 5) * 0.4), round(5 * (1 - age)));
    }
    disc(c, ink, px, py, r + 1);
    disc(c, "#548ac2", px, py, r);
    disc(c, ice, px - r * 0.05, py - r * 0.07, round(r * 0.92));
    disc(c, white, px - r * 0.14, py - r * 0.19, round(r * 0.75));
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4 - roll * 7;
      const d = r * (0.26 + i % 4 * 0.15);
      disc(c, i % 2 ? ice : "#daeefe", px + Math.cos(a) * d, py + Math.sin(a) * d, round(r * 0.09));
    }
  }
  if (burst > 0) {
    c.globalAlpha = 1 - burst ** 4;
    for (let i = 0; i < 130; i++) {
      const speed = (i * 37 % 103) / 103;
      const a = i * 2.4;
      const px = x + Math.cos(a) * radius * (0.6 + 10 * burst * speed) + burst * radius;
      const py = y + radius * (Math.sin(a) * 0.6 - (5 + i % 8) * burst + burst * burst * 13);
      if (py > ground) continue;
      const size = round((1 - burst) ** 2 * (i % 5 + 1) * radius * 0.055) + 1;
      disc(c, i % 4 ? white : ice, px, py, size);
    }
  }
}
