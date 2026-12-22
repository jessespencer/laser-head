import { extractHead } from "./extract-head";
import { bindPortraitConsent } from "./portrait-consent";
import { playtest, startGame } from "./game";
import { bindLevelPicker } from "./level-select";
import type { Sim } from "./sim";
import { isSceneName } from "./stress";
import { showBoard } from "./board-view";
import { fetchTop } from "./leaderboard";
import { drawTitleSky, reducedMotion } from "./flatirons-view";
import { drawMarquee } from "./marquee-view";
import { laserPreview, portrait, spriteImage, spriteSize } from "./avatar-view";
import { customEyeOffsets } from "./player";
import { unlockAudio, soundMuted, toggleSound, musicMuted, toggleMusic, titleMusic } from "./audio";

const uploadScreen = document.getElementById("upload-screen")!;
const canvas = document.getElementById("game-canvas") as HTMLCanvasElement;

let loadedImage: HTMLImageElement | null = null;
let uploaded: { image: HTMLImageElement; preview: string } | null = null;
const preview = playtest ? new URLSearchParams(location.search).get("playtest") : null;
let startingLevel: Sim["sector"] = preview === "ski" ? 5 : preview === "train" ? 4 : playtest ? 3 : 1;

const themeIcons: Record<string, string> = {
  system: "M4 1h4v1h2v2h1v4h-1v2H8v1H4v-1H2V8H1V4h1V2h2z M6 2v8h2V9h1V8h1V4H9V3H8V2z",
  light:
    "M5 0h2v2H5z M5 10h2v2H5z M0 5h2v2H0z M10 5h2v2h-2z M1 1h2v2H1z M9 1h2v2H9z M1 9h2v2H1z M9 9h2v2H9z M4 3h4v1h1v4H8v1H4V8H3V4h1z",
  dark: "M4 1h3v1H5v4h1v1h1v1h3V7h1v2h-1v1H8v1H4v-1H2V8H1V4h1V2h2z M9 1h1v1h1v1h-1v1H9V3H8V2h1z",
};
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

const original = new Image();
original.src = `${import.meta.env.BASE_URL}default-head.png`;
const defaultSprite = original.decode().then(async () => {
  const img = spriteImage(portrait(original));
  img.dataset.pilot = "default";
  await img.decode();
  return img;
});

function syncTitleMusic() {
  titleMusic(!document.hidden && uploadScreen.style.display !== "none" && !!document.getElementById("play-btn"));
}
document.addEventListener("visibilitychange", syncTitleMusic);
uploadScreen.addEventListener("click", syncTitleMusic);

let titleTimer: number;
let paintTitle: ((t: number) => void) | null = null;

