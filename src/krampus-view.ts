import type { Boss } from "./boss";
import { chainSwing, krampusFan, krampusPhase, MIDNIGHT_HP } from "./krampus";
import { armor, burningWing, chest, engine, helmet, ring, sleigh, wing } from "./krampus-sprites-view";
import { renderX, renderY } from "./motion";
import { CANVAS_H, CANVAS_W } from "./types";
import { reducedMotion } from "./flatirons-view";

type Context = CanvasRenderingContext2D;

function glow(c: Context, x: number, y: number, radius: number, color: string) {
  const halo = c.createRadialGradient(x, y, 0, x, y, radius);
  halo.addColorStop(0, color + "b0");
  halo.addColorStop(1, color + "00");
  c.fillStyle = halo;
  c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function drawHeart(c: Context, b: Boss, phase: number, tick: number) {
  const locked = phase === 1;
  const color = locked ? armor.T : b.parts[0].charging ? armor.Y : armor.F;
  c.fillStyle = armor.S;
  c.fillRect(-6, -6, 12, 12);
  c.drawImage(ring, -9, -7);
  c.fillStyle = color;
  if (locked) {
    c.fillRect(-3, 0, 6, 4);
    c.fillRect(-2, -2, 1, 2);
    c.fillRect(1, -2, 1, 2);
    c.fillRect(-1, -3, 2, 1);
    c.fillStyle = armor.D;
    c.fillRect(-1, 1, 2, 2);
  } else {
    const pulse = phase === 3 ? 14 : 9;
    glow(c, 0, 0, pulse + Math.floor(2 * Math.cos(tick * 0.08)), color);
    c.fillStyle = color;
    c.fillRect(-4, -2, 8, 5);
    c.fillRect(-2, -4, 4, 9);
    c.fillStyle = armor.Y;
    c.fillRect(-2, -2, 4, 5);
    c.fillStyle = armor.W;
    c.fillRect(-1, -1, 2, 3);
  }
}

function drawSleigh(c: Context, b: Boss, tick: number) {
  c.drawImage(sleigh, -38, 7);
  const flame = 12 + Math.round(3 * Math.sin(tick * 0.42));
  glow(c, 32, 14, 18, armor.F);
  for (let row = -5; row <= 5; row++) {
    const width = flame - Math.abs(row) * 2 + (row % 2 ? 0 : 3);
    c.fillStyle = armor.F;
    c.fillRect(25, 14 + row, width, 1);
    c.fillStyle = armor.Y;
    c.fillRect(25, 14 + row, Math.ceil(width * 0.65), 1);
  }
  c.fillStyle = armor.S;
  c.fillRect(20, 8, 7, 13);
  c.fillStyle = armor.L;
  for (let i = 0; i < 3; i++) c.fillRect(21, 9 + 4 * i, 5, 2);
  for (let bulb = 0; bulb < 8; bulb++) {
    const ink = [armor.A, armor.W, armor.Y, armor.T][(bulb + Math.floor(tick / 24)) % 4];
    c.fillStyle = ink;
    c.fillRect(-18 + bulb * 5, 18, 2, 2);
  }
  c.fillStyle = armor.S;
  c.fillRect(-30, -24, 6, 40);
  c.fillStyle = armor.D;
  c.fillRect(-29, -23, 4, 36);
  for (let y = -15; y < 11; y += 4) {
    c.fillStyle = armor.L;
    c.fillRect(-29, y, 4, 1);
    c.fillStyle = y % 8 === 1 ? armor.A : armor.F;
    c.fillRect(-28, y + 1, 2, 2);
  }
  for (const p of b.parts.slice(1)) {
    const x = Math.round((renderX(p) - renderX(b)) / (4 * b.scale));
    const y = Math.round((renderY(p) - renderY(b)) / (4 * b.scale));
    c.fillStyle = armor.S;
    c.fillRect(x, y - 2, 18, 5);
    c.fillStyle = armor.M;
    c.fillRect(x, y - 1, 18, 2);
    if (!p.hp) {
      c.fillStyle = armor.F;
      c.fillRect(x, y - 1, 2, 3);
      continue;
    }
    c.drawImage(engine, x - 10, y - 8);
    glow(c, x, y, p.charging ? 16 : 10, p.charging ? armor.Y : armor.F);
    c.fillStyle = armor.S;
    c.fillRect(x - 8, y + 8, 16, 3);
    c.fillStyle = p.charging ? armor.Y : armor.F;
    c.fillRect(x - 7, y + 9, Math.ceil(14 * p.hp / p.maxHp), 1);
  }
}

function flight(c: Context, b: Boss, tick: number) {
  const age = Math.max(0, b.tick - (b.coreStart ?? b.midnight ?? b.tick));
  const hot = krampusPhase(b) === 3;
  const deploy = reducedMotion.matches ? 1 : Math.min(1, age / 30);
  // The hull drops away while the wings unfurl.
  if (deploy < 1) {
    c.save();
    c.globalAlpha *= 1 - deploy;
    c.drawImage(sleigh, -38, 7 + Math.round(deploy * deploy * 85));
    c.restore();
  }
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    const lift = Math.round(6 * Math.sin(tick * 0.05));
    c.drawImage(hot ? burningWing : wing, 12, -24 + lift, 30 * deploy, 34 - lift);
    const surge = Math.round(2 * Math.sin(tick * 0.11));
    if (hot) {
      glow(c, 27, -9, 19, armor.F);
      glow(c, 12, 23, 14, armor.H);
    }
    const colors = hot ? [armor.F, armor.G, armor.Y] : [armor.M, armor.T, armor.W];
    for (let i = 0; i < 6; i++) {
      c.fillStyle = colors[Math.floor(i / 2)];
      c.fillRect(6 + i, 14, 12 - 2 * i, (hot ? 14 : 8) + i + surge);
    }
    if (side > 0 || !b.chain) {
      for (let i = 0; i < 10; i++) {
        const x = 17 + Math.round(i * 0.4 * Math.sin(tick * 0.04 + i * 0.16));
        const y = 3 + i * 3;
        c.fillStyle = armor.S;
        c.fillRect(x - 2, y, 5, 5);
        c.fillStyle = i % 2 === 0 ? armor.L : armor.C;
        c.fillRect(x - 1, y + 1, 3, 3);
        c.fillStyle = armor.S;
        c.fillRect(x, y + 2, 1, 1);
      }
    }
    c.restore();
  }
}

