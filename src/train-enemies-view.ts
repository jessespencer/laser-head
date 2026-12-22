import { rect, glow, type Context } from "./denver-sky-view";
import { scale, track, railDistance, gapWidth, TUNNEL, SLIDE, type Hazard, type Train } from "./train";
import { drawRaider } from "./train-sprites-view";
import { spriteFor } from "./enemies-view";
import { reducedMotion } from "./flatirons-view";
import { venting } from "./train-tunnel";
import { disc } from "./locomotive-view";
import { renderX, renderY } from "./motion";
import { CANVAS_W as W, CANVAS_H as H } from "./types";

const ink = "#0b1026", red = "#ff344e", gold = "#ffbe4d", snow = "#e5fcff", blue = "#609ac6";
const palette: Record<string, string> = {
  k: ink, w: snow, r: red, g: gold, s: "#8597ae", d: "#384060", b: "#91503e", c: "#67f6ff", o: "#f27b32",
};
const sprites = {
  goat: [
    "  ggg     ggg  ", " gg  g   g  gg ", " g   g   g   g ", "  g  g   g  g  ",
    " wwggwwwwwggww ", "  sswwwwwwwss  ", "   wkkwwwkkw   ", "   wrrwwwrrw   ",
    "   wwwssswww   ", "    sskkkss    ", "   wwwwswwww   ", "   swwwwwwws   ",
    "    kw w wk    ", "    k  w  k    ",
  ],
  rock: [
    "    ssssss    ", "  ssssssssdd  ", " sswwssssssdd ", " ssddssssddsd ",
    " sskkksskkkdd ", " ddgooggoogdd ", "  dddsssssdd  ", "sssdkkkkkkdsss",
    "sdsdwwwwwwdsds", "ddssssddssssdd", "dd  ddddd  ddd", "    dd  dd    ",
  ],
  sled: [
    "     rrroo     ", "    rrrrrrr    ", "    kccccck    ", "    kkkkkkk    ",
    "  o  ddrrdd    ", "  rrskdrrdd    ", "  rrrrdddkd oo ", " oggrrrrrrrrrr ",
    " ooorrrrrrdddd ", "  k  kkkkkkkk  ", "cckcccdddddddc ", "     kkkkkkkk  ",
  ],
};
function sprite(c: Context, rows: string[]) {
  for (let y = 0; y < rows.length; y++) {
    const line = rows[y];
    for (let i = 0; i < line.length; i++) {
      if (line[i] !== " ") rect(c, palette[line[i]], 2 * i - line.length, 2 * y - rows.length, 2, 2);
    }
  }
}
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
// Each trackside board marks a takeoff point at cruising speed.
function signal(c: Context, h: Hazard, armed: boolean) {
  const k = h.kind;
  const duck = k === "icicle" || k === "eagle",
    sound = k === "boarder" || k === "goat";
  const speed = k === "drift" || k === "leap";
  const color = duck ? red : sound ? "#67f6ff" : speed ? "#71ffc0" : gold;
  const bomb = k === "barricade" && armed;
  const word = bomb ? "BOMB" : duck
    ? "DUCK"
    : sound
      ? "TOOT"
      : k === "rock" || k === "crossing"
        ? "BRAKE"
        : k === "ice"
          ? "ICE"
          : k === "drift"
            ? "FAST"
            : k === "leap"
              ? "HOLD"
              : "JUMP";
  rect(c, ink, -4, -133, 8, 132);
  rect(c, "#95624b", -2, -130, 4, 128);
  for (let i = 0; i < 4; i++) rect(c, color, -4, -12 - i * 16, 8, 6);
  rect(c, ink, -37, -151, 74, 65);
  rect(c, color, -34, -148, 68, 59);
  rect(c, ink, -31, -145, 62, 53);
  c.textAlign = "center";
  c.fillStyle = snow;
  c.font = "12px Circuit, monospace";
  c.fillText(word, 0, -100, 58);
  c.save();
  c.translate(0, -129);
  if (bomb) {
    dynamite(c, 2);
  } else if (sound) {
    if (k === "boarder") drawRaider(c, k, 0, false, 0.45);
    else sprite(c, sprites.goat);
  } else if (k === "rock") {
    sprite(c, sprites.rock);
  } else if (k === "crossing" || k === "ice") {
    for (const dir of [-1, 1]) {
      c.save();
      c.rotate(dir * 0.78);
      rect(c, color, -3, -15, 6, 30);
      c.restore();
    }
  } else if (k === "leap") {
    disc(c, snow, 0, -3, 11);
    rect(c, snow, -7, 3, 14, 7);
    for (const x of [-7, 2]) rect(c, ink, x, -6, 5, 5);
    for (const x of [-4, 2]) rect(c, ink, x, 6, 2, 4);
  } else {
    if (duck) c.rotate(Math.PI);
    if (speed) c.rotate(Math.PI / 2);
    for (const x of speed ? [-8, 4] : [0]) {
      for (let i = 0; i < 6; i++) for (const a of [-1, 1]) rect(c, color, a * i * 2 - 2, x + i * 2 - 9, 5, 6);
      if (!speed) rect(c, color, -3, -4, 6, 17);
    }
  }
  c.restore();
}
function railArt(c: Context, t: Train, h: Hazard, f: number, armed: boolean) {
  const k = h.kind,
    d = railDistance(t, h),
    s = scale(),
    x = W * t.cab + d * s;
  if (k === "barricade" && h.broken && !reducedMotion.matches) {
    const age = f - h.brokenAt;
    if (age < 39) {
      for (let i = 0; i < 10; i++) {
        c.save();
        c.translate(x + (i - 4.5) * (6 + age * 1.2) * s,
          track(t, x) - (28 + age * (4 + (i * 5) % 7) - age * age * 0.27) * s);
        c.rotate(age * (i % 2 ? 0.21 : -0.28));
        c.scale(s, s);
        rect(c, ink, -10, -4, 20, 8);
        rect(c, i % 3 ? gold : red, -9, -3, 12, 6);
        c.restore();
      }
    }
  }
  if (h.broken || x < (k === "ice" ? -405 : -200) * s || x > W + 230 * s) return;
  const span = gapWidth(k),
    at = track(t, x);
  const sign = x - (k === "leap" ? 142 : span ? 88 : 68) * s;
  if (d > 10 && !h.cleared) {
    c.save();
    c.translate(sign, track(t, sign));
    c.scale(s, s);
    signal(c, h, armed);
    c.restore();
  }
  c.save();
  c.translate(x, at);
  c.scale(s, s);
  if (span) {
    for (const dir of [-1, 1]) {
      const lip = (dir * span) / 2;
      rect(c, ink, lip - 4, -8, 8, 42);
      rect(c, gold, lip - 3, -8, 6, 16);
      glow(c, "#ffa72baa", lip, -6, 17);
      for (let i = 0; i < 4; i++) rect(c, red, lip - 4, i * 7, 8, 3);
    }
    if (k === "bridge") {
      for (let j = 0; j < 8; j++) {
        const drop = Math.max(0, 132 - d - j * 9);
        rect(c, "#79536a", -46 + j * 12, drop * drop * 0.012, 11, 14);
        rect(c, snow, -46 + j * 12, drop * drop * 0.012, 11, 3);
      }
    }
  } else if (k === "barricade") {
    for (const side of [-1, 1]) {
      const post = side * 26;
      rect(c, ink, post - 6, -55, 12, 55);
      rect(c, blue, post - 3, -50, 5, 48);
      rect(c, ink, post - 12, -7, 24, 7);
      const lit = reducedMotion.matches || (f % 32 < 16) === (side === 1);
      disc(c, ink, post, -56, 8);
      disc(c, lit ? red : "#922447", post, -56, 6);
      if (lit) {
        glow(c, "#ff432bb0", post, -56, 18);
        rect(c, snow, post - 3, -59, 4, 4);
      }
    }
    for (const y of [-47, -25]) {
      rect(c, ink, -39, y, 78, 19);
      rect(c, gold, -36, y + 3, 72, 13);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++)
        rect(c, ink, i * 18 - 26 - j * 2, y + 3 + j * 2, 8, 3);
      rect(c, snow, -36, y + 1, 72, 3);
    }
    dynamite(c, -26);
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
  } else if (k === "crossing") {
    rect(c, ink, -7, -118, 14, 115);
    for (const i of [-1, 1]) disc(c, f % 32 < 16 === (i === 1) ? red : gold, i * 11, -108, 9);
    const y = (h.age - 102) * 4;
    if (h.age >= 65 && h.age < 186)
      for (let j = 0; j < 3; j++) {
        rect(c, ink, -48, y - 65 - j * 71, 96, 67);
        rect(c, "#af3145", -44, y - 60 - j * 71, 88, 58);
        for (let i = 0; i < 3; i++) rect(c, gold, -37 + i * 28, y - 46 - j * 71, 18, 17);
      }
  } else if (k === "rock") {
    rect(c, "#ff4d5888", -47, -6, 94, 9);
    c.translate(0, -34 - Math.max(0, 102 - h.age) ** 2 * 0.08 - Math.max(0, h.age - 157) * 6);
    c.scale(2.6, 2.6);
    sprite(c, sprites.rock);
  } else {
    if (k === "sled" && t.hook) {
      c.beginPath();
      c.moveTo(0, -19);
      c.lineTo(-d, -53 - t.height);
      c.strokeStyle = gold;
      c.lineWidth = 3;
      c.stroke();
    }
    if (k === "eagle" || k === "bandit" || k === "boarder") {
      const lift = k === "eagle" ? 84 + Math.min(110, Math.abs(d) * 0.36)
        : k === "boarder" ? 25 + 52 * Math.abs(Math.sin(f * 0.07)) : 24;
      c.translate(0, -lift);
      drawRaider(c, k, f);
    } else if (k === "sled" || k === "goat") {
      c.translate(0, -29);
      c.scale(2, 2);
      sprite(c, sprites[k]);
    }
  }
  c.restore();
}

export function drawRaiders(c: Context, t: Train, f: number, armed = false) {
  const s = scale();
  if (t.route < TUNNEL) {
    for (const h of t.hazards) railArt(c, t, h, f, armed);
    if (t.route > SLIDE - 120 && t.route < SLIDE) {
      c.save();
      c.translate(0.78 * W, 0.36 * H);
      c.scale(s * 2, s * 2);
      dynamite(c, 0);
      c.restore();
    }
  }
  for (const u of t.targets) {
    if (u.kind === "wheel" || u.kind === "core" || u.kind === "furnace") continue;
    c.save();
    c.translate(renderX(u), renderY(u));
    if (u.kind === "scout" || u.kind === "drone") {
      const active = !reducedMotion.matches && Math.floor(f / (u.kind === "drone" ? 9 : 5)) % 2 === 0;
      const sheet = spriteFor(u.kind, active, false, u.hit ? "#fff" : "");
      c.drawImage(sheet, -sheet.width / 2, -sheet.height / 2);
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
        for (let i = 0; i < 10; i++) rect(c, red, -3, -i * 21 - 28, 6, 11);
      }
      rect(c, ink, -23, 10, 46, 12);
    }
    drawRaider(c, u.kind, f, !!u.hit);
    c.restore();
  }
}
