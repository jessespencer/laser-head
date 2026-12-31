import { autopilot, createAirport, onPlane, planeTouchesPickup, stepAirport, type Airport } from "./airport";
import {
  createDunes, createWyrm, duneContact, stepDunes, stepWyrm, GATE_COUNT, WYRM_ENTRY, WYRM_TICK,
  type Dunes, type DuneUnit,
} from "./dunes";
import { createRiver, type River } from "./river-route";
import { stepRiver } from "./river";
import { createAspen, stepAspen } from "./aspen";
import { createSki, type Ski } from "./ski-route";
import { stepSki } from "./ski";
import { createTrain, stepTrain, scale as trainScale, lobBomb, DEPART, TUNNEL, type Train } from "./train";
import { createKrampus, stepKrampus, KRAMPUS_ENTRY_TICKS } from "./krampus";
import { advanceOrnaments, intercept, launchOrnament, type Ornament } from "./barrage";
import { createDenver, spawnReindeer, hitDenverUnit, stepDenver, UNION_STATION_TICK, type Denver, type DenverUnit } from "./denver";
import {
  createRefinery,
  stepRefinery,
  hitFacility,
  collectRefineryPickup,
  activeTurret,
  dropSupply,
  facilityPoints,
  FINAL_BANK_TICK,
  REFINERY_BOSS_TICK,
  type Refinery,
} from "./refinery";
import { dropGift, collectGifts, RESERVE_TICKS, type Gift } from "./gifts";
import { playSound } from "./audio";
import {
  createBoss,
  stepBoss,
  createRefineryBoss,
  stepRefineryBoss,
  damageBossPart,
  BOSS_ARRIVAL_TICK,
  REFINERY_ENTRY_TICKS,
  type Boss,
} from "./boss";
import { resolveBlast } from "./blast";
import {
  clearShotsInRadius,
  spawnEnemyShot,
  spawnWingShot,
  clearEnemyShots,
  updateEnemyShots,
  enemyShotHits,
} from "./enemy-shots";
import { combatPace, encounterKind, WAVE_NAMES } from "./formations";
import { shotHits, rememberPosition } from "./motion";
import { random, fxRandom } from "./rng";
import {
  type Laser,
  type GameState,
  type Player,
  type EyeOffsets,
  CANVAS_W,
  CANVAS_H,
  COMBO_WINDOW,
  FIRE_RATE,
  MAX_MULTIPLIER,
  PLAYER_HURT_FRACTION,
  PLAYER_SIZE,
  DIFFICULTY_INTERVAL,
  ENEMY_TYPES,
  BOMB_BLAST_RADIUS,
  BOMB_KILL_BONUS,
} from "./types";
import {
  initStarfield,
  updateStarfield,
  spawnExplosion,
  spawnBombExplosion,
  spawnHolidayBurst,
  spawnBlastRing,
  updateParticles,
  clearParticles,
  updateBlastRings,
  clearBlastRings,
  triggerShake,
  updateShake,
} from "./effects";
import { createPlayer, updatePlayer, getEyePositions } from "./player";
import {
  spawnLaser,
  updateLasers,
  getLasers,
  clearLasers,
  spawnUltraLaser,
  updateUltraLasers,
  getUltraLasers,
  clearUltraLasers,
} from "./laser";
import {
  setCombatAggression,
  spawnWave,
  spawnAttackTank,
  spawnRandomEnemy,
  updateEnemies,
  getEnemies,
  removeEnemy,
  clearEnemies,
  detonateBomb,
} from "./enemies";
import { tryDropPowerUp, updatePowerUp, checkPowerUpCollision, clearPowerUp } from "./powerup";
import { POWER_TIERS, applyPickup, tierRank } from "./power";

// The simulation: one fixed 60 Hz tick of game rules, and nothing else. No
// canvas, no requestAnimationFrame, no keyboard listeners, no leaderboard.
// game.ts owns all of those and drives this; tests and the stress bench drive
// it directly. Anything that must be random draws from rng.ts, so a seeded run
// replays exactly.
//
// The entity lists (enemies, lasers, shots, particles) still live in their own
// modules, so there is one simulation at a time — createSim resets them.

/** What the player is doing this tick. The caller owns the object and keeps it
 * current; stepSim clears `fireRequested` once the tap has been consumed. */
export interface SimInput {
  /** Lower-cased `KeyboardEvent.key` values currently held. */
  keys: Set<string>;
  /** A fire tap since the last tick, so a quick press between ticks still shoots. */
  fireRequested: boolean;
  /** The train's touch cannon, independent of the steering drag. */
  fireHeld?: boolean;
  bombRequested?: boolean;
  jumpHeld?: boolean;
  whistleHeld?: boolean;
  jumpRequested?: boolean;
  whistleRequested?: boolean;
  /** Canvas target, or drag displacement from touch-down while driving the train. */
  target?: { x: number; y: number };
}

export interface Notice {
  x: number;
  y: number;
  life: number;
  text: string;
}

export const KRAMPUS_TICK = UNION_STATION_TICK;
export const FINALE_TICKS = 7 * 60;
export const BOSS_DEATH_TICKS = 120;
export const TRANSITION_TICKS = 210;
export const SPREAD_TICKS = 10 * 60;
export const BOMB_CAPACITY = 8;
export const MAX_HEARTS = 8;
export const STARTING_LIVES = 3;
export const FUSE_TICKS = 22;
export const BLAST_TICKS = 26;
export const FADE_TICKS = 10;

export interface Detonator {
  x: number;
  y: number;
  speed: number;
  fuse: number;
  age: number;
  radius: number;
  maxRadius: number;
  hit: Set<object>;
  points: number;
}

export function bombReady(sim: Sim) {
  if (sim.sector === 9) {
    if (autopilot(sim) || sim.stageCleared) return false;
    if (onPlane(sim)) return sim.bomb ? sim.bomb.fuse > 0 : !sim.airport.reload;
  }
  if (sim.sector === 7) return !sim.stageCleared && !sim.river.bomb && sim.bombCharge === BOMB_CAPACITY;
  if (sim.sector === 5) return !sim.ski.bomb && sim.ski.bossHp > 0 && sim.bombCharge === BOMB_CAPACITY;
  return !sim.stageCleared && (sim.sector !== 4 || sim.train.detached || (sim.train.route >= DEPART && sim.train.route < TUNNEL)) && (sim.bomb ? sim.bomb.fuse > 0 : sim.bombCharge === BOMB_CAPACITY);
}

