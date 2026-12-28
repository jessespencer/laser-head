import { airportCheckpoint, airportKeys, airportStops, autopilot } from "./airport";
import { drawAirportBackground, drawAirportField, drawAirportHUD } from "./airport-view";
import { accessoryShelf, collectAccessory, dialogPortrait } from "./dialog-portrait-view";
import { SLALOM, WYRM_TICK } from "./dunes";
import { drawDunesLandscape } from "./dunes-landscape-view";
import { drawDuneField, drawWyrm, drawDunesHUD, drawStorm } from "./dunes-view";
import { showMap } from "./level-select";
import { drawIntro, stages } from "./intro-view";
import { LAKE_DEADLINE, SENTINEL_TICK } from "./aspen";
import { FINAL_WAVE } from "./aspen-waves";
import { createSentinels } from "./sentinels";
import { drawAspen } from "./aspen-scenery-view";
import { drawAspenChapters } from "./aspen-chapters-view";
import { drawCrystals, drawShards } from "./crystals-view";
import { drawAspenEnemies } from "./aspen-enemies-view";
import { drawSentinels } from "./sentinels-view";
import { drawRiver } from "./river-view";
import { checkpoints, createRiver, riverPoint } from "./river-route";
import { drawSki } from "./ski-view";
import { project, PURSUIT, SECTION } from "./ski-route";
import { drawTrain } from "./train-view";
import { FALL_TICKS } from "./locomotive-view";
import { drawHeadBurst, HEAD_BURST_TICKS } from "./explosion-view";
import { HILLS, CLIMB, SLIDE, TUNNEL, CHASE, DEPART, detach } from "./train";
import { drawDenverChapter } from "./denver-chapters-view";
import { drawDenver, drawSnow } from "./denver-view";
import { drawHolidayBursts } from "./holiday-burst-view";
import { drawBarrage } from "./barrage-view";
import { drawDenverUnits } from "./denver-units-view";
import { drawKrampus } from "./krampus-view";
import { createKrampus, krampusPhase } from "./krampus";
import { drawGifts } from "./gifts-view";
import { drawDetonator, drawHealthDrop } from "./ordnance-view";
import { refineryChapter } from "./refinery";
import { drawRefineryBackground, drawFacilities } from "./refinery-view";
import { unlockAudio, toggleSound, toggleMusic, pauseAudio, playSound, scoreMusic } from "./audio";
import { drawBoss } from "./boss-view";
import { drawEnemyShots } from "./enemy-shots";
import { setRenderBlend, renderX, renderY } from "./motion";
import { createClock, TICK_MS } from "./timing";
import { type Pilot, CANVAS_W, CANVAS_H, BG_COLOR, setCanvasSize } from "./types";
import { initStarfield, drawCRT, clearParticles, drawParticles, drawBlastRings, getShakeOffset } from "./effects";
import { drawPlayer } from "./player-view";
import { drawFlatirons, nightfall, reducedMotion } from "./flatirons-view";
import { showBoard } from "./board-view";
import { drawLasers, drawUltraLasers } from "./laser";
import { drawEnemies } from "./enemies-view";
import { drawHUD } from "./hud";
import { drawPowerUp } from "./powerup-view";
import {
  submitRun,
  qualifies,
  getPersonalBest,
  getPlayerToken,
  getPlayerName,
  setPlayerName,
  makeThumbnail,
  LEADERBOARD_SIZE,
  type RunSummary,
} from "./leaderboard";
import {
  createSim,
  stepSim,
  startNextLevel,
  canRetryLevel,
  retryLevel,
  BOSS_DEATH_TICKS,
  FINALE_TICKS,
  KRAMPUS_TICK,
  TRANSITION_TICKS,
  bombReady,
  MAX_HEARTS,
  type Sim,
  type SimInput,
} from "./sim";
import { createFrameStats, type FrameReport } from "./frame-stats";
import { particleCount } from "./effects";
import { seedRandom, unseedRandom } from "./rng";
import { driveScene, sceneEnemyCount, sceneSector, type SceneName } from "./stress";

// The browser shell around the simulation: canvas, input, the frame loop,
// rendering and the game-over / leaderboard screens. The rules themselves are
// in sim.ts and never touch anything in this file.

let canvas: HTMLCanvasElement;
let ctx: CanvasRenderingContext2D;
let sim: Sim;
const input: SimInput = { keys: new Set(), fireRequested: false };
const keys = input.keys;
const clock = createClock();
let animId = 0;
let dpr = 1;
let onRestart: () => void;
let onUpload: () => void;
type ResultsHandler = (dialog: HTMLDialogElement, name: string, score: number) => void;
let onResults: ResultsHandler | undefined;

export const playtest = import.meta.env.DEV && new URLSearchParams(location.search).has("playtest");
let runEnded = false; // endGame has started for this run
let loss: { impact: number; blasted: boolean } | undefined;

/** A seeded scene to fly on screen with frame timings instead of a player's
 * run. Opened with ?bench=<scene>; nothing it does reaches the leaderboard. */
export interface BenchScene {
  name: SceneName;
  seed: number;
}
let bench: BenchScene | null = null;
let benchTick = 0;
let benchLastFrame = 0; // rAF timestamp of the previous recorded frame; 0 = none
let benchLabel = "";
const frameStats = createFrameStats();
declare global {
  interface Window {
    __laserHeadBench?: () => FrameReport & {
      scene: string;
      seed: number;
      width: number;
      height: number;
      dpr: number;
    };
  }
}

