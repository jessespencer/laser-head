import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BOMB_CAPACITY,
  MAX_HEARTS,
  canRetryLevel,
  retryLevel,
  SPREAD_TICKS,
  BOSS_DEATH_TICKS,
  TRANSITION_TICKS,
  FUSE_TICKS,
  BLAST_TICKS,
  FADE_TICKS,
  createSim,
  stepSim,
  startNextLevel,
  type Sim,
  type SimInput,
} from "./sim.ts";
import { runScene } from "./stress.ts";
import { seedRandom } from "./rng.ts";
import { getEnemies, detonateBomb } from "./enemies.ts";
import { getLasers, getUltraLasers, spawnLaser } from "./laser.ts";
import { getPowerUp, tryDropPowerUp } from "./powerup.ts";
import { spawnExplosion } from "./effects.ts";
import { enemyShotCount, spawnEnemyShot } from "./enemy-shots.ts";
import { addFacility, FINAL_BANK_TICK, REFINERY_BOSS_TICK } from "./refinery.ts";
import { BOSS_ARRIVAL_TICK } from "./boss.ts";
import { POWER_TIERS } from "./power.ts";
import {
  ENEMY_TYPES,
  FIRE_RATE,
  LASER_SPEED,
  MAX_ENEMY_SHOTS,
  setCanvasSize,
  type Enemy,
  type EnemyType,
} from "./types.ts";

const IMAGE = {} as HTMLImageElement;
const idle = (): SimInput => ({ keys: new Set(), fireRequested: false });

/** A run with the wave director held off, so a test owns the whole field. */
function quietSim(): Sim {
  setCanvasSize(1280, 720);
  seedRandom(7);
  const sim = createSim(IMAGE);
  sim.waveRest = Number.MAX_SAFE_INTEGER;
  return sim;
}

/** Put a stationary enemy on the field, bypassing the spawners. */
function place(type: EnemyType, x: number, y: number): Enemy {
  const def = ENEMY_TYPES[type];
  const enemy: Enemy = {
    x,
    y,
    type,
    hp: def.hp,
    maxHp: def.hp,
    flashFrames: 0,
    sineOffset: 0,
    speed: 0,
    size: def.size,
  };
  getEnemies().push(enemy);
  return enemy;
}

function steps(sim: Sim, count: number, input = idle()) {
  for (let i = 0; i < count; i++) stepSim(sim, input);
}

// --- Replay ---

test("the same seed replays the same run, tick for tick", () => {
  const a = runScene({ scene: "sector1", seed: 11, ticks: 1500 });
  const b = runScene({ scene: "sector1", seed: 11, ticks: 1500 });
  assert.equal(a.digest, b.digest);
  assert.equal(a.score, b.score);
  assert.equal(a.kills, b.kills);
  assert.ok(a.kills > 0, "the pilot should be destroying things, or the digest proves little");
});

test("a different seed plays out differently", () => {
  const a = runScene({ scene: "sector1", seed: 11, ticks: 1500 });
  const b = runScene({ scene: "sector1", seed: 12, ticks: 1500 });
  assert.notEqual(a.digest, b.digest);
});

test("cosmetic randomness cannot change how a run plays out", () => {
  const plain = runScene({ scene: "sector1", seed: 5, ticks: 1200 });
  // Extra sparks every tick draw from the effects stream only.
  const sparkly = runScene({
    scene: "sector1",
    seed: 5,
    ticks: 1200,
    onTick: () => spawnExplosion(0, 0, "#fff"),
  });
  assert.equal(sparkly.digest, plain.digest);
  assert.equal(sparkly.score, plain.score);
});

test("the second sector benchmark starts among facilities and reaches the reactor", () => {
  let sawTurret = false;
  let sawReactor = false;
  runScene({
    scene: "sector2",
    seed: 1,
    ticks: REFINERY_BOSS_TICK,
    immortal: true,
    onTick(sim) {
      sawTurret ||= sim.refinery.units.some((unit) => unit.kind === "turret");
      sawReactor ||= sim.boss?.variant === "refinery";
    },
  });
  assert.ok(sawTurret);
  assert.ok(sawReactor);
});

