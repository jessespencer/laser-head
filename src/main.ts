import { confirmedAge, rememberAge } from "./eligibility";
import type { WorldBoard } from "./world";
import { accountId, accountsEnabled, api } from "./account";
import { bootProfile, recordStats, syncProfile } from "./profile";
import { profileButton, showProfile } from "./profile-view";
import { extractHead } from "./extract-head";
import { bindPortraitConsent, bindClearPhotos } from "./portrait-consent";
import { playtest, startGame } from "./game";
import { showMap } from "./level-select";
import { campaign, collection, route } from "./campaign";
import type { Sim } from "./sim";
import { isSceneName } from "./stress";
import { bindGuestRestore, renderWorld, bindWorldPost, type WorldPilot } from "./world-view";
import { drawTitleSky, reducedMotion } from "./flatirons-view";
import { loadingOwl } from "./aspen-sprites-view";
import { drawMarquee } from "./marquee-view";
import { defaultSprite, drawLaserFrame, laserPreview, pilotCanvas, pilotPixels, portrait, spriteImage, spriteSize } from "./avatar-view";
import { unpackPixels } from "./pilot-pixels";
import { readPilot, savePilot } from "./saved-pilot";
import type { EyeOffsets, Pilot } from "./types";
import { unlockAudio, soundMuted, toggleSound, musicMuted, toggleMusic, titleMusic } from "./audio";

import "./player-pages.css";

const privacyLink = document.querySelector<HTMLAnchorElement>("#game-info a")!;
const uploadScreen = document.getElementById("upload-screen")!;
const canvas = document.getElementById("game-canvas") as HTMLCanvasElement;

let selectedPilot: Pilot | null = null;
let sawOpening = false;
let uploaded: (Pilot & { preview: string; eyeOffsets: EyeOffsets }) | null = null;
let remembered = false;
const preview = playtest ? new URLSearchParams(location.search).get("playtest") : null;
let startingLevel: Sim["sector"] = preview === "airport" ? 9 : preview === "dunes" ? 8 : preview === "river" ? 7
  : preview === "aspen" ? 6 : preview === "ski" ? 5 : preview === "train" ? 4 : playtest ? 3 : 1;

const themeIcons: Record<string, string> = {
  system: "M4 1h4v1h2v2h1v4h-1v2H8v1H4v-1H2V8H1V4h1V2h2z M6 2v8h2V9h1V8h1V4H9V3H8V2z",
  light:
    "M5 0h2v2H5z M5 10h2v2H5z M0 5h2v2H0z M10 5h2v2h-2z M1 1h2v2H1z M9 1h2v2H9z M1 9h2v2H1z M9 9h2v2H9z M4 3h4v1h1v4H8v1H4V8H3V4h1z",
  dark: "M4 1h3v1H5v4h1v1h1v1h3V7h1v2h-1v1H8v1H4v-1H2V8H1V4h1V2h2z M9 1h1v1h1v1h-1v1H9V3H8V2h1z",
};
const infoIcon = "M4 0h4v1h2v1h1v2h1v4h-1v2h-1v1H8v1H4v-1H2v-1H1V8H0V4h1V2h1V1h2z M4 1v1H2v2H1v4h1v2h2v1h4v-1h2V8h1V4h-1V2H8V1z M5 2h2v2H5z M4 5h3v3h1v1H4V8h1V6H4z";
const speaker = "M0 4h2V3h1V2h1V1h2v10H4v-1H3V9H2V8H0z";
const waves = "M7 4h1v1h1v2H8v1H7z M9 2h1v1h1v1h1v4h-1v1h-1v1H9V9h1V8h1V4h-1V3H9z";
const notes = "M3 2h4V1h4v8h-1v1H7V9H6V7h1V6h2V4H7v1H5v6H4v1H1v-1H0V9h1V8h2z";
const singleNote = "M3 1h3v2H5v8H4v1H1v-1H0V9h1V8h2z";
const muteX = "M7 4h1v1h1v1h1V5h1V4h1v2h-1v1h1v2h-1V8h-1V7H9v1H8v1H7V7h1V6H7z";

function iconButton(id: string, label: string, path = "") {
  return `<button id="${id}" class="icon-button" aria-label="${label}" ${id === "about" ? 'aria-haspopup="dialog"' : ""}>
    <svg viewBox="0 0 12 12" aria-hidden="true"><path fill-rule="evenodd" d="${path}"/></svg>
    <span role="tooltip">${label}</span>
  </button>`;
}

function setAudioIcon(button: HTMLElement, muted: boolean, on: string, off: string) {
  button.setAttribute("aria-pressed", String(!muted));
  button.querySelector("path")!.setAttribute("d", muted ? off + muteX : on);
  button.querySelector("span")!.textContent = muted ? "Off" : "On";
}

const themes = Object.keys(themeIcons);
const preference = matchMedia("(prefers-color-scheme: light)");
let theme = "system";
try {
  const saved = localStorage.getItem("laserhead.theme");
  if (saved && themes.includes(saved)) theme = saved;
} catch {
  /* session only */
}

function applyTheme() {
  document.documentElement.dataset.theme =
    theme === "system" ? (preference.matches ? "light" : "dark") : theme;
}
preference.addEventListener("change", applyTheme);

function syncTitleMusic() {
  titleMusic(!document.hidden && uploadScreen.style.display !== "none" &&
    !!document.getElementById("play-btn") && !document.getElementById("scene-music"));
}
document.addEventListener("visibilitychange", syncTitleMusic);
uploadScreen.addEventListener("click", syncTitleMusic);