export interface Sim {
  airport: Airport;
  dunes: Dunes;
  river: River;
  aspen: ReturnType<typeof createAspen>;
  ski: Ski;
  train: Train;
  denver: Denver;
  ornaments: Ornament[];
  interceptions: number;
  bestVolley: number;
  gifts: Gift[];
  reserveTicks: number;
  bombCharge: number;
  bomb: Detonator | null;
  heart: { x: number; y: number; life: number } | null;
  heartProgress: number;
  heartCooldown: number;
  flash: number;
  state: GameState;
  player: Player;
  boss: Boss | null;
  /** The sector's boss is dead; the player can no longer be hurt. */
  stageCleared: boolean;
  sector: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  /** Includes the current attempt. GameState.lives is the heart meter. */
  attempts: number;
  entry: ReturnType<typeof sectorEntry>;
  sectorFrame: number;
  /** Ticks left in the eruption before the Next level prompt. */
  transition: number;
  /** The eruption has finished. Only an explicit confirmation starts the next sector. */
  waitingForNextLevel: boolean;
  /** Supply-ship spread is independent of the weapon tier. */
  spreadTimer: number;
  refinery: Refinery;
  waveNumber: number;
  formationNumber: number;
  randomRemaining: number;
  randomTimer: number;
  waveLabel: string;
  waveRest: number;
  waveBanner: number;
  chainNotices: Notice[];
  damageImmunity: number;
  shotCooldown: number;
}

function sectorEntry({ score, kills, maxCombo, difficulty, peakTier, frame }: GameState) {
  return { score, kills, maxCombo, difficulty, peakTier, frame };
}

/** Start a fresh run. Clears every entity list and re-seeds the starfield, so
 * set the canvas size (and any RNG seed) before calling. */
export function createSim(image: HTMLImageElement, initialSector: Sim["sector"] = 1, eyeOffsets?: EyeOffsets): Sim {
  const state: GameState = {
    score: 0,
    lives: MAX_HEARTS,
    combo: 0,
    multiplier: 1,
    comboTimer: 0,
    difficulty: 0,
    kills: 0,
    maxCombo: 0,
    shakeFrames: 0,
    gameOver: false,
    paused: false,
    frame: 0,
    powerTier: null,
    powerTimer: 0,
    peakTier: null,
  };
  const sim: Sim = {
    state,
    attempts: STARTING_LIVES,
    entry: sectorEntry(state),
    player: createPlayer(image, eyeOffsets),
    train: createTrain(),
    ski: createSki(),
    airport: createAirport(),
    dunes: createDunes(),
    river: createRiver(),
    aspen: createAspen(),
    denver: createDenver(),
    ornaments: [],
    interceptions: 0,
    bestVolley: 0,
    gifts: [],
    reserveTicks: 0,
    bombCharge: BOMB_CAPACITY,
    bomb: null,
    heart: null,
    heartProgress: 0,
    heartCooldown: 0,
    flash: 0,
    boss: null,
    stageCleared: false,
    sector: initialSector,
    sectorFrame: 0,
    transition: 0,
    waitingForNextLevel: false,
    spreadTimer: 0,
    refinery: createRefinery(),
    waveNumber: 0,
    formationNumber: 0,
    randomRemaining: 0,
    randomTimer: 0,
    waveLabel: "",
    waveRest: 30,
    waveBanner: 0,
    chainNotices: [],
    damageImmunity: 0,
    shotCooldown: 0,
  };

  clearLasers();
  clearUltraLasers();
  clearEnemies();
  clearEnemyShots();
  clearParticles();
  clearBlastRings();
  clearPowerUp();
  initStarfield();
  return sim;
}

export function canRetryLevel(sim: Sim) {
  return sim.state.gameOver && !sim.stageCleared && sim.attempts > 1;
}

/** A continue restores the campaign as it was at the level entrance. Failed
 * attempts can't be used to farm points or weapon tiers. */
export function retryLevel(sim: Sim) {
  if (!canRetryLevel(sim)) return sim;
  const fresh = createSim(sim.player.image, sim.sector, sim.player.eyeOffsets);
  fresh.entry = sim.entry;
  Object.assign(fresh.state, sim.entry);
  fresh.attempts = sim.attempts - 1;
  fresh.damageImmunity = 120;
  fresh.train.stationTick = sim.train.stationTick;
  return fresh;
}

// A single kill-event: bump combo, apply the combo multiplier to `basePoints`,
// ramp difficulty, and record telemetry. `killCount` is how many enemies this
// event destroyed (>1 for a bomb blast) — it feeds run telemetry only; combo
// and the multiplier advance once per event, matching the original behavior.
function recordKill(sim: Sim, basePoints: number, killCount: number) {
  const state = sim.state;
  state.combo++;
  state.comboTimer = COMBO_WINDOW;
  state.multiplier = Math.min(MAX_MULTIPLIER, Math.floor(state.combo / 2) + 1);
  state.score += basePoints * state.multiplier;
  state.difficulty = Math.floor(state.score / DIFFICULTY_INTERVAL);

  chargeBomb(sim, killCount);
  playSound("kill", state.multiplier);
  state.kills += killCount;
  if (state.combo > state.maxCombo) state.maxCombo = state.combo;
}

function chargeBomb(sim: Sim, amount: number) {
  if ((sim.sector === 9 && onPlane(sim)) || sim.bomb || sim.bombCharge >= BOMB_CAPACITY) return;
  sim.bombCharge = Math.min(BOMB_CAPACITY, sim.bombCharge + amount);
  if (sim.bombCharge === BOMB_CAPACITY) playSound("ready");
}

/** Advance the run by one tick. Sets `state.gameOver` when the attempt ends; the
 * caller decides whether to retry the level or submit the score. */