test("the swarm scene crowds the field without breaking the entity caps", () => {
  const result = runScene({ scene: "swarm", seed: 3, ticks: 900 });
  assert.equal(result.ticksRun, 900);
  assert.ok(result.peak.enemies >= 40, `expected a crowd, saw ${result.peak.enemies}`);
  assert.ok(result.peak.enemyShots <= MAX_ENEMY_SHOTS);
  assert.ok(result.peak.particles <= 700);
  assert.equal(result.lives, 8, "an immortal scene keeps its shields");
});

// --- Boss arrival ---

test("the boss arrival shockwave pays out every enemy it destroys", () => {
  const sim = quietSim();
  place("scout", 900, 100);
  place("drone", 900, 300);
  place("tank", 900, 500);
  sim.sectorFrame = BOSS_ARRIVAL_TICK - 1;
  stepSim(sim, idle());
  assert.ok(sim.boss, "the boss should have arrived");
  assert.equal(getEnemies().length, 0);
  assert.equal(sim.state.score, 100 + 250 + 500);
  assert.equal(sim.state.kills, 3);
  assert.equal(sim.state.combo, 1, "one shockwave is one combo event, however many it catches");
});

test("a boss arriving on an empty field awards nothing", () => {
  const sim = quietSim();
  sim.sectorFrame = BOSS_ARRIVAL_TICK - 1;
  stepSim(sim, idle());
  assert.ok(sim.boss);
  assert.equal(sim.state.score, 0);
  assert.equal(sim.state.kills, 0);
  assert.equal(sim.state.combo, 0);
});

test("destroying the Flatiron Titan protects the pilot and carries the score into the refinery", () => {
  const sim = quietSim();
  sim.sectorFrame = BOSS_ARRIVAL_TICK - 1;
  stepSim(sim, idle());
  const boss = sim.boss!;
  const [core, gunA, gunB] = boss.parts;
  boss.tick = 200; // past the entry window in which the boss cannot be hit
  boss.x = 1000; // and on the field, where a laser can reach it
  gunA.hp = 0;
  gunB.hp = 0;
  core.hp = 1;
  stepSim(sim, idle()); // parts take up their positions
  spawnLaser(core.x, core.y);
  stepSim(sim, idle());
  assert.equal(boss.dead, true);
  assert.equal(sim.stageCleared, true);
  assert.equal(sim.state.score, 5000);
  assert.equal(sim.state.gameOver, false, "the death sequence plays out first");

  place("scout", sim.player.x, sim.player.y); // a straggler cannot hurt a cleared run
  sim.state.lives = 5;
  steps(sim, BOSS_DEATH_TICKS);
  assert.equal(sim.transition, TRANSITION_TICKS);
  assert.equal(sim.state.lives, 5);
  startNextLevel(sim);
  assert.equal(sim.sector, 1, "the eruption cannot be skipped");
  steps(sim, sim.transition);
  assert.equal(sim.waitingForNextLevel, true);
  const frozen = structuredClone(sim);
  steps(sim, 3600, { keys: new Set([" ", "p"]), fireRequested: true, bombRequested: true });
  assert.deepEqual(sim, frozen, "waiting does not count as survival time or consume inputs");

  startNextLevel(sim);
  startNextLevel(sim);
  assert.equal(sim.waitingForNextLevel, false);
  assert.equal(sim.sector, 2);
  assert.equal(sim.sectorFrame, 0);
  assert.equal(sim.state.lives, 7);
  assert.equal(sim.state.score, 5000);
  assert.equal(sim.stageCleared, false);
  assert.equal(sim.boss, null);
  assert.equal(sim.state.gameOver, false);
});

test("Boulder waits for the final bank, then starts the reactor as soon as its defenses fall", () => {
  const sim = quietSim();
  sim.sector = 2;
  sim.sectorFrame = sim.refinery.tick = FINAL_BANK_TICK - 1;
  stepSim(sim, idle());
  const turret = sim.refinery.units.find(u => u.kind === "turret")!;
  steps(sim, 70);
  assert.equal(sim.boss, null);
  turret.hp = 1;
  spawnLaser(turret.x - 10, turret.y);
  stepSim(sim, idle());
  assert.ok(turret.dead);
  stepSim(sim, idle());
  assert.equal(sim.boss?.variant, "refinery");
  assert.equal(sim.boss?.tick, 1);
  assert.equal(sim.state.kills, 3);
  assert.equal(sim.state.score, 900);
  assert.equal(sim.refinery.units.length, 0);
  steps(sim, 59);
  assert.ok(sim.boss!.parts[1].charging);
  steps(sim, 35);
  assert.equal(enemyShotCount(), 0);
  stepSim(sim, idle());
  assert.equal(enemyShotCount(), 3);
});

