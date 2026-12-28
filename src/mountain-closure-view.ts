import { glow, layer, rect, round, type Context } from "./denver-sky-view";
import { drawPortal } from "./portal-view";
import { blue, red } from "./sentinels-view";

const white = "#fffef5", foam = "#86fff9", gold = "#ffd770";
const tau = Math.PI * 2;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
function ease(v: number) {
  const f = clamp(v);
  return f * f * (3 - 2 * f);
}

// Give the twin crystals a shared pane to break. Its reflection follows
// the spin, then dissolves into ripples where the pieces hit the water.
let pane: Context | undefined;
function maroonLake(c: Context, t: number, w: number, h: number) {
  const x = round(w / 2), y = round(h * 0.392), shore = round(h * 0.81);
  const r = round(Math.min(w * 0.235, h * 0.28));
  const hit = 0.34, fall = (t - hit) / 0.42;
  if (fall < 1) {
    const d = r * 2;
    if (pane?.canvas.width !== d * 2) pane = layer(d * 2, d * 2);
    pane.clearRect(0, 0, d * 2, d * 2);
    drawPortal(pane, d, d, r, Math.min(t, hit), true);
    if (fall <= 0) c.drawImage(pane.canvas, x - d, y - d);
    else {
      // Unequal wedges retain the actual coils of the portal. Let them
      // separate along the fracture, tumble, then drop under gravity.
      for (let i = 0; i < 14; i++) {
        const a = tau * i / 14 + 0.09 * Math.sin(i * 2.24);
        const b = tau * (i + 1) / 14 + 0.09 * Math.sin((i + 1) * 2.24);
        const f = fall * (1 + (i % 4) * 0.12);
        const px = x + Math.cos(a) * r * f * 1.6;
        const py = y + (shore - y) * f * f + Math.sin(a) * f * r * 0.68;
        const size = 1 - ease((f - 0.25) / 0.74);
        if (size <= 0) continue;
        c.save();
        c.translate(px, py);
        c.rotate(f * f * Math.sin(i * 17) * 4);
        c.scale(size, size);
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(r * 1.18 * Math.cos(a), r * 1.18 * Math.sin(a));
        c.lineTo(r * 1.18 * Math.cos(b), r * 1.18 * Math.sin(b));
        c.clip();
        c.drawImage(pane.canvas, -d, -d);
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(r * Math.cos(a), r * Math.sin(a));
        c.strokeStyle = i % 2 ? blue.P : red.P;
        c.lineWidth = 2;
        c.stroke();
        c.restore();
      }
    }
    c.globalAlpha = 0.62 * (1 - ease(fall * 2));
    for (let i = 0; i < h - shore; i++) {
      const src = 2 * d - 1 - Math.floor(i * d * 2 / (h - shore));
      const ripple = Math.sin(i * 5 + t * 9) * 3;
      c.drawImage(pane.canvas, 0, src, d * 2, 1, x - d + round(ripple), shore + i, d * 2, 1);
    }
    c.globalAlpha = 1;
  }
  for (const side of [-1, 1]) {
    const twin = side < 0 ? red : blue;
    if (t < hit) {
      const s = round(r * 0.8);
      for (let j = 10; j >= 0; j--) {
        const f = 1 - Math.max(0, (t - j * 0.006) / hit) ** 2;
        const a = x + side * w * 0.387 * f, b = y + side * r * Math.sin(f * 2.6);
        glow(c, twin.E + "8a", a, b, s * (1 - j * 0.08));
        if (!j) c.drawImage(twin.heart, a - s / 2, b - s / 2, s, s);
      }
    }
    for (let i = 0; i < 12; i++) {
      const f = fall / (0.57 + (i % 5) * 0.093);
      if (f <= 0) continue;
      const reach = side * w * (0.067 + (i * 0.127) % 0.37);
      const depth = shore + (h - shore) * (0.25 + (i % 3) * 0.18);
      if (f < 1) {
        const altitude = (depth - y) * f * f - r * 1.38 * Math.sin(f * Math.PI) * (i % 4) / 3;
        c.save();
        c.translate(x + reach * f, y + altitude);
        c.rotate(side * (i + f * 7));
        c.drawImage(twin.shard, -3, -6, 6, 11);
        c.restore();
      } else {
        const ripple = clamp((f - 1) * 1.6);
        c.globalAlpha = (1 - ripple) * (1 - ease((t - 0.8) * 7));
        for (let k = 0; k < 36; k++) {
          const a = k * tau / 36;
          rect(c, k < 18 ? white : twin.P, x + reach + Math.cos(a) * ripple * r * 0.8,
            depth + Math.sin(a) * ripple * r * 0.09, 2);
        }
        c.globalAlpha = 1;
      }
    }
  }
  const flash = 1 - ease(Math.abs(t - hit) * 11);
  if (flash) {
    glow(c, white, x, y, r * flash * 1.95);
    rect(c, white, x - r * flash, y, round(2 * r * flash), 2);
  }
}

