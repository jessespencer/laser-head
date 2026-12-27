import { CANVAS_H as H, CANVAS_W as W } from "./types";
import { bombReady, KRAMPUS_TICK, type Sim } from "./sim";
import { drawLasers, drawUltraLasers } from "./laser";
import { drawEnemyShots } from "./enemy-shots";
import { drawPowerUp } from "./powerup-view";
import { drawHUD } from "./hud";
import { drawBlastRings, drawParticles } from "./effects";
import { drawDetonator, drawHealthDrop } from "./ordnance-view";
import { rect, type Context } from "./denver-sky-view";
import { snowfall } from "./denver-snow-view";
import { landscapeView, boarding, exitProgress, clipOpenTrack } from "./train-landscape-view";
import { drawEngines } from "./locomotive-view";
import { drawRaiders } from "./train-enemies-view";
import { exposed, clamp, duckUnder, rollOver, railTarget, WEAPON_RANGE, jumpCue, slideSurging, smashable, smashSpeed, downhill, HILLS, CLIMB, SLIDE, TUNNEL, CHASE, railDistance, type Train } from "./train";
import { reducedMotion } from "./flatirons-view";

const cream = "#ffe5a1", aqua = "#91fbff", panel = "#070c28ed";
function label(c: Context, text: string, x: number, y: number, size: number, color: string, width = W - 40) {
  c.font = size + "px Circuit, monospace";
  c.fillStyle = color;
  c.textAlign = "center";
  c.fillText(text, x, y, width);
}

function powderBurst(c: Context, burst: NonNullable<Train["burst"]>) {
  const { age, x, y } = burst;
  c.save();
  c.globalAlpha = clamp((58 - age) / 24);
  for (let i = 0; i < 32; i++) {
    const a = i * 2.4, r = (1 - (1 - age / 58) ** 3) * (100 + (i * 63 % 180));
    c.save(); c.translate(x + Math.sin(a) * r, y + Math.cos(a) * r + age * age * 0.034);
    c.rotate(a + age * 0.07); c.scale(2, 2);
    const color = ["#ff395a", "#8af8f1", "#74ef9b", "#ffa144"][i % 4];
    switch (i % 6) {
      case 0: // crossed skis
        for (const k of [-1, 1]) {
          c.rotate(k > 0 ? 0.7 : -0.35);
          rect(c, color, -2, -9, 4, 19); rect(c, cream, -2, -6, 4, 3);
          rect(c, color, -1, -11, 4, 2);
        }
        break;
      case 1: // goggles
        rect(c, cream, -9, -4, 18, 7);
        for (const x of [-7, 1]) rect(c, "#176cad", x, -3, 6, 5);
        break;
      case 2: // mittens
        rect(c, color, -4, -5, 9, 10); rect(c, color, 4, -1, 4, 4);
        rect(c, "#fff", -4, 5, 9, 3);
        break;
      case 3: // cocoa
        rect(c, cream, 1, -4, 7, 7); rect(c, color, -6, -5, 11, 11);
        rect(c, "#60344b", -5, -5, 9, 2); rect(c, "#fff", -4, -7, 4, 3);
        break;
      case 4:
        for (let j = 0; j < 3; j++) { c.rotate(Math.PI / 3); rect(c, "#fff", -1, -7, 2, 14); }
        break;
      case 5:
        for (let j = 0; j < 4; j++) rect(c, "#34e29c", -2 - j, j * 3 - 6, 4 + j * 2, 3);
        rect(c, cream, -1, 6, 3, 3);
    }
    c.restore();
  }
  c.restore();
}

