import { playSound } from "./audio";
import { type Sim, type SimInput, BLAST_TICKS, FINALE_TICKS } from "./sim";
import { type Laser, CANVAS_W as W, CANVAS_H as H } from "./types";
import { FINAL_WAVE, LAST_SPAWN, LAKE_WAVE_TICKS, stepAspenWaves, stepLakeWave, breakAspenUnit, type AspenUnit } from "./aspen-waves";
import { createSentinels, hitSentinel, stepSentinels, type Sentinels, type Sentinel } from "./sentinels";
import { advanceCrystals, ignite, seedCrystals, shedCrystal, CRYSTAL_HALF, type Crystal, type Shatter } from "./crystals";
import { spawnBombExplosion, spawnExplosion, triggerShake } from "./effects";
import { clearEnemyShots, clearShotsInRadius, enemyShotHits, updateEnemyShots } from "./enemy-shots";
import { clearLasers, clearUltraLasers, getLasers, getUltraLasers } from "./laser";
import { clearPowerUp, tryDropPowerUp } from "./powerup";
import { updatePlayer } from "./player";
import { shotHits } from "./motion";

// Allow the last hunter to retreat, with a cutoff for very wide displays.
export const LAKE_DEADLINE = LAST_SPAWN + 415;
export const DESCENT_TICKS = 210;
export const APPROACH_TICKS = DESCENT_TICKS + LAKE_WAVE_TICKS;
export const SENTINEL_TICK = LAKE_DEADLINE + APPROACH_TICKS;
type Point = { x: number; y: number };
type Actions = {
  stepWeapons(sim: Sim, input: SimInput, firing: boolean, activate: boolean): void;
  recordKill(sim: Sim, points: number, count: number): void;
  offerHeart(sim: Sim, p: Point, guaranteed?: boolean): void;
  chargeBomb(sim: Sim, amount: number): void;
  damagePlayer(sim: Sim): void;
};

export function createAspen() {
  return {
    units: [] as AspenUnit[],
    crystals: [] as Crystal[],
    bursts: [] as Shatter[],
    twins: null as Sentinels | null,
    lakeAt: LAKE_DEADLINE,
    bestCascade: 0,
    shattered: 0,
    finish: 0,
  };
}

const points = { scout: 100, drone: 250, hunter: 500, mine: 350, cannon: 600, gondola: 400, owl: 200 };

function strikeUnit(sim: Sim, a: Actions, u: AspenUnit, damage: number) {
  u.hit = 4;
  u.hp = Math.max(0, u.hp - damage);
  if (u.hp) {
    playSound("hit");
    return;
  }
  breakAspenUnit(u);
  spawnExplosion(u.x, u.y, "#80ebff");
  a.recordKill(sim, points[u.kind], 1);
  a.offerHeart(sim, u);
  const type = u.kind === "scout" || u.kind === "drone" ? u.kind : u.kind === "mine" ? "bomb" : "tank";
  tryDropPowerUp(u.x, u.y, sim.state.difficulty, type, sim.state.peakTier);
}

function strikeTwin(sim: Sim, a: Actions, u: Sentinel, damage: number) {
  const b = sim.aspen.twins!;
  const phase = b.phase;
  if (!hitSentinel(b, u, damage)) return;
  a.chargeBomb(sim, 1 / 8);
  if (b.dead) {
    a.recordKill(sim, 6500, 1);
    sim.stageCleared = true;
    sim.aspen.finish = 1;

    sim.heart = sim.bomb = null;
    sim.chainNotices = [];
    sim.player.firing = false;
    clearLasers();
    clearUltraLasers();
    clearPowerUp();
  } else if (phase !== b.phase) {
    if (phase === 1) a.recordKill(sim, 2000, 1);
    a.offerHeart(sim, u, true);
  }
}

function detonate(sim: Sim, a: Actions, s: Shatter) {
  if (sim.stageCleared) return;
  const field = sim.aspen;
  field.shattered++;
  field.bestCascade = Math.max(field.bestCascade, s.depth);
  clearShotsInRadius(s.x, s.y, s.radius);
  playSound("blast");
  triggerShake(4);
  const before = sim.state.score;
  for (const u of field.units) {
    if (u.hp && Math.hypot(s.x - u.x, s.y - u.y) <= s.radius + u.half) strikeUnit(sim, a, u, 8);
  }
  for (const u of field.twins?.bodies ?? []) {
    if (u.hp && Math.hypot(s.x - u.x, s.y - u.y) <= s.radius + u.half) strikeTwin(sim, a, u, 8);
  }
  if (sim.stageCleared) return;
  sim.state.score += 100 * s.depth * sim.state.multiplier;
  const label = s.depth === 1 ? "ICE" : "CHAIN " + s.depth;
  sim.chainNotices.push({ x: s.x, y: s.y, text: label + " +" + (sim.state.score - before), life: 52 });
}

