import { PHANTOM_CYCLE, railDistance, bossPart, duckUnder, jumpCue } from "./train";
import { dropSight, onPlane } from "./airport";
import { hoof, horseEye } from "./blucifer";
import { onTrail } from "./ski-route";
import { particleCount } from "./effects";
import { summarize, type Summary } from "./frame-stats";
import { getEnemies, spawnMine, spawnRandomEnemy, spawnWave } from "./enemies";
import { enemyShotCount } from "./enemy-shots";
import { getLasers, getUltraLasers } from "./laser";
import { seedRandom, unseedRandom } from "./rng";
import { bombReady, createSim, stepSim, type Sim, type SimInput } from "./sim";
import { CANVAS_H, CANVAS_W, setCanvasSize } from "./types";

// Seeded scenes for measuring and testing the simulation without a browser.
// A scene is a seed, a scripted pilot, and (for the stress scenes) a spawner
// that holds the entity count far above anything a real run reaches. Same
// seed, same scene: same run, tick for tick.
//
// runScene times the simulation only. Drawing is the other half of a frame and
// can only be measured in a browser: open the game with ?bench=swarm to fly the
// same scene on screen with frame timings (see game.ts).

export type SceneName =
  /** Sector 01 exactly as shipped, flown by the pilot. */
  | "sector1"
  /** Sector 02 from its opening flyover through the reactor. */
  | "sector2"
  | "sector3"
  | "sector4"
  | "sector5"
  | "sector6"
  | "sector8"
  | "sector9"
  /** Sector 01 plus a constant flood of raiders, formations and mines, with
   * plasma and spread forced on: the most entities the rules can produce. */
  | "swarm";

export interface SceneOptions {
  scene: SceneName;
  seed: number;
  ticks: number;
  width?: number;
  height?: number;
  /** Top shields up every tick so the run always lasts `ticks`. */
  immortal?: boolean;
  /** Called after every tick; tests use it to watch the run unfold. */
  onTick?: (sim: Sim, tick: number) => void;
}

export interface SceneResult {
  ticksRun: number;
  score: number;
  kills: number;
  lives: number;
  gameOver: boolean;
  /** Hash of the gameplay state sampled every tick. Two runs with the same
   * digest played out identically; cosmetics are deliberately left out. */
  digest: string;
  peak: { enemies: number; lasers: number; enemyShots: number; particles: number };
  /** Wall-clock cost of a simulation tick, in milliseconds. */
  tickMs: Summary;
}

const sectors: Record<SceneName, Sim["sector"]> = {
  sector1: 1, sector2: 2, sector3: 3, sector4: 4, sector5: 5, sector6: 6, sector8: 8, sector9: 9, swarm: 1,
};

export function isSceneName(value: unknown): value is SceneName {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(sectors, value);
}

export function sceneSector(scene: SceneName) {
  return sectors[scene];
}

const HEADLESS_IMAGE = {} as HTMLImageElement;

/** Fly at whatever is nearest ahead and never stop firing. Not a good pilot,
 * a repeatable one: it reads only simulation state, so it replays exactly. */