function warnings(c: Context, b: Boss, phase: number) {
  c.save();
  for (const p of b.parts) {
    if (p.hp <= 0 || !p.charging) continue;
    const aim = Math.atan2(p.aimY, p.aimX);
    for (const delta of krampusFan(phase)) {
      const dx = Math.cos(aim + delta), dy = Math.sin(aim + delta);
      for (let i = 0; i < 8; i++) {
        const d = p.half + 12 + 13 * i;
        const x = Math.round(renderX(p) + dx * d), y = Math.round(renderY(p) + dy * d);
        c.fillStyle = armor.S;
        c.fillRect(x - 4, y - 4, 8, 8);
        c.fillStyle = armor.Y;
        c.fillRect(x - 2, y - 2, 4, 4);
      }
    }
  }
  const chain = chainSwing(b);
  if (chain && b.chain) {
    c.beginPath();
    c.rect(0, 65, CANVAS_W, CANVAS_H);
    c.clip();
    c.translate(chain.x, chain.y);
    if (chain.warning) {
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, chain.reach, b.chain.angle - b.chain.arc, b.chain.angle + b.chain.arc);
      c.closePath();
      c.fillStyle = "#ff234944";
      c.fill();
      c.strokeStyle = armor.Y;
      c.lineWidth = 3;
      c.setLineDash([12, 9]);
      c.stroke();
    } else {
      c.rotate(chain.angle);
      c.fillStyle = armor.S;
      c.fillRect(0, -4, chain.reach, 8);
      for (let i = 0; i < chain.reach; i += 26) {
        c.fillStyle = armor.T;
        c.fillRect(i, -2, 26, 4);
        c.fillStyle = armor.S;
        c.fillRect(i, -10, 20, 20);
        c.fillStyle = armor.T;
        c.fillRect(i + 2, -8, 16, 16);
        c.fillStyle = armor.W;
        c.fillRect(i + 2, -8, 16, 4);
        c.fillStyle = armor.D;
        c.fillRect(i + 6, -4, 8, 8);
        const spark = Math.sin(i + b.chain.age * 0.36) > 0 ? -15 : 12;
        c.fillStyle = armor.W;
        c.fillRect(i - 4, spark, 6, 3);
      }
    }
  }
  c.restore();
}

export function drawKrampus(c: Context, b: Boss) {
  if (b.dead && b.deathTicks >= 90) return;
  const phase = krampusPhase(b);
  const tick = reducedMotion.matches ? 0 : b.tick;
  const pixel = 4 * b.scale;
  c.save();
  c.imageSmoothingEnabled = false;
  c.translate(Math.round(renderX(b)), Math.round(renderY(b)));
  c.scale(pixel, pixel);
  if (!b.dead) glow(c, 0, -10, 37, phase === 3 ? armor.F : armor.T);
  if (b.dead) breakApart(c, b, tick);
  else {
    if (phase === 1) drawSleigh(c, b, tick);
    else flight(c, b, tick);
    drawTorso(c, b, phase, tick, 0);
  }
  c.restore();
  if (!b.dead) {
    warnings(c, b, phase);
    drawGauge(c, b, phase);
  }
}