const overlay = document.querySelector<HTMLDialogElement>("#intermission")!;
const controls = document.getElementById("touch-controls")!;
const bomb = document.querySelector<HTMLButtonElement>("#bomb")!;
const jump = document.querySelector<HTMLButtonElement>("#jump")!;
const fire = document.querySelector<HTMLButtonElement>("#fire")!;
const whistle = document.querySelector<HTMLButtonElement>("#whistle")!;
let pointer: number | undefined;
let originX = 0,
  originY = 0;

function release() {
  input.jumpRequested = input.whistleRequested = false;
  input.jumpHeld = input.whistleHeld = input.fireHeld = false;
  releaseSteering();
}
function releaseSteering() {
  pointer = undefined;
  input.target = undefined;
}
function steer(event: PointerEvent) {
  if (pointer !== event.pointerId) return;
  input.target = {
    x: originX + (event.clientX * CANVAS_W) / innerWidth,
    y: originY + (event.clientY * CANVAS_H) / innerHeight,
  };
}

function bindControls() {
  controls.hidden = false;
  canvas.onpointerdown = (e) => {
    if (pointer !== undefined || sim.state.paused || sim.state.gameOver || sim.stageCleared) return;
    unlockAudio();
    pointer = e.pointerId;
    canvas.setPointerCapture(pointer);
    // On rails, steer by drag distance so a hill can't duck the pilot.
    const origin = sim.sector === 4 && !sim.train.detached ? { x: 0, y: 0 }
      : sim.sector === 7 ? riverPoint(sim.river.x, 0)
      : sim.sector === 5 ? project(sim.ski, sim.ski.x, 0) : sim.player;
    originX = origin.x - (e.clientX * CANVAS_W) / innerWidth;
    originY = origin.y - (e.clientY * CANVAS_H) / innerHeight;
    steer(e);
    if (sim.sector !== 4 || sim.train.detached) input.fireRequested = true;
  };
  canvas.onpointermove = steer;
  canvas.onlostpointercapture = (e) => {
    if (e.pointerId === pointer) releaseSteering();
  };
  for (const [button, held, press] of [
    [jump, "jumpHeld", "jumpRequested"],
    [whistle, "whistleHeld", "whistleRequested"],
    [fire, "fireHeld", "fireRequested"],
  ] as const) {
    button.onpointerdown = e => {
      if (button.disabled || e.button !== 0) return;
      button.setPointerCapture(e.pointerId);
      input[press] = input[held] = true;
      e.preventDefault();
    };
    button.onlostpointercapture = () => { input[held] = false; };
    button.onclick = e => {
      if (!e.detail) input[press] = true;
      button.blur();
    };
  }
  bomb.onclick = () => {
    input.bombRequested = true;
    bomb.blur();
  };
  document.getElementById("pause")!.onclick = pauseGame;
}

function leave(restart = false) {
  cleanup();
  if (restart) onRestart();
  else onUpload();
}