function resolveShots(sim: Sim, a: Actions, shots: Laser[]) {
  const { units, crystals, twins } = sim.aspen;
  for (let i = shots.length - 1; i >= 0 && !sim.stageCleared; i--) {
    const ray = shots[i];
    const gem = crystals.find(c => !c.fuse && shotHits(ray, c, CRYSTAL_HALF, CRYSTAL_HALF));
    if (gem) ignite(gem);
    else {
      const unit = units.find(u => u.hp && shotHits(ray, u, u.half, u.half));
      if (unit) strikeUnit(sim, a, unit, 1);
      else {
        const target = twins?.bodies.find(u => u.hp && shotHits(ray, u, u.half, u.half));
        if (!target) continue;
        strikeTwin(sim, a, target, 1);
      }
    }
    shots.splice(i, 1);
  }
}

function resolveBomb(sim: Sim, a: Actions) {
  const bomb = sim.bomb;
  if (!bomb || !bomb.age || bomb.age > BLAST_TICKS) return;
  function reached(target: Point, radius: number) {
    if (!bomb || bomb.hit.has(target) || Math.hypot(bomb.x - target.x, bomb.y - target.y) > bomb.radius + radius)
      return false;
    bomb.hit.add(target);
    return true;
  }
  const field = sim.aspen;
  for (const c of field.crystals) if (reached(c, CRYSTAL_HALF)) ignite(c);
  for (const u of field.units) if (u.hp && reached(u, u.half)) strikeUnit(sim, a, u, 12);
  for (const u of field.twins?.bodies ?? []) if (u.hp && reached(u, u.half)) strikeTwin(sim, a, u, 12);
}

function finishAspen(sim: Sim) {
  const field = sim.aspen;
  const age = ++field.finish;
  advanceCrystals(field.crystals, field.bursts, () => {});
  if (age <= 90 && age % 15 === 0) {
    const x = W * (0.6 + 0.23 * Math.cos(age)), y = H * (0.48 + 0.18 * Math.sin(age));
    spawnBombExplosion(x, y);
    field.bursts.push({ x, y, age: 0, depth: 1, radius: W * 0.32 });
    playSound("blast");
    triggerShake(8);
  }
  if (age === 110) playSound("victory");
  if (age >= FINALE_TICKS) sim.waitingForNextLevel = true;
}

export function stepAspen(sim: Sim, input: SimInput, activate: boolean, a: Actions) {
  const { aspen: field, player, sectorFrame: tick } = sim;
  if (field.finish) return finishAspen(sim);
  const firing = input.keys.has(" ") || !!input.target;
  updatePlayer(player, input.keys, firing, input.target);
  if (tick < field.lakeAt) {
    stepAspenWaves(field.units, tick, player);
    // Lead each incoming formation with a cluster moving at half its speed.
    if (tick % 360 === 30 && tick < FINAL_WAVE) seedCrystals(field.crystals, Math.floor(tick / 360));
    if (tick >= LAST_SPAWN && !field.units.length) field.lakeAt = tick;
  }
  const lakeAge = tick - field.lakeAt;
  if (lakeAge === 0) {
    field.units.length = 0;
    clearEnemyShots();
    clearPowerUp();
    sim.heart = null;
  } else if (lakeAge >= DESCENT_TICKS && lakeAge < APPROACH_TICKS) {
    stepLakeWave(field.units, lakeAge - DESCENT_TICKS, player);
  } else if (!field.twins && lakeAge >= APPROACH_TICKS) {
    // A resize mid-flight can leave a straggler on a wider screen.
    field.units.length = 0;
    field.twins = createSentinels();
    playSound("warning");
  }
  if (field.twins) {
    const b = field.twins;
    stepSentinels(b, player);
    if (b.phase === 3 && b.age % 100 === 48)
      shedCrystal(field.crystals, b.bodies.find(u => u.hp)!, b.age % 200 < 100 ? -1 : 1);
  }
  updateEnemyShots();
  a.stepWeapons(sim, input, firing, activate);
  resolveBomb(sim, a);
  resolveShots(sim, a, getLasers());
  resolveShots(sim, a, getUltraLasers());
  advanceCrystals(field.crystals, field.bursts, s => detonate(sim, a, s));
  if (sim.stageCleared) field.crystals.length = 0;
  if (!sim.damageImmunity && !sim.stageCleared) {
    const touches = (u: Point & { hp: number; half: number }) => u.hp && Math.hypot(u.x - player.x, u.y - player.y) < u.half + player.width * 0.28;
    const contact = field.units.find(touches);
    if (contact) contact.hp = 0;
    if (contact || enemyShotHits(player) || field.twins?.bodies.some(touches)) a.damagePlayer(sim);
  }
  field.units = field.units.filter(u => u.hp > 0);
}