let titleTimer: number;
let paintTitle: ((t: number) => void) | null = null;

function syncTitleAnimation() {
  clearInterval(titleTimer);
  if (!paintTitle || document.hidden || document.querySelector(".campaign-map")) return;
  paintTitle(0);
  if (!reducedMotion.matches) {
    const start = performance.now();
    titleTimer = window.setInterval(() => paintTitle?.((performance.now() - start) / 1000), 1000 / 12);
  }
}
document.addEventListener("visibilitychange", syncTitleAnimation);
reducedMotion.addEventListener("change", syncTitleAnimation);

function stopTitle() {
  paintTitle = null;
  clearInterval(titleTimer);
  titleMusic(false);
}

function worldPilot(): WorldPilot {
  if (!uploaded) return "default";
  return selectedPilot === uploaded ? uploaded : null;
}

function bindSettings() {
  const choices = uploadScreen.querySelectorAll<HTMLButtonElement>("#theme button");
  const sound = document.getElementById("sound")!;
  const music = document.getElementById("music")!;
  function labels() {
    for (const choice of choices) choice.setAttribute("aria-pressed", String(choice.value === theme));
    setAudioIcon(sound, soundMuted(), speaker + waves, speaker);
    setAudioIcon(music, musicMuted(), notes, singleNote);
  }
  labels();
  for (const button of uploadScreen.querySelectorAll<HTMLButtonElement>(".icon-button")) {
    button.onpointerenter = button.onfocus = () => button.removeAttribute("data-dismissed");
  }
  for (const choice of choices) choice.onclick = () => {
    theme = choice.value;
    try {
      localStorage.setItem("laserhead.theme", theme);
    } catch {
      /* session only */
    }
    applyTheme();
    labels();
  };
  sound.onclick = () => {
    unlockAudio();
    toggleSound();
    labels();
  };
  music.onclick = () => {
    toggleMusic();
    labels();
  };

  return labels;
}

const cornerLinks = `${iconButton("about", "About", infoIcon)}<a class="tip-jar" href="https://ko-fi.com/jessewspencer" target="_blank" rel="noopener noreferrer"
           aria-label="Tip jar (opens in a new tab)">
          <svg viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges">
            <path fill="var(--ink)" d="M5 0h6v1h2v2h2v2h1v6h-1v2h-2v2h-2v1H5v-1H3v-2H1v-2H0V5h1V3h2V1h2z"/>
            <path fill="var(--gold-edge)" d="M5 1h6v1h2v2h1v1h1v6h-1v1h-1v2h-2v1H5v-1H3v-2H2v-1H1V5h1V4h1V2h2z"/>
            <path fill="var(--gold)" d="M5 1h6v1h1v1h1v2h1v5h-1v2h-2v1H5v-1H3v-2H2V5h1V3h2z"/>
            <path fill="var(--gold-edge)" d="M7 4h2v7H7V6H6V5h1z"/>
            <path fill="var(--beam)" d="M5 2h5v1H5v2H4v2H3V5h1V3h1z"/>
            <path class="glint" fill="var(--shade-glint)" d="M12 0h1v2h2v1h-2v2h-1V3h-2V2h2z"/>
          </svg>
          Tip jar
        </a>`;

function gameHeader() {
  return `
      <header class="game-header">
        <button id="home">Play Game</button>
        <button id="scores">
          <svg viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges">
            <path fill="var(--ink)" fill-rule="evenodd" d="M3 0h10v1h3v5h-1v1h-1v1h-2v1h-1v1H9v2h3v1h1v3H3v-3h1v-1h3v-2H5V9H4V8H2V7H1V6H0V1h3z M2 3v2h1V3z M13 3v2h1V3z"/>
            <path fill="var(--gold-edge)" fill-rule="evenodd" d="M4 1h8v1h3v4h-1v1h-3v1h-1v1H9v4H7V9H6V8H5V7H2V6H1V2h3z M2 3v2h1v1h1V3z M12 3v3h1V5h1V3z M4 13h8v2H4z"/>
            <path fill="var(--gold)" d="M4 1h8v2h-1v3h-1v1H9v1H6V7H5V3H4z M7 9h1v3H7z M5 13h6v1H5z"/>
            <path fill="var(--beam)" d="M4 1h8v1H4z M6 3h1v3H6z M1 2h3v1H1z M12 2h3v1h-3z"/>
          </svg>
          Leaderboard
        </button>
        <div class="home-account"></div>
        <button id="story" class="icon-button" aria-label="Story" aria-haspopup="dialog">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path fill-rule="evenodd" d="M0 2h6v1h4V2h6v11h-5v1H5v-1H0zM2 4v7h4v1h1V5H5V4zm12 0h-3v1H9v7h1v-1h4z"/></svg>
          <span>Story</span><span role="tooltip">Story</span>
        </button>
        <button id="settings" class="icon-button" aria-label="Settings" aria-controls="cabinet-settings" aria-expanded="false">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path fill-rule="evenodd" d="M6 0h4v2h2V1h2v1h1v2h-1v2h2v4h-2v2h1v2h-1v1h-2v-1h-2v2H6v-2H4v1H2v-1H1v-2h1v-2H0V6h2V4H1V2h1V1h2v1h2zM6 5v1H5v4h1v1h4v-1h1V6h-1V5z"/></svg>
          <span role="tooltip">Settings</span>
        </button>
        <nav id="cabinet-settings" aria-label="Cabinet settings">
          <h2>Settings</h2>
          <button id="sound" aria-label="Sound effects"><svg viewBox="0 0 12 12" aria-hidden="true"><path/></svg>Sound effects<span></span></button>
          <button id="music" aria-label="Music"><svg viewBox="0 0 12 12" aria-hidden="true"><path/></svg>Music<span></span></button>
          <div id="theme" role="group" aria-label="Theme">
            <strong>Theme</strong>
            ${themes.map(value => `<button value="${value}"><svg viewBox="0 0 12 12" aria-hidden="true"><path fill-rule="evenodd" d="${themeIcons[value]}"/></svg>${value}</button>`).join("")}
          </div>
        </nav>
      </header>
      <dialog id="credits" aria-labelledby="credits-title">
        <h2 id="credits-title">Laser Head</h2>
        <p>Version ${import.meta.env.VITE_GAME_VERSION}</p>
        <p>Created by <strong>Jesse Spencer</strong><br>
          <a href="https://jessespencer.dev/" target="_blank" rel="noopener">jessespencer.dev</a>
        </p>
        <p>Laser Circuit pixel font<br>Sound and music made with Web Audio</p>
        <p>Portraits use MediaPipe Tasks Vision and Selfie Multiclass on your device.</p>
        <div class="credits-links">
          <a href="${import.meta.env.BASE_URL}third-party-notices.txt" target="_blank" rel="noopener">
            Licenses and credits
          </a>
        </div>
        <button type="button" id="clear-scores-photos" aria-haspopup="dialog" hidden>Clear portraits</button>
        ${!accountId ? '<button type="button" id="restore-guest" aria-haspopup="dialog">Restore guest entry</button>' : ""}
        <form method="dialog"><button class="back-action" autofocus>Back</button></form>
      </dialog>
`;
}

