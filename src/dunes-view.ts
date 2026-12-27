import { bossPhase, type Boss } from "./boss";
import { duneChapter, GATE_COUNT, SLALOM, SLALOM_END, wyrmFan, type DuneUnit, type Dunes } from "./dunes";
import { drawDuneGate } from "./dune-gate-view";
import { drawScarab } from "./dunes-scarab-view";
import { glow, rect, type Context } from "./denver-sky-view";
import { reducedMotion } from "./flatirons-view";
import { mirror, pixelSprite } from "./guardians-view";
import { renderX, renderY } from "./motion";
import { CANVAS_W as W, CANVAS_H as H } from "./types";

const ink = "#150d28", mint = "#75ffe0", gold = "#ffdf81", ivory = "#fff9cf";
const palette = {
  R: "#98214a", O: "#f6682d", A: "#ffac37", Y: gold, W: ivory,
  V: "#4b2669", P: "#9051c8", L: "#da87ff", B: "#115375", T: "#0baca4",
  C: mint,
};

function tumbleweed(c: Context, age: number) {
  // Spokes turn in pixel steps, with smaller twigs catching the sunlight.
  for (let pass = 0; pass < 2; pass++) {
    const pad = 1 - pass;
    for (let j = 0; j < 13; j++) {
      const a = j * 2.4 - age * 0.105;
      for (let k = 0; k < 6; k++) {
        const theta = a + k * 0.14;
        const r = 8 + Math.sin(3 * theta + age * 0.315);
        rect(c, pass ? "#e59a4b" : ink, r * Math.cos(theta) - pad,
          r * Math.sin(theta) - pad, 1 + pad * 2, 1 + pad * 2);
      }
      for (let i = 1; i < 10 + j % 4; i++) {
        const angle = a + i * Math.sin(j * 8) * 0.048;
        const x = i * Math.cos(angle), y = i * Math.sin(angle);
        const color = pass ? y < -3 ? gold : i % 3 === 0 ? "#fff4ae" : "#d26e2a" : ink;
        rect(c, color, x - pad, y - pad, 1 + 2 * pad, 1 + 2 * pad);
        if (i === 7 || i === 10)
          for (let k = 1; k <= 4; k++) rect(c, color, x + Math.cos(angle + 1.3) * k - pad,
            y + Math.sin(angle + 1.3) * k - pad, 1 + 2 * pad, 1 + 2 * pad);
      }
    }
  }
}

function twister(c: Context, t: number) {
  for (let j = 0; j < 11; j++) {
    const r = 7 + j * 1.7, y = 36 - j * 7;
    const x = Math.sin(t * 0.095 + j * 0.65) * (j - 5) * 1.8;
    for (let i = 0; i < 22; i++) {
      const a = i * 0.29 + t * 0.17 + j;
      const front = Math.sin(a);
      const px = x + Math.cos(a) * r, py = y + front * 5 - i * 0.34;
      rect(c, "#732743", px - 2, py - 1, 6, 6);
      rect(c, front > 0 ? "#ff9a36" : "#c75231", px - 2, py, 6, 4);
      if (front > 0) rect(c, gold, px - 2, py, 5, 1);
      if (i % 5 === 1) rect(c, ivory, px * 1.49, py + 4, 2, 1);
    }
  }
  rect(c, ink, -10, -6, 20, 12);
  rect(c, ink, -7, -9, 14, 18);
  glow(c, "#54f9feb9", 0, 0, 17);
  rect(c, mint, -8, -4, 16, 8);
  rect(c, mint, -5, -7, 10, 14);
  rect(c, ink, -2, -5, 4, 10);
  rect(c, ivory, -4, -5, 3, 3);
}

function drawUnit(c: Context, unit: DuneUnit) {
  const t = reducedMotion.matches ? 0 : unit.age;
  c.save();
  c.translate(Math.round(renderX(unit)), Math.round(renderY(unit)));
  if (unit.charge) {
    // Hollow range marks leave the hot pink bolt unmistakable on release.
    for (let x = -32; x > -unit.x; x -= 38) {
      rect(c, ink, x, -3, 6, 6);
      rect(c, gold, x + 1, -2, 4, 4);
      rect(c, ink, x + 2, -1, 2, 2);
    }
  }
  c.scale(2, 2);
  if (unit.hit) c.globalAlpha = 0.66;
  if (unit.wing) drawScarab(c, unit.wing, t, unit.charge);
  else if (unit.kind === "weed") tumbleweed(c, t);
  else twister(c, t);
  c.restore();
}