test("the 66-second Boulder shockwave scores stragglers once and preserves an earned supply", () => {
  const sim = quietSim();
  sim.sector = 2;
  sim.sectorFrame = sim.refinery.tick = 66 * 60 - 2;
  place("scout", 900, 200);
  addFacility(sim.refinery, "turret", 650, 240);
  addFacility(sim.refinery, "fuel", 750, 240);
  const carrier = addFacility(sim.refinery, "carrier", 800, 350);
  carrier.hp = 1;
  spawnLaser(carrier.x - 10, carrier.y);
  spawnEnemyShot(900, 400, -1, 0);
  stepSim(sim, idle());
  assert.equal(sim.boss, null);
  assert.ok(carrier.dead);
  stepSim(sim, idle());
  assert.equal(sim.boss?.variant, "refinery");
  assert.equal(getEnemies().length + sim.refinery.units.length + enemyShotCount(), 0);
  assert.equal(sim.state.combo, 1);
  assert.ok(sim.refinery.pickup);
  steps(sim, 10);
  assert.equal(sim.state.kills, 4);
  assert.equal(sim.state.score, 100 + 500 + 200 + 700);
});

test("Boulder waits for confirmation before taking the pilot and score to Denver", () => {
  const sim = quietSim();
  sim.sector = 2;
  sim.sectorFrame = REFINERY_BOSS_TICK - 1;
  stepSim(sim, idle());
  const boss = sim.boss!;
  assert.equal(boss.variant, "refinery");
  boss.tick = 200;
  boss.x = 1000;
  boss.parts.slice(1).forEach((p) => (p.hp = 0));
  const core = boss.parts[0];
  core.hp = 1;
  stepSim(sim, idle());
  spawnLaser(core.x, core.y);
  stepSim(sim, idle());
  steps(sim, BOSS_DEATH_TICKS - 1);
  assert.equal(sim.state.gameOver, false);
  stepSim(sim, idle());
  assert.equal(sim.stageCleared, true);
  assert.equal(sim.state.gameOver, false);
  assert.equal(sim.waitingForNextLevel, true);
  const score = sim.state.score;
  const frame = sim.state.frame;
  steps(sim, 100);
  assert.equal(sim.state.frame, frame);
  sim.bombCharge = 0;
  sim.state.lives = 4;
  startNextLevel(sim);
  assert.equal(sim.sector, 3);
  assert.equal(sim.state.score, score);
  assert.equal(sim.state.lives, 6);
  assert.equal(sim.bombCharge, BOMB_CAPACITY);
  assert.equal(sim.sectorFrame, 0);
  assert.equal(sim.boss, null);
  steps(sim, 120);
  assert.equal(sim.ornaments.length, 1);
});

// --- Supply ships ---

test("laser destruction awards each facility once and leaves the carrier reward intact", () => {
  const sim = quietSim();
  sim.sector = 2;
  const turret = addFacility(sim.refinery, "turret", 700, 300);
  const carrier = addFacility(sim.refinery, "carrier", 780, 300);
  turret.hp = carrier.hp = 1;
  spawnLaser(turret.x, turret.y);
  spawnLaser(carrier.x, carrier.y);
  steps(sim, 3);
  assert.equal(sim.state.kills, 2);
  assert.equal(sim.refinery.units.length, 0);
  assert.ok(sim.refinery.pickup);
  assert.equal(sim.spreadTimer, 0);
});

test("spread fires for ten seconds, then the pilot returns to straight shots", () => {
  const sim = quietSim();
  sim.sector = 2;
  sim.sectorFrame = REFINERY_BOSS_TICK - 1;
  sim.damageImmunity = 1000;
  sim.refinery.pickup = { x: sim.player.x, y: sim.player.y, life: 90 };
  const tap = () => stepSim(sim, { ...idle(), fireRequested: true });
  tap();
  sim.state.paused = true;
  steps(sim, 100);
  sim.state.paused = false;
  assert.equal(sim.spreadTimer, 600, "the pickup survives both boss arrival and a pause");
  assert.deepEqual(getLasers().map((shot) => shot.vy), [0, 0, -5, 5]);
  steps(sim, SPREAD_TICKS - 1);
  assert.equal(sim.spreadTimer, 1);
  tap();
  assert.equal(sim.spreadTimer, 0);
  assert.deepEqual(getLasers().map((shot) => shot.vy), [0, 0]);
});