function closeSettings(event: Event) {
  if (event.target instanceof Element && event.target.closest("#settings, #cabinet-settings")) return;
  document.querySelector('#settings[aria-expanded="true"]')?.setAttribute("aria-expanded", "false");
}
document.addEventListener("pointerdown", closeSettings);
document.addEventListener("focusin", closeSettings);

function bindHeader(active: "home" | "profile" | "world") {
  uploadScreen.querySelector(".credits-links")!.append(privacyLink);
  const settings = document.getElementById("settings")!;
  settings.onclick = () => settings.setAttribute("aria-expanded", String(settings.getAttribute("aria-expanded") !== "true"));
  const home = document.getElementById("home")!;
  home.onclick = () => { location.hash = ""; };
  const labels = bindSettings();
  const scores = document.getElementById("scores")!;
  const credits = document.querySelector<HTMLDialogElement>("#credits")!;
  document.getElementById("about")!.onclick = () => credits.showModal();
  if (!accountId) bindGuestRestore(document.getElementById("restore-guest")!);
  scores.onclick = () => { location.hash = "world"; };
  if (!playtest) profileButton(uploadScreen.querySelector(".home-account")!, "home", () => { location.hash = "profile"; });
  bindClearPhotos(credits, () => {
    uploaded?.image.removeAttribute("src");
    uploaded = null;
    remembered = false;
    selectedPilot = null;
    showPage();
    document.getElementById("drop-zone")?.focus();
  });

  const current = active === "home" ? home : active === "world" ? scores : uploadScreen.querySelector(".profile-trigger");
  current?.setAttribute("aria-current", "page");
  if (active !== "home") document.getElementById("story")!.onclick = () => { location.hash = "story"; };
  return labels;
}