function pilot(sim: Sim, input: SimInput) {
  const { player } = sim;
  let target: { x: number; y: number } | null = sim.boss;
  let best = Infinity;
  for (const e of getEnemies()) {
    if (e.x < player.x) continue;
    const distance = e.x - player.x + Math.abs(e.y - player.y) * 2;
    if (distance < best) { best = distance; target = e; }
  }
  if (sim.sector === 3) {
    target = sim.boss?.parts.find((p) => p.kind === "gun" && p.hp > 0) ?? sim.boss;
    for (const u of [...sim.ornaments, ...sim.denver.units, ...sim.gifts]) {
      if (u.x < player.x || ("disabled" in u && u.disabled)) continue;
      const distance = u.x - player.x + Math.abs(u.y - player.y);
      if (distance < best) { best = distance; target = u; }
    }
    if (sim.state.frame % 275 === 135) input.bombRequested = true;
  }
  if (sim.sector === 6) {
    const { twins, units, crystals } = sim.aspen;
    if (twins) {
      target = twins.bodies.find(u => u.hp) ?? null;
      const beat = Math.max(0, twins.age - 42) % 81;
      // Leave the marked line after the volley is aimed, then return to fire.
      if (target && twins.phase === 2 && beat >= 17 && beat < 37)
        target = { x: target.x, y: target.y < CANVAS_H / 2 ? CANVAS_H : 90 };
    } else {
      for (const u of [...crystals, ...units]) {
        if (u.x < player.x) continue;
        const distance = u.x - player.x + Math.abs(u.y - player.y);
        if (distance < best) { best = distance; target = u; }
      }
    }
    if (sim.heart && sim.heart.x > player.x - 20 && sim.heart.x < player.x + 160) target = sim.heart;
    if (target && bombReady(sim) && !sim.bomb && (twins ? twins.age > 95 : units.length >= 5))
      input.bombRequested = true;
  }
  input.keys.clear();
  input.keys.add(" ");
  if (!target) return;
  const dy = target.y - player.y;
  if (dy > 12) input.keys.add("s");
  else if (dy < -12) input.keys.add("w");
}

/** Hold the field at stress density. Spawns go through the game's own spawn
 * functions, so every entity obeys the real rules. */
function flood(sim: Sim, tick: number) {
  sim.state.powerTier = "plasma";
  sim.state.powerTimer = 2;
  sim.spreadTimer = 2;
  if (sim.boss) return;
  if (tick % 2 === 0) spawnRandomEnemy(6, 1.5);
  if (tick % 90 === 0) spawnWave(6 + Math.floor(tick / 90), 1.5);
  if (tick % 150 === 75) spawnMine(3);
}

// Ski the course using the same keys as a player. Target stars, ramps and
// the right-hand chute at each fork. Keep firing downhill through the Yeti encounter.
function skiPilot(sim: Sim, input: SimInput) {
  const s = sim.ski;
  const keys = input.keys;
  keys.clear();
  keys.add(" ");
  const gate = s.gates.find(g => g.kind === "fork" ||
    ((g.kind === "star" || g.kind === "ramp") && onTrail(s, g)));
  let goal = 0;
  if (s.stage === 4) goal = s.bossX;
  else if (gate) {
    if (gate.at - s.distance > 135) keys.add("s");
    else if (gate.kind === "fork") keys.add("w");
    goal = gate.kind === "fork" ? 0.55 : gate.x;
  }
  // Lean into a spin on takeoff, then allow for momentum when lining up
  // the next landing. Keep the final airborne volley centered.
  if (s.air && s.bossHp && !s.spin) keys.add(s.x < 0 ? "d" : "a");
  else {
    const error = goal - (s.x + s.vx * (s.air ? 8 : 1.8));
    if (Math.abs(error) > 0.018) keys.add(error > 0 ? "d" : "a");
  }
  input.bombRequested = bombReady(sim) &&
    (s.stage === 4 || s.units.some(u => u.z > 0 && u.z < 48 && Math.abs(u.x - s.x) < 0.3));
}

function dunesPilot(sim: Sim, input: SimInput) {
  const { boss, dunes, player, heart } = sim;
  const ahead = [...dunes.units, ...getEnemies()].filter(u =>
    u.x > player.x + 30 && u.x < CANVAS_W + 30 && u.y > 98 && !("detonateTimer" in u));
  const priority = (u: (typeof ahead)[number]) => u.x + Math.abs(u.y - player.y) * 1.3 -
    ("type" in u && u.type === "tank" ? CANVAS_W * 0.4 : 0);
  ahead.sort((a, b) => priority(a) - priority(b));
  const part = boss?.parts.find(p => p.kind === "gun" && p.hp) ?? boss?.parts[0];
  const gate = dunes.gate && !dunes.gate.passed ? dunes.gate : null;
  const heal = heart && heart.x > player.x - 5 && heart.x < player.x + 140 ? heart : null;
  const goal = gate ?? heal ?? part ?? ahead[0];
  const dy = (goal?.y ?? CANVAS_H / 2) - player.y;
  input.keys.clear();
  input.keys.add(" ");
  if (Math.abs(dy) > 6) input.keys.add(dy < 0 ? "w" : "s");
  input.bombRequested = bombReady(sim) && !sim.bomb &&
    (boss ? boss.tick > 100 : ahead.length >= 6 || ahead.some(u => "type" in u && u.attack?.phase === "attack"));
}