// Overhead at Royal Gorge. Three banks of white water corkscrew inward,
// drag the portal under and send a crown of spray back up the canyon.
function rapids(c: Context, t: number, w: number, h: number, light: boolean) {
  const x = round(w / 2), y = round(32 + (h - 32) * 0.52);
  const r = Math.min(w * 0.26, (h - 32) * 0.34);
  const drawdown = ease((t - 0.17) / 0.38);
  const flow = 1 - ease((t - 0.71) / 0.22);
  const water = light ? "#208fce" : "#166cb4";
  c.globalAlpha = flow;
  for (let i = 0; i < 40; i++) {
    const a = (t * 2 + i * 0.71) % 1;
    const down = Math.cos(i * 14) * w * 0.32;
    const py = t < 0.54 ? y + (h - y) * (1 - a) : 42 + (h - 42) * a;
    rect(c, i % 3 ? foam : white, x + down * (t < 0.54 ? 1 - a * a : 1), py, 1, 3 + i % 6);
  }
  if (drawdown < 1) {
    c.save();
    c.translate(x, y + drawdown * r * 0.32);
    c.scale(1, 1 - drawdown * 0.72);
    drawPortal(c, 0, 0, r * (1 - drawdown ** 2), t * 0.88 + drawdown, true);
    c.restore();
  }
  const surge = (0.38 + 0.62 * ease(t * 4)) * (1 - ease((t - 0.49) * 6));
  if (surge > 0) {
    const bands = ["#103d79", water, "#00c7e7", foam, white];
    for (let bank = 0; bank < 3; bank++) {
      for (let i = 0; i < 166; i++) {
        const f = i / 166;
        const a = bank * tau / 3 + f * 3.3 - t * 13;
        const d = r * (1.59 - f * (0.41 + drawdown)) * (0.72 + 0.28 * surge);
        const thickness = Math.sin(f * Math.PI) * r * 0.37 * surge;
        const eddy = Math.sin(i * 0.31 + t * 18) + Math.cos(i * 1.27);
        for (let j = 0; j < bands.length; j++) {
          const edge = d + thickness * (0.5 - j * 0.33) + eddy * (1 + j / 5);
          const s = round((1 + thickness * 0.64) * (1 - j * 0.18));
          rect(c, bands[j], x + edge * Math.cos(a) - s / 2, y + edge * Math.sin(a) * 0.76 - s / 2, s, s);
        }
      }
    }
  }
  const burst = ease((t - 0.455) * 10) * (1 - ease((t - 0.57) * 3.4));
  if (burst) {
    glow(c, foam, x, y, r * 2 * burst);
    const width = Math.max(1, round(r * 1.42 * burst));
    for (let j = -width; j <= width; j++) {
      const lift = Math.sqrt(1 - (j / width) ** 2) * r * 0.64 * burst;
      const edge = round(lift * (1 + 0.32 * Math.sin(j * 0.4 + t * 47) + 0.17 * Math.sin(j * 4)));
      const eddy = Math.sin(j * 0.39 - t * 26) + Math.cos(j * 3.8 + t * 14);
      const depth = round(lift * (0.58 + eddy * 0.11));
      rect(c, water, x + j, y - edge, 1, edge + depth);
      rect(c, foam, x + j, y - edge, 1, round(edge * (1.16 + 0.12 * eddy)));
      rect(c, white, x + j, y - edge, 1, round(edge * (0.45 - 0.16 * eddy)));
      rect(c, j % 5 ? foam : white, x + j, y + depth, 1, 2);
      if (j % 3) rect(c, foam, x + j, y + depth + eddy * 6, 2);
    }
  }
  // Stagger the spray so the first wall breaks into smaller falling drops.
  for (let i = 0; i < 120; i++) {
    const f = (t - 0.46 - (i % 7) * 0.016) / 0.40;
    if (f <= 0 || f >= 1) continue;
    const dx = Math.sin(2.4 * i) * Math.min(w * 0.53, r * 3.1);
    const height = y * (0.24 + (i % 13) * 0.065);
    for (let j = 0; j < 6; j++) {
      const v = Math.max(0, f - j * 0.018);
      const size = round((1 - v) * (2 + i % 6));
      rect(c, j > 2 ? water : j ? foam : white, x + dx * v, y - 4 * height * v * (1 - v) + v * v * r, size, size);
    }
  }
}

