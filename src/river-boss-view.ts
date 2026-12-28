import { geode } from "./guardians-view";
import { rect, glow, type Context } from "./denver-sky-view";
import {
  BOSS_Z, FIN_OFFSET, LOCK_TICKS, bossScale, raftScale, parts, riverPoint, submerged, eyeOpen, type Encounter, type River,
} from "./river-route";
import { fin, finCrystal, riftmaw, shielded, trout, ink, red, white, gold, foam } from "./river-sprites-view";
import { reducedMotion } from "./flatirons-view";

// Two bioluminescent streamers on each side trail behind the mantle.
// Stack the dark outline first, then the scales and luminous barbs.
function streamer(c: Context, t: number, outer: boolean) {
  const length = outer ? 21 : 27;
  for (const outline of [true, false]) {
    for (let j = 0; j <= length; j++) {
      const f = j / length;
      const x = (outer ? 13 + f * 18 : 5 + f * 7) + 6 * f * Math.sin(j * 0.3 - t * 0.085);
      const w = Math.round(4 - f * 3);
      if (outline) rect(c, ink, x - w - 1, j - 1, w * 2 + 3, 4);
      else {
        rect(c, geode.B, x - w, j, w * 2 + 1, 2);
        rect(c, j % 5 === 0 ? geode.L : geode.M, x, j, w, 2);
        if (j % 5 < 2) rect(c, geode.C, x + w, j, 1, 2);
      }
    }
  }
}

export function leviathan(c: Context, b: Encounter, t: number) {
  const open = eyeOpen(b);
  const charge = Math.max(0, 1 - b.untilShot / LOCK_TICKS);
  const pulse = 1 + Math.sin(t / 7);
  const bob = Math.round(1.5 * Math.sin(t / 13));
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    streamer(c, t, true);
    streamer(c, t + 27, false);
    if (b.hp[side < 0 ? 0 : 1]) {
      fin(c, FIN_OFFSET, -4 + bob);
      finCrystal(c, FIN_OFFSET, 0);
      glow(c, "#ff6b1f9a", FIN_OFFSET, 0, 7 + pulse + charge * 8);
      rect(c, white, FIN_OFFSET - 1, -1, 2, 2);
    }
    c.restore();
  }
  if (open) {
    riftmaw(c, 0, bob);
    glow(c, "#ff711b51", 0, bob, 11 + pulse + charge * 10);
  } else shielded(c, 0, bob);
}

function targetLock(c: Context, b: Encounter) {
  const aim = riverPoint(b.target, 0);
  const radius = raftScale(aim.half) * 16;
  c.save();
  c.beginPath();
  for (const part of parts(b)) {
    if (!part.hp) continue;
    const source = riverPoint(part.x, BOSS_Z);
    c.moveTo(source.x, source.y);
    c.lineTo(aim.x, aim.y);
  }
  c.setLineDash([7, 6]);
  c.strokeStyle = ink;
  c.lineWidth = 5;
  c.stroke();
  c.strokeStyle = gold;
  c.lineWidth = 2;
  c.stroke();
  c.setLineDash([]);
  c.beginPath();
  c.arc(aim.x, aim.y, radius, 0, Math.PI * 2);
  c.strokeStyle = ink;
  c.lineWidth = 7;
  c.stroke();
  c.strokeStyle = red;
  c.lineWidth = 4;
  c.stroke();
  c.restore();
}

function troutzilla(c: Context, b: Encounter, t: number) {
  const direction = Math.cos(b.age * 0.018) > 0 ? -1 : 1;
  if (submerged(b)) {
    c.save();
    c.globalAlpha = 0.39;
    c.scale(direction, 1);
    trout(c);
    c.restore();
    for (let i = 0; i < 24; i++)
      rect(c, foam, Math.sin(i * 73) * 15, 10 - ((i * 3 + t * 0.34) % 22), 1 + (i % 3), 1);
    return;
  }
  const jump = Math.sin((Math.PI * ((b.age % 238) - 66)) / 172);
  c.save();
  c.translate(0, 4 - jump * 8);
  c.scale(direction, 1);
  trout(c);
  rect(c, ink, 4, -10, 5, 20);
  rect(c, "#808caa", 5, -9, 3, 18);
  rect(c, ink, 1, -6, 12, 10);
  rect(c, "#7b9ebc", 2, -5, 10, 8);
  rect(c, red, 3, -4, 8, 6);
  rect(c, white, 5, -3, 4, 4);
  glow(c, "#ff263dce", 7, -1, 8);
  c.restore();
  for (let i = 0; i < 28; i++)
    rect(c, i % 2 ? foam : white, Math.sin(47 * i) * 18, 9 + Math.sin(i * 12 + t * 0.18) * 4,
      1 + (i % 4), 1 + (i % 3));
}

export function bossView(c: Context, r: River) {
  if (r.finish) return;
  const b = r.boss!;
  const p = riverPoint(b.x, BOSS_Z);
  const t = reducedMotion.matches ? 0 : r.frame;
  const size = bossScale(p.half);
  const fish = b.phase === "trout";
  if (!fish && b.untilShot <= LOCK_TICKS) targetLock(c, b);
  c.save();
  c.translate(p.x, p.y);
  c.scale(size, size);
  for (let i = -4; i <= 4; i++) {
    const w = (fish || eyeOpen(b) ? 20 : 35) - i * i * 0.6;
    rect(c, "#05254da9", -w, i * 2 + 8, w * 2, 2);
  }
  if (fish) troutzilla(c, b, t);
  else leviathan(c, b, t);
  if (b.hit && b.hp[b.hitPart] && !reducedMotion.matches) {
    const x = fish || b.hitPart === 2 ? 0 : b.hitPart === 0 ? -FIN_OFFSET : FIN_OFFSET;
    c.globalAlpha = b.hit / 5;
    glow(c, "#ffffdbea", x, 0, 13);
  }
  c.restore();
}