// The wall is backlit by the setting sun. Its leading edge rolls in
// scallops while the jet of sand behind it follows the vertical draft.
function stormFront(c: Context, front: number, t: number) {
  const veil = c.createLinearGradient(0, 65, 0, H);
  veil.addColorStop(0, "#331639d9");
  veil.addColorStop(0.48, "#a14242a8");
  veil.addColorStop(0.75, "#e480367d");
  veil.addColorStop(1, "#762541a1");
  if (front < -154) {
    c.fillStyle = veil;
    c.fillRect(0, 65, W, H - 65);
    return;
  }
  for (let y = 65; y < H; y += 4) {
    const a = (y - t * 2.8) / 77;
    const swell = Math.sin(a) * 30 - Math.abs(Math.cos(a * 1.8)) * 67;
    const curl = Math.sin(a * 5.3) * 18 + Math.cos(a * 11.2) * 7;
    const edge = 4 * Math.round((front + swell + curl) / 4);
    const rim = 8 + 4 * Math.round(2 + 2 * Math.sin(a * 3.1));
    c.fillStyle = veil;
    if (edge < W) c.fillRect(edge, y, W - edge, 4);
    rect(c, "#ffc15857", edge - 22, y, 22, 4);
    rect(c, "#fff1aca8", edge - 6, y, rim, 4);
    rect(c, "#ffad43af", edge + rim - 6, y, 26, 4);
    rect(c, "#d66538af", edge + rim + 20, y, 32 - curl, 4);
    rect(c, "#71243b7c", edge + rim + 52 - curl, y, 40, 4);
    rect(c, "#ffbf5547", edge + 109 - curl, y, rim, 4);
  }
}

// The brightest grains lead the plume. Longer, curved tails in the
// foreground give the wind depth without drawing over bullets or hazards.
function sandStream(c: Context, x: number, y: number, length: number, phase: number) {
  for (let j = 0; j < length; j++) {
    const u = j / length;
    const bend = Math.sin(u * 5 + phase) * 0.6 * j;
    const left = x + 3 * j + bend;
    const top = y + 4 * j;
    const width = Math.round(2 + (1 - u) * 5);
    rect(c, "#fcb35b70", left, top, width + 2, 4);
    if (u < 0.6) rect(c, "#ffe3a8a8", left, top, 4, 4);
    if (length > 15) {
      rect(c, "#ffb84a32", left + width, top, width * 3, 4);
      if (j % 6 < 4) rect(c, "#ffdc884e", left - width * 2, top - 6, 5, 4);
    }
  }
}

export function drawStorm(c: Context, d: Dunes, tick: number) {
  if (!d.storm) return;
  const reduced = reducedMotion.matches;
  const t = reduced ? 0 : tick;
  const dir = Math.sign(d.gust || d.warning);
  const front = d.warning && !reduced ? (W + 304) * (1 - d.storm) - 160 : -160;
  c.save();
  c.globalAlpha = d.warning && !reduced ? Math.min(1, d.storm * 4) : d.storm;
  stormFront(c, front, dir * t);

  // Mirror the whole stream vertically so both drafts have the same
  // velocity profile. Positions depend on the simulation clock alone.
  if (dir > 0) {
    c.translate(0, H);
    c.scale(1, -1);
  }
  const area = Math.min(2, W * H / (1280 * 720));
  const strength = Math.abs(d.gust);
  const opacity = d.storm * (0.52 + strength * 0.48);
  for (let i = 0; i < area * 330; i++) {
    const near = i % 9 === 0;
    const speed = (near ? 14 : 4) + i % 7;
    const x = W - ((i * 0.75488 % 1) * (W + 110) + speed * t * 0.75) % (W + 110);
    if (x < front - 100) continue;
    const y = H - ((i * 0.56984 % 1) * (H + 130) + speed * t) % (H + 130);
    c.globalAlpha = opacity * Math.min(1, (x - front + 100) / 110);
    if (near) {
      const length = Math.round((10 + i % 23) * (reduced ? 0.58 : 0.58 + strength * 0.42));
      sandStream(c, x, y, length, i + t * 0.045);
    } else {
      const color = i % 4 ? "#ffeaa8b8" : "#8c323b9e";
      rect(c, color, x, y, 3, 3);
      if (i % 3 === 1) rect(c, color, x + 2, y + 3, 3, 3);
    }
  }
  c.restore();
}