export function stepSim(sim: Sim, input: SimInput) {
  const { state, player } = sim;
  if (sim.waitingForNextLevel || state.paused || state.gameOver) return;
  const keys = input.keys;
  if (sim.damageImmunity > 0) sim.damageImmunity--;
  state.frame++;
  const activate = input.bombRequested;
  input.bombRequested = false;
  if (sim.flash > 0) sim.flash--;
  if (sim.transition > 0) {
    input.fireRequested = false;
    updateStarfield();
    updateParticles();
    updateBlastRings();
    updateShake();
    if (--sim.transition === 0) sim.waitingForNextLevel = true;
    return;
  }
  if (sim.spreadTimer > 0) sim.spreadTimer--;
  if (sim.reserveTicks > 0) sim.reserveTicks--;
  if (sim.gifts.length && !sim.stageCleared) updateGifts(sim);

  sim.sectorFrame++;
  if (sim.sector === 5 || sim.sector === 7) {
    const step = sim.sector === 5 ? stepSki : stepRiver;
    step(sim, input, !!activate, { damagePlayer, recordKill, chargeBomb });
    updateParticles();
    updateBlastRings();
    updateShake();
    return;
  }
  if (sim.sector === 4 || sim.sector === 6 || sim.sector === 9) {
    sim.chainNotices = sim.chainNotices.filter(n => --n.life > 0);
    const step = sim.sector === 9 ? stepAirport : sim.sector === 6 ? stepAspen : stepTrain;
    step(sim, input, !!activate, { stepWeapons, stepBomb, damagePlayer, recordKill, chargeBomb, offerHeart });
    updateParticles();
    updateBlastRings();
    updateShake();
    return;
  }

  // --- Update ---
  updateStarfield();

  const firing = keys.has(" ") || !!input.target;
  const target = sim.sector === 8 && input.target
    ? { x: input.target.x, y: input.target.y + sim.dunes.drift } : input.target;
  updatePlayer(player, keys, firing, target);

  // Alternate coordinated formations with independently arriving raiders.
  if (sim.waveBanner > 0) sim.waveBanner--;
  sim.chainNotices = sim.chainNotices.filter((n) => --n.life > 0);
  const arrival = sim.sector === 1 ? BOSS_ARRIVAL_TICK : sim.sector === 2 ? REFINERY_BOSS_TICK
    : sim.sector === 8 ? WYRM_TICK : KRAMPUS_TICK;
  const defensesDown = sim.sector === 2 && sim.sectorFrame > FINAL_BANK_TICK &&
    !getEnemies().length && !sim.refinery.units.some(activeTurret);
  if (!sim.boss && (sim.sectorFrame >= arrival || defensesDown)) {
    const spawn = sim.sector === 1 ? createBoss : sim.sector === 2 ? createRefineryBoss
      : sim.sector === 8 ? createWyrm : createKrampus;
    sim.boss = spawn(CANVAS_W, CANVAS_H);
    // The boss arrives on a timer, so there are usually enemies still alive.
    // Its arrival shockwave detonates them rather than deleting them silently,
    // and the player keeps the points they were already owed.
    const caught = getEnemies();
    const units = sim.denver.units;
    const facilities = sim.refinery.units;
    const kills = caught.length + units.length + facilities.length + sim.dunes.units.length;
    if (kills || sim.ornaments.length) {
      let points = 0;
      for (const u of sim.dunes.units) {
        spawnExplosion(u.x, u.y, "#f8bc70");
        points += dunePoints[u.kind];
      }
      for (const e of caught) {
        spawnExplosion(e.x, e.y, ENEMY_TYPES[e.type].color);
        points += ENEMY_TYPES[e.type].points;
      }
      for (const u of units) {
        spawnExplosion(u.x, u.y, "#ffcc71");
        points += u.maxHp * 50;
      }
      for (const u of facilities) {
        spawnExplosion(u.x, u.y, "#ffca79");
        points += facilityPoints[u.kind];
        // Laser kills are normally processed by stepRefinery on the next tick.
        if (u.kind === "carrier" && u.dead) dropSupply(sim.refinery, u);
      }
      for (const b of sim.ornaments) spawnExplosion(b.x, b.y, "#ffcc71");
      if (kills) recordKill(sim, points, kills);
      spawnBlastRing(sim.boss.x, sim.boss.y, CANVAS_W * 1.2);
      triggerShake(30);
      playSound("blast");
    }
    units.length = 0;
    facilities.length = 0;
    sim.dunes.units.length = 0;
    sim.ornaments.length = 0;
    clearEnemies();
    clearEnemyShots();
    sim.randomRemaining = 0;
    sim.waveBanner = 0;
    playSound("warning");
  }
  const boss = sim.boss;
  if (boss) {
    rememberPosition(boss);
    for (const part of boss.parts) rememberPosition(part);
    if (sim.sector === 3) {
      const volley = stepKrampus(boss, player, CANVAS_W, CANVAS_H);
      fireVolley(sim, volley);
      if (volley.reindeer) spawnReindeer(sim.denver, CANVAS_W, CANVAS_H);
      if (volley.chainHit && !sim.damageImmunity) damagePlayer(sim);
    } else {
      const step = sim.sector === 1 ? stepBoss : sim.sector === 8 ? stepWyrm : stepRefineryBoss;
      for (const shot of step(boss, player, CANVAS_W, CANVAS_H))
        spawnEnemyShot(shot.x, shot.y, shot.dx, shot.dy, sim.sector === 8 ? Math.max(7, CANVAS_W / 110) : undefined);
    }
    const rupture = sim.sector === 3 ? 90 : BOSS_DEATH_TICKS;
    if (boss.dead && boss.deathTicks % 15 === 0 && boss.deathTicks < rupture) {
      const finalBurst = boss.deathTicks === rupture - 15;
      if (finalBurst) {
        spawnBombExplosion(boss.x, boss.y);
        spawnBlastRing(boss.x, boss.y, 240 * boss.scale);
      } else {
        spawnBombExplosion(boss.x + (fxRandom() - 0.5) * 100, boss.y + (fxRandom() - 0.5) * 170);
      }
      playSound("blast");
      triggerShake(finalBurst ? 18 : 12);
    }
    if (sim.sector === 3 && boss.dead && boss.deathTicks === 145) playSound("victory");
    if (boss.dead && boss.deathTicks >= (sim.sector === 3 ? FINALE_TICKS : BOSS_DEATH_TICKS)) {
      if (sim.sector === 1) {
        sim.transition = TRANSITION_TICKS;
        playSound("eruption");
      } else sim.waitingForNextLevel = true;
      return;
    }
  }
  const pace = combatPace(state.frame, state.difficulty);
  // combatPace runs 1 -> 2.25; normalise it into the 0..1 aggression shooters read.
  setCombatAggression((pace - 1) / 1.25);
  if (sim.sector === 1 && !boss && sim.randomRemaining > 0 && --sim.randomTimer <= 0) {
    spawnRandomEnemy(state.difficulty, pace);
    sim.randomRemaining--;
    sim.randomTimer = Math.max(18, Math.round((30 + random() * 24) / pace));
  }
  if (
    sim.sector === 1 &&
    !boss &&
    sim.randomRemaining === 0 &&
    !getEnemies().some((e) => e.type !== "bomb")
  ) {
    if (--sim.waveRest <= 0) {
      sim.waveNumber++;
      if (encounterKind(sim.waveNumber) === "formation") {
        sim.formationNumber++;
        spawnWave(sim.formationNumber, pace);
        if (sim.formationNumber >= 2) spawnAttackTank(pace);
        sim.waveLabel = WAVE_NAMES[(sim.formationNumber - 1) % 3];
      } else {
        sim.randomRemaining = Math.min(12, 6 + Math.floor(sim.waveNumber / 3));
        sim.randomTimer = 1;
        sim.waveLabel = "ROAMING RAIDERS";
      }
      sim.waveRest = 45;
      sim.waveBanner = 100;
    }
  }
  if (sim.sector === 2 && !boss) {
    const refinery = sim.refinery;
    for (const u of refinery.units) rememberPosition(u);
    const result = stepRefinery(refinery, player, CANVAS_W, CANVAS_H);
    for (const shot of result.shots) spawnEnemyShot(shot.x, shot.y, shot.dx, shot.dy);
    for (const blast of result.blasts) {
      spawnBombExplosion(blast.x, blast.y);
      spawnBlastRing(blast.x, blast.y, 165);
      triggerShake(10);
      playSound("blast");
      const victims = getEnemies().filter(
        (e) => e.type !== "bomb" && Math.hypot(e.x - blast.x, e.y - blast.y) < 165,
      );
      for (const e of victims) {
        spawnExplosion(e.x, e.y, "#ffd08a");
        recordKill(sim, ENEMY_TYPES[e.type].points, 1);
        removeEnemy(getEnemies().indexOf(e));
      }
    }
    for (const u of result.destroyed) {
      recordKill(sim, facilityPoints[u.kind], 1);
      // Fuel already has its damaging blast above. Turrets throw molten
      // fragments, while carriers split around the collectible at the center.
      if (u.kind === "fuel") {
        spawnExplosion(u.x, u.y, "#ffca79");
        continue;
      }
      if (u.kind === "turret") {
        spawnBombExplosion(u.x, u.y);
        spawnBlastRing(u.x, u.y, 96);
      } else {
        for (const side of [-1, 1]) {
          spawnExplosion(u.x + side * 30, u.y - 8, "#63ffd6");
          spawnExplosion(u.x + side * 22, u.y + 12, "#76cfff");
        }
      }
      playSound("blast");
    }
    if (sim.sectorFrame < FINAL_BANK_TICK && sim.sectorFrame % 480 === 180) {
      spawnWave(1 + Math.floor(sim.sectorFrame / 480), 1.1);
    }
    if (sim.sectorFrame === 35 * 60 || sim.sectorFrame === 55 * 60) spawnAttackTank(1.1);
  }
  if (sim.sector === 2) {
    const refinery = sim.refinery;
    // Late carrier rewards remain available when the guardian arrives.
    if (boss && refinery.pickup) {
      refinery.pickup.x -= 1.8;
      if (--refinery.pickup.life <= 0 || refinery.pickup.x < -30) refinery.pickup = null;
    }
    if (collectRefineryPickup(refinery, player)) {
      sim.spreadTimer = SPREAD_TICKS;
      const injured = state.lives < MAX_HEARTS;
      state.lives = Math.min(MAX_HEARTS, state.lives + 1);
      playSound("pickup");
      sim.chainNotices.push({
        x: player.x,
        // Leave room for the rising label below the HUD on high passes.
        y: player.y < 190 ? player.y + player.height / 2 + 100 : player.y - player.height / 2 - 20,
        life: 100,
        text: injured ? "SPREAD ONLINE +1 HEART" : "SPREAD ONLINE",
      });
    }
  }
  updateEnemies(state.frame, player);
  if (sim.sector === 3 && !sim.stageCleared) {
    fireVolley(sim, stepDenver(sim.denver, player, CANVAS_W, CANVAS_H, sim.sectorFrame));
    advanceOrnaments(sim.ornaments, player, CANVAS_W, CANVAS_H);
  }
  const gate = sim.sector === 8 && !sim.stageCleared
    ? stepDunes(sim.dunes, sim.sectorFrame, player, boss, !!input.target) : undefined;
  if (gate === "clear") {
    const healed = sim.dunes.cleared === GATE_COUNT && state.lives < MAX_HEARTS;
    if (healed) state.lives++;
    state.score += 500;
    chargeBomb(sim, 1);
    playSound(healed ? "heart" : "pickup");
    sim.chainNotices.push({ x: player.x, y: player.y < 210 ? player.y + 86 : player.y - 60,
      life: 78, text: healed ? "+500  +1 HEART" : "GAP +500" });
  }
  updateEnemyShots();

  stepWeapons(sim, input, firing, !!activate);
  const enemies = getEnemies();
  resolveShots(sim, getLasers(), false);
  resolveShots(sim, getUltraLasers(), true);

  // Snapshot ready mines so secondary fuses cannot explode in the same update.
  const readyMines = enemies.filter(
    (e) => e.type === "bomb" && e.detonateTimer !== undefined && e.detonateTimer <= 0,
  );
  for (const e of readyMines) {
    if (!enemies.includes(e)) continue;
    const blast = resolveBlast(enemies, e, BOMB_BLAST_RADIUS);
    if (sim.sector === 8) {
      for (const u of [...sim.dunes.units]) {
        if (u.x < CANVAS_W + u.half && Math.hypot(u.x - e.x, u.y - e.y) < BOMB_BLAST_RADIUS)
          hitDuneUnit(sim, u, u.hp);
      }
    }
    for (const victim of blast.victims) {
      spawnExplosion(victim.x, victim.y, ENEMY_TYPES[victim.type].color);
      tryDropPowerUp(victim.x, victim.y, state.difficulty, victim.type, state.peakTier);
    }
    recordKill(
      sim,
      ENEMY_TYPES.bomb.points + blast.victims.length * BOMB_KILL_BONUS + blast.bonus,
      1 + blast.victims.length,
    );
    if (blast.bonus > 0) {
      sim.chainNotices.push({ x: e.x, y: e.y, life: 70, text: `CHAIN +${blast.bonus * state.multiplier}` });
      if (sim.chainNotices.length > 6) sim.chainNotices.shift();
    }
    playSound("blast");
    spawnBombExplosion(e.x, e.y);
    spawnBlastRing(e.x, e.y, BOMB_BLAST_RADIUS);
    triggerShake(25);
  }

  // Collisions: enemies vs player
  const pw = player.width * 0.4;
  const ph = player.height * 0.4;
  for (let ei = enemies.length - 1; ei >= 0; ei--) {
    const e = enemies[ei];
    // Bombs don't deal contact damage
    if (e.type === "bomb" || sim.damageImmunity > 0) continue;
    const halfSize = e.size * 0.4;
    if (
      player.x - pw < e.x + halfSize &&
      player.x + pw > e.x - halfSize &&
      player.y - ph < e.y + halfSize &&
      player.y + ph > e.y - halfSize
    ) {
      removeEnemy(ei);
      damagePlayer(sim);
      break;
    }
  }

  if (!state.gameOver && !sim.damageImmunity && !sim.stageCleared) {
    if (enemyShotHits(player)) damagePlayer(sim);
    else if (sim.sector === 3) denverContact(sim);
    else if (sim.sector === 8 && (gate === "hit" || duneContact(sim.dunes, player))) damagePlayer(sim);
  }

  updateParticles();
  updateBlastRings();
  updateShake();
}