test("a second supply tops up spread, repairs one heart and keeps plasma", () => {
  const sim = quietSim();
  sim.sector = 2;
  sim.state.lives = 6;
  sim.state.powerTier = "plasma";
  sim.state.powerTimer = 100;
  sim.spreadTimer = 40;
  sim.refinery.pickup = { x: sim.player.x, y: sim.player.y, life: 90 };
  stepSim(sim, { ...idle(), fireRequested: true });
  assert.equal(sim.state.lives, 7);
  assert.equal(sim.spreadTimer, SPREAD_TICKS);
  assert.equal(sim.state.powerTimer, 99);
  assert.deepEqual(getUltraLasers().map((shot) => shot.vy), [0, 0, -5, 5]);
});

// --- Mines ---

test("a mine chain scores each mine and each victim exactly once", () => {
  const sim = quietSim();
  const first = place("bomb", 800, 300);
  place("bomb", 1000, 300); // inside the first blast: a delayed secondary
  place("scout", 850, 350); // caught by the first blast
  place("scout", 1200, 300); // out of the first blast, inside the second
  detonateBomb(getEnemies().indexOf(first));

  steps(sim, 18); // the fuse
  assert.equal(sim.state.score, 750 + 150, "mine plus one victim, no chain bonus yet");
  assert.equal(sim.state.kills, 2);
  assert.equal(getEnemies().length, 2, "the secondary mine and the far scout are still alive");

  steps(sim, 10); // the secondary's staggered fuse
  // Second blast: mine + victim + one chain depth, at the 2x combo it just reached.
  assert.equal(sim.state.score, 900 + (750 + 150 + 250) * 2);
  assert.equal(sim.state.kills, 4);
  assert.equal(getEnemies().length, 0);
  assert.deepEqual(
    sim.chainNotices.map((n) => n.text),
    ["CHAIN +500"],
  );

  steps(sim, 240);
  assert.equal(sim.state.score, 3200, "nothing left to score, however long we wait");
  assert.equal(sim.state.kills, 4);
});

// --- Damage ---

test("a hit costs one shield and grants a recovery window", () => {
  const sim = quietSim();
  sim.state.combo = 6;
  sim.state.multiplier = 4;
  sim.state.comboTimer = 100;
  place("scout", sim.player.x, sim.player.y);
  stepSim(sim, idle());
  assert.equal(sim.state.lives, 7);
  assert.equal(getEnemies().length, 0, "the rammer is destroyed");
  assert.deepEqual([sim.state.combo, sim.state.multiplier], [0, 1], "a hit breaks the combo");

  place("scout", sim.player.x, sim.player.y);
  steps(sim, 44);
  assert.equal(sim.state.lives, 7, "still recovering");
  stepSim(sim, idle());
  assert.equal(sim.state.lives, 6, "the window has closed");
});

test("losing the last heart ends the current attempt", () => {
  const sim = quietSim();
  sim.state.lives = 1;
  place("scout", sim.player.x, sim.player.y);
  stepSim(sim, idle());
  assert.equal(sim.state.lives, 0);
  assert.equal(sim.state.gameOver, true);
});

// --- Firing ---

test("custom shots start at both chosen eye positions, including different heights", () => {
  setCanvasSize(1280, 720);
  const eyes = [{ x: 0.0625, y: 0.125 }, { x: 0.25, y: -0.0625 }] as const;
  for (const tier of [null, "overdrive", "plasma"] as const) {
    const sim = createSim(IMAGE, 1, eyes);
    sim.state.powerTier = tier;
    sim.state.powerTimer = tier ? 60 : 0;
    stepSim(sim, { keys: new Set(["d"]), fireRequested: true });
    const shots = tier === "plasma" ? getUltraLasers() : getLasers();
    const { x, y, width, height } = sim.player;
    assert.deepEqual(
      shots.map((shot) => [shot.x - LASER_SPEED, shot.y]),
      eyes.map((eye) => [x + eye.x * width, y + eye.y * height]),
    );
  }
});