// In the air, drop onto the lit hoof. Strafe out of the aimed beam, then
// follow the eye during each stun. After ejection, duck beneath the fork.
function airportPilot(sim: Sim, input: SimInput) {
  const { airport, player, heart } = sim;
  const sight = dropSight(airport, player);
  input.keys.clear();
  input.keys.add(" ");
  const boss = airport.boss;
  if (boss) {
    const eye = horseEye(boss.pose);
    const phase = boss.pose.phase;
    const dodge = boss.beams.some(b => b.warning < 16);
    let x = hoof(boss).x - 55, y = 133;
    if (phase === 1) {
      if (dodge && boss.beams.some(b => b.angle !== Math.PI)) x += 110;
    } else if (phase === 2) {
      if (boss.pose.run > 0) x = CANVAS_W * 0.58;
      else if (boss.stun) y = eye.y;
    } else {
      x = eye.x - 150;
      y = eye.y + (dodge ? 145 : 0);
    }
    if (Math.abs(x - player.x) > 6) input.keys.add(x < player.x ? "a" : "d");
    if (Math.abs(y - player.y) > 6) input.keys.add(y < player.y ? "w" : "s");
    input.bombRequested = bombReady(sim) && (phase === 3 ? !sim.bomb : sight.locked);
    return;
  }
  const ahead = [...airport.raiders, ...airport.bags].filter(u => u.x > player.x + 22 && u.x < CANVAS_W);
  const priority = (u: (typeof ahead)[number]) => u.x + Math.abs(u.y - player.y) * 1.5 -
    ("charge" in u && u.charge ? CANVAS_W * 0.22 : 0);
  ahead.sort((a, b) => priority(a) - priority(b));
  const heal = heart && heart.x > player.x - 32 && heart.x < player.x + 160 ? heart : null;
  const dy = ((heal ?? ahead[0])?.y ?? CANVAS_H * 0.4) - player.y;
  if (Math.abs(dy) > 6) input.keys.add(dy < 0 ? "w" : "s");
  // Burst through a packed terminal wave. Once aboard, wait until the
  // following cart can share the blast before dropping.
  input.bombRequested = bombReady(sim) && (onPlane(sim)
    ? sight.locked && airport.carts.some(cart => Math.abs(cart.x + 50 - sight.x) < 24)
    : !sim.bomb && ahead.length >= 5);
}

/** Everything a scene does to a run before a tick: keep it alive, crowd the
 * field, fly the ship. `tick` counts from 0 at the start of the scene. */
export function driveScene(scene: SceneName, sim: Sim, input: SimInput, tick: number, immortal = true) {
  if (immortal) sim.state.lives = 8;
  if (scene === "sector9") return airportPilot(sim, input);
  if (scene === "sector8") return dunesPilot(sim, input);
  if (scene === "sector5") return skiPilot(sim, input);
  if (scene === "sector4") {
    const t = sim.train;
    input.keys.clear();
    if (t.detached) {
      input.keys.add(" ");
      const goal = t.targets.find(bossPart) ?? t.targets.find((u) => u.x > sim.player.x);
      // Break off the firing line after the Phantom locks a volley.
      const volley = t.phaseAge % PHANTOM_CYCLE;
      if (t.phaseAge >= 105 && (volley >= 105 || volley < 15)) input.keys.add("s");
      else if (goal && Math.abs(goal.y - sim.player.y) > 5) input.keys.add(goal.y < sim.player.y ? "w" : "s");
      if (t.phaseAge % 360 === 140) input.bombRequested = true;
    } else {
      input.keys.add("d");
      const next = t.hazards.find(h => !h.cleared);
      if (next) {
        const d = railDistance(t, next);
        if (duckUnder(next.kind)) input.keys.add("s");
        if (next.kind === "sentry" && d < 390) input.keys.add(" ");
        if (next.kind === "barricade" && d < 350 && !sim.bomb && bombReady(sim)) input.bombRequested = true;
        if (next.kind === "leap" && d <= jumpCue(t.speed)) {
          input.jumpRequested = !t.jump && d > 0;
          input.keys.add("arrowup");
        }
      }
    }
    return;
  }
  if (scene === "swarm") flood(sim, tick);
  pilot(sim, input);
}