function resolveShots(sim: Sim, shots: Laser[], plasma: boolean) {
  const enemies = getEnemies();
  for (let li = shots.length - 1; li >= 0; li--) {
    const l = shots[li];
    if (!l) break; // The final reactor hit clears both laser pools.
    if (sim.sector === 8) {
      const target = sim.dunes.units.find(u => shotHits(l, u, u.half, u.half));
      if (target) {
        hitDuneUnit(sim, target, 1);
        shots.splice(li, 1);
        continue;
      }
    }
    if ((sim.sector === 3 && hitDenverShot(sim, l)) || hitFacilityShot(sim, l) || hitBoss(sim, l)) {
      shots.splice(li, 1);
      continue;
    }
    for (let ei = enemies.length - 1; ei >= 0; ei--) {
      const e = enemies[ei];
      if (!shotHits(l, e, e.size * 0.5, e.size * 0.6)) continue;
      shots.splice(li, 1);
      if (plasma && e.type !== "bomb") spawnExplosion(l.x, l.y, "#67efff");
      hitEnemy(sim, ei, plasma);
      break;
    }
  }
}

const dunePoints = { devil: 750, weed: 100, scarab: 250 };

function hitDuneUnit(sim: Sim, u: DuneUnit, damage: number) {
  u.hp -= damage;
  u.hit = 4;
  if (u.hp > 0) {
    playSound("hit");
    return;
  }
  const d = sim.dunes;
  d.units.splice(d.units.indexOf(u), 1);
  recordKill(sim, dunePoints[u.kind], 1);
  offerHeart(sim, u);
  if (u.kind === "devil") {
    d.devils++;
    sim.spreadTimer = SPREAD_TICKS;
    sim.chainNotices.push({ x: u.x, y: u.y, life: 80, text: "SPREAD 10S" });
    spawnBombExplosion(u.x, u.y);
    spawnBlastRing(u.x, u.y, 115);
    playSound("blast");
  } else {
    if (u.kind === "weed") d.weeds++;
    else tryDropPowerUp(u.x, u.y, Math.max(3, sim.state.difficulty), "drone", sim.state.peakTier);
    spawnExplosion(u.x, u.y, u.kind === "weed" ? "#ffd283" : "#86ffdd");
  }
}