test("holding fire shoots at once, then at the base cadence", () => {
  const sim = quietSim();
  const held: SimInput = { keys: new Set([" "]), fireRequested: false };
  stepSim(sim, held);
  assert.equal(getLasers().length, 2, "one bolt per eye on the first tick");
  steps(sim, FIRE_RATE - 1, held);
  assert.equal(getLasers().length, 2);
  stepSim(sim, held);
  assert.equal(getLasers().length, 4);
});

test("a tap between ticks still fires, once", () => {
  const sim = quietSim();
  const input: SimInput = { keys: new Set(), fireRequested: true };
  stepSim(sim, input);
  assert.equal(getLasers().length, 2);
  assert.equal(input.fireRequested, false, "the tap is consumed");
  steps(sim, 20, input);
  assert.equal(getLasers().length, 2);
});

// --- Power-ups ---

test("a collected core powers up the run and its rank outlives the power", () => {
  const sim = quietSim();
  // Tanks drop a core about a third of the time; keep killing until one does.
  for (let i = 0; i < 500 && !getPowerUp(); i++) tryDropPowerUp(sim.player.x, sim.player.y, 1, "tank", null);
  assert.equal(getPowerUp()?.tier, "overdrive", "only the first rung is unlocked at difficulty 1");

  stepSim(sim, idle());
  assert.equal(sim.state.powerTier, "overdrive");
  assert.equal(sim.state.peakTier, "overdrive");
  assert.equal(getPowerUp(), null);

  steps(sim, POWER_TIERS.overdrive.duration);
  assert.equal(sim.state.powerTier, null, "the power has run out");
  assert.equal(sim.state.peakTier, "overdrive", "the high-water mark has not");
});

test("an active power fires at its own, faster cadence", () => {
  const sim = quietSim();
  sim.state.powerTier = "overdrive";
  sim.state.powerTimer = 600;
  const held: SimInput = { keys: new Set([" "]), fireRequested: false };
  steps(sim, 1 + POWER_TIERS.overdrive.fireRate, held);
  assert.equal(getLasers().length, 4);
  assert.ok(
    getLasers().every((l) => l.hot),
    "overdrive bolts are the hot variant",
  );
});

const launch = () => ({ ...idle(), bombRequested: true });

test("a smart bomb flies forward, then the circle clears enemies and shots only as it reaches them", () => {
  const sim = quietSim();
  const y = sim.player.y;
  place("scout", 680, y);
  place("drone", 680, y + 220);
  place("scout", 50, y);
  spawnEnemyShot(680, y - 230, 0, 0);
  spawnEnemyShot(50, y - 230, 0, 0);
  const input = launch();
  stepSim(sim, input);
  assert.equal(input.bombRequested, false);
  assert.equal(sim.bombCharge, 0);
  const start = sim.bomb!.x;
  steps(sim, FUSE_TICKS - 1);
  assert.ok(sim.bomb!.x > start + 400);
  assert.equal(sim.state.kills, 0);
  stepSim(sim, idle());
  assert.equal(sim.state.kills, 1);
  assert.equal(enemyShotCount(), 2);
  steps(sim, BLAST_TICKS + FADE_TICKS);
  assert.equal(sim.state.kills, 2);
  assert.equal(enemyShotCount(), 1);
  assert.equal(sim.bomb, null);
  assert.equal(sim.bombCharge, 0);
  assert.equal(sim.state.lives, 8);
});

test("a second press bursts the detonator nearby while the eye lasers keep firing", () => {
  const sim = quietSim();
  const input = launch();
  input.keys.add(" ");
  stepSim(sim, input);
  assert.equal(getLasers().length, 2);
  steps(sim, 3);
  const x = sim.bomb!.x;
  place("scout", x, sim.player.y + 30);
  stepSim(sim, launch());
  assert.equal(sim.bomb!.x, x);
  assert.equal(sim.bomb!.fuse, 0);
  assert.equal(sim.state.kills, 1);
  steps(sim, BLAST_TICKS + FADE_TICKS);
  stepSim(sim, launch());
  assert.equal(sim.bomb, null);
  for (let i = 0; i < BOMB_CAPACITY; i++) {
    place("scout", 600, 100);
    spawnLaser(590, 100);
    stepSim(sim, idle());
  }
  assert.equal(sim.bombCharge, BOMB_CAPACITY);
  assert.equal(sim.bomb, null, "an uncharged request is not queued");
});