export function drawDuneField(c: Context, d: Dunes, tick: number) {
  c.save();
  c.imageSmoothingEnabled = false;
  const g = d.gate;
  if (g) drawDuneGate(c, renderX(g), g.y, g.half, tick);
  for (const u of d.units) drawUnit(c, u);
  c.restore();
}

// An armoured sidewinder rises from the sand. The luminous neck plates
// and outer horns wrap around the same eye throughout the fight.
const mask = pixelSprite([
  ".................##", "...##...........#YA", "...#Y##.......##YAA",
  "....#YA##...##YAOOO", ".....#YAO###YAOOORR", ".....#AYAO#YAOO##TT",
  "..##..#AYO#AO##TCWC", "...#A##AOO#O#TCCTTT", "....#AYOOOR#TCTTBBB",
  ".....#AAORR#TB##AAA", "...##AOOO###AAYYYAA", "..#YYAAO#V#YAOOOORR",
  ".#YAAO##VP#AOORR###", ".#AOO#VPPL#ORR##...", "#YAO#VPLLV#R##.....",
  "#AO#VPPLV###.......", "#O#VPPLV##.........", "##VPPPV#...........",
  ".#PPVV#............", "..####.............",
].map(mirror), palette);

function octagon(c: Context, color: string, x: number, y: number, size: number) {
  const cut = Math.round(size * 0.38);
  rect(c, color, x - size, y - size + cut, 2 * size, 2 * (size - cut));
  rect(c, color, x - size + cut, y - size, 2 * (size - cut), 2 * size);
  for (let i = 1; i < cut; i++) rect(c, color, x - size + i, y - size + cut - i,
    2 * (size - i), 2 * (size - cut + i));
}

export function drawWyrm(c: Context, b: Boss) {
  const locked = bossPhase(b) > 0;
  const t = reducedMotion.matches ? 0 : b.tick;
  c.save();
  c.imageSmoothingEnabled = false;
  c.translate(Math.round(renderX(b)), Math.round(renderY(b)));
  c.scale(b.scale * 4, b.scale * 4);
  if (b.dead) c.globalAlpha = Math.max(0, 1 - b.deathTicks / 104);
  for (let j = Math.ceil(H / (b.scale * 32)); j >= 1; j--) {
    const x = 16 + Math.sin(t / 28 - j / 3) * 10, y = 7 + j * 7;
    const r = Math.max(6, 16 - Math.floor(j / 4));
    octagon(c, ink, x, y, r);
    octagon(c, "#1c4f71", x, y - 1, r - 2);
    rect(c, palette.T, x - r + 5, y + r - 6, 2 * r - 10, 3);
    rect(c, mint, x - r + 6, y + r - 6, 3, 2);
    rect(c, palette.O, x + 2, y + r - 4, r - 6, 2);
    rect(c, ink, x + r - 3, y - 3, 7, 7);
    rect(c, gold, x + r - 2, y - 2, 5, 4);
  }
  octagon(c, ink, 2, 0, 20);
  octagon(c, "#6b306c", 2, 0, 18);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(1, side);
    c.drawImage(mask, -18, -28);
    c.restore();
  }
  for (const [i, p] of b.parts.entries()) {
    if (!p.hp) continue;
    const x = Math.round((renderX(p) - renderX(b)) / (4 * b.scale));
    const y = Math.round((renderY(p) - renderY(b)) / (4 * b.scale));
    const color = p.charging ? ivory : i || !locked ? "#ff4055" : mint;
    const r = i ? 7 : 10;
    if (i) {
      // Hook each ivory fang inward. Draw the outline first so adjacent
      // columns don't paint over the light edge of the tooth.
      for (const border of [2, 0]) {
        for (let k = 0; k < 17; k++) {
          const h = Math.ceil((17 - k) * 0.65);
          const left = x - k - 4;
          const top = y - Math.sign(y) * Math.round(k * k * 0.044) - Math.floor(h / 2);
          rect(c, border ? ink : k < 8 ? gold : ivory, left - border, top - border, 1 + 2 * border, h + 2 * border);
        }
      }
    }
    octagon(c, ink, x, y, r + 2);
    octagon(c, color, x, y, r);
    octagon(c, ink, x, y, r - 2);
    if (!i && locked) {
      rect(c, mint, -4, -1, 8, 6);
      rect(c, mint, -3, -5, 6, 5);
      rect(c, ink, -1, -4, 2, 3);
      rect(c, ink, -1, 1, 2, 2);
    } else {
      octagon(c, color, x, y, r - 3);
      rect(c, ink, x - 1, y - r + 3, 2, 2 * r - 6);
      rect(c, ivory, x - 3, y - 3, 3, 2);
    }
    rect(c, ink, x - r - 1, y + r + 1, 2 * r + 2, 3);
    rect(c, color, x - r, y + r + 2, Math.ceil(2 * r * p.hp / p.maxHp), 1);
    if (p.charging) {
      for (const a of wyrmFan(!i)) {
        const angle = Math.atan2(p.aimY, p.aimX) + a;
        for (let dist = r + 5; dist < 66; dist += 4) {
          const px = x + Math.cos(angle) * dist, py = y + Math.sin(angle) * dist;
          c.fillStyle = ink;
          c.fillRect(px - 0.8, py - 0.8, 1.6, 1.6);
          c.fillStyle = ivory;
          c.fillRect(px - 0.5, py - 0.5, 1, 1);
        }
      }
    }
  }
  c.restore();
}