function fireVolley(sim: Sim, volley: ReturnType<typeof stepDenver>) {
  const speed = sim.boss ? Math.min(16, Math.max(9, CANVAS_W / 80)) : Math.min(9, Math.max(5, CANVAS_W / 150));
  for (const s of volley.shots) {
    if (s.wing) spawnWingShot(s.x, s.y, speed);
    else spawnEnemyShot(s.x, s.y, s.dx, s.dy, speed);
  }
  if (volley.bombs.length) playSound("incoming");
  for (const b of volley.bombs) launchOrnament(sim.ornaments, b);
}

function hitWinterTarget(sim: Sim, unit: DenverUnit, damage: number) {
  if (!hitDenverUnit(sim.denver, unit, damage)) return;
  if (unit.hp > 0) {
    playSound("hit");
    spawnExplosion(unit.x, unit.y, "#97eaff");
    return;
  }
  // Remove it before resolving its blast. Fuel can trigger another tank
  // or ornament, whose blast may cover this same patch of street.
  sim.denver.units.splice(sim.denver.units.indexOf(unit), 1);
  recordKill(sim, unit.maxHp * 50, 1);
  spawnExplosion(unit.x, unit.y, "#ffcc71");
  if (unit.reward) {
    dropGift(sim.gifts, unit.reward, unit.x, unit.y, CANVAS_W, CANVAS_H);
  } else {
    offerHeart(sim, unit);
    const type = unit.kind === "tank" ? "tank" : "drone";
    tryDropPowerUp(unit.x, unit.y, Math.max(3, sim.state.difficulty), type, sim.state.peakTier);
  }
  if (unit.kind === "fuel") {
    winterBlast(sim, unit.x, unit.y, 165);
    counterFire(sim, (b) => Math.hypot(b.x - unit.x, b.y - unit.y) < 165);
  } else if (unit.maxHp >= 8 || unit.kind === "generator") {
    spawnBombExplosion(unit.x, unit.y);
    spawnBlastRing(unit.x, unit.y, 98);
    playSound("blast");
  }
}