test("each boss gun takes one blast hit and the locked core is protected", () => {
  const sim = quietSim();
  sim.sectorFrame = BOSS_ARRIVAL_TICK - 1;
  stepSim(sim, idle());
  const boss = sim.boss!;
  boss.tick = 120;
  boss.x = 1000;
  sim.state.lives = 6;
  const [core, a, b] = boss.parts;
  a.hp = 10;
  stepSim(sim, launch());
  steps(sim, FUSE_TICKS + BLAST_TICKS + FADE_TICKS);
  assert.equal(a.hp, 0);
  assert.equal(b.hp, b.maxHp - 12);
  assert.equal(core.hp, core.maxHp);
  assert.ok(sim.heart);
  assert.equal(sim.bombCharge, 0);
  b.hp = 0;
  sim.bombCharge = BOMB_CAPACITY;
  stepSim(sim, launch());
  steps(sim, FUSE_TICKS + BLAST_TICKS);
  assert.equal(core.hp, core.maxHp - 12);
});

test("hearts drop only while hurt, heal once and have their own cooldown", () => {
  const sim = quietSim();
  const kill = () => {
    place("scout", 530, 230);
    spawnLaser(520, 230);
    stepSim(sim, idle());
  };
  for (let i = 0; i < 5; i++) kill();
  assert.equal(sim.heart, null);
  sim.state.lives = 6;
  for (let i = 0; i < 4; i++) kill();
  assert.equal(sim.heart, null);
  kill();
  assert.ok(sim.heart);
  sim.player.x = sim.heart!.x;
  sim.player.y = sim.heart!.y;
  stepSim(sim, idle());
  assert.equal(sim.state.lives, 7);
  assert.equal(sim.heart, null);
  for (let i = 0; i < 5; i++) kill();
  assert.equal(sim.heart, null);
  steps(sim, 600);
  for (let i = 0; i < 5; i++) kill();
  assert.ok(sim.heart);
  stepSim(sim, idle());
  assert.equal(sim.state.lives, 8);
  assert.equal(sim.heart, null);
});

test("a hidden weapon core and a heart can be on screen together", () => {
  const sim = quietSim();
  sim.state.lives = 3;
  sim.heartProgress = 4;
  for (let i = 0; i < 100 && !getPowerUp(); i++) tryDropPowerUp(750, 340, 5, "tank", null);
  const core = getPowerUp();
  assert.ok(core);
  place("scout", 580, 220);
  spawnLaser(570, 220);
  stepSim(sim, idle());
  assert.ok(sim.heart);
  assert.equal(getPowerUp(), core);
  steps(sim, 480);
  assert.equal(sim.heart, null);
  assert.equal(sim.state.lives, 3);
});

test("normal waves no longer spawn hovering mines", () => {
  const sim = quietSim();
  sim.waveRest = 1;
  for (let i = 0; i < BOSS_ARRIVAL_TICK - 1; i++) {
    stepSim(sim, idle());
    assert.ok(getEnemies().every((e) => e.type !== "bomb"));
    sim.state.lives = 8;
  }
  assert.ok(sim.waveNumber >= 4);
});

test("a touch target flies at keyboard speed and fires until release", () => {
  const sim = quietSim();
  const input = idle();
  input.target = { x: sim.player.x, y: sim.player.y + 100 };
  stepSim(sim, input);
  assert.equal(sim.player.y, 370);
  assert.equal(getLasers().length, 2);
  input.target = undefined;
  steps(sim, FIRE_RATE);
  assert.equal(sim.player.y, 370);
  assert.equal(getLasers().length, 2);
});

