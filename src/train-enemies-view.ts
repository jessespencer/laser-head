import { rect, glow, type Context } from "./denver-sky-view";
import { scale, phantom, track, type Target, type Train } from "./train";
import { disc } from "./locomotive-view";
import { renderX, renderY } from "./motion";
import { CANVAS_W as W } from "./types";

const ink = "#0b1026", red = "#ff344e", gold = "#ffbe4d", snow = "#e5fcff", blue = "#609ac6";
const palette: Record<string, string> = {
  k: ink, w: snow, r: red, g: gold, s: "#8597ae", d: "#384060", b: "#91503e", c: "#67f6ff", o: "#f27b32",
};
const sprites = {
  bandit: [
    "    bbbbbbb    ", "    bgobbbb    ", " bbbbbbbbbbbbb ", "  kkssssssskk  ",
    "  sksssssssks  ", "  swkkssskkws  ", "  skkwkkkwkks  ", "   skkwkwkks   ",
    "   rwwkkkwwr rr", "   rrrrrrrrrrr ", "  ssbrrrrrbs   ", "  sdbbbgbbds   ",
    "   kkkbbkkk    ", "  kkk    kkk   ",
  ],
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
  eagle: [
    "     wwwww    ", "    wwwwwww   ", "   wwwkkwww   ", "  ggggrkwww   ",
    " ggggwwwwwwb  ", "  g  wwwwwbb  ", "    bbbwwbbb  ", "   bbbbbbbbd  ",
    "    dbbbbbd   ", "    gdggdg    ", "   gg    gg   ",
  ],
  sled: [
    "     rrroo     ", "    rrrrrrr    ", "    kccccck    ", "    kkkkkkk    ",
    "  o  ddrrdd    ", "  rrskdrrdd    ", "  rrrrdddkd oo ", " oggrrrrrrrrrr ",
    " ooorrrrrrdddd ", "  k  kkkkkkkk  ", "cckcccdddddddc ", "     kkkkkkkk  ",
  ],
  bat: [
    "k      k   k      k", "dk     dk kd     kd", "dddk   ddddd   kddd", "dsdddkdrd drdkdddsd",
    "ddkdddkrkkkrkdddkdd", "dk kdddkkkkkdddk kd", "k   kdkdsssdkdk   k", "      k g g k      ",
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
function saw(c: Context, frame: number) {
  c.save(); c.rotate(frame * 0.13);
  disc(c, snow, 0, 0, 11);
  for (let j = 0; j < 10; j++) {
    c.rotate(Math.PI / 5);
    rect(c, blue, 8, 0, 7, 4);
  }
  disc(c, ink, 0, 0, 7); disc(c, red, 0, 0, 4); c.restore();
}

function enemy(c: Context, u: Target, frame: number) {
  switch (u.kind) {
    case "bandit":
      if (u.age < 55) {
        rect(c, gold, -16, 9, 32, 6);
        for (const x of [-10, 10]) disc(c, ink, x, 17, 5);
      }
      sprite(c, sprites.bandit);
      if (u.age < 56) dynamite(c, 5);
      if (u.loot) rect(c, "#66ffc9", -6, 0, 12, 10);
      break;
    case "rock": case "goat": case "sled":
      if (u.kind === "sled") {
        for (let j = 0; j < 3; j++) rect(c, j === 1 ? snow : gold, 12, 2 + j * 3, 8 + frame % 7, 2);
      }
      sprite(c, sprites[u.kind]);
      break;
    case "eagle": case "bat":
      for (const dir of [-1, 1]) {
        c.save(); c.scale(dir, 1); c.rotate(Math.sin(frame / 7) * 0.6);
        for (let j = 0; j < 8; j++)
          rect(c, u.kind === "bat" ? "#7855b7" : j < 5 ? "#a95735" : ink, 7 + j * 3, -6 - j, 4, 14 - j);
        c.restore();
      }
      sprite(c, sprites[u.kind]);
      if (u.kind === "eagle" && u.age < 138) dynamite(c, 16);
      break;
    case "chunk": case "coal":
      disc(c, ink, 0, 0, u.max > 1 ? 13 : 8);
      disc(c, u.kind === "coal" ? "#fb512d" : blue, -2, -2, u.max > 1 ? 9 : 5);
      rect(c, snow, -6, -6, 5, 2);
      break;
    case "disc": case "saw":
      saw(c, frame);
      if (u.kind === "saw") {
        rect(c, gold, -14, -23, 28, 12); rect(c, ink, -11, -21, 22, 7);
        rect(c, red, -6, -20, 12, 4);
        rect(c, snow, -27, -26, 54, 2);
      }
      break;
    case "hook": case "arm":
      for (const sign of [-1, 1]) {
        rect(c, blue, sign * 10 - 3, -7, 6, 18);
        rect(c, red, sign * 7 - 4, 7, 8, 6);
      }
      rect(c, gold, -13, -10, 26, 5);
      break;
    case "dynamite": dynamite(c, 0); break;
    case "barrier":
      for (let j = -1; j <= 1; j++) {
        rect(c, ink, -14, j * 11 - 5, 28, 11);
        for (let i = -12; i < 12; i += 6) rect(c, i % 12 ? gold : red, i, j * 11 - 4, 5, 8);
      }
      break;
    case "crate":
      rect(c, ink, -16, -14, 32, 28);
      rect(c, "#2b948f", -14, -12, 28, 24);
      for (const x of [-12, 8]) rect(c, "#7afdda", x, -12, 4, 24);
      rect(c, ink, -7, -7, 14, 14);
      rect(c, snow, -5, -2, 10, 4); rect(c, snow, -2, -5, 4, 10);
      break;
  }
}
export function drawRaiders(c: Context, t: Train, f: number) {
  const s = Math.max(1.4, scale() * 1.52);
  for (const u of t.targets) {
    if (u.kind === "furnace" || u.kind === "core" || u.kind === "wheel") continue;
    const x = renderX(u), y = renderY(u);
    if (u.kind === "arm" || u.kind === "hook") {
      const source = u.kind === "arm" ? phantom(t) : u.from;
      c.save(); c.strokeStyle = "#ffba63"; c.lineWidth = 5;
      c.setLineDash([7, 4]); c.beginPath(); c.moveTo(source.x, source.y); c.lineTo(x, y); c.stroke(); c.restore();
    }
    if ((u.kind === "goat" || u.kind === "rock") && u.age < 80) {
      for (let j = 0; j < 30; j++) {
        const edge = x + (Math.floor(j / 4) * 5 + j % 3 - 23) * s;
        const top = y + (14 + j * 3) * s;
        rect(c, j < 2 ? snow : "#28355c", edge, top, W - edge + 2, 3 * s + 1);
        if (j >= 2) rect(c, j % 5 ? "#51608a" : "#65769b", edge, top, (j % 4 + 6) * s, 3 * s);
      }
    }
    c.save(); c.translate(Math.round(x), Math.round(y)); c.scale(s, s);
    const alert = u.age > 48 && u.age < 79 && (u.kind === "rock" || u.kind === "goat");
    glow(c, u.loot ? "#58ffded0" : "#ff4e6488", 0, 0, 29);
    if (u.hit) glow(c, "#ffffffff", 0, 0, 22);
    enemy(c, u, f);

    if (alert) {
      rect(c, gold, -2, -29, 4, 8); rect(c, gold, -2, -19, 4, 3);
    } else if (u.hp < u.max) {
      rect(c, ink, -12, -21, 24, 3);
      rect(c, red, -12, -21, 24 * u.hp / u.max, 3);
    }
    c.restore();
  }
  if (t.hook) {
    const x = t.cab * W, y = track(t, x) - 30 * scale();
    rect(c, gold, x, y, W - x, 3);
    glow(c, "#fd8139cc", x, y, 18);
  }
}