function winterBlast(sim: Sim, x: number, y: number, radius: number) {
  spawnBombExplosion(x, y);
  spawnBlastRing(x, y, radius);
  triggerShake(8);
  playSound("blast");
  clearShotsInRadius(x, y, radius);
  const boss = sim.boss;
  if (boss && bossVulnerable(boss)) {
    for (const part of boss.parts) {
      if (part.hp > 0 && Math.hypot(part.x - x, part.y - y) <= radius + part.half)
        strikeBoss(sim, boss, part, part, 7);
    }
  }
  for (const u of [...sim.denver.units]) {
    if (u.x <= CANVAS_W + u.half && Math.hypot(u.x - x, u.y - y) <= radius + u.half)
      hitWinterTarget(sim, u, 16);
  }
}

function counterFire(sim: Sim, reaches: (b: Ornament) => boolean) {
  const blasts = intercept(sim.ornaments, reaches);
  if (!blasts.length) return false;
  sim.interceptions += blasts.length;
  sim.bestVolley = Math.max(sim.bestVolley, blasts.length);
  recordKill(sim, blasts.length * 150, blasts.length);
  const { x, y } = blasts[0];
  sim.chainNotices.push({
    x, y, life: 64, text: blasts.length > 1 ? "CHAIN X" + blasts.length : "INTERCEPT",
  });
  for (const blast of blasts) {
    spawnHolidayBurst(blast.x, blast.y, blast === blasts[0] ? "intercept" : "chain");
    winterBlast(sim, blast.x, blast.y, blast.radius);
  }
  return true;
}

function hitDenverShot(sim: Sim, shot: Laser) {
  if (sim.ornaments.length && counterFire(sim, (b) => {
    const half = b.small ? 11 : 18;
    return shotHits(shot, b, half, half);
  })) return true;
  for (const u of sim.denver.units) {
    if (!shotHits(shot, u, u.half, u.half)) continue;
    hitWinterTarget(sim, u, 1);
    return true;
  }
  return false;
}

function denverContact(sim: Sim) {
  const p = sim.player;
  const touches = (u: { x: number; y: number }, r: number) =>
    shotHits(u, p, p.width * PLAYER_HURT_FRACTION + r, p.height * PLAYER_HURT_FRACTION + r);
  const index = sim.ornaments.findIndex((b) => touches(b, b.small ? 7 : 12));
  if (index >= 0) {
    sim.ornaments.splice(index, 1);
    damagePlayer(sim);
  } else if (sim.denver.units.some((u) => !u.disabled && !u.reward && touches(u, u.half * 0.8))) {
    damagePlayer(sim);
  }
}

function hitEnemy(sim: Sim, index: number, plasma: boolean, blast?: Detonator) {
  const e = getEnemies()[index];
  if (e.type === "bomb") {
    if (e.detonateTimer === undefined) detonateBomb(index);
    return;
  }
  e.flashFrames = 4;
  e.hp = blast ? 0 : e.hp - 1;
  if (e.hp > 0) {
    playSound("hit");
    return;
  }
  const def = ENEMY_TYPES[e.type];
  offerHeart(sim, e);
  spawnExplosion(e.x, e.y, plasma ? "#67efff" : def.color);
  recordKill(sim, def.points, 1);
  const points = def.points * sim.state.multiplier;
  if (blast) blast.points += points;
  else sim.chainNotices.push({ x: e.x, y: e.y, life: 40, text: "+" + points });
  if (sim.chainNotices.length > 8) sim.chainNotices.shift();
  tryDropPowerUp(e.x, e.y, sim.state.difficulty, e.type, sim.state.peakTier);
  removeEnemy(index);
}

// An independent drop slot keeps a health pickup from replacing a hidden core.
function offerHeart(sim: Sim, source: { x: number; y: number }, gun = false) {
  if (sim.heart || sim.state.lives >= MAX_HEARTS) return;
  if (!gun && (sim.heartCooldown > 0 || ++sim.heartProgress < 5)) return;
  sim.heartProgress = 0;
  sim.heartCooldown = 600;
  sim.heart = {
    x: Math.max(70, Math.min(CANVAS_W - 28, source.x)),
    y: Math.max(105, Math.min(CANVAS_H - 65, source.y)),
    life: 480,
  };
}

function updateHeart(sim: Sim) {
  if (sim.heartCooldown > 0) sim.heartCooldown--;
  const { heart, player, state } = sim;
  if (state.lives === MAX_HEARTS) {
    sim.heart = null;
    sim.heartProgress = 0;
    return;
  }
  if (!heart) return;
  rememberPosition(heart);
  heart.x = Math.max(48, heart.x - Math.max(1.1, CANVAS_W / 470));
  heart.y += Math.sin(heart.life * 0.08) * 0.48;
  if (Math.hypot(heart.x - player.x, heart.y - player.y) <= player.width * 0.42 + 20 ||
      planeTouchesPickup(sim, heart, 20)) {
    state.lives++;
    sim.heart = null;
    playSound("heart");
    sim.chainNotices.push({ x: player.x, y: player.y, life: 72, text: "+1 HEART" });
  } else if (--heart.life <= 0) sim.heart = null;
}

function updateGifts(sim: Sim) {
  const { player, state } = sim;
  for (const kind of collectGifts(sim.gifts, player, CANVAS_W)) {
    let text: string;
    switch (kind) {
      case "gold":
        if (sim.bombCharge === BOMB_CAPACITY) {
          sim.reserveTicks = RESERVE_TICKS;
          text = "EXTRA BOMB 15S";
        } else {
          sim.bombCharge = BOMB_CAPACITY;
          text = "BOMB READY";
        }
        break;
      case "spread":
        sim.spreadTimer = SPREAD_TICKS;
        text = "SPREAD 10S";
        break;
      case "heart":
        text = state.lives < MAX_HEARTS ? "+1 HEART" : "ALREADY FULL";
        state.lives = Math.min(MAX_HEARTS, state.lives + 1);
        break;
      case "points":
        state.score += 500;
        text = "+500";
        break;
    }
    playSound(kind === "heart" ? "heart" : "pickup");
    sim.chainNotices.push({ x: player.x, y: player.y - 60, life: 90, text });
  }
}