function showUploadScreen() {
  const progress = campaign(collection());
  canvas.style.display = "none";
  uploadScreen.style.display = "grid";
  uploadScreen.innerHTML = `
    <section class="cabinet">
      <div class="backdrop" aria-hidden="true"></div>
      ${gameHeader()}
      <div class="stage">
        <h1 class="scene" aria-label="Laser Head">
          <picture>
            <source media="(prefers-reduced-motion: reduce)">
            <img class="pilot" alt="Selected pilot">
          </picture>
          <canvas id="logo" aria-hidden="true"></canvas>
        </h1>
        <div class="actions">
          <button class="primary" id="play-btn" aria-haspopup="dialog">
            <svg viewBox="0 0 8 8" aria-hidden="true"><path d="M1 0h1v1h2v1h2v1h2v2H6v1H4v1H2v1H1z"/></svg>
            ${progress.cleared === route.length ? "Replay" : progress.cleared > 0 ? "Continue" : "Start"} Quest
          </button>
          <button id="drop-zone">
            <svg viewBox="0 0 8 8" aria-hidden="true"><path d="M3 0h2v3h3v2H5v3H3V5H0V3h3z"/></svg>
            ${uploaded ? "New photo" : "Use my face"}
          </button>
          ${uploaded ? `
            <div class="face-actions" role="group" aria-label="Saved face">
              <button id="swap"></button>
              <button id="edit-eyes">Edit eyes</button>
              <button id="clear-photo" aria-label="Clear photo" aria-haspopup="dialog">Clear <span>photo</span></button>
            </div>` : ""}
        </div>
      </div>
      <div class="cabinet-bottom">
        <button id="controls-help" aria-haspopup="dialog">
          <svg aria-hidden="true" width="24" height="24" viewBox="0 0 16 16" shape-rendering="crispEdges">
            <path fill="currentColor" d="M5 6h2v5H5zM2 10h12v1h1v4H1v-4h1z"/>
            <path fill="#ff4779" d="M4 1h4v1h1v4H8v1H4V6H3V2h1zM11 8h3v2h-3z"/>
            <path fill="#fff" d="M4 2h2v1H5v1H4z"/>
            <path fill="#34275e" d="M2 12h12v2H2z"/>
            <path fill="#68eeff" d="M3 12h7v1H3z"/>
          </svg>
          Controls
        </button>
        ${cornerLinks}
      </div>
      <dialog id="controls" aria-labelledby="controls-title">
        <h2 id="controls-title">Controls</h2>
        <div class="keys">
          <span id="move-keys"></span><span id="action-keys"></span>
          <span><kbd>X</kbd> Bomb</span><span><kbd>Esc</kbd> Pause / resume</span>
        </div>
        <p class="touch" id="touch-help"></p>
        <form method="dialog"><button class="back-action" autofocus>Back</button></form>
      </dialog>
    </section>`;



  const sky = drawTitleSky(document.querySelector(".backdrop")!);
  const marquee = drawMarquee(document.querySelector("#logo")!);
  paintTitle = (t) => {
    sky(t);
    marquee(t);
  };
  syncTitleAnimation();

  // The pixel GIF uses all eight frames of default-preview.gif, including
  // the eye lasers, with the same 44×44 palette treatment as the game.
  const pilot = document.querySelector<HTMLImageElement>(".pilot")!;
  const still = document.querySelector<HTMLSourceElement>(".scene source")!;
  const swap = document.getElementById("swap");
  function select(selection: Pilot) {
    selectedPilot = selection;
    const custom = uploaded === selection ? uploaded : null;
    pilot.classList.toggle("laser-preview", !!custom);
    if (custom) still.removeAttribute("srcset");
    else still.srcset = `${import.meta.env.BASE_URL}default-preview-still.png`;
    pilot.src = custom ? custom.preview : `${import.meta.env.BASE_URL}default-preview-pixel.gif`;
    if (swap) {
      swap.setAttribute("aria-label", custom ? "Use default head" : "Use saved face");
      swap.innerHTML = custom ? "<span>Use</span> default" : "<span>Use</span> saved <span>face</span>";
    }
  }
  defaultSprite.then((originalPilot) => {
    if (!pilot.isConnected) return;
    select(selectedPilot ?? originalPilot);
    if (swap) swap.onclick = () => select(selectedPilot === originalPilot ? uploaded! : originalPilot);
  });

  if (uploaded) {
    const saved = uploaded;
    document.getElementById("edit-eyes")!.onclick = () => {
      stopTitle();
      showAlignScreen(saved.image, false, saved.eyeOffsets);
    };
  }

  const labels = bindHeader("home");
  const start = document.getElementById("play-btn")!;
  function showControls() {
    const movementKeys = "<b><kbd>WASD</kbd> or <kbd>Arrows</kbd></b>";
    if (startingLevel === 9) {
      document.getElementById("move-keys")!.innerHTML = `${movementKeys} Fly`;
      document.getElementById("action-keys")!.innerHTML = "<kbd>Space</kbd> Lasers";
      document.getElementById("touch-help")!.textContent = "Drag to fly and fire\nTap Bomb when the sight turns green";
      return;
    }
    if (startingLevel === 7) {
      document.getElementById("move-keys")!.innerHTML = "<span><kbd>A/D</kbd> Steer</span><span><kbd>S/W</kbd> Paddle/Brake</span>";
      document.getElementById("action-keys")!.innerHTML = "<kbd>Space</kbd> Fire";
      document.getElementById("touch-help")!.textContent = "Drag to steer and fire\nDown to paddle\nUp to brake";
      return;
    }
    if (startingLevel === 5) {
      document.getElementById("move-keys")!.innerHTML = "<span><kbd>A/D</kbd> Carve</span><span><kbd>S/W</kbd> Tuck/Brake</span>";
      document.getElementById("action-keys")!.innerHTML = "<kbd>Space</kbd> Fire";
      document.getElementById("touch-help")!.textContent = "Drag to carve and fire\nDown to tuck\nUp to brake";
      return;
    }
    const train = startingLevel === 4;
    document.getElementById("move-keys")!.innerHTML = train
      ? "<span><kbd>A/D</kbd> Speed</span><span><kbd>Down</kbd> Duck</span>" : `${movementKeys} Move`;
    document.getElementById("action-keys")!.innerHTML = train
      ? "<span><kbd>Up</kbd> Jump</span><span><kbd>Space</kbd> Fire</span><span><kbd>W</kbd> Boost</span>" : "<kbd>Space</kbd> Fire";
    document.getElementById("touch-help")!.textContent = train
      ? "Drag right for speed or down to duck\nFire at sentries\nHold Jump for canyons"
      : "Drag to move and fire\nTap Bomb to launch";
  }
  if (!playtest) startingLevel = progress.destination;
  const controls = document.querySelector<HTMLDialogElement>("#controls")!;
  document.getElementById("controls-help")!.onclick = () => {
    showControls();
    controls.showModal();
  };

  const story = document.getElementById("story")!;
  async function openCampaign(trigger: HTMLElement) {
    unlockAudio();
    const pilot = selectedPilot ?? await defaultSprite;
    if (!start.isConnected || document.querySelector(".campaign-map")) return;
    clearInterval(titleTimer);
    const intro = trigger === story || (!sawOpening && !playtest && startingLevel === 1);
    if (intro) sawOpening = true;
    showMap({
      pilot,
      intro,
      preview: playtest,
      initial: startingLevel,
      play(level) {
        startingLevel = level;
        launchGame();
      },
      menu() {
        labels();
        syncTitleMusic();
        syncTitleAnimation();
        trigger.focus();
      },
    });
  }
  start.onclick = () => openCampaign(start);
  story.onclick = () => openCampaign(story);
  bindPortraitConsent(document.getElementById("drop-zone")!, handleFile);
  syncTitleMusic();
}