export function startGame(
  pilot: Pilot,
  restartCb: () => void,
  uploadCb: () => void,
  initialSector: Sim["sector"] = 1,
  { benchScene, onResults: resultsCb }: { benchScene?: BenchScene; onResults?: ResultsHandler } = {},
) {
  canvas = document.getElementById("game-canvas") as HTMLCanvasElement;
  ctx = canvas.getContext("2d", { alpha: false })!;

  unlockAudio();
  pauseAudio(false);
  if (!benchScene) playSound("start");
  onRestart = restartCb;
  onUpload = uploadCb;
  onResults = resultsCb;

  // Size the canvas to the viewport before anything reads CANVAS_W/H.
  resize();
  window.addEventListener("resize", resize);

  bench = benchScene ?? null;
  benchTick = 0;
  benchLastFrame = 0;
  benchLabel = "";
  frameStats.reset();
  if (bench) {
    const { name, seed } = bench;
    seedRandom(seed);
    window.__laserHeadBench = () => ({
      ...frameStats.report(),
      scene: name,
      seed,
      width: CANVAS_W,
      height: CANVAS_H,
      dpr,
    });
  } else unseedRandom();

  const sector = bench ? sceneSector(bench.name) : initialSector;
  sim = createSim(pilot.image, sector, pilot.eyeOffsets);

  input.fireRequested = false;
  clock.reset();
  runEnded = false;
  input.bombRequested = false;
  if (!bench) bindControls();

  // Input
  keys.clear();
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  // A bench keeps running while the window is merely unfocused, so it can be
  // left alone to collect frames.
  if (!bench) window.addEventListener("blur", pauseGame);
  document.addEventListener("visibilitychange", onVisibilityChange);

  // Start loop
  if (animId) cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

// Local review shortcuts start a fresh run, so no previous wave, shots
// or earned upgrades can leak into the encounter under test.
function jumpTo(key: string) {
  const { image, eyeOffsets } = sim.player;
  const airport = sim.sector === 9 && airportKeys.includes(key);
  const dunes = sim.sector === 8 && /^[1-6]$/.test(key);
  const aspen = sim.sector === 6 && /^[1-8]$/.test(key);
  const reach = aspen ? -1 : ["7", "8", "9", "h", "o", "q"].indexOf(key);
  const descent = ["g", "r", "i", "j", "y"].indexOf(key);
  const stop = ["t", "f", "c", "v", "u", "b"].indexOf(key);
  const sector = airport ? 9 : dunes ? 8 : reach >= 0 ? 7 : aspen ? 6 : descent >= 0 ? 5 : stop >= 0 ? 4 : key === "0" ? 1 : 3;
  sim = createSim(image, sector, eyeOffsets);
  sim.sectorFrame = stop >= 0 ? [0, HILLS, CLIMB, SLIDE, TUNNEL, CHASE][stop]
    : key === "k" || key === "l" ? KRAMPUS_TICK : Math.max(0, Number(key) - 1) * 900 + 1;
  sim.sectorFrame = Math.max(0, sim.sectorFrame - 1);
  if (airport) {
    airportCheckpoint(sim, airportKeys.indexOf(key));
  } else if (dunes) {
    sim.sectorFrame = [0, 510, 1600, SLALOM - 120, 3230 - 1, WYRM_TICK - 1][Number(key) - 1];
  } else if (reach >= 0) {
    sim.sectorFrame = checkpoints[reach];
    sim.river = createRiver(sim.sectorFrame);
  } else if (aspen) {
    sim.sectorFrame = [0, 1300, 3000, FINAL_WAVE - 1, LAKE_DEADLINE - 1, SENTINEL_TICK - 1,
      SENTINEL_TICK, SENTINEL_TICK][Number(key) - 1];
    if (key === "7") {
      const twins = createSentinels();
      twins.phase = 3;
      twins.bodies[0].hp = 0;
      twins.bodies[1].hp = twins.bodies[1].maxHp = 88;
      sim.aspen.twins = twins;
    }
    if (key === "8") {
      sim.stageCleared = true;
      sim.aspen.finish = 1;
    }
  }
  if (!airport && key === "l") {
    // Join the victory sequence as the station lights come back on.
    sim.boss = createKrampus(CANVAS_W, CANVAS_H);
    for (const part of sim.boss.parts) part.hp = 0;
    sim.boss.dead = sim.stageCleared = true;
    sim.boss.deathTicks = FINALE_TICKS - 3 * 60;
    sim.sectorFrame += sim.boss.deathTicks;
  }
  if (descent >= 0) {
    sim.sectorFrame = sim.ski.distance = Math.min(PURSUIT, descent * SECTION);
    sim.ski.nextSpawn = sim.ski.distance;
  }
  if (stop > 0) {
    sim.train.route = sim.sectorFrame;
    sim.train.distance = sim.sectorFrame * 3;
    sim.train.speed = 3;
    if (key === "b") detach(sim);
  }
  release();
  keys.clear();
  input.fireRequested = input.bombRequested = false;
  clock.reset();
}

function onKeyDown(e: KeyboardEvent) {
  if (sim.state.gameOver) return;
  if (e.repeat) {
    if (e.key === "Escape" || e.key === " " || e.key.startsWith("Arrow")) e.preventDefault();
    return;
  }
  const key = e.key.toLowerCase();
  unlockAudio();
  if (key === "m") {
    toggleSound();
    return;
  }
  if (key === "n") {
    toggleMusic();
    return;
  }
  // Let the native buttons handle Enter, Space and navigation. P, blur and
  // held controls must never resume or replace the sector-clear dialog.
  if (sim.waitingForNextLevel) return;
  if (key === "p") {
    if (sim.state.paused) resumeGame();
    else pauseGame();
    return;
  }
  if (sim.state.paused) return;
  if (playtest && !bench && /^[0-9kltfcvubgrijyhoq]$/.test(key)) {
    jumpTo(key);
    return;
  }
  if (key === "escape") {
    e.preventDefault(); // Keep this press from canceling the newly opened dialog.
    pauseGame();
    return;
  }
  if (e.target instanceof HTMLButtonElement && (key === " " || key === "enter")) return;
  if (key === " " || key.startsWith("arrow")) e.preventDefault();
  const driving = sim.sector === 4 && !sim.train.detached;
  keys.add(key);
  if (driving && key === "arrowup") input.jumpRequested = true;
  if (driving && key === "w") input.whistleRequested = true;
  if (key === " ") input.fireRequested = true;
  if (key === "x") input.bombRequested = true;
}

function onKeyUp(e: KeyboardEvent) {
  keys.delete(e.key.toLowerCase());
}

function showPanel(record = false) {
  const mood = sim.state.paused ? "pause" : sim.stageCleared || sim.waitingForNextLevel ? "win"
    : runEnded ? "out" : "dazed";
  overlay.querySelector("h2")!.prepend(dialogPortrait(sim.player, mood, sim.sector, record));
  overlay.showModal();
}

function freezeGame() {
  release();
  input.bombRequested = false;
  pauseAudio(true);
  setRenderBlend(1);
  keys.clear();
  input.fireRequested = false;
  clock.reset();
  benchLastFrame = 0;
}

function openIntermission(content: string, record = false) {
  freezeGame();
  overlay.innerHTML = `<div class="run-panel">${content}</div>`;
  overlay.oncancel = (e) => {
    e.preventDefault();
    leave();
  };
  showPanel(record);
  document.getElementById("menu")!.onclick = () => leave();
}

function statPair(label: string, value: string | number, secondLabel: string, secondValue: string | number) {
  return `<dl>
    <div><dt>${label}</dt><dd>${value.toLocaleString()}</dd></div>
    <div><dt>${secondLabel}</dt><dd>${secondValue.toLocaleString()}</dd></div>
  </dl>`;
}

function pauseGame() {
  if (sim.state.gameOver || sim.state.paused || sim.waitingForNextLevel) return;
  sim.state.paused = true;
  const downhill = sim.sector === 5 || sim.sector === 7;
  openIntermission(`<h2>Paused</h2>
    ${statPair("Score", sim.state.score, "Lives left", sim.attempts)}
    <div class="destination">
      <span>Level 0${sim.sector}</span>
      <h3>${stages[sim.sector][0]}</h3>
      <p>Retries restart this level.</p>
    </div>
    <details class="level-help">
    <summary>Controls and tips</summary>
    ${sim.sector === 7 ? `<p>Ride waves over rocks. Follow the gold. Six nuggets restore a heart.</p>
      <p>Fire when Troutzilla surfaces. Break Riftmaw’s glowing fins, then shoot the eye. Dodge red waves and shoot down plasma.</p>
      <p class="keys">A/D steer · S paddle · W brake<br>Space fire · X water blast</p>
      <p class="touch">Drag to steer and fire. Drag down to paddle or up to brake. Tap Bomb for a water blast.</p>`
    : sim.sector === 9 ? `<p>Clear the terminal with eye lasers and smart bombs. Board automatically. In the jet, bomb on green and hit red cases to chain a blast.</p>
      <p>Shoot bags and pyramid eyes. Lasers damage Blucifer. Aim for the eye for double damage or bomb his gold hooves. Fly high over his charge, then target the eye after ejection.</p>
      <p class="touch">Drag to fly and shoot. Tap Bomb to launch or drop.</p>`
    : sim.sector === 8 ? `<p>Dodge pink bolts and steer against gusts. Shoot the blue eye for spread fire and red mines for chain blasts.</p>
      <p>Fly between the arrows at Star Dune. Clear all four gaps to recover a heart.</p>
      <p>Break the Sandwyrm’s two fangs, then fire into its eye.</p>
      <p class="touch">Drag to fly and fire. Tap Bomb to launch and tap again to burst.</p>`
    : sim.sector === 5 ? `<p>Follow the stars. Ski left for Scenic jumps or right for Expert slalom and double points. Lean in the air to spin.</p>
      <p>Alien skiers in red drop dynamite. Dodge the turret’s marked lane or shoot its orange bolt.</p>
      <p class="keys">A/D carve · S/↓ tuck · W/↑ brake<br>Space fire · X snowbomb</p>
      <p class="touch">Drag sideways to carve and fire. Drag down to tuck or up to brake. Tap Bomb to clear the trail.</p>
      <p>Shoot downhill at the Yeti. Shoot or dodge snowballs, then take the center ramp and fire in midair.</p>`
    : "<p>Launch a bomb with X or the Bomb button. Tap again to burst early.</p>"}
    ${downhill ? "" : sim.sector === 4 && !sim.train.detached
      ? `<p>Roll over small gaps and bridges. At a canyon, hold jump at the gold marker (30 steam). Falling costs a life.</p>
        <p>Shoot sentries with the cannon. Bomb armored barricades. Your bomb refills on approach. Ram frozen waterfalls at 90 mph or bomb them.</p>
        <p class="keys">A/D or Left/Right to change speed<br>Up to jump · Down to duck<br>Space to fire · X to bomb<br>Hold W to boost (60 steam)</p>
        <p class="touch">Drag right to accelerate or down to duck. Hold Jump for canyons, Fire for the cannon or Whistle to boost (60 steam).</p>
        <p>Accelerate through three clean clears for 140 mph overdrive. You launch automatically in Moffat Tunnel.</p>`
      : sim.sector === 6
      ? "<p>Shatter linked crystals to clear shots and destroy nearby enemies. The surviving Sentinel inherits its twin’s weapon.</p>"
      : sim.sector === 3
      ? "<p>Shoot incoming bombs to hit nearby enemies. Fly into gifts to unwrap them.</p>"
      : "<p>Fly into a red heart to heal. Look for one after five kills while hurt.</p>"}
    <p class="keys">${!downhill && (sim.sector !== 4 || sim.train.detached) ? "WASD / arrows · Move<br>Space · Fire &nbsp; X · Bomb<br>" : ""}M · Effects &nbsp; N · Music</p>
    </details>
    <div class="level-actions">
      <button id="resume" class="primary" autofocus>Resume</button>
      <button id="menu">Menu</button>
    </div>`);
  overlay.querySelector(".level-help")!.after(accessoryShelf(sim.player));
  overlay.oncancel = (event) => {
    event.preventDefault();
    resumeGame();
  };
  document.getElementById("resume")!.onclick = resumeGame;
  if (playtest && !bench) {
    if (sim.sector === 6 || sim.sector === 8 || sim.sector === 9) {
      const stops = sim.sector === 9 ? airportStops
        : sim.sector === 8 ? ["Valley", "Dust devil", "Windstorm", "Star Dune", "High Dune", "Sandwyrm"]
        : ["Aspen", "Ski hill", "Creek", "Hunter", "Bells", "Twins", "Core", "Aurora"];
      overlay.insertAdjacentHTML("beforeend", "<p>Playtest · Jump to a checkpoint</p>" +
        stops.map((name, i) => {
          const key = sim.sector === 9 ? airportKeys[i] : String(i + 1);
          return `<button data-jump="${key}">${key.toUpperCase()} ${name}</button>`;
        }).join(" "));
    } else overlay.insertAdjacentHTML("beforeend", `<p>Playtest · Jump to a checkpoint</p>
      <button data-jump="0">Campaign</button> <button data-jump="1">Denver</button> <button data-jump="k">Krampus</button>
      <button data-jump="l">Fireworks</button>
      <button data-jump="t">Train</button> <button data-jump="v">Avalanche</button> <button data-jump="b">Phantom</button>
      <button data-jump="g">Green</button> <button data-jump="r">Blue</button>
      <button data-jump="i">Black</button> <button data-jump="j">Park</button> <button data-jump="y">Yeti</button>
      <button data-jump="7">River</button> <button data-jump="8">Canyon</button>
      <button data-jump="9">Troutzilla</button> <button data-jump="h">Falls</button>
      <button data-jump="o">Gorge</button> <button data-jump="q">Riftmaw</button>`);
    for (const button of overlay.querySelectorAll<HTMLButtonElement>("[data-jump]")) {
      button.onclick = () => {
        jumpTo(button.dataset.jump!);
        resumeGame();
      };
    }
  }
}

function showNextLevel() {
  const hearts = Math.min(2, MAX_HEARTS - sim.state.lives);
  const repair = hearts === 0 ? "Full health" : hearts === 1 ? "+1 heart" : "+2 hearts";
  controls.hidden = true;
  freezeGame();
  showMap({
    pilot: sim.player,
    preview: playtest,
    win: {
      level: sim.sector,
      score: sim.state.score,
      repair,
      reward: collectAccessory(sim.sector, playtest),
    },
    play() {
      startNextLevel(sim);
      controls.hidden = false;
      resumeGame();
    },
    menu: () => leave(),
  });
}

function resumeGame() {
  overlay.close();
  canvas.focus();
  sim.state.paused = false;
  clock.reset();
  pauseAudio(false);
}

function onVisibilityChange() {
  if (document.hidden) pauseGame();
}

function cleanup() {
  release();
  overlay.close();
  overlay.replaceChildren();
  controls.hidden = true;
  canvas.onpointerdown = canvas.onpointermove = canvas.onlostpointercapture = null;
  pauseAudio(true);
  cancelAnimationFrame(animId);
  window.removeEventListener("keydown", onKeyDown);
  window.removeEventListener("keyup", onKeyUp);
  window.removeEventListener("resize", resize);
  window.removeEventListener("blur", pauseGame);
  document.removeEventListener("visibilitychange", onVisibilityChange);
}

// Fill the viewport at device resolution (DPR capped so 4K/retina fill rate
// stays sane). Keep a minimum flight corridor on phones.
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  const scale = Math.max(1, 520 / w, 480 / h);
  setCanvasSize(w * scale, h * scale);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = w + "px";
  canvas.style.height = h + "px";
  dpr /= scale;
  // Re-seed the starfield to the new area and keep the player in-bounds.
  initStarfield();
  if (sim) {
    const player = sim.player;
    player.x = Math.min(player.x, CANVAS_W - player.width / 2);
    player.y = Math.min(player.y, CANVAS_H - player.height / 2);
    if (sim.waitingForNextLevel) renderGame();
  }
}