// Flight bombs stay in their lane. Rail bombs arc ahead of the locomotive.
// Damage and the visible front use exactly the same expanding circle.
function stepBomb(sim: Sim, activate: boolean) {
  const { player, boss } = sim;
  const onRails = sim.sector === 4 && !sim.train.detached;
  if (activate && bombReady(sim)) {
    if (sim.bomb) sim.bomb.fuse = 1;
    else {
      if (sim.reserveTicks > 0) sim.reserveTicks = 0;
      else sim.bombCharge = 0;
      sim.bomb = {
        x: player.x + 24,
        y: player.y,
        speed: (onRails ? 260 * trainScale(sim.train) : CANVAS_W * 0.42) / FUSE_TICKS,
        fuse: FUSE_TICKS,
        age: 0,
        radius: 0,
        maxRadius: Math.min(CANVAS_W * 0.46, CANVAS_H * 0.72),
        hit: new Set(),
        points: 0,
      };
      playSound("launch");
      return;
    }
  }
  const bomb = sim.bomb;
  if (!bomb) return;
  if (bomb.fuse > 0) {
    rememberPosition(bomb);
    const limit = CANVAS_W - 32;
    if (bomb.fuse > 1) {
      bomb.x = Math.min(limit, bomb.x + bomb.speed);
      if (onRails) lobBomb(sim.train, bomb, FUSE_TICKS);
    }
    if (--bomb.fuse > 0 && bomb.x < limit) return;
    bomb.fuse = 0;
    spawnBombExplosion(bomb.x, bomb.y);
    if (sim.sector === 3) spawnHolidayBurst(bomb.x, bomb.y, "smart");
    triggerShake(13);
    playSound("bomb");
  }
  bomb.age++;
  if (bomb.age > BLAST_TICKS) {
    if (bomb.age >= BLAST_TICKS + FADE_TICKS) sim.bomb = null;
    return;
  }
  bomb.radius = bomb.maxRadius * (1 - (1 - bomb.age / BLAST_TICKS) ** 2);
  clearShotsInRadius(bomb.x, bomb.y, bomb.radius);
  const reaches = (target: { x: number; y: number }, half: number) => {
    if (
      bomb.hit.has(target) ||
      target.x > CANVAS_W + half ||
      Math.hypot(target.x - bomb.x, target.y - bomb.y) > bomb.radius + half
    )
      return false;
    bomb.hit.add(target);
    return true;
  };
  const enemies = getEnemies();
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (e.flight && e.flight.age < 0) continue;
    if (reaches(e, e.size / 2)) hitEnemy(sim, i, false, bomb);
  }
  for (const unit of sim.refinery.units) {
    if (reaches(unit, unit.kind === "fuel" ? 20 : 28)) hitFacility(unit, 12);
  }
  if (sim.sector === 3) {
    counterFire(sim, (b) => reaches(b, b.small ? 11 : 18));
    for (const unit of [...sim.denver.units]) {
      if (reaches(unit, unit.half)) hitWinterTarget(sim, unit, 12);
    }
  }
  if (sim.sector === 8) {
    for (const unit of [...sim.dunes.units]) {
      if (reaches(unit, unit.half)) hitDuneUnit(sim, unit, 12);
    }
  }
  if (bomb.age === BLAST_TICKS && bomb.points > 0) {
    sim.chainNotices.push({ x: bomb.x, y: bomb.y, life: 55, text: "+" + bomb.points });
  }
  if (boss && bossVulnerable(boss)) {
    for (const part of boss.parts) {
      if (part.hp > 0 && reaches(part, part.half)) strikeBoss(sim, boss, part, part, 12);
    }
  }
}

export function startNextLevel(sim: Sim) {
  if (!sim.waitingForNextLevel || sim.sector === 9) return;
  sim.waitingForNextLevel = false;
  const { state, player } = sim;
  sim.entry = sectorEntry(state);
  const next = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 7, 7: 8, 8: 9 } as const;
  sim.sector = next[sim.sector];
  if (sim.sector === 9) {
    sim.dunes = createDunes();
    sim.airport = createAirport();
  }
  if (sim.sector === 8) sim.river = createRiver();
  if (sim.sector === 7) {
    sim.aspen = createAspen();
    sim.river = createRiver();
  }
  if (sim.sector === 6) {
    sim.ski = createSki();
    sim.aspen = createAspen();
  }
  if (sim.sector === 5) {
    sim.train = createTrain();
    sim.ski = createSki();
  }
  if (sim.sector >= 3) sim.bombCharge = BOMB_CAPACITY;
  if (sim.sector === 4) {
    sim.train = createTrain();
    sim.train.stationTick = sim.sectorFrame;
    sim.denver = createDenver();
    sim.ornaments = [];
    sim.gifts = [];
    sim.reserveTicks = 0;
  }
  sim.sectorFrame = 0;
  sim.boss = null;
  sim.stageCleared = false;
  sim.refinery = createRefinery();
  sim.spreadTimer = 0;
  clearEnemies();
  clearEnemyShots();
  clearLasers();
  clearUltraLasers();
  clearPowerUp();
  clearParticles();
  clearBlastRings();
  state.lives = Math.min(MAX_HEARTS, state.lives + 2);
  state.combo = 0;
  state.multiplier = 1;
  state.comboTimer = 0;
  sim.bomb = null;
  sim.heart = null;
  sim.heartCooldown = 0;
  sim.heartProgress = 0;
  sim.chainNotices = [];
  sim.damageImmunity = 120;
  sim.shotCooldown = 0;
  sim.waveBanner = 0;
  state.powerTier = null;
  state.powerTimer = 0;
  // The locomotive scales the portrait down to fit the cab. Restore the
  // normal firing offsets and collision box on the way out of the station.
  player.width = player.height = PLAYER_SIZE;
  player.firing = false;
  player.glowIntensity = 0;
  player.x = CANVAS_W * 0.15;
  player.y = CANVAS_H / 2;
  rememberPosition(player);
}