window.addEventListener("keydown", (e) => {
  if (!e.repeat && uploadScreen.style.display !== "none") syncTitleMusic();
  if (uploadScreen.querySelector(".portrait-editor[inert]")) return;
  if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector("dialog[open]")) {
    const settings = uploadScreen.querySelector<HTMLButtonElement>('#settings[aria-expanded="true"]');
    if (settings) {
      settings.setAttribute("aria-expanded", "false");
      settings.focus();
      return;
    }
    const tip = uploadScreen.querySelector<HTMLElement>('.player-page :is(.items button, .game-header .icon-button):focus:not([data-dismissed])');
    if (tip) { tip.setAttribute("data-dismissed", ""); return; }
    if (uploadScreen.querySelector(".player-page")) {
      const cancel = uploadScreen.querySelector<HTMLButtonElement>(".world-editor button[type=button]");
      if (cancel) cancel.click();
      else location.hash = "";
      return;
    }
    uploadScreen.querySelectorAll(".icon-button").forEach((button) => button.setAttribute("data-dismissed", ""));
    uploadScreen.querySelector<HTMLButtonElement>("#back, #photo-cancel")?.click();
  }
  if (e.key === "Enter" && !e.repeat && e.target === document.body && uploadScreen.style.display !== "none")
    document.getElementById("play-btn")?.click();
});

let worldNote = "";
let saveProgress = false;
function showPage(message = "") {
  const editPortrait = location.hash === "#portrait";
  const world = location.hash === "#world" || editPortrait;
  if (editPortrait) history.replaceState(null, "", location.pathname + location.search + "#world");
  if (!world && location.hash !== "#profile") {
    const from = uploadScreen.querySelector(".player-page [aria-current]");
    const quest = location.hash === "#quest" || location.hash === "#story";
    const story = location.hash === "#story";
    if (quest) history.replaceState(null, "", location.pathname + location.search);
    showUploadScreen();
    if (quest) {
      document.getElementById(story ? "story" : "play-btn")!.click();
      return;
    }
    if (from) uploadScreen.querySelector<HTMLElement>(from.id === "scores" ? "#scores" : ".profile-trigger")?.focus();
    return;
  }
  stopTitle();
  applyTheme();
  canvas.style.display = "none";
  uploadScreen.style.display = "grid";
  uploadScreen.scrollTop = 0;
  uploadScreen.innerHTML = `
    <section class="player-page">
      <div class="backdrop" aria-hidden="true"></div>
      ${gameHeader()}
      <h1 tabindex="-1">${world ? "Leaderboard" : accountId ? "My profile" : "Sign in"}</h1>
      <div class="world"></div>
      <div class="cabinet-bottom">${cornerLinks}</div>
    </section>`;
  const page = uploadScreen.querySelector(".player-page")!;
  bindHeader(world ? "world" : "profile");
  drawTitleSky(page.querySelector(".backdrop")!)(0);
  const host = page.querySelector<HTMLElement>(".world")!;
  if (!accountsEnabled) host.textContent = "Sign-in is unavailable. You can still play as a guest.";
  else if (world && accountId) {
    void renderWorld(host, worldPilot(), worldNote, editPortrait);
    worldNote = "";
  } else showProfile(world ? "board" : saveProgress ? "progress" : "home", undefined, file => handleFile(file, true), message, host);
  saveProgress = false;
  page.querySelector("h1")!.focus({ preventScroll: true });
}

function handleFile(file: File, avatar = false) {
  stopTitle();
  uploadScreen.innerHTML = `
    <section class="panel">
      <p role="status" id="photo-status">Reading photo…</p>
      <progress aria-labelledby="photo-status" max="1"></progress>
      <div class="portrait-actions"><button id="photo-cancel" class="back-action">Back</button></div>
    </section>`;
  const status = document.getElementById("photo-status")!;
  const progress = uploadScreen.querySelector("progress")!;
  const back = uploadScreen.querySelector("button")!;
  const reader = new FileReader();
  back.onclick = () => {
    reader.abort();
    if (avatar) return showPage();
    showUploadScreen();
    document.getElementById("drop-zone")!.focus();
  };
  back.focus();
  function failed() {
    status.textContent = "Couldn’t read this photo. Try a JPG or PNG.";
    progress.remove();
  }
  if (!file.type.startsWith("image/")) {
    failed();
    return;
  }
  reader.onerror = failed;
  reader.onload = async () => {
    const img = new Image();
    img.src = reader.result as string;
    try {
      await img.decode();
    } catch {
      failed();
      return;
    }
    if (!status.isConnected) return;
    status.textContent = "Removing background…";
    let cutout: HTMLImageElement;
    try {
      cutout = await extractHead(img, (fraction) => {
        progress.value = fraction;
      });
    } catch {
      if (!status.isConnected) return;
      status.textContent = "Couldn’t remove the background. Crop the original or try again.";
      progress.remove();
      const crop = document.createElement("button");
      crop.className = "primary";
      crop.textContent = "Crop original";
      crop.onclick = () => showAlignScreen(img, true, undefined, avatar);
      const retry = document.createElement("button");
      retry.textContent = "Retry";
      retry.onclick = () => handleFile(file, avatar);
      back.before(crop, retry);
      crop.focus();
      return;
    }
    // The user may have cancelled or selected another photo during inference.
    if (status.isConnected) showAlignScreen(cutout, false, undefined, avatar, img);
  };
  reader.readAsDataURL(file);
}