// The bright chevron runs in the direction of the push, never the countersteer.
function windArrows(c: Context, d: Dunes, tick: number, x: number, y: number) {
  const direction = Math.sign(d.gust || d.warning);
  const active = reducedMotion.matches ? -1 : Math.floor(tick / (d.warning ? 12 : 7)) % 3;
  for (let i = 0; i < 3; i++) {
    const tip = y + direction * ((i - 1) * 8 + 3);
    const color = i === active ? ivory : d.warning ? gold : mint;
    for (let k = -3; k <= 3; k++)
      rect(c, color, x + 2 * k - 1, tip - direction * Math.abs(k) * 2 - 2, 2, 4);
  }
}

export function drawDunesHUD(c: Context, d: Dunes, tick: number, b: Boss | null) {
  c.save();
  c.textAlign = "center";
  const slalom = tick >= SLALOM && tick < SLALOM_END;
  const label = slalom ? `STAR DUNE - GAPS ${d.cleared}/${GATE_COUNT}`
    : !b ? duneChapter(tick) : b.dead ? "SANDWYRM DOWN!" :
    bossPhase(b) ? "SANDWYRM - BREAK BOTH FANGS" : "SANDWYRM - SHOOT THE EYE";
  const width = Math.min(W - 208, label.length * 13 + 28);
  rect(c, ink, (W - width) / 2, 65, width, 28);
  c.font = "13px Circuit, monospace";
  c.fillStyle = ivory;
  c.fillText(label, W / 2, 84, width - 12);
  if (b) {
    const total = b.parts.reduce((n, p) => n + p.maxHp, 0);
    const hp = b.parts.reduce((n, p) => n + p.hp, 0);
    rect(c, "#58244d", (W - width) / 2, 93, width, 6);
    rect(c, gold, (W - width) / 2, 93, width * hp / total, 6);
  }
  const hint = d.warning ? d.warning < 0 ? "UPDRAFT AHEAD" : "DOWNDRAFT AHEAD"
    : d.gust ? d.gust < 0 ? "WIND PUSHING UP" : "WIND PUSHING DOWN"
    : tick >= 120 && tick < 275 ? "SHOOT THE TUMBLEWEEDS"
    : tick >= 320 && tick < 455 ? "DODGE THE PINK BOLTS"
    : tick >= 510 && tick < 628 ? "HIT THE BLUE EYE FOR SPREAD"
    : tick >= 980 && tick < 1108 ? "SHOOT A MINE TO START A CHAIN"
    : (tick >= 2010 && tick < SLALOM) || (d.gate && !d.gate.passed) ? "FLY BETWEEN THE ARROWS" : "";
  if (hint) {
    const wind = d.warning || d.gust;
    const w = hint.length * 13 + (wind ? 78 : 24);
    const y = H - (matchMedia("(pointer:coarse)").matches ? 114 : 24);
    if (wind) {
      rect(c, ink, (W - w) / 2, y - 23, w, 36);
      for (const side of [-1, 1]) windArrows(c, d, tick, W / 2 + side * (w / 2 - 18), y - 5);
    } else rect(c, ink, (W - w) / 2, y - 18, w, 26);
    c.fillStyle = d.warning ? gold : mint;
    c.fillText(hint, W / 2, y);
  }
  c.restore();
}