function drawGauge(c: Context, b: Boss, phase: number) {
  const width = Math.min(CANVAS_W - 224, 412);
  const mid = Math.round(CANVAS_W / 2);
  const x = Math.round(mid - width / 2);
  const active = phase === 1 ? b.parts.slice(1) : [b.parts[0]];
  const warning = b.chain ? (chainSwing(b)?.warning ? "DODGE THE CHAIN" : "CHAIN SWEEP") : null;
  const target = phase === 1 ? "BREAK ENGINES" : phase === 2 ? "CORE EXPOSED" : "MIDNIGHT";
  c.save();
  c.fillStyle = "#090822e8";
  c.fillRect(x - 6, 65, width + 12, 43);
  c.font = (width < 350 ? 11 : 13) + "px Circuit,monospace";
  c.textAlign = "center";
  c.fillStyle = warning ? armor.Y : armor.W;
  c.fillText("KRAMPUS PRIME " + phase + "/3 - " + (warning ?? target), mid, 86, width);
  const span = active.length === 1 ? width : Math.floor(width / 2) - 2;
  active.forEach((part, i) => {
    const left = x + i * (span + 4);
    c.fillStyle = armor.D;
    c.fillRect(left, 94, span, 7);
    c.fillStyle = phase === 3 ? armor.F : phase === 2 ? armor.T : armor.G;
    c.fillRect(left, 94, Math.ceil(span * part.hp / part.maxHp), 7);
    if (phase === 2) {
      c.fillStyle = armor.S;
      c.fillRect(left + Math.round(MIDNIGHT_HP * span / part.maxHp), 94, 3, 7);
    }
  });
  c.restore();
}

function drawTorso(c: Context, b: Boss, phase: number, tick: number, age: number) {
  c.save();
  c.translate(0, Math.round(0.017 * age * age));
  c.drawImage(chest, -22, -11);
  drawHeart(c, b, phase, tick);
  c.translate(0, -Math.round(age * 0.95));
  c.rotate(age * 0.009);
  c.drawImage(helmet, -24, -45);
  for (const side of [-1, 1]) glow(c, side * 7, -20, 6, armor.F);
  c.restore();
}

// The blast starts at the two wing roots and culminates in a reactor
// rupture. Derive every fragment from the simulation clock so pauses
// freeze even the tiny sparks. The city goes dark on tick 92.
function breakApart(c: Context, b: Boss, tick: number) {
  const age = b.deathTicks;
  c.save();
  c.globalAlpha *= Math.max(0, Math.min(1, (71 - age) / 32));
  if (reducedMotion.matches) {
    flight(c, b, tick);
    drawTorso(c, b, 3, tick, 0);
    c.restore();
    return;
  }
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    const time = Math.max(0, age - (side < 0 ? 0 : 11));
    c.translate(12 + time * 0.85, 0.024 * time * time - time * 0.72);
    c.rotate(time * 0.044);
    c.drawImage(burningWing, 0, -24, 30, 34);
    c.restore();
  }
  drawTorso(c, b, 3, tick, Math.max(0, age - 25));
  c.restore();

  burst(c, -19, -6, age, 0.7);
  burst(c, 19, -6, age - 11, 0.7);
  burst(c, 0, -21, age - 22, 0.6);
  burst(c, 0, 0, age - 34, 1.1);
}

function burst(c: Context, x: number, y: number, age: number, size: number) {
  if (age < 0 || age >= 56) return;
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  c.globalAlpha *= Math.min(1, (56 - age) / 28);
  glow(c, 0, 0, 32 + age * 0.4, armor.F);
  for (let i = 0; i < 36; i++) {
    const angle = i * 2.4;
    const r = (0.5 + (i % 9) * 0.21) * age;
    const d = i % 5 === 0 ? 4 : 2;
    c.fillStyle = d === 4 ? armor.D : i % 2 ? armor.G : armor.Y;
    c.fillRect(Math.round(Math.cos(angle) * r), Math.round(Math.sin(angle) * r + 0.015 * age * age), d, d);
  }
  // Expanding pixel-edged shock front with a white-hot center.
  if (age < 28) {
    const r = Math.round(3 + 22 * Math.sin(Math.PI * age / 28));
    for (let row = -r; row <= r; row++) {
      const span = Math.round(Math.sqrt(r * r - row * row));
      c.fillStyle = armor.H;
      c.fillRect(-span, row, 2 * span, 1);
      c.fillStyle = Math.abs(row) > r * 0.55 ? armor.G : armor.Y;
      if (span > 2) c.fillRect(2 - span, row, 2 * span - 4, 1);
      c.fillStyle = armor.W;
      if (span > 0.76 * r) c.fillRect(-span + r * 0.4, row, 2 * span - r * 0.8, 1);
    }
  }
  c.restore();
}