// ── Align / Crop Screen ──────────────────────────────────────────────

const PREVIEW_SIZE = 300;

function showAlignScreen(img: HTMLImageElement, manual = false, savedEyes?: EyeOffsets, avatar = false, original?: HTMLImageElement) {
  canvas.style.display = "none";
  // Initial scale: fit the smaller dimension to the preview
  const minDim = Math.min(img.width, img.height);
  let scale = PREVIEW_SIZE / minDim;
  let offsetX = (PREVIEW_SIZE - img.width * scale) / 2;
  let offsetY = (PREVIEW_SIZE - img.height * scale) / 2;

  uploadScreen.innerHTML = `
    <section class="panel portrait-editor">
      <div class="portrait-heading">
        <h2>${savedEyes ? "Aim your lasers" : "Shape your pilot"}</h2>
        <canvas id="pilot-preview" width="${spriteSize}" height="${spriteSize}" aria-label="Laser preview"></canvas>
      </div>
      <p>Drag each target onto an eye. ${savedEyes ? "Tap a target, then tap where it should fire." : "Drag the photo to move your head."}</p>
      <div class="portrait-stage${savedEyes ? " fixed-crop" : ""}">
        <canvas id="align-canvas" width="300" height="300"
          ${savedEyes ? 'aria-label="Saved face"' : 'tabindex="0" aria-label="Move head with arrow keys"'}></canvas>
        ${["Left", "Right"].map((side) => `
          <button class="icon-button eye-target" aria-label="${side} eye laser" aria-pressed="false" aria-describedby="eye-help">
            <span role="tooltip">${side} eye</span>
          </button>`).join("")}
      </div>
      <span id="eye-help" hidden>Move with arrow keys or select and tap the photo.</span>
      <div ${savedEyes ? "hidden" : ""}>
        <label>Zoom <input id="zoom" type="range" min="-100" max="200" value="0"></label>
        <label>Chin line <input id="chin" type="range" min="65" max="100" value="84"></label>
        <label>Roundness <input id="roundness" type="range" min="0" max="100" value="90"></label>
      </div>
      ${avatar ? '<p>Your original photo stays on this device.</p><div id="share-avatar"></div>' : ""}
      <label class="remember-pilot">
        <input type="checkbox" id="remember" ${!savedEyes || remembered ? "checked" : ""}>
        Remember this pilot and laser positions in this browser
      </label>
      ${remembered ? "<p>Leaving this off removes the previously saved pilot.</p>" : ""}
      <p role="alert" id="pilot-error"></p>
      <div class="portrait-actions">
        <button id="lock-in-btn" class="primary">${avatar ? "Save avatar" : savedEyes ? "Save" : "Lock in"}</button>
        ${original ? '<button id="original-crop">Crop original</button>' : ""}
        <button id="reset-crop">Reset</button>
        <button id="back" class="back-action">Back</button>
      </div>
    </section>`;
  const sharing = uploadScreen.querySelector<HTMLElement>("#share-avatar");
  if (sharing) {
    void api("/board").then((board: WorldBoard) => {
      if (!sharing.isConnected || !(board.own || board.top.some(row => row.mine))) return;
      sharing.innerHTML = `
        <label class="remember-pilot">
          <input type="checkbox" id="share-face">
          <span><strong>Update my leaderboard portrait</strong><br>I have permission to share this pixel face. Other players can see and copy it.</span>
        </label>
        ${confirmedAge() ? "" : '<label class="remember-pilot"><input type="checkbox" id="share-age">I’m 13+ and old enough to consent where I live.</label>'}`;
    }).catch(() => { sharing.textContent = "Couldn’t check your leaderboard entry. This save only updates your profile."; });
  }
  const slider = uploadScreen.querySelector<HTMLInputElement>("#zoom")!;
  const chin = uploadScreen.querySelector<HTMLInputElement>("#chin")!;
  const roundness = uploadScreen.querySelector<HTMLInputElement>("#roundness")!;
  chin.oninput = roundness.oninput = draw;
  const alignCanvas = document.getElementById("align-canvas") as HTMLCanvasElement;
  const alignCtx = alignCanvas.getContext("2d")!;
  const pilot = uploadScreen.querySelector<HTMLCanvasElement>("#pilot-preview")!;
  const pilotCtx = pilot.getContext("2d")!;
  const targets = Array.from(uploadScreen.querySelectorAll<HTMLButtonElement>(".eye-target"));
  const stage = uploadScreen.querySelector<HTMLElement>(".portrait-stage")!;
  const initialEyes = (): EyeOffsets => savedEyes ? structuredClone(savedEyes) : [
    { x: snap(-0.12), y: snap(0) },
    { x: snap(0.12), y: snap(0) },
  ];
  let eyes = initialEyes();
  let sprite: HTMLCanvasElement | HTMLImageElement;

  function drawEyes() {
    targets.forEach((target, i) => {
      target.style.left = (0.5 + eyes[i].x) * 100 + "%";
      target.style.top = (0.5 + eyes[i].y) * 100 + "%";
    });
    drawLaserFrame(pilotCtx, sprite, eyes);
  }

  function draw() {
    // Reuse the clean locked sprite. A second crop would change its pixels.
    sprite = savedEyes ? img : preview();
    alignCtx.clearRect(0, 0, PREVIEW_SIZE, PREVIEW_SIZE);
    alignCtx.imageSmoothingEnabled = false;
    alignCtx.drawImage(sprite, 0, 0, PREVIEW_SIZE, PREVIEW_SIZE);
    drawEyes();
  }

  // Centre each target on a sprite pixel, including at the edges.
  function snap(offset: number) {
    const pixel = Math.floor((offset + 0.5) * spriteSize);
    return (Math.max(0, Math.min(spriteSize - 1, pixel)) + 0.5) / spriteSize - 0.5;
  }

  function placeEye(index: number, x: number, y: number) {
    eyes[index].x = snap(x);
    eyes[index].y = snap(y);
    drawEyes();
  }

  // Tap a crosshair and then its destination as an alternative to dragging.
  let selected = -1;
  function selectEye(index: number) {
    selected = index;
    targets.forEach((target, i) => target.setAttribute("aria-pressed", String(i === selected)));
    stage.classList.toggle("placing", selected >= 0);
  }

  stage.onkeydown = (event) => {
    const index = targets.indexOf(event.target as HTMLButtonElement);
    if (event.key === "Escape" && selected >= 0) {
      event.stopPropagation();
      selectEye(-1);
    }
    if (!event.key.startsWith("Arrow")) return;
    event.preventDefault();
    selectEye(-1);
    const dx = Number(event.key === "ArrowRight") - Number(event.key === "ArrowLeft");
    const dy = Number(event.key === "ArrowDown") - Number(event.key === "ArrowUp");
    if (index >= 0) {
      placeEye(index, eyes[index].x + dx / spriteSize, eyes[index].y + dy / spriteSize);
    } else {
      offsetX += dx * 2;
      offsetY += dy * 2;
      draw();
    }
  };

  stage.onpointerdown = (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    const box = alignCanvas.getBoundingClientRect();
    const px = (event.clientX - box.left) / box.width - 0.5;
    const py = (event.clientY - box.top) / box.height - 0.5;
    // The touch areas can overlap. Pick the nearest eye, regardless of stacking order.
    const distance = (i: number) => Math.hypot(px - eyes[i].x, py - eyes[i].y);
    const hit = (event.target as HTMLElement).closest(".eye-target");
    const nearest = distance(0) < distance(1) ? 0 : 1;
    if (!hit && (savedEyes || selected >= 0)) {
      placeEye(selected >= 0 ? selected : nearest, px, py);
      selectEye(-1);
      return;
    }
    const index = hit ? nearest : -1;
    const handle = targets[index] ?? alignCanvas;
    handle.setPointerCapture(event.pointerId);
    const { x, y } = index === -1
      ? { x: offsetX / PREVIEW_SIZE, y: offsetY / PREVIEW_SIZE }
      : eyes[index];
    handle.setAttribute("data-dismissed", "");
    let dragged = false;
    handle.onpointermove = (move) => {
      if (move.pointerId !== event.pointerId) return;
      const dx = move.clientX - event.clientX;
      const dy = move.clientY - event.clientY;
      if (!dragged && Math.hypot(dx, dy) < 3) return;
      if (!dragged) selectEye(-1);
      dragged = true;
      if (index >= 0) {
        placeEye(index, x + dx / box.width, y + dy / box.height);
      } else {
        offsetX = (x + dx / box.width) * PREVIEW_SIZE;
        offsetY = (y + dy / box.height) * PREVIEW_SIZE;
        draw();
      }
    };
    handle.onpointerup = () => {
      if (!dragged && index >= 0) selectEye(selected === index ? -1 : index);
    };
    handle.onlostpointercapture = () => {
      handle.onpointermove = handle.onpointerup = null;
    };
  };

  targets.forEach((target, index) => {
    target.onfocus = target.onpointerenter = () => target.removeAttribute("data-dismissed");
    target.onclick = (event) => {
      if (event.detail === 0) selectEye(selected === index ? -1 : index);
    };
  });
  (savedEyes ? targets[0] : alignCanvas).focus({ preventScroll: true });
  draw();

  // ── Scroll to zoom ──

  function zoom() {
    const next = (PREVIEW_SIZE / minDim) * 2 ** (Number(slider.value) / 100);
    const center = PREVIEW_SIZE / 2;
    offsetX = center - ((center - offsetX) * next) / scale;
    offsetY = center - ((center - offsetY) * next) / scale;
    scale = next;
    draw();
  }
  slider.oninput = zoom;
  if (!savedEyes) {
    stage.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        slider.value = String(Number(slider.value) - Math.sign(e.deltaY) * 10);
        zoom();
      },
      { passive: false },
    );
  }

  function preview() {
    return portrait(
      img,
      offsetX / PREVIEW_SIZE,
      offsetY / PREVIEW_SIZE,
      (img.width * scale) / PREVIEW_SIZE,
      (img.height * scale) / PREVIEW_SIZE,
      { chin: chin.valueAsNumber, roundness: roundness.valueAsNumber, manual },
    );
  }
  const originalCrop = document.getElementById("original-crop");
  if (original && originalCrop) originalCrop.onclick = () => showAlignScreen(original, true, undefined, avatar);
  document.getElementById("reset-crop")!.onclick = () => {
    eyes = initialEyes();
    selectEye(-1);
    for (const range of [slider, chin, roundness]) range.value = range.defaultValue;
    scale = PREVIEW_SIZE / minDim;
    offsetX = (PREVIEW_SIZE - img.width * scale) / 2;
    offsetY = (PREVIEW_SIZE - img.height * scale) / 2;
    draw();
  };
  document.getElementById("back")!.onclick = () => {
    if (avatar) return showPage();
    showUploadScreen();
    document.getElementById(savedEyes ? "edit-eyes" : "drop-zone")!.focus();
  };
  const lock = document.querySelector<HTMLButtonElement>("#lock-in-btn")!;
  lock.onclick = async () => {
    const remember = uploadScreen.querySelector<HTMLInputElement>("#remember")!.checked;
    const pilotData = { pixels: pilotPixels(sprite), eyes };
    if (!unpackPixels(pilotData.pixels)?.some(Boolean)) {
      document.getElementById("pilot-error")!.textContent = "No visible pixels. Move your face into the frame or reset the crop.";
      return;
    }
    let savedMessage = "Avatar saved.";
    if (avatar) {
      const share = sharing?.querySelector<HTMLInputElement>("#share-face")?.checked === true;
      const age = sharing?.querySelector<HTMLInputElement>("#share-age");
      if (share && !(age?.checked ?? confirmedAge())) {
        document.getElementById("pilot-error")!.textContent = "Confirm your age to share your portrait.";
        age?.focus();
        return;
      }
      const editor = uploadScreen.querySelector<HTMLElement>(".portrait-editor")!;
      editor.inert = true;
      lock.disabled = true;
      lock.textContent = "Saving…";
      try {
        const updated = await syncProfile(pilotData, false, undefined, share);
        if (share) {
          if (updated) rememberAge();
          savedMessage = updated ? "Avatar and leaderboard portrait updated." : "Avatar saved. Leaderboard portrait not updated.";
        }
      } catch {
        document.getElementById("pilot-error")?.replaceChildren("Couldn’t save your avatar. Try again.");
        return;
      } finally {
        editor.inert = false;
        lock.disabled = false;
        lock.textContent = "Save avatar";
        lock.focus();
      }
      if (!lock.isConnected) return;
    }
    if ((remember || remembered) && !savePilot(remember ? pilotData : null)) {
      if (avatar) return showPage("Avatar saved to your account. Browser storage couldn’t be updated.");
      document.getElementById("pilot-error")!.textContent = "Couldn’t update the saved pilot. Check browser storage or try again.";
      return;
    }
    remembered = remember;
    const image = sprite instanceof HTMLImageElement ? sprite : spriteImage(sprite);
    uploaded = { image, eyeOffsets: eyes, preview: laserPreview(sprite, eyes) };
    selectedPilot = uploaded;
    if (avatar) return showPage(savedMessage);
    showUploadScreen();
    document.getElementById("play-btn")!.focus();
    if (accountsEnabled && !playtest && !savedEyes) {
      showProfile("home", {
        pilot: pilotData, preview: uploaded.preview,
        fly() { unlockAudio(); launchGame(); },
      });
    }
  };
}