function showContinue() {
  const remaining = sim.attempts - 1;
  controls.hidden = true;
  openIntermission(`<h2>${sim.state.lives === 0 && sim.train.phaseAge >= 900 && sim.train.phase === 3 ? "Collision!" : "Life lost"}</h2>
    ${statPair("Retry score", sim.entry.score, "Lives left", remaining)}
    <div class="destination">
      <span>Retry level 0${sim.sector}</span>
      <h3>${stages[sim.sector][0]}</h3>
      <p>Restart with full health.</p>
    </div>
    <div class="level-actions retry-actions">
      <button id="continue" class="primary" autofocus>Retry level</button>
      <button id="end-run">End run</button>
      <button id="menu">Menu</button>
    </div>`);
  document.getElementById("continue")!.onclick = () => {
    sim = retryLevel(sim);
    controls.hidden = false;
    resumeGame();
    playSound("start");
  };
  document.getElementById("end-run")!.onclick = () => void endGame();
}

async function endGame() {
  if (runEnded) return;
  runEnded = true;
  // Claim the run before closing Continue so the next frame cannot reopen
  // it. Drain its close event before listening for the initials form.
  if (overlay.open) {
    const closed = new Promise(resolve => overlay.addEventListener("close", resolve, { once: true }));
    overlay.close();
    await closed;
  }
  release();
  controls.hidden = true;
  const { state, stageCleared, player } = sim;
  const collision = sim.sector === 4 && sim.train.phaseAge >= 900 && sim.train.phase === 3;
  const title = stageCleared ? "Colorado saved!" : collision ? "Collision!" : "Game over";
  const stats = sim.sector === 9
    ? statPair("Carts hit", sim.airport.destroyed, "Best blast", sim.airport.bestBlast)
    : sim.sector === 8
    ? statPair("Tumbleweeds", sim.dunes.weeds, "Dust devils", sim.dunes.devils)
    : sim.sector === 7
    ? statPair("Nuggets", sim.river.gold, "Waterfalls", sim.river.falls)
    : sim.sector === 6
    ? statPair("Crystals", sim.aspen.shattered, "Longest cascade", sim.aspen.bestCascade)
    : sim.sector === 5
    ? statPair("Tricks", sim.ski.tricks, "Stars", sim.ski.stars)
    : sim.sector === 4
    ? `<p>${sim.train.cars.filter(c => c.hp).length}/3 cars ${stageCleared ? "saved" : "remaining"}${stageCleared ? " · +" + sim.train.bonus + " arrival bonus" : ""}</p>`
    : sim.sector === 3
    ? statPair("Bombs stopped", sim.interceptions, "Best volley", sim.bestVolley)
    : "";
  const reward = stageCleared ? collectAccessory(sim.sector, playtest) : "";
  const result = `<h2>${title}</h2>
    ${reward ? `<p class="reward">Blucifer falls. The last portal closes.<br>${reward}</p>` : ""}
    <div class="destination"><span>Final score</span><h3>${state.score.toLocaleString()}</h3></div>
    <div class="run-stats">${statPair("Kills", state.kills, "Best chain", state.maxCombo)}${stats}</div>`;
  const actions = `<div class="level-actions">
    <button id="retry" class="primary" autofocus>Retry</button>
    <button id="menu">Menu</button>
  </div>`;
  if (playtest) {
    openIntermission(result + `<p>Playtest · Score not saved</p>` + actions);
    document.getElementById("retry")!.onclick = () => leave(true);
    return;
  }
  const priorBest = await getPersonalBest();
  let name = getPlayerName();
  if (await qualifies(state.score)) {
    overlay.innerHTML = `<form method="dialog" class="run-panel">
      ${result}
      <label>High score! Enter your initials
        <input autofocus maxlength="3" autocomplete="off" autocapitalize="characters" aria-label="Initials">
      </label>
      <div class="level-actions">
        <button class="primary" value="save">Save</button>
        <button value="skip">Skip</button>
      </div>
    </form>`;
    const field = overlay.querySelector("input")!;
    field.value = (name.replace(/[^A-Z0-9]/g, "") + "AAA").slice(0, 3);
    field.oninput = () => {
      field.value = field.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    };
    field.onkeydown = (e) => {
      if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
      e.preventDefault();
      const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
      const index = Math.min(field.selectionStart ?? 0, 2);
      const slots = (field.value + "AAA").slice(0, 3).split("");
      slots[index] = chars[(chars.indexOf(slots[index]) + (e.key === "ArrowUp" ? 1 : 35)) % 36];
      field.value = slots.join("");
      field.setSelectionRange(index, index + 1);
    };
    overlay.oncancel = null;
    overlay.returnValue = "skip";
    showPanel();
    field.select();
    await new Promise((resolve) => overlay.addEventListener("close", resolve, { once: true }));
    if (overlay.returnValue === "save") name = field.value;
  }
  const summary: RunSummary = {
    name: setPlayerName(name),
    score: state.score,
    kills: state.kills,
    maxCombo: state.maxCombo,
    framesSurvived: state.frame,
    difficulty: state.difficulty,
    avatarThumb: makeThumbnail(player.image),
    playerToken: getPlayerToken(),
    ts: Date.now(),
  };
  const entries = await submitRun(summary);
  const rank = entries.find((e) => e.ts === summary.ts)?.rank;
  const record = state.score > 0 && (!priorBest || state.score > priorBest.score);
  const status = record
    ? "New personal best"
    : rank && rank <= LEADERBOARD_SIZE
      ? "Rank " + rank
      : "Best " + (priorBest?.score ?? 0);
  openIntermission(result + `<section class="run-board">
    <h3>${status}</h3><div id="results" aria-label="High scores"></div>
  </section>` + actions, record);
  showBoard(document.getElementById("results")!, entries.slice(0, LEADERBOARD_SIZE));
  if (state.score > 0) onResults?.(overlay, summary.name, state.score);
  document.getElementById("retry")!.onclick = () => leave(true);
}

