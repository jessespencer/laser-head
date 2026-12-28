import { musicMuted, openingMusic, titleMusic, toggleMusic, unlockAudio } from "./audio";
import type { Pilot } from "./types";
import { encounterMs, filmFrame, openingMs, type Film } from "./cinematic";
import { sceneSize } from "./denver-sky-view";
import { reducedMotion } from "./flatirons-view";
import { defenderPose, drawPrologue } from "./prologue-view";
import { drawPortalClosure, drawTakeover, portalCenter } from "./takeover-view";
import "./cinematic.css";

function ease(value: number) {
  const x = Math.max(0, Math.min(1, value));
  return x * x * (3 - 2 * x);
}

// A victory returns to the cleared pin even though the next stop is selected.
function camera(c: CanvasRenderingContext2D, board: HTMLElement, screen: HTMLElement, film: Film) {
  const { canvas } = c;
  const { width, height } = sceneSize(c);
  const target = board.querySelectorAll<HTMLElement>(".stop")[film.level - 1];
  board.style.transform = "";
  const pin = target.getBoundingClientRect();
  const view = canvas.getBoundingClientRect();
  const focus = film.kind === "opening" ? defenderPose(width, height)
    : film.kind === "closure" ? { x: width / 2, y: height / 2 } : portalCenter(width, height);
  const x = view.width * focus.x / width;
  const y = view.height * focus.y / height;
  const dx = pin.left + pin.width / 2 - x;
  const dy = pin.top + pin.height / 2 - y;
  const radius = Math.hypot(view.width - x, Math.max(y, view.height - y));
  const inner = Math.min(x, y, view.height - y) - 1;
  canvas.style.transformOrigin = `${x}px ${y}px`;
  board.style.transformOrigin = `${target.style.left} ${target.style.top}`;

  return (zoom: number) => {
    // Keep the scene still until the iris fits inside all four edges. Then
    // its silhouette stays round as it shrinks into the selected map pin.
    const pan = ease((zoom - 0.34) / 0.66);
    const iris = 1 - ease((zoom - 0.34) / 0.42);
    const radiusNow = (radius - inner) * (1 - ease(zoom / 0.34)) + inner * iris;
    screen.style.setProperty("--matte", String(1 - ease((zoom - 0.16) / 0.24)));
    screen.style.setProperty("--caption", String(1 - ease(zoom / 0.16)));
    canvas.style.transform = `translate(${dx * pan}px, ${dy * pan}px) scale(${0.12 + 0.88 * iris})`;
    canvas.style.clipPath = `circle(${radiusNow}px at ${x}px ${y}px)`;
    const remaining = 1 - pan;
    board.style.transform = `translate(${-dx * remaining}px,${-dy * remaining}px) scale(${1 + 2.5 * remaining ** 2})`;
    screen.parentElement!.style.setProperty("--map-ui", String(ease((zoom - 0.83) / 0.17)));
  };
}

// A stepped shutter separates locations. Match cuts within the airport and
// lake sequences keep the portals moving continuously.
function shutter(c: CanvasRenderingContext2D, amount: number) {
  const { width, height } = sceneSize(c);
  c.fillStyle = "black";
  for (let x = 0; x < width; x += 6) {
    const h = Math.ceil(height * ease(amount * 1.35 - 0.35 * x / width) / 2);
    c.fillRect(x, 0, 6, h);
    c.fillRect(width - x - 6, height - h, 6, h);
  }
}