// Wind the two faces of a funnel around the portal. The column loses
// height first, then its sand rolls down the slip face of a passing dune.
function sandstorm(c: Context, t: number, w: number, h: number) {
  const r = Math.min(w * 0.22, h * 0.26);
  const x = round(w * 0.54);
  const drop = ease((t - 0.19) / 0.43);
  const base = h * 0.78;
  const height = h * 0.71 * (1 - drop);
  const y = base - height * 0.55;
  const sand = ["#a63737", "#e56931", "#ffac39", gold, "#fff3b0"];
  for (const front of [false, true]) {
    if (front) drawPortal(c, x, y, r * (1 - drop ** 2), t + drop * 0.58, true);
    for (let i = 0; i < 770 && drop < 1; i++) {
      const f = i / 770;
      const a = f * tau * 4.8 + t * 24;
      if ((Math.sin(a) > 0) !== front) continue;
      const width = r * (0.33 + 1.77 * f) * (1 - drop);
      const px = x + width * Math.cos(a) + Math.sin(f * 6 + t * 8) * r * 0.21;
      const py = base - height * f + width * Math.sin(a) * 0.16;
      const n = round((front ? 4 : 9) * (1 - drop) * (0.8 + 0.3 * Math.sin(a)));
      rect(c, front ? sand[1] : sand[0], px, py, n + 1, n);
      rect(c, front ? sand[2] : sand[1], px, py, n + 1, round(n * 0.62));
      if (i % 5) rect(c, front ? gold : sand[2], px, py - 1, n + 1, 1);
      if (i % 3) rect(c, sand[1 + i % 4], px + 7 * Math.sin(i * 17), py + 11 * Math.cos(i * 8), 2);
    }
  }
  const gust = ease((t - 0.16) / 0.78);
  const span = Math.max(h * 0.78, w * 0.87);
  const crest = x + (w + span * 0.65) * (0.5 - gust);
  const rim = h * (1.05 - 0.55 * Math.sin(gust * Math.PI));
  c.save();
  c.translate(crest, rim);
  for (let i = 0; i < h - rim; i++) {
    const f = i / (0.5 * h);
    const bend = Math.sin(f * Math.PI);
    const left = round(-span * (0.37 * Math.sqrt(f) + 0.61 * f + 0.12 * bend));
    const fold = round(span * (0.14 * Math.sin(f * 3.4) - 0.49 * f));
    const right = round(span * (0.55 * f + 0.46 * f * f - 0.064 * bend));
    rect(c, "#732744", left, i, right - left + 1);
    rect(c, "#ac3445", fold, i, round((right - fold) * (1 - f * 0.47)));
    rect(c, sand[1], left, i, fold - left);
    rect(c, sand[2], left, i, round((fold - left) * (1 - f * f)));
    rect(c, gold, left, i, 1 + round(0.036 * span * bend));
    if (f < 0.48) rect(c, gold, fold - 1, i, 2);
    if (i % 4 === 0 && f > 0.16) rect(c, sand[1], left + 5, i, round((fold - left) * (0.48 + 0.27 * Math.cos(i * 7))));
  }
  c.restore();
  c.globalAlpha = 1 - ease((t - 0.6) * 3);
  for (let i = 0; i < 165; i++) {
    const dx = w * (i * 0.618 + 4 - t * (1 + i % 3)) % w;
    const py = y + h * Math.sin(i * 6.7 + t * 2) * 0.41;
    rect(c, sand[2 + i % 3], dx, py, 1 + i % 7);
  }
}

export function drawMountainClosure(
  c: Context, sector: 6 | 7 | 8, t: number, light: boolean, width: number, height: number,
) {
  if (t >= 1) return;
  c.save();
  c.imageSmoothingEnabled = false;
  if (sector === 6) maroonLake(c, t, width, height);
  else if (sector === 7) rapids(c, t, width, height, light);
  else sandstorm(c, t, width, height);
  c.restore();
}