// Only the picture advances after a fatal hit. In particular, don't add
// animation time to frames survived or let a late pickup undo the loss.
function playLifeLoss(now: number) {
  if (!loss) {
    controls.hidden = true;
    keys.clear();
    release();
    setRenderBlend(1);
    clearParticles();
    playSound("defeat");
    loss = { impact: now + (sim.train.fall ? FALL_TICKS * TICK_MS : 0), blasted: false };
  }
  const age = (now - loss.impact) / TICK_MS;
  if (!loss.blasted && age >= 0) {
    playSound("blast");
    loss.blasted = true;
  }
  if (!reducedMotion.matches) {
    renderGame(age);
    // Ease the field into the dialog backdrop as the last pixels fall.
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, age / HEAD_BURST_TICKS)) ** 2 * 0.56;
    ctx.fillStyle = BG_COLOR;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.restore();
    if (age < HEAD_BURST_TICKS) return true;
  }
  loss = undefined;
  return false;
}

function loop(now: number) {
  animId = requestAnimationFrame(loop);
  const state = sim.state;
  const running = !state.gameOver && !state.paused && !sim.waitingForNextLevel;
  const updateStart = bench ? performance.now() : 0;
  if (running)
    setRenderBlend(
      clock.advance(now, () => {
        if (state.gameOver || sim.waitingForNextLevel) return;
        if (bench) driveScene(bench.name, sim, input, benchTick++);
        const guided = sim.sector === 9 && input.target && autopilot(sim);
        stepSim(sim, input);
        // Keep a held drag anchored to the cockpit through takeoff and ejection.
        if (guided && input.target) {
          originX += sim.player.x - input.target.x;
          originY += sim.player.y - input.target.y;
          input.target.x = sim.player.x;
          input.target.y = sim.player.y;
        }
      }),
    );
  if (sim.waitingForNextLevel && !bench) {
    // Render the final frame once. Redrawing the backdrop every frame while
    // the player is away would keep running the full cloud renderer.
    if (!overlay.open) {
      renderGame();
      showNextLevel();
    }
    return;
  }
  // A bench that reaches the end of its sector just holds its last frame.
  if (state.gameOver && !bench) {
    if (runEnded || overlay.open) return;
    if (!sim.stageCleared && playLifeLoss(now)) return;
    if (canRetryLevel(sim)) showContinue();
    else void endGame();
    return;
  }
  if (running && !bench) {
    const restored = sim.sector === 3 && sim.stageCleared && sim.boss!.deathTicks >= 145;
    const train = sim.sector === 4;
    jump.hidden = whistle.hidden = fire.hidden = !train || sim.train.detached || sim.stageCleared;
    jump.disabled = whistle.disabled = fire.disabled = sim.train.route < DEPART;
    if (train && sim.train.detached && pointer !== undefined && !input.target) releaseSteering();
    controls.hidden = sim.stageCleared;
    if (!sim.stageCleared || restored)
      scoreMusic(sim.sector === 6 ? 1 : sim.sector,
        !!sim.boss || !!sim.train.phase || sim.ski.stage === 4 || sim.aspen.twins?.phase === 3 || !!sim.river.boss || !!sim.airport.boss,
        state.multiplier, restored, train && !sim.train.detached ? sim.train.speed : 0);
    const disabled = !bombReady(sim);
    const label = sim.bomb?.fuse ? "Burst" : "Bomb";
    if (bomb.textContent !== label) bomb.textContent = label;
    if (bomb.disabled !== disabled) bomb.disabled = disabled;
  }
  const renderStart = bench ? performance.now() : 0;
  renderGame();
  if (bench) {
    if (running) {
      if (benchLastFrame)
        frameStats.record(now - benchLastFrame, renderStart - updateStart, performance.now() - renderStart);
      benchLastFrame = now;
    }
    drawBenchOverlay();
  }
}