function fnv1a(hash: number, value: number): number {
  // Quantise so the digest tracks position to a thousandth of a pixel.
  let v = Math.round(value * 1000) | 0;
  for (let i = 0; i < 4; i++) {
    hash ^= v & 0xff;
    hash = Math.imul(hash, 0x01000193);
    v >>>= 8;
  }
  return hash >>> 0;
}

function sample(hash: number, sim: Sim): number {
  const { state, player } = sim;
  hash = fnv1a(hash, state.score);
  hash = fnv1a(hash, state.lives);
  hash = fnv1a(hash, state.combo);
  hash = fnv1a(hash, player.x);
  hash = fnv1a(hash, player.y);
  const enemies = getEnemies();
  hash = fnv1a(hash, enemies.length);
  for (const e of enemies) {
    hash = fnv1a(hash, e.x);
    hash = fnv1a(hash, e.y);
    hash = fnv1a(hash, e.hp);
  }
  if (sim.sector === 3) {
    for (const e of [...sim.denver.units, ...sim.ornaments, ...sim.gifts, ...(sim.boss?.parts ?? [])]) {
      hash = fnv1a(hash, e.x);
      hash = fnv1a(hash, e.y);
      hash = fnv1a(hash, "hp" in e ? e.hp : "age" in e ? e.age : e.life);
    }
    hash = fnv1a(hash, sim.interceptions);
    hash = fnv1a(hash, sim.reserveTicks);
  }
  if (sim.sector === 4) {
    const t = sim.train;
    for (const n of [t.phase, t.distance, t.finish, t.height, t.route, t.steam, t.bonus, ...t.cars.map(c => c.hp)])
      hash = fnv1a(hash, n);
    for (const u of t.targets) {
      hash = fnv1a(hash, u.x);
      hash = fnv1a(hash, u.y);
      hash = fnv1a(hash, u.hp);
    }
  }
  if (sim.sector === 5) {
    const s = sim.ski;
    for (const n of [s.distance, s.x, s.vx, s.speed, s.air, s.tricks, s.stars, +s.hard, s.bossHp, s.bossX,
      s.bossFrame, s.finish, s.bomb, sim.bombCharge]) hash = fnv1a(hash, n);
    for (const u of s.units) {
      hash = fnv1a(hash, u.x);
      hash = fnv1a(hash, u.z);
      hash = fnv1a(hash, u.hp);
    }
    for (const shot of s.shots) {
      hash = fnv1a(hash, shot.x);
      hash = fnv1a(hash, shot.z);
    }
  }
  if (sim.sector === 6) {
    const { units, crystals, shattered, finish, twins } = sim.aspen;
    for (const n of [shattered, finish, twins?.phase ?? 0, sim.bombCharge]) hash = fnv1a(hash, n);
    for (const u of [...units, ...crystals, ...(twins?.bodies ?? [])]) {
      hash = fnv1a(hash, u.x);
      hash = fnv1a(hash, u.y);
      hash = fnv1a(hash, "hp" in u ? u.hp : u.fuse);
    }
  }
  if (sim.sector === 8) {
    hash = fnv1a(hash, sim.dunes.gust);
    hash = fnv1a(hash, sim.dunes.cleared);
    if (sim.dunes.gate) {
      hash = fnv1a(hash, sim.dunes.gate.x);
      hash = fnv1a(hash, sim.dunes.gate.y);
    }
    for (const u of [...sim.dunes.units, ...(sim.boss?.parts ?? [])]) {
      hash = fnv1a(hash, u.x);
      hash = fnv1a(hash, u.y);
      hash = fnv1a(hash, u.hp);
    }
  }
  if (sim.sector === 9) {
    const a = sim.airport;
    const b = a.boss;
    for (const n of [a.destroyed, a.bestBlast, a.reload, a.finish, sim.bombCharge]) hash = fnv1a(hash, n);
    if (b) {
      for (const n of [b.pose.phase, b.pose.armor, b.age, b.hp, b.stun, b.pose.x, b.pose.run]) hash = fnv1a(hash, n);
      for (const beam of b.beams) {
        hash = fnv1a(hash, beam.angle);
        hash = fnv1a(hash, beam.warning);
        hash = fnv1a(hash, beam.life);
      }
      for (const wave of b.waves) {
        hash = fnv1a(hash, wave.x);
        hash = fnv1a(hash, wave.y);
      }
    }
    for (const u of [...a.carts, ...a.raiders, ...a.drops, ...a.bags]) {
      hash = fnv1a(hash, u.x);
      hash = fnv1a(hash, u.y);
      hash = fnv1a(hash, "hp" in u ? u.hp : "age" in u ? u.age : u.vy);
    }
  }
  hash = fnv1a(hash, getLasers().length + getUltraLasers().length);
  hash = fnv1a(hash, enemyShotCount());
  return hash;
}