function hitFacilityShot(sim: Sim, shot: { x: number; y: number }) {
  if (sim.sector !== 2 || sim.boss) return false;
  for (const u of sim.refinery.units) {
    if (u.dead || u.fuse > 0) continue;
    if (
      !shotHits(
        shot,
        u,
        u.kind === "fuel" ? 18 : u.kind === "carrier" ? 44 : 28,
        u.kind === "carrier" ? 28 : u.kind === "fuel" ? 24 : 28,
      )
    )
      continue;
    hitFacility(u);
    spawnExplosion(shot.x, shot.y, "#b4ffdb");
    playSound("hit");
    return true;
  }
  return false;
}

function bossVulnerable(boss: Boss) {
  const entry = boss.variant === "wyrm" ? WYRM_ENTRY
    : boss.variant === "krampus" ? KRAMPUS_ENTRY_TICKS
    : boss.variant === "refinery" ? REFINERY_ENTRY_TICKS : 120;
  return !boss.dead && boss.tick >= entry;
}

function hitBoss(sim: Sim, shot: { x: number; y: number }) {
  const boss = sim.boss;
  if (!boss || !bossVulnerable(boss)) return false;
  for (const part of boss.parts) {
    if (part.hp <= 0 || !shotHits(shot, part, part.half, part.half)) continue;
    strikeBoss(sim, boss, part, shot);
    return true;
  }
  return false;
}

function strikeBoss(
  sim: Sim,
  boss: Boss,
  part: Boss["parts"][number],
  shot: { x: number; y: number },
  damage = 1,
) {
  const result = damageBossPart(boss, part, damage);
  if (result !== "shield") chargeBomb(sim, 1 / 8);
  playSound("hit");
  if (result === "destroyed") {
    if (part.kind === "gun") offerHeart(sim, part, true);
    spawnBombExplosion(part.x, part.y);
    triggerShake(18);
    playSound("blast");
    recordKill(sim, part.kind === "core" ? 5000 : 1000, 1);
    if (boss.dead) {
      sim.stageCleared = true;
      sim.heart = null;
      sim.bomb = null;
      clearEnemyShots();
      clearEnemies();
      if (sim.sector === 8) {
        sim.dunes.gust = sim.dunes.warning = sim.dunes.drift = sim.dunes.storm = 0;
        sim.dunes.units.length = 0;
      }
      if (sim.sector === 3) {
        sim.ornaments.length = sim.denver.units.length = sim.gifts.length = 0;
        sim.reserveTicks = sim.spreadTimer = 0;
        clearPowerUp();
        clearLasers();
        clearUltraLasers();
        playSound("eruption");
      } else playSound("victory");
    }
  } else if (result !== "shield") spawnExplosion(shot.x, shot.y, "#9effff");
}

function damagePlayer(sim: Sim) {
  const { state, player } = sim;
  if (sim.stageCleared) return;
  playSound("damage");
  state.lives--;
  sim.damageImmunity = 45;
  state.combo = 0;
  state.multiplier = 1;
  state.comboTimer = 0;
  triggerShake(15);
  spawnExplosion(player.x, player.y, "#ff7038");
  if (state.lives <= 0) state.gameOver = true;
}

// Both open skies and Moffat Tunnel use the same flight weapons.
function stepWeapons(sim: Sim, input: SimInput, firing: boolean, activate: boolean) {
  const { state, player } = sim;
  // Power-up. Cores are dropped by dying enemies; this only carries the one on
  // the field and checks whether the player reached it.
  updatePowerUp(state.frame);
  const collected = checkPowerUpCollision(player, (item, radius) => planeTouchesPickup(sim, item, radius));
  if (collected) {
    const next = applyPickup(state.powerTier, state.powerTimer, collected);
    state.powerTier = next.tier;
    state.powerTimer = next.timer;
    // High-water mark for the run: the next core offers the rung above this,
    // whether or not this power is still running when that core drops.
    if (tierRank(collected) > tierRank(state.peakTier)) state.peakTier = collected;
    playSound("pickup");
    sim.chainNotices.push({
      x: player.x,
      y: player.y,
      life: 90,
      text: `${POWER_TIERS[next.tier].label} ONLINE`,
    });
  }
  if (state.powerTimer > 0) {
    state.powerTimer--;
    player.firing = true;
    if (state.powerTimer === 0) state.powerTier = null;
  }

  if (!sim.stageCleared) {
    updateHeart(sim);
    stepBomb(sim, !!activate);
  }

  // Immediate first shot, then a steady stream while held.
  if (sim.shotCooldown > 0) sim.shotCooldown--;
  if (!sim.stageCleared && (firing || input.fireRequested) && sim.shotCooldown === 0) {
    const [leftEye, rightEye] = getEyePositions(player);
    // Only plasma swaps the projectile; overdrive fires a hotter normal beam.
    const plasma = state.powerTier === "plasma";
    const hot = state.powerTier === "overdrive";
    const spawn = plasma
      ? (x: number, y: number, vy = 0) => spawnUltraLaser(x, y, vy)
      : (x: number, y: number, vy = 0) => spawnLaser(x, y, vy, hot);
    sim.flash = 3;
    playSound(state.powerTier ?? "laser");
    // Keep the original pilot's two firing lanes. Custom targets set both axes.
    const separation = player.eyeOffsets ? 0 : 5;
    spawn(leftEye.x, leftEye.y - separation);
    spawn(rightEye.x, rightEye.y + separation);
    if (sim.spreadTimer > 0) {
      spawn(leftEye.x, leftEye.y, -5);
      spawn(rightEye.x, rightEye.y, 5);
    }
    sim.shotCooldown = state.powerTier ? POWER_TIERS[state.powerTier].fireRate : FIRE_RATE;
  }
  input.fireRequested = false;
  updateLasers();
  updateUltraLasers();

  // Combo timer
  if (state.comboTimer > 0) {
    state.comboTimer--;
    if (state.comboTimer <= 0) {
      state.combo = 0;
      state.multiplier = 1;
    }
  }
}
