import { campaign, collection, route, type Sector } from "./campaign";
import { drawColorado, width, height, stopPoint, journey } from "./colorado-view";
import { drawTitleSky, reducedMotion } from "./flatirons-view";
import { drawClearedLocation, drawTakeover } from "./takeover-view";
import { stops, victoryFilm, type Film } from "./cinematic";
import { playCinematic } from "./cinematic-view";
import type { Pilot } from "./types";
import "./level-select.css";

interface MapOptions {
  pilot: Pilot;
  intro?: boolean;
  preview: boolean;
  initial?: Sector;
  win?: { level: Sector; score: number; repair: string; reward: string };
  play: (level: Sector) => void;
  menu: () => void;
}

const lock = '<path d="M2 5V2h1V1h1V0h4v1h1v1h1v3h1v7H1V5zm2 0h4V2H4zm1 2v3h2V7z" fill-rule="evenodd"/>';
const check = '<path d="M0 5h2v1h1v1h2V6h1V5h1V4h1V3h1V2h3v3h-1v1h-1v1H9v1H8v1H7v1H6v1H3v-1H2V9H1V8H0z"/>';

function position([x, y]: [number, number]) {
  return { left: x * 100 / width + "%", top: y * 100 / height + "%" };
}

export function showMap({ pilot, intro = false, preview, initial, win, play, menu }: MapOptions) {
  const dialog = document.querySelector<HTMLDialogElement>("#intermission")!;
  const progress = campaign(collection());
  const start = intro ? 1 : preview && initial ? initial : progress.destination;
  const target = win && win.level !== 9 ? route[win.level] : start;
  const cleared = preview ? win?.level ?? 0 : progress.cleared;
  const locked = (level: Sector) => !preview && !progress.canPlay(level);
  let current = target;
  dialog.classList.add("campaign-map");
  dialog.setAttribute("aria-label", "Colorado level map");
  dialog.innerHTML = `
    <div class="backdrop" aria-hidden="true"></div>
    <div class="atlas">
      <header>
        <button id="menu">Menu</button>
        <h2>
          <svg viewBox="0 0 30 20" aria-hidden="true">
            <path fill="var(--flag-blue)" d="M0 0h30v20H0z"/>
            <path fill="var(--shade-glint)" d="M0 7h30v6H0z"/>
            <path fill="var(--flag-red)" d="M20 7h-5v6h5v2h-2v2h-3v1H9v-1H7v-2H5v-2H4V7h1V5h2V3h2V2h6v1h3v2h2z"/>
            <path fill="var(--gold)" d="M10 6h4v1h2v6h-2v1h-4v-1H8V7h2z"/>
          </svg>
          Colorado
        </h2>
        <div class="progress">${preview ? "Playtest" : cleared === route.length ? "Colorado saved" : `${cleared}/${route.length} <span>portals </span>closed`}
          <div aria-hidden="true">${route.map(level => `<i class="${level <= cleared ? "lit" : ""}"></i>`).join("")}</div>
        </div>
      </header>
      ${win ? `<div class="win-strip" role="status">
        <b>Portal 0${win.level} closed</b> <span>${win.reward}</span>
        <span>${win.score.toLocaleString()} pts</span> <span>${win.repair}</span>
      </div>` : ""}
      <div class="atlas-layout">
        <div class="map-field">
          <div class="terrain" role="group" aria-label="Levels in route order">
            <canvas width="${width}" height="${height}" aria-hidden="true"></canvas>
            <div class="marker"><img alt=""></div>
          </div>
        </div>
        <section class="briefing">
          <div class="caption" aria-live="polite" aria-atomic="true">
            <div class="level-meta"><span></span><strong></strong></div>
            <h3></h3>
          </div>
          <canvas width="320" height="144" aria-hidden="true"></canvas>
          <p class="story"></p>
          <div class="map-actions">
            <button class="primary" id="map-play"></button>
            <button id="replay-scene">Replay<br>scene</button>
          </div>
        </section>
      </div>
      <footer class="keys"><span><kbd>← →</kbd> Move head</span><span><kbd>Enter</kbd> Play</span><span><kbd>Esc</kbd> Menu</span></footer>
      <footer class="touch">Tap a stop or drag your head</footer>
    </div>`;
  const backdrop = dialog.querySelector<HTMLElement>(".backdrop")!;
  const board = dialog.querySelector<HTMLElement>(".terrain")!;
  const marker = board.querySelector<HTMLElement>(".marker")!;
  marker.querySelector("img")!.src = pilot.image.src;
  const terrain = board.querySelector("canvas")!.getContext("2d")!;
  const scene = dialog.querySelector<HTMLCanvasElement>(".briefing canvas")!.getContext("2d")!;
  const light = () => document.documentElement.dataset.theme === "light";
  const action = dialog.querySelector<HTMLButtonElement>("#map-play")!;
  const replay = dialog.querySelector<HTMLButtonElement>("#replay-scene")!;

  const buttons = route.map(level => {
    const button = document.createElement("button");
    const done = level <= cleared;
    button.className = "stop" + (done ? " cleared" : locked(level) ? " locked" : " ready");
    const name = stops[level].name;
    const status = done ? "cleared" : locked(level) ? "locked" : "open";
    button.setAttribute("aria-label", `Level ${level}, ${name}, ${status}`);
    button.innerHTML = `<span class="pin">${level}
      ${done || locked(level) ? `<svg aria-hidden="true" viewBox="0 0 12 12">${done ? check : lock}</svg>` : ""}
      </span><span class="place">${name}</span>`;
    Object.assign(button.style, position(stopPoint(level)));
    button.onclick = () => select(level);
    board.append(button);
    return button;
  });

  let frame = 0;
  function previewScene(animate: boolean) {
    cancelAnimationFrame(frame);
    if (current <= cleared) {
      drawClearedLocation(scene, current, light());
      return;
    }
    const began = performance.now();
    const step = (now: number) => {
      const t = !animate || reducedMotion.matches ? 1 : Math.max(0, Math.min(1, (now - began) / 3400));
      drawTakeover(scene, current, t, light());
      if (t < 1) frame = requestAnimationFrame(step);
    };
    step(began);
  }

  // The title sky tiles to the viewport. Only its layers need rebuilding on
  // rotation. The map, route and pilot scale together on the same pixel grid.
  const resize = new ResizeObserver(() => {
    backdrop.replaceChildren();
    drawTitleSky(backdrop)(0);
  });
  function draw() {
    if (reducedMotion.matches) marker.getAnimations().forEach(animation => animation.cancel());
    drawColorado(terrain, light(), cleared);
    previewScene(false);
  }
  const themeChange = new MutationObserver(draw);
  themeChange.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  reducedMotion.addEventListener("change", draw);
  function placePilot(level: Sector) {
    marker.classList.toggle("on-train", level === 4);
    Object.assign(marker.style, position(stopPoint(level)));
  }

  function travel(from: Sector, to: Sector, afterWin = false) {
    marker.getAnimations().forEach(animation => animation.cancel());
    // The pilot parks to the left of the train to clear the nearby pins.
    const train = from === 4 || to === 4;
    const origin = train ? getComputedStyle(marker).transform : "";
    placePilot(to);
    if (reducedMotion.matches || from === to) return;
    const points = journey(from, to);
    const distances = [0];
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i - 1];
      distances.push(distances[i - 1] + Math.hypot(points[i][0] - x, points[i][1] - y));
    }
    const length = distances[distances.length - 1];
    const frames: Keyframe[] = points.map((point, i) => ({ ...position(point), offset: distances[i] / length }));
    if (train) {
      frames[0].transform = origin;
      frames[frames.length - 1].transform = getComputedStyle(marker).transform;
    }
    marker.animate(frames, {
      duration: afterWin ? 800 + length * 3 : Math.min(900, 220 + length * 2),
      easing: "ease-in-out",
    });
  }

  function screenScene(film: Film) {
    if (film.kind === "preview") previewScene(false);
    if (film.kind === "closure") placePilot(film.level);
    if (film.kind === "opening") marker.hidden = true;
    playCinematic(dialog, pilot, film, skipped => {
      marker.hidden = false;
      if (skipped || reducedMotion.matches) placePilot(current);
      else if (film.kind === "closure") travel(film.level, current, true);
      else if (film.kind === "opening") marker.animate([
        { translate: "0 -150%", opacity: 0 }, { translate: "0 0", opacity: 1 },
      ], { duration: 460, easing: "ease-out" });
      buttons[current - 1].focus({ preventScroll: true });
    });
  }
  replay.onclick = () => screenScene({ kind: "preview", level: current });

  function closeMap() {
    resize.disconnect();
    themeChange.disconnect();
    reducedMotion.removeEventListener("change", draw);
    cancelAnimationFrame(frame);
    dialog.onkeydown = dialog.oncancel = null;
    dialog.close();
    dialog.classList.remove("campaign-map");
    dialog.setAttribute("aria-label", "Game options");
    dialog.replaceChildren();
  }
  function back() {
    closeMap();
    menu();
  }
  dialog.oncancel = (event) => {
    event.preventDefault();
    back();
  };
  dialog.querySelector<HTMLButtonElement>("#menu")!.onclick = back;

  function playable() {
    return !locked(current) && (!win || current === target);
  }
  function launch() {
    if (!playable()) return;
    const level = current;
    const startLevel = () => {
      closeMap();
      play(level);
    };
    // Direct playtest jumps still go straight to gameplay.
    if (preview && !win) return startLevel();
    cancelAnimationFrame(frame);
    playCinematic(dialog, pilot, { kind: "launch", level }, startLevel);
  }
  action.onclick = () => playable() ? launch() : select(target);
  function select(level: Sector, animate = true) {
    if (animate) travel(current, level);
    else placePilot(level);
    current = level;
    for (const [i, node] of buttons.entries()) {
      const selected = i + 1 === current;
      node.tabIndex = selected ? 0 : -1;
      node.setAttribute("aria-pressed", String(selected));
    }
    const button = buttons[level - 1];
    if (dialog.open) button.focus({ preventScroll: true });
    else button.autofocus = true;
    dialog.querySelector(".level-meta span")!.textContent = `Level 0${level}`;
    dialog.querySelector(".level-meta strong")!.textContent = locked(level) ? `Locked · Beat 0${progress.destination}`
      : level <= cleared ? "Portal closed" : win && level === target ? "Up next" : "Portal open";
    dialog.querySelector("h3")!.textContent = stops[level].name;
    dialog.querySelector(".story")!.textContent = level <= cleared ? stops[level].cleared : stops[level].encounter;
    action.classList.toggle("primary", playable());
    action.textContent = !playable() ? `Back to 0${target}` : win ? "Next level" : level <= cleared ? "Replay level" : "Play level";
    previewScene(animate);
  }

  // Let the pilot follow the pointer freely, then snap to the nearest stop.
  marker.onpointerdown = down => {
    if (!down.isPrimary || down.button !== 0) return;
    const bounds = board.getBoundingClientRect();
    marker.setPointerCapture(down.pointerId);
    marker.getAnimations().forEach(animation => animation.cancel());
    let nearest = current;
    marker.onpointermove = move => {
      if (move.pointerId !== down.pointerId) return;
      if (Math.hypot(move.clientX - down.clientX, move.clientY - down.clientY) < 4) return;
      const x = Math.max(0, Math.min(1, (move.clientX - bounds.left) / bounds.width)) * width;
      const y = Math.max(0, Math.min(1, (move.clientY - bounds.top) / bounds.height)) * height;
      Object.assign(marker.style, position([x, y + 18]));
      let distance = Infinity;
      for (const level of route) {
        const [a, b] = stopPoint(level);
        const delta = Math.hypot(x - a, y - b);
        if (delta < distance) {
          distance = delta;
          nearest = level;
        }
      }
    };
    marker.onpointercancel = () => { nearest = current; };
    marker.onlostpointercapture = () => {
      marker.onpointermove = marker.onpointercancel = null;
      select(nearest, false);
    };
  };
  dialog.onkeydown = event => {
    if (dialog.querySelector(".cinema") || event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key.toLowerCase();
    const direction = ["arrowleft", "arrowup", "a", "w"].includes(key) ? -1
      : ["arrowright", "arrowdown", "d", "s"].includes(key) ? 1 : 0;
    if (direction || key === "home" || key === "end") {
      event.preventDefault();
      const next = key === "home" ? 1 : key === "end" ? 9 : route[current - 1 + direction];
      if (next && next !== current) select(next);
    } else if (board.contains(event.target as Node) && (key === "enter" || key === " ")) {
      event.preventDefault();
      if (!event.repeat) launch();
    }
  };
  select(current, false);
  dialog.showModal();
  drawColorado(terrain, light(), cleared);
  resize.observe(backdrop);
  if (intro) screenScene({ kind: "opening", level: 1 });
  else if (win) {
    const film = victoryFilm(win.level);
    if (film) screenScene(film);
    else travel(win.level, current, true);
  }
}