function instruments(c: Context, sim: Sim) {
  const t = sim.train,
    f = t.route;
  const mid = W / 2,
    touch = matchMedia("(pointer: coarse)").matches;
  if (t.finish) {
    if (t.finish > 185) {
      c.globalAlpha = clamp((t.finish - 185) / 36);
      rect(c, panel, 0, H * 0.21 - 47, W, 91);
      label(c, "WINTER PARK", mid, H * 0.21 - 4, 32, cream);
      label(
        c,
        t.cars.filter((car) => car.hp).length + " CARS SAVED   +" + t.bonus,
        mid,
        H * 0.21 + 26,
        16,
        aqua,
      );
    }
    return;
  }
  c.globalAlpha *= boarding(t);
  drawHUD(c, sim);
  if (f < 120) return;
  const avalancheTitle = slideSurging(t) ? "SURGE " + t.wave + "/3"
    : t.pressure > 0.75 ? "SNOW CLOSING!" : "AVALANCHE!";
  const chapter =
    f < HILLS
      ? "ALL ABOARD"
      : f < CLIMB
        ? "FOOTHILLS"
        : f < downhill
          ? "THE CLIMB"
          : f < SLIDE ? "DOWNHILL"
          : f < TUNNEL
            ? avalancheTitle
            : f < CHASE
              ? "MOFFAT TUNNEL"
              : "PHANTOM EXPRESS";
  const title = t.phase === 3 ? "COLLISION IN " + Math.ceil((900 - t.phaseAge) / 60) : chapter;
  const danger = t.phase === 3 || (f >= SLIDE && f < TUNNEL);
  const width = Math.min(W - 205, 275);
  rect(c, panel, mid - width / 2, 65, width, 28);
  label(c, title, mid, 84, 13, danger ? "#ff9076" : aqua, width - 14);
  if (t.phase) {
    const parts = t.targets.filter((u) => ["wheel", "core", "furnace"].includes(u.kind));
    const hp = parts.reduce((n, u) => n + u.hp, 0);
    rect(c, panel, mid - width / 2, 93, width, 11);
    rect(c, "#ff5456", mid - width / 2 + 5, 94, ((width - 10) * hp) / t.phaseMax, 6);
  }
  let tip = "";
  if (f < TUNNEL) {
    rect(c, panel, 0, 65, 100, 37);
    label(c, "STEAM " + Math.floor(t.steam), 50, 82, 12, cream, 94);
    rect(c, "#394368", 7, 88, 86, 7);
    rect(c, t.steam < 30 ? "#ff845d" : aqua, 7, 88, t.steam * 0.86, 7);
    for (const n of [15, 30, 60]) rect(c, panel, 7 + n * 0.86, 88, 2, 7);
    rect(c, panel, W - 100, 65, 100, 37);
    rect(c, panel, 0, 102, 100, 26);
    label(c, t.surge ? "SURGE" : t.speed > 7 ? "OVERDRIVE" : "BOOST", 50, 114, 10, t.surge ? cream : aqua, 90);
    if (t.surge) rect(c, cream, 7, 118, 86 * t.surge / 120, 5);
    else for (let i = 0; i < 3; i++)
      rect(c, i < t.gear ? aqua : "#485982", 7 + 30 * i, 118, 26, 5);
    label(c, Math.round(t.speed * 15) + " MPH", W - 50, 82, 12, cream, 94);
    for (const [i, car] of t.cars.entries()) {
      rect(c, "#394368", W - 92 + i * 30, 88, 24, 7);
      rect(c, car.flash ? "#ff845d" : "#71fbab", W - 92 + i * 30, 88, car.hp * 8, 7);
    }
    const next = t.hazards.find(h => !h.cleared && !rollOver(h.kind) && railDistance(t, h) >= 0 &&
      railDistance(t, h) <= (railTarget(h.kind) ? WEAPON_RANGE : Math.max(h.kind === "leap" ? 480 : 330, t.speed * 70)));
    if (f < 410) tip = touch ? "DRAG RIGHT TO ACCELERATE" : "HOLD D TO ACCELERATE";
    if (next) {
      const k = next.kind;
      if (duckUnder(k)) tip = touch ? "DRAG DOWN TO DUCK" : "DOWN   DUCK";
      else if (k === "sentry") tip = touch ? "FIRE AT SENTRY" : "SPACE   SHOOT SENTRY";
      else if (k === "barricade") tip = touch ? "BOMB BARRICADE" : "X   BOMB BARRICADE";
      else if (k === "snowball") tip = touch ? "BRAKE OR ACCELERATE" : "A OR D   CHANGE SPEED";
      else if (k === "ice") tip = "ICE   SLOW BRAKING";
      else if (smashable(k)) {
        if (k === "waterfall" && t.speed < smashSpeed(k))
          tip = bombReady(sim) ? (touch ? "BOMB THE ICE" : "X   BOMB THE ICE") : "JUMP THE ICE";
        else tip = touch ? "DRAG RIGHT TO SMASH" : "HOLD D TO SMASH";
      } else if (k === "leap") {
        const ready = railDistance(t, next) <= jumpCue(t.speed);
        const action = touch ? "HOLD JUMP" : "HOLD UP";
        if (t.jump) tip = "";
        else if (t.steam < 30 && !ready) tip = "LOW STEAM   NEED 30 TO JUMP";
        else if (ready) tip = action + " NOW!";
        else tip = "CANYON   " + action + " AT GOLD";
      }
    }
    if (f >= SLIDE) {
      rect(c, panel, mid - width / 2, 93, width, 11);
      rect(c, "#ff6d4f", mid - width / 2 + 4, 94, (width - 8) * t.pressure, 6);
      if (!next && !t.surge && !t.jump && f < TUNNEL - 160) tip = t.steam >= 90 && (t.gear < 3 || t.pressure > 0.55)
        ? (touch ? "HOLD WHISTLE TO BOOST" : "HOLD W TO BOOST")
        : (touch ? "DRAG RIGHT TO ESCAPE" : "HOLD D TO OUTRUN THE SNOW");
    } else if (!next && f > 550 && f < 1200) tip = "3 CLEAN CLEARS FOR OVERDRIVE";
    else if (!next && f >= 1500 && f < HILLS)
      tip = touch ? "HOLD WHISTLE TO BOOST" : "HOLD W TO BOOST";
  } else if (f < TUNNEL + 260) tip = touch ? "DRAG TO FLY AND FIRE" : "ARROWS   FLY     SPACE   FIRE";
  else if (t.phase === 1) tip = "SHOOT BOTH WHEELS";
  else if (t.phase === 2)
    tip = t.targets.some((u) => u.kind === "furnace" && exposed(t, u)) ? "FURNACE OPEN!" : "DODGE THE CLAWS";
  else if (t.phase === 3) tip = "DESTROY THE CORE!";
  if (tip) {
    const y = touch ? (f < TUNNEL ? 150 : 132) : H - 24;
    const span = Math.min(W - 18, tip.length * 12 + 28);
    rect(c, panel, mid - span / 2, y - 18, span, 25);
    label(c, tip, mid, y, 12, cream, span - 14);
  }
  for (const m of sim.chainNotices) {
    const x = clamp(m.x, 109, W - 109),
      y = Math.max(130, m.y - 124 + m.life);
    rect(c, panel, x - 103, y - 18, 206, 24);
    label(c, m.text, x, y, 12, cream, 198);
  }
}
export function drawTrain(c: Context, sim: Sim, burstAge?: number) {
  const { train: t, sectorFrame: f } = sim;
  c.imageSmoothingEnabled = false;
  landscapeView(c, t, f);
  drawRaiders(c, t, f, !!sim.bomb || bombReady(sim));
  drawEngines(c, sim, burstAge);
  if (t.detached) {
    drawLasers(c, 1);
    drawUltraLasers(c, 1);
    drawPowerUp(c, sim.state.frame);
    drawHealthDrop(c, sim);
    drawEnemyShots(c);
  }
  drawDetonator(c, sim);
  drawParticles(c);
  drawBlastRings(c);
  if (t.burst && !reducedMotion.matches) powderBurst(c, t.burst);
  if (t.route < TUNNEL || exitProgress(t)) {
    c.save();
    if (t.finish) {
      const x = W * (1 - exitProgress(t));
      c.beginPath(); c.rect(x, 0, W - x, H); c.clip();
    } else clipOpenTrack(c, t);
    c.globalAlpha *= clamp(t.distance / 780);
    snowfall(c, (t.stationTick || KRAMPUS_TICK) + f, W, H, t.route >= SLIDE && !t.finish, 1);
    c.restore();
  }
  if (burstAge === undefined) instruments(c, sim);
  else drawHUD(c, sim);
}