function syncTitleAnimation() {
  clearInterval(titleTimer);
  if (!paintTitle || document.hidden) return;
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

function showUploadScreen() {
  canvas.style.display = "none";
  uploadScreen.style.display = "grid";
  uploadScreen.innerHTML = `
    <section class="cabinet">
      <div class="backdrop" aria-hidden="true"></div>
      <header>
        <button id="scores" aria-haspopup="dialog">HI SCORE 000000</button>
        <nav aria-label="Cabinet settings">
          <button id="about" aria-haspopup="dialog">About</button>
          <button id="sound"></button>
          <button id="music"></button>
          <button id="theme" class="icon-button">
            <svg viewBox="0 0 12 12" aria-hidden="true"><path fill-rule="evenodd"/></svg>
            <span role="tooltip"></span>
          </button>
        </nav>
      </header>
      <div class="stage">
        <h1 class="scene" aria-label="Laser Head">
          <picture>
            <source media="(prefers-reduced-motion: reduce)">
            <img class="pilot" alt="Selected pilot">
          </picture>
          <canvas id="logo" aria-hidden="true"></canvas>
        </h1>
        <div class="actions">
          <button class="levels" role="combobox" aria-controls="level-menu" aria-expanded="false"></button>
          <button class="primary" id="play-btn">
            <svg viewBox="0 0 8 8" aria-hidden="true"><path d="M1 0h1v1h2v1h2v1h2v2H6v1H4v1H2v1H1z"/></svg>
            Start game
          </button>
          <button id="drop-zone">
            <svg viewBox="0 0 8 8" aria-hidden="true"><path d="M3 0h2v3h3v2H5v3H3V5H0V3h3z"/></svg>
            Use my face
          </button>
          ${uploaded ? '<button id="swap"></button>' : ""}
        </div>
      </div>
      <footer class="keys">
        <span id="move-keys"></span><span id="action-keys"></span>
        <span><kbd>X</kbd> Bomb</span><span><kbd>P</kbd> Pause</span>
        <span><kbd>Esc</kbd> Menu</span>
      </footer>
      <footer class="touch" id="touch-help"></footer>
      <dialog id="scores-dialog" aria-labelledby="board-title">
        <h2 id="board-title">Top heads</h2>
        <div id="leaderboard">Play a round to set the first score.</div>
        <form method="dialog"><button>Back</button></form>
      </dialog>
      <dialog id="credits" aria-labelledby="credits-title">
        <h2 id="credits-title">Laser Head</h2>
        <p>Version ${import.meta.env.VITE_GAME_VERSION}</p>
        <p>Created by <strong>Jesse Spencer</strong><br>
          <a href="https://jessespencer.dev/" target="_blank" rel="noopener">jessespencer.dev</a>
        </p>
        <p>Laser Circuit pixel font<br>Sound and music made with Web Audio</p>
        <p>Portraits use MediaPipe Tasks Vision and Selfie Multiclass on your device.</p>
        <a href="${import.meta.env.BASE_URL}third-party-notices.txt" target="_blank" rel="noopener">
          Licenses and credits
        </a>
        <form method="dialog"><button autofocus>Back</button></form>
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
  function select(image: HTMLImageElement) {
    loadedImage = image;
    const custom = uploaded?.image === image ? uploaded : null;
    pilot.classList.toggle("laser-preview", !!custom);
    if (custom) still.removeAttribute("srcset");
    else still.srcset = `${import.meta.env.BASE_URL}default-preview-still.png`;
    pilot.src = custom ? custom.preview : `${import.meta.env.BASE_URL}default-preview-pixel.gif`;
    if (swap) swap.textContent = custom ? "Use default head" : "Use saved face";
  }
  defaultSprite.then((img) => {
    if (!pilot.isConnected) return;
    select(loadedImage ?? img);
    if (swap) swap.onclick = () => select(loadedImage === img ? uploaded!.image : img);
  });

  const themeButton = document.getElementById("theme")!;
  const sound = document.getElementById("sound")!;
  const music = document.getElementById("music")!;
  function labels() {
    themeButton.setAttribute("aria-label", `Change theme, currently ${theme}`);
    themeButton.querySelector("path")!.setAttribute("d", themeIcons[theme]);
    themeButton.querySelector("span")!.textContent = `Theme · ${theme}`;
    sound.textContent = soundMuted() ? "SFX off" : "SFX on";
    music.textContent = musicMuted() ? "Music off" : "Music on";
  }
  labels();
  for (const button of uploadScreen.querySelectorAll<HTMLButtonElement>(".icon-button")) {
    button.onpointerenter = button.onfocus = () => button.removeAttribute("data-dismissed");
  }
  themeButton.onclick = () => {
    theme = themes[(themes.indexOf(theme) + 1) % themes.length];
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

  const scores = document.getElementById("scores")!;
  const credits = document.querySelector<HTMLDialogElement>("#credits")!;
  document.getElementById("about")!.onclick = () => credits.showModal();
  const board = document.getElementById("leaderboard")!;
  const dialog = document.querySelector<HTMLDialogElement>("#scores-dialog")!;
  scores.onclick = () => dialog.showModal();
  fetchTop().then((entries) => {
    if (!entries.length) return;
    scores.textContent = "Hi score " + String(entries[0].score).padStart(6, "0");
    showBoard(board, entries);
  });

  const start = document.getElementById("play-btn")!;
  function showControls() {
    if (startingLevel === 5) {
      document.getElementById("move-keys")!.innerHTML = "<kbd>A/D</kbd> Carve <kbd>S/W</kbd> Tuck/Brake";
      document.getElementById("action-keys")!.innerHTML = "<kbd>Space</kbd> Fire";
      document.getElementById("touch-help")!.textContent = "Drag to carve and fire · Down to tuck · Up to brake";
      return;
    }
    const train = startingLevel === 4;
    document.getElementById("move-keys")!.innerHTML = train
      ? "<kbd>A/D</kbd> Speed <kbd>Down</kbd> Duck" : "<kbd>WASD</kbd> Move";
    document.getElementById("action-keys")!.innerHTML = train
      ? "<kbd>Up</kbd> Jump <kbd>Space</kbd> Whistle" : "<kbd>Space</kbd> Fire";
    document.getElementById("touch-help")!.textContent = train
      ? "Drag sideways for speed or down to duck · Hold Jump to leap"
      : "Drag to move and fire · Tap Bomb to launch";
  }
  showControls();
  bindLevelPicker(uploadScreen.querySelector(".levels")!, startingLevel, (sector) => {
    startingLevel = sector;
    showControls();
  });
  start.onclick = () => {
    unlockAudio();
    if (loadedImage) launchGame();
    else
      defaultSprite.then((img) => {
        if (start.isConnected) {
          select(img);
          launchGame();
        }
      });
  };
  bindPortraitConsent(document.getElementById("drop-zone")!, handleFile);
  syncTitleMusic();
}

window.addEventListener("keydown", (e) => {
  if (!e.repeat && uploadScreen.style.display !== "none") syncTitleMusic();
  if (e.key === "Escape") {
    uploadScreen.querySelectorAll(".icon-button").forEach((button) => button.setAttribute("data-dismissed", ""));
    uploadScreen.querySelector<HTMLButtonElement>("#back, #photo-cancel")?.click();
  }
  if (e.key === "Enter" && !e.repeat && e.target === document.body && uploadScreen.style.display !== "none")
    document.getElementById("play-btn")?.click();
});

function handleFile(file: File) {
  stopTitle();
  uploadScreen.innerHTML = `
    <section class="panel">
      <p role="status" id="photo-status">Reading photo…</p>
      <progress aria-labelledby="photo-status" max="1"></progress>
      <div class="portrait-actions"><button id="photo-cancel">Cancel</button></div>
    </section>`;
  const status = document.getElementById("photo-status")!;
  const progress = uploadScreen.querySelector("progress")!;
  const back = uploadScreen.querySelector("button")!;
  const reader = new FileReader();
  back.onclick = () => {
    reader.abort();
    showUploadScreen();
    document.getElementById("drop-zone")!.focus();
  };
  back.focus();
  function failed() {
    status.textContent = "Couldn’t read this photo. Try a JPG or PNG.";
    progress.remove();
    back.textContent = "Back";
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
      crop.onclick = () => showAlignScreen(img, true);
      const retry = document.createElement("button");
      retry.textContent = "Retry";
      retry.onclick = () => handleFile(file);
      back.before(crop, retry);
      crop.focus();
      return;
    }
    // The user may have cancelled or selected another photo during inference.
    if (status.isConnected) showAlignScreen(cutout);
  };
  reader.readAsDataURL(file);
}

// ── Align / Crop Screen ──────────────────────────────────────────────

const PREVIEW_SIZE = 300;

function showAlignScreen(img: HTMLImageElement, manual = false) {
  canvas.style.display = "none";
  // Initial scale: fit the smaller dimension to the preview
  const minDim = Math.min(img.width, img.height);
  let scale = PREVIEW_SIZE / minDim;
  let offsetX = (PREVIEW_SIZE - img.width * scale) / 2;
  let offsetY = (PREVIEW_SIZE - img.height * scale) / 2;

  uploadScreen.innerHTML = `
    <section class="panel portrait-editor">
      <div class="portrait-heading">
        <h2>Shape your pilot</h2>
        <canvas id="pilot-preview" width="${spriteSize}" height="${spriteSize}" aria-label="Pilot preview"></canvas>
      </div>
      <p>Drag your eyes onto the targets. ${manual ? "Use roundness to trim all sides." : "Trim the shoulders below."}</p>
      <canvas id="align-canvas" width="300" height="300"></canvas>
      <label>Zoom <input id="zoom" type="range" min="-100" max="200" value="0"></label>
      <label>Chin line <input id="chin" type="range" min="65" max="100" value="84"></label>
      <label>Roundness <input id="roundness" type="range" min="0" max="100" value="90"></label>
      <div class="portrait-actions">
        <button id="lock-in-btn" class="primary">Lock in</button>
        <button id="reset-crop">Reset</button>
        <button id="back">Back</button>
      </div>
    </section>`;
  const slider = uploadScreen.querySelector<HTMLInputElement>("#zoom")!;
  const chin = uploadScreen.querySelector<HTMLInputElement>("#chin")!;
  const roundness = uploadScreen.querySelector<HTMLInputElement>("#roundness")!;
  chin.oninput = roundness.oninput = draw;
  const alignCanvas = document.getElementById("align-canvas") as HTMLCanvasElement;
  const alignCtx = alignCanvas.getContext("2d")!;
  const pilot = uploadScreen.querySelector<HTMLCanvasElement>("#pilot-preview")!;
  const pilotCtx = pilot.getContext("2d")!;
  const style = getComputedStyle(alignCanvas);

  // ── Drawing ──

  function draw() {
    alignCtx.clearRect(0, 0, PREVIEW_SIZE, PREVIEW_SIZE);

    const sprite = preview();
    pilotCtx.clearRect(0, 0, spriteSize, spriteSize);
    pilotCtx.drawImage(sprite, 0, 0);
    alignCtx.imageSmoothingEnabled = false;
    alignCtx.drawImage(sprite, 0, 0, PREVIEW_SIZE, PREVIEW_SIZE);

    // Eye crosshair dots
    const eyeY = PREVIEW_SIZE / 2;
    for (const offset of customEyeOffsets) {
      const ex = PREVIEW_SIZE * (0.5 + offset);
      alignCtx.beginPath();
      alignCtx.moveTo(ex - 11, eyeY);
      alignCtx.lineTo(ex + 11, eyeY);
      alignCtx.moveTo(ex, eyeY - 11);
      alignCtx.lineTo(ex, eyeY + 11);
      alignCtx.strokeStyle = style.getPropertyValue("--shadow");
      alignCtx.lineWidth = 5;
      alignCtx.stroke();
      alignCtx.strokeStyle = style.getPropertyValue("--gold");
      alignCtx.lineWidth = 2;
      alignCtx.stroke();
    }
  }

  alignCanvas.tabIndex = 0;
  alignCanvas.setAttribute("aria-label", "Adjust portrait with arrow keys");
  alignCanvas.focus({ preventScroll: true });
  alignCanvas.onkeydown = (e) => {
    if (!e.key.startsWith("Arrow")) return;
    e.preventDefault();
    offsetX += 2 * (Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft"));
    offsetY += 2 * (Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp"));
    draw();
  };
  draw();

  // ── Drag to pan ──

  // Convert CSS pixels to preview coordinates on narrow and short displays.
  let drag: { id: number; x: number; y: number; scale: number } | null = null;
  alignCanvas.onpointerdown = (event) => {
    if (drag || event.button !== 0) return;
    alignCanvas.setPointerCapture(event.pointerId);
    const ratio = PREVIEW_SIZE / alignCanvas.getBoundingClientRect().width;
    drag = {
      id: event.pointerId,
      x: event.clientX * ratio - offsetX,
      y: event.clientY * ratio - offsetY,
      scale: ratio,
    };
  };
  alignCanvas.onpointermove = (event) => {
    if (event.pointerId !== drag?.id) return;
    offsetX = event.clientX * drag.scale - drag.x;
    offsetY = event.clientY * drag.scale - drag.y;
    draw();
  };
  alignCanvas.onlostpointercapture = (event) => {
    if (event.pointerId === drag?.id) drag = null;
  };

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
  alignCanvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      slider.value = String(Number(slider.value) - Math.sign(e.deltaY) * 10);
      zoom();
    },
    { passive: false },
  );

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
  document.getElementById("reset-crop")!.onclick = () => {
    for (const range of [slider, chin, roundness]) range.value = range.defaultValue;
    scale = PREVIEW_SIZE / minDim;
    offsetX = (PREVIEW_SIZE - img.width * scale) / 2;
    offsetY = (PREVIEW_SIZE - img.height * scale) / 2;
    draw();
  };
  document.getElementById("back")!.onclick = () => {
    showUploadScreen();
    document.getElementById("drop-zone")!.focus();
  };
  document.getElementById("lock-in-btn")!.onclick = () => {
    uploaded = { image: spriteImage(pilot), preview: laserPreview(pilot) };
    loadedImage = uploaded.image;
    showUploadScreen();
    document.getElementById("play-btn")!.focus();
  };
}

function launchGame() {
  if (!loadedImage) return;
  stopTitle();
  uploadScreen.style.display = "none";
  canvas.style.display = "block";

  startGame(
    loadedImage,
    () => launchGame(), // restart
    () => showUploadScreen(), // back to upload (ESC skips align screen)
    startingLevel,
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
  defaultSprite.then((img) => {
    uploadScreen.style.display = "none";
    canvas.style.display = "block";
    const start = () => startGame(img, start, start, 1, { name, seed });
    start();
  });
  return true;
}

// Boot
if (!bootBench()) showUploadScreen();