test("gold tops up a spent bomb and gives a full pilot one temporary spare", () => {
  const sim = quietSim();
  sim.bombCharge = 2;
  const collect = () => {
    sim.gifts.push({ kind: "gold", x: sim.player.x, y: sim.player.y, life: 10 });
    stepSim(sim, idle());
  };
  collect();
  assert.equal(sim.bombCharge, BOMB_CAPACITY);
  assert.equal(sim.reserveTicks, 0);
  collect();
  collect();
  assert.equal(sim.reserveTicks, 900);
  stepSim(sim, { ...idle(), bombRequested: true });
  assert.ok(sim.bomb);
  assert.equal(sim.reserveTicks, 0);
  assert.equal(sim.bombCharge, BOMB_CAPACITY);
  steps(sim, FUSE_TICKS + BLAST_TICKS + FADE_TICKS);
  stepSim(sim, { ...idle(), bombRequested: true });
  assert.equal(sim.bombCharge, 0);
});

test("expired spare leaves the regular bomb intact and pauses preserve gifts", () => {
  const sim = quietSim();
  sim.gifts.push({ kind: "gold", x: sim.player.x, y: sim.player.y, life: 10 });
  stepSim(sim, idle());
  sim.state.paused = true;
  steps(sim, 901);
  assert.equal(sim.reserveTicks, 900);
  sim.state.paused = false;
  steps(sim, 900);
  assert.equal(sim.reserveTicks, 0);
  assert.equal(sim.bombCharge, BOMB_CAPACITY);
});

test("three lives share the campaign and a continue rolls back only the failed level", () => {
  const eyes = [{ x: 0.1, y: -0.1 }, { x: 0.27, y: 0.1 }] as const;
  let sim = createSim(IMAGE, 6, eyes);
  assert.equal(sim.attempts, 3);
  assert.equal(retryLevel(sim), sim);
  Object.assign(sim.state, { score: 23000, kills: 52, difficulty: 11, maxCombo: 13, peakTier: "overdrive", frame: 6012 });
  sim.waitingForNextLevel = true;
  startNextLevel(sim);
  Object.assign(sim.state, { score: 42000, kills: 86, maxCombo: 16, peakTier: "plasma", lives: 0, gameOver: true });
  sim.river.gold = 14;
  sim.bombCharge = 1;
  sim.sectorFrame = 590;
  spawnEnemyShot(50, 100, 1, 0);
  spawnLaser(100, 125);
  assert.ok(canRetryLevel(sim));
  sim = retryLevel(sim);
  assert.equal(sim.player.image, IMAGE);
  assert.equal(sim.player.eyeOffsets, eyes);
  assert.equal(sim.attempts, 2);
  assert.equal(sim.sector, 7);
  assert.equal(sim.sectorFrame, 0);
  assert.equal(sim.river.gold, 0);
  assert.equal(sim.state.score, 23000);
  assert.equal(sim.state.kills, 52);
  assert.equal(sim.state.maxCombo, 13);
  assert.equal(sim.state.peakTier, "overdrive");
  assert.equal(sim.state.frame, 6012);
  assert.equal(sim.state.lives, MAX_HEARTS);
  assert.equal(sim.bombCharge, BOMB_CAPACITY);
  assert.equal(getLasers().length + enemyShotCount(), 0);
  sim.waitingForNextLevel = true;
  sim.state.score += 5000;
  startNextLevel(sim);
  assert.equal(sim.attempts, 2);
  assert.equal(sim.sector, 8);
  for (const remaining of [2, 1]) {
    sim.state.lives = 1;
    sim.damageImmunity = 0;
    spawnEnemyShot(sim.player.x, sim.player.y, -1, 0);
    stepSim(sim, idle());
    assert.equal(sim.state.gameOver, true);
    const stopped = structuredClone(sim.state);
    steps(sim, 40);
    assert.deepEqual(sim.state, stopped);
    assert.equal(canRetryLevel(sim), remaining > 1);
    sim = retryLevel(sim);
    assert.equal(sim.state.score, 28000);
  }
  assert.equal(sim.state.gameOver, true);
  assert.equal(sim.attempts, 1);
});

test("leaving the ski train restores the normal flight hitbox and eye spacing for later levels", () => {
  const sim = createSim(IMAGE, 4);
  const full = sim.player.width;
  steps(sim, 160);
  assert.ok(sim.player.width < full);
  for (const sector of [5, 6, 7, 8]) {
    sim.waitingForNextLevel = true;
    startNextLevel(sim);
    assert.equal(sim.sector, sector);
    assert.equal(sim.player.width, full);
    assert.equal(sim.player.height, full);
  }
});