// One line of live numbers, refreshed twice a second so reading them does not
// become part of what is being measured.
function drawBenchOverlay() {
  if (!bench) return;
  if (!benchLabel || benchTick % 30 === 0) {
    const r = frameStats.report();
    const ms = (v: number) => v.toFixed(1);
    benchLabel =
      `BENCH ${bench.name} · seed ${bench.seed} · frame p50 ${ms(r.interval.p50)} p95 ${ms(r.interval.p95)} p99 ${ms(r.interval.p99)} ms` +
      ` · update ${ms(r.update.mean)} · draw ${ms(r.render.mean)} · slow ${(r.slow * 100).toFixed(1)}%` +
      ` · ${sceneEnemyCount(sim)} enemies · ${particleCount()} particles`;
  }
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.font = "12px monospace";
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(5,6,15,0.75)";
  ctx.fillRect(0, CANVAS_H - 26, CANVAS_W, 26);
  ctx.fillStyle = "#b7f3d7";
  ctx.fillText(benchLabel, 12, CANVAS_H - 9);
  ctx.restore();
}

function renderGame(burstAge?: number) {
  const {
    state,
    player,
    boss,
    sector,
    sectorFrame,
    refinery,
    transition,
    chainNotices,
    waveBanner,
    waveNumber,
    waveLabel,
    damageImmunity,
  } = sim;
  // --- Render ---
  // Base transform maps CSS-pixel world coords onto the DPR-scaled backing store.
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const shake = reducedMotion.matches ? { x: 0, y: 0 } : getShakeOffset();
  ctx.save();

  // Background
  ctx.fillStyle = BG_COLOR;
  ctx.fillRect(-10, -10, CANVAS_W + 20, CANVAS_H + 20);

  if (sector === 4 || sector === 5 || sector === 7) {
    ctx.translate(shake.x, shake.y);
    if (sector === 7) drawRiver(ctx, sim, burstAge);
    else if (sector === 5) drawSki(ctx, sim, burstAge);
    else drawTrain(ctx, sim, burstAge);
    ctx.restore();
    drawIntro(ctx, sim);
    drawCRT(ctx);
    return;
  }
  const defeat = sector === 1 && boss?.dead ? boss.deathTicks / BOSS_DEATH_TICKS : 0;
  const blast = sim.waitingForNextLevel ? 1 : transition > 0 ? 1 - transition / TRANSITION_TICKS : 0;
  const midnight = sector === 3 && !!boss && krampusPhase(boss) === 3;
  const finale = sector === 9 ? sim.airport.finish / FINALE_TICKS : sector === 6 ? sim.aspen.finish / FINALE_TICKS
    : sector === 3 && boss?.dead ? boss.deathTicks / FINALE_TICKS : 0;
  if (sector === 9) {
    drawAirportBackground(ctx, sim);
  } else if (sector === 8) {
    drawDunesLandscape(ctx, sectorFrame);
    drawStorm(ctx, sim.dunes, sectorFrame);
  } else if (sector === 6) drawAspen(ctx, sectorFrame, sim.aspen.lakeAt, finale);
  else if (sector === 3) {
    drawDenver(ctx, sectorFrame, CANVAS_W, CANVAS_H, midnight, finale);
    drawSnow(ctx, sectorFrame, CANVAS_W, CANVAS_H, midnight);
  } else if (sector === 2) drawRefineryBackground(ctx, sectorFrame, CANVAS_W, CANVAS_H, boss?.tick ?? 0);
  else drawFlatirons(ctx, CANVAS_W, CANVAS_H, sectorFrame, defeat, blast);
  if (transition > 0 || sim.waitingForNextLevel) {
    ctx.restore();
    drawCRT(ctx);
    return;
  }
  ctx.globalAlpha = 1 - defeat;
  ctx.save();
  ctx.translate(shake.x, shake.y);
  if (!sim.bomb?.fuse) drawDetonator(ctx, sim);
  if (sector === 3) drawHolidayBursts(ctx);
  ctx.restore();
  if (!finale) drawHUD(ctx, sim);
  ctx.translate(shake.x, shake.y);
  if (sector === 6) {
    drawAspenEnemies(ctx, sim.aspen.units, sectorFrame);
    if (sim.aspen.twins) drawSentinels(ctx, sim.aspen.twins);
    drawCrystals(ctx, sim.aspen.crystals, sectorFrame);
    if (finale) ctx.globalAlpha = Math.max(0, 1 - finale * 5);
  }
  if (sector === 2) drawFacilities(ctx, refinery);
  if (sector === 3) {
    if (boss) drawKrampus(ctx, boss);
    drawDenverUnits(ctx, sim.denver);
    drawBarrage(ctx, sim.ornaments);
    if (finale) ctx.globalAlpha = Math.max(0, 1 - finale * 5);
  } else if (sector === 8) {
    if (boss) drawWyrm(ctx, boss);
    drawDuneField(ctx, sim.dunes, sectorFrame);
  } else if (boss) drawBoss(ctx, boss);
  if (sector === 9) {
    drawAirportField(ctx, sim);
  } else drawPlayer(ctx, sim);
  if (damageImmunity > 0 && !finale && burstAge === undefined) {
    ctx.save();
    ctx.strokeStyle = "#8ef";
    ctx.globalAlpha = 0.45 + 0.35 * Math.sin(damageImmunity);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(renderX(player), renderY(player), player.width * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  const glow = sector === 1 ? nightfall(sectorFrame) : 1;
  drawLasers(ctx, glow);
  drawUltraLasers(ctx, glow);
  drawEnemies(ctx, state.frame);
  if (sim.bomb?.fuse) drawDetonator(ctx, sim);
  drawPowerUp(ctx, state.frame);
  if (finale) ctx.globalAlpha = 1;
  drawParticles(ctx);
  if (sector === 6) drawShards(ctx, sim.aspen.bursts);
  drawBlastRings(ctx);
  drawHealthDrop(ctx, sim);
  if (sim.gifts.length) drawGifts(ctx, sim.gifts);
  drawEnemyShots(ctx);
  if (burstAge !== undefined) drawHeadBurst(ctx, player.image, burstAge, player.x, player.y, player.width);

  ctx.restore();

  ctx.save();
  ctx.textAlign = "center";
  ctx.font = "14px Circuit, monospace";
  ctx.shadowColor = BG_COLOR;
  ctx.shadowBlur = 5;
  ctx.fillStyle = "#ffe49b";
  for (const notice of chainNotices) {
    ctx.globalAlpha = Math.min(1, notice.life / 20);
    const half = Math.min(CANVAS_W / 2, ctx.measureText(notice.text).width / 2 + 8);
    ctx.fillText(
      notice.text,
      Math.max(half, Math.min(CANVAS_W - half, notice.x)),
      Math.max(110, notice.y - (90 - notice.life) * 0.85),
      CANVAS_W - 16,
    );
  }
  ctx.restore();
  if (sector === 9) drawAirportHUD(ctx, sim);
  if (sector === 8) drawDunesHUD(ctx, sim.dunes, sectorFrame, boss);
  if (sector === 6) drawAspenChapters(ctx, sim);
  if (sector === 3 && (!boss || finale)) drawDenverChapter(ctx, sectorFrame, CANVAS_W, CANVAS_H, finale);
  if (sector === 2 && !boss) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "12px Circuit,monospace";
    ctx.fillStyle = "#b2e8dc";
    ctx.fillText(refineryChapter(sectorFrame), CANVAS_W / 2, 86, CANVAS_W - 205);
    // Show the hint only while a supply ship is on screen. Its own pickup
    // label takes over once it breaks apart.
    if (refinery.units.some((unit) => unit.kind === "carrier" && unit.x < CANVAS_W)) {
      const hint = "DESTROY SUPPLY SHIP FOR SPREAD + REPAIR";
      const y = CANVAS_H - (matchMedia("(pointer:coarse)").matches ? 120 : 26);
      const width = Math.min(CANVAS_W - 32, ctx.measureText(hint).width);
      ctx.fillStyle = "#090822de";
      ctx.fillRect((CANVAS_W - width) / 2 - 10, y - 17, width + 20, 25);
      ctx.fillStyle = "#b4ffcd";
      ctx.fillText(hint, CANVAS_W / 2, y, width);
    }
    ctx.restore();
  }
  if (waveBanner > 0) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "14px Circuit, monospace";
    ctx.fillStyle = "#a7dfff";
    ctx.globalAlpha = Math.min(1, waveBanner / 20);
    ctx.fillText(`WAVE ${waveNumber} · ${waveLabel}`, CANVAS_W / 2, 92, CANVAS_W - 205);
    ctx.restore();
  }
  drawIntro(ctx, sim);
  drawCRT(ctx);
}