const skiProjectiles = new Set(["snowball", "dynamite", "wall", "bolt"]);

// Both the live benchmark strip and the headless report count the same
// formations, including enemies outside the classic flight pool.
export function sceneEnemyCount(sim: Sim) {
  let skiers = 0;
  for (const unit of sim.ski.units) if (!skiProjectiles.has(unit.kind)) skiers++;
  return getEnemies().length + sim.denver.units.length + sim.ornaments.length +
    sim.train.targets.length + skiers + sim.aspen.units.length + sim.dunes.units.length +
    sim.airport.carts.length + sim.airport.raiders.length + Number(!!sim.airport.boss?.hp) +
    (sim.aspen.twins?.bodies.filter(u => u.hp).length ?? 0) + Number(!!sim.boss && !sim.boss.dead);
}

export function runScene(options: SceneOptions): SceneResult {
  const { scene, seed, ticks, width = 1280, height = 720, immortal = scene === "swarm" } = options;
  setCanvasSize(width, height);
  seedRandom(seed);
  try {
    const sim = createSim(HEADLESS_IMAGE, sceneSector(scene));
    const input: SimInput = { keys: new Set(), fireRequested: false };
    const times = new Float64Array(ticks);
    const peak = { enemies: 0, lasers: 0, enemyShots: 0, particles: 0 };
    let digest = 0x811c9dc5;
    let ticksRun = 0;

    for (let tick = 0; tick < ticks && !sim.state.gameOver && !sim.waitingForNextLevel; tick++) {
      driveScene(scene, sim, input, tick, immortal);

      const started = performance.now();
      stepSim(sim, input);
      times[tick] = performance.now() - started;
      ticksRun++;

      digest = sample(digest, sim);
      let missiles = 0;
      for (const u of sim.ski.units) if (skiProjectiles.has(u.kind)) missiles++;
      peak.enemies = Math.max(peak.enemies, sceneEnemyCount(sim));
      peak.lasers = Math.max(peak.lasers, getLasers().length + getUltraLasers().length + sim.ski.shots.length);
      const horse = sim.airport.boss;
      const hazards = sim.airport.bags.length + (horse ? horse.beams.length + horse.waves.length : 0);
      peak.enemyShots = Math.max(peak.enemyShots, enemyShotCount() + missiles + hazards);
      peak.particles = Math.max(peak.particles, particleCount());
      options.onTick?.(sim, tick);
    }

    return {
      ticksRun,
      score: sim.state.score,
      kills: sim.state.kills,
      lives: sim.state.lives,
      gameOver: sim.state.gameOver,
      digest: digest.toString(16).padStart(8, "0"),
      peak,
      tickMs: summarize(times.subarray(0, ticksRun)),
    };
  } finally {
    unseedRandom();
  }
}