export function playCinematic(
  dialog: HTMLDialogElement, pilot: Pilot, film: Film,
  finish: (skipped: boolean) => void,
) {
  const { kind, level } = film;
  const intro = kind === "opening";
  const launch = kind === "launch";
  const scored = intro || launch;
  const atlas = dialog.querySelector<HTMLElement>(".atlas")!;
  const board = atlas.querySelector<HTMLElement>(".terrain")!;
  const screen = document.createElement("section");
  screen.className = "cinema";
  screen.tabIndex = -1;
  screen.setAttribute("aria-label", intro ? "Opening story" : kind === "closure" ? "Portal closing" : "Boss encounter");
  screen.innerHTML = `
    <canvas aria-hidden="true"></canvas>
    <div class="lower-third">
      <p role="status" aria-atomic="true"></p>
      <nav aria-label="Scene controls">
        ${scored ? '<button id="scene-music" aria-keyshortcuts="N"></button>' : ""}
        <button id="pause-scene">Pause</button>
        <button id="skip-scene">Skip to ${launch ? "level" : "map"}</button>
      </nav>
    </div>`;
  dialog.append(screen);
  atlas.inert = true;
  dialog.scrollTop = 0;
  screen.focus({ preventScroll: true });
  const canvas = screen.querySelector("canvas")!;
  const context = canvas.getContext("2d", { alpha: false })!;
  const caption = screen.querySelector("p")!;
  const pause = screen.querySelector<HTMLButtonElement>("#pause-scene")!;
  const skip = screen.querySelector<HTMLButtonElement>("#skip-scene")!;
  const events = new AbortController();
  const { signal } = events;
  let elapsed = 0;
  let last = 0;
  let frame = 0;
  let paused = false;
  let pullBack: ReturnType<typeof camera> | undefined;

  // Time the score’s final chord to the end of each level introduction.
  const offset = launch ? openingMs - encounterMs(level) : 0;
  const score = scored ? openingMusic(() => offset + elapsed) : undefined;
  const music = screen.querySelector<HTMLButtonElement>("#scene-music");
  if (music) {
    titleMusic(false);
    const label = () => { music.textContent = musicMuted() ? "Music off" : "Music on"; };
    label();
    music.onclick = () => {
      unlockAudio();
      toggleMusic();
      label();
      void score?.(!paused && !document.hidden);
    };
  }

  function end(skipped: boolean) {
    if (signal.aborted) return;
    events.abort();
    void score?.(false);
    if (intro) titleMusic(!document.hidden);
    cancelAnimationFrame(frame);
    screen.remove();
    board.style.transform = board.style.transformOrigin = "";
    dialog.style.removeProperty("--map-ui");
    atlas.inert = false;
    finish(skipped);
  }

  function paint(redraw = false) {
    const still = reducedMotion.matches;
    const scene = filmFrame(film, elapsed, still);
    const { shot, t, caption: line, zoom } = scene;
    if (launch && elapsed >= encounterMs(level)) return end(false);
    if (zoom >= 1 || (still && !intro && zoom > 0)) return end(false);
    if (still && !redraw && caption.textContent === line) return;
    if (!pullBack) {
      const light = document.documentElement.dataset.theme === "light";
      if (caption.textContent !== line) {
        caption.textContent = line;
        caption.dataset.emphasis = scene.emphasis ?? "";
      }
      if (scene.shot === "closure") drawPortalClosure(context, scene.sector, t, light);
      else if (scene.shot === null) drawTakeover(context, level, t, light);
      else drawPrologue(context, scene.shot, t, light, pilot.image, pilot.eyeOffsets);
      if (!still && shot !== "closure") {
        if (shot !== 1 && shot !== 3 && t < 0.08) shutter(context, 1 - t / 0.08);
        if (shot === 1 && t > 0.94) shutter(context, (t - 0.94) / 0.06);
        if (launch && t > 0.96) {
          const close = (t - 0.96) / 0.04;
          shutter(context, close);
          screen.style.setProperty("--caption", String(1 - ease(close)));
        }
      }
    }
    if (!still && zoom > 0) {
      pullBack ??= camera(context, board, screen, film);
      pullBack(zoom);
    }
  }

  function resize() {
    canvas.style.transform = canvas.style.clipPath = "";
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    const width = Math.max(192, Math.min(480, Math.round(144 * aspect)));
    // Give the opening camera room to move between art pixels. Keep the
    // logical composition and cap the backing store on high-density screens.
    const scale = intro ? Math.min(4, Math.max(2, Math.ceil(canvas.clientWidth * devicePixelRatio / width))) : 2;
    canvas.width = width * scale;
    canvas.height = Math.round(width / aspect) * scale;
    context.scale(scale, scale);
    pullBack = undefined;
    paint(true);
  }
  function tick(now: number) {
    if (last) elapsed += Math.max(0, now - last);
    last = now;
    paint();
    if (!signal.aborted) frame = requestAnimationFrame(tick);
  }
  function syncClock() {
    cancelAnimationFrame(frame);
    last = 0;
    const playing = !paused && !document.hidden;
    void score?.(playing);
    if (playing) frame = requestAnimationFrame(tick);
  }
  function toggle() {
    if (pullBack) return;
    paused = !paused;
    pause.textContent = paused ? "Resume" : "Pause";
    syncClock();
  }
  pause.onclick = toggle;
  skip.onclick = () => end(true);
  screen.onkeydown = event => {
    event.stopPropagation();
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (!["escape", "enter", " ", "p", "n"].includes(key)) return;
    event.preventDefault();
    if (event.repeat) return;
    if (key === "n") music?.click();
    else if ((key === "enter" || key === " ") && event.target instanceof HTMLButtonElement) event.target.click();
    else if (key === "escape" || key === "enter") end(true);
    else toggle();
  };
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    end(true);
  }, { capture: true, signal });
  document.addEventListener("visibilitychange", syncClock, { signal });
  window.addEventListener("resize", resize, { signal });
  reducedMotion.addEventListener("change", resize, { signal });
  resize();
  syncClock();
}