function launchGame() {
  if (!selectedPilot || (!playtest && !campaign(collection()).canPlay(startingLevel))) return;
  stopTitle();
  uploadScreen.style.display = "none";
  canvas.style.display = "block";

  startGame(
    selectedPilot,
    () => launchGame(), // restart
    () => showUploadScreen(), // back to upload (ESC skips align screen)
    startingLevel,
    { onResults: (dialog, run, firstBest) => {
      recordStats(run);
      const menu = dialog.querySelector<HTMLButtonElement>("#menu")!;
      if (accountId && run.score > 0) bindWorldPost(dialog, worldPilot(), run.name, run.score, note => {
        worldNote = note;
        menu.click();
        location.hash = "world";
      });
      if (accountId || firstBest) profileButton(dialog.querySelector(".run-board")!, "progress", () => {
        menu.click();
        saveProgress = !accountId;
        location.hash = "profile";
      });
    } },
  );
}

// ?bench=<scene>[&seed=n] skips the menus and flies a seeded scene with frame
// timings on screen (see stress.ts). A development aid; nothing it plays is
// submitted to the leaderboard.
function bootBench(): boolean {
  const params = new URLSearchParams(location.search);
  const name = params.get("bench");
  if (!isSceneName(name)) return false;
  const seed = Number(params.get("seed") ?? 1) || 1;
  defaultSprite.then((originalPilot) => {
    uploadScreen.style.display = "none";
    canvas.style.display = "block";
    const start = () => startGame(originalPilot, start, start, 1, { benchScene: { name, seed } });
    start();
  });
  return true;
}

async function boot() {
  uploadScreen.replaceChildren(loadingOwl());
  const fly = await bootProfile();
  const saved = readPilot();
  if (saved) {
    const sprite = pilotCanvas(saved.pixels)!;
    const image = spriteImage(sprite);
    try {
      await image.decode();
      uploaded = { image, eyeOffsets: saved.eyes, preview: laserPreview(sprite, saved.eyes) };
      remembered = true;
      selectedPilot = uploaded;
    } catch { /* If the browser cannot decode a sprite the default is still playable. */ }
  }
  window.addEventListener("hashchange", () => {
    if (uploadScreen.style.display === "none") {
      history.replaceState(null, "", location.pathname + location.search);
      return;
    }
    document.querySelectorAll<HTMLDialogElement>("dialog[open]").forEach(dialog => dialog.close());
    showPage();
  });
  showPage();
  if (fly && uploaded) launchGame();
}
if (!bootBench()) void boot();
