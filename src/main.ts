import { startGame } from "./game";
import { isSceneName } from "./stress";
import { showBoard } from "./board-view";
import { fetchTop } from "./leaderboard";
import { drawTitleSky } from "./flatirons-view";
import { drawMarquee } from "./marquee-view";
import { portrait, spriteImage } from "./avatar-view";
import { unlockAudio, soundMuted, toggleSound, musicMuted, toggleMusic } from "./audio";

const uploadScreen = document.getElementById("upload-screen")!;
const canvas = document.getElementById("game-canvas") as HTMLCanvasElement;

let loadedImage: HTMLImageElement | null = null;
let userUploadedImage: HTMLImageElement | null = null;

// ── Background Removal ─────────────────────────────────────────────

async function removeBackground(img: HTMLImageElement): Promise<HTMLImageElement> {
  const { removeBackground: imglyRemoveBackground } = await import("@imgly/background-removal");
  const blob = await imglyRemoveBackground(img.src, {
    model: "isnet_fp16",
    output: { format: "image/png" },
    progress: (_key, current, total) => {
      updateProgress(total > 0 ? current / total : 0);
    },
  });
  const url = URL.createObjectURL(blob);
  return new Promise((resolve, reject) => {
    const result = new Image();
    result.onload = () => {
      URL.revokeObjectURL(url);
      resolve(result);
    };
    result.onerror = (event) => {
      URL.revokeObjectURL(url);
      reject(event);
    };
    result.src = url;
  });
}

function showLoadingState(message: string) {
  uploadScreen.innerHTML = `<div class="panel"><p>${message}</p><progress max="1"></progress></div>`;
}

function updateProgress(fraction: number) {
  const bar = uploadScreen.querySelector("progress");
  if (bar) bar.value = fraction;
}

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
          <button id="theme">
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
          <button class="primary" id="play-btn">
            <svg viewBox="0 0 8 8" aria-hidden="true"><path d="M1 0h1v1h2v1h2v1h2v2H6v1H4v1H2v1H1z"/></svg>
            Start game
          </button>
          <button id="drop-zone">
            <svg viewBox="0 0 8 8" aria-hidden="true"><path d="M3 0h2v3h3v2H5v3H3V5H0V3h3z"/></svg>
            Use my face
          </button>
          ${userUploadedImage ? '<button id="swap"></button>' : ""}
        </div>
      </div>
      <footer class="keys">
        <span><kbd>WASD</kbd> Move</span><span><kbd>Space</kbd> Fire</span>
        <span><kbd>X</kbd> Bomb</span><span><kbd>P</kbd> Pause</span>
        <span><kbd>Esc</kbd> Menu</span>
      </footer>
      <footer class="touch">Drag to move and fire · Tap Bomb to launch</footer>
      <input type="file" id="file-input" accept="image/*" hidden />
      <dialog aria-labelledby="board-title">
        <h2 id="board-title">Top heads</h2>
        <div id="leaderboard">Play a round to set the first score.</div>
        <form method="dialog"><button>Back</button></form>
      </dialog>
      <dialog id="credits" aria-labelledby="credits-title">
        <h2 id="credits-title">Laser Head</h2>
        <p>Created by <strong>Jesse Spencer</strong><br>
          <a href="https://jessespencer.dev/" target="_blank" rel="noopener">jessespencer.dev</a>
        </p>
        <form method="dialog"><button autofocus>Back</button></form>
      </dialog>
    </section>`;

  drawTitleSky(document.querySelector(".backdrop")!);
  drawMarquee(document.querySelector("#logo")!);
  const pilot = document.querySelector<HTMLImageElement>(".pilot")!;
  const still = document.querySelector<HTMLSourceElement>(".scene source")!;
  const swap = document.getElementById("swap");
  function select(image: HTMLImageElement) {
    loadedImage = image;
    const custom = image === userUploadedImage;
    if (custom) still.removeAttribute("srcset");
    else still.srcset = original.src;
    pilot.src = custom ? image.src : `${import.meta.env.BASE_URL}default-preview.gif`;
    if (swap) swap.textContent = custom ? "Use default head" : "Use saved face";
  }
  defaultSprite.then((img) => {
    if (!pilot.isConnected) return;
    select(loadedImage ?? img);
    if (swap) swap.onclick = () => select(loadedImage === img ? userUploadedImage! : img);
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
  themeButton.onpointerenter = themeButton.onfocus = () => themeButton.removeAttribute("data-dismissed");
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
  const dialog = document.querySelector("dialog")!;
  scores.onclick = () => dialog.showModal();
  fetchTop().then((entries) => {
    if (!entries.length) return;
    scores.textContent = "Hi score " + String(entries[0].score).padStart(6, "0");
    showBoard(board, entries);
  });

  const start = document.getElementById("play-btn")!;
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
  const file = document.querySelector<HTMLInputElement>("#file-input")!;
  const drop = document.getElementById("drop-zone")!;
  drop.onclick = () => file.click();
  file.onchange = () => {
    if (file.files?.[0]) handleFile(file.files[0]);
  };
  drop.ondragover = (e) => {
    e.preventDefault();
    drop.classList.add("drag");
  };
  drop.ondragleave = () => drop.classList.remove("drag");
  drop.ondrop = (e) => {
    e.preventDefault();
    drop.classList.remove("drag");
    if (e.dataTransfer?.files[0]) handleFile(e.dataTransfer.files[0]);
  };
}

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") document.getElementById("theme")?.setAttribute("data-dismissed", "");
  if (e.key === "Enter" && !e.repeat && e.target === document.body)
    document.getElementById("play-btn")?.click();
});

function handleFile(file: File) {
  showLoadingState("Reading photo...");

  const reader = new FileReader();
  const failed = () => {
    showLoadingState("That image could not be read.");
    const back = document.createElement("button");
    back.textContent = "Back";
    back.onclick = showUploadScreen;
    uploadScreen.querySelector("progress")!.replaceWith(back);
  };
  if (!file.type.startsWith("image/")) {
    failed();
    return;
  }
  reader.onerror = failed;
  reader.onload = () => {
    const img = new Image();
    img.onerror = failed;
    img.onload = async () => {
      showLoadingState("Removing background...");
      try {
        const bgRemoved = await removeBackground(img);
        showAlignScreen(bgRemoved);
      } catch {
        // Fall back to original image if segmentation fails
        showAlignScreen(img);
      }
    };
    img.src = reader.result as string;
  };
  reader.readAsDataURL(file);
}

// ── Align / Crop Screen ──────────────────────────────────────────────

const PREVIEW_SIZE = 300;

function showAlignScreen(img: HTMLImageElement) {
  canvas.style.display = "none";
  // Initial scale: fit the smaller dimension to the preview
  const minDim = Math.min(img.width, img.height);
  let scale = PREVIEW_SIZE / minDim;
  let offsetX = (PREVIEW_SIZE - img.width * scale) / 2;
  let offsetY = (PREVIEW_SIZE - img.height * scale) / 2;

  uploadScreen.innerHTML = `
    <section class="panel">
      <h2>Align eyes</h2>
      <p>Drag your eyes onto the two targets.</p>
      <canvas id="align-canvas" width="300" height="300"></canvas>
      <input type="range" aria-label="Zoom" min="-100" max="200" value="0">
      <button id="lock-in-btn" class="primary">Lock in</button>
      <button id="back">Back</button>
    </section>`;
  const slider = uploadScreen.querySelector("input")!;
  const alignCanvas = document.getElementById("align-canvas") as HTMLCanvasElement;
  const alignCtx = alignCanvas.getContext("2d")!;

  // ── Drawing ──

  function draw() {
    alignCtx.clearRect(0, 0, PREVIEW_SIZE, PREVIEW_SIZE);

    // Dark background
    alignCtx.fillStyle = "#05060f";
    alignCtx.fillRect(0, 0, PREVIEW_SIZE, PREVIEW_SIZE);

    alignCtx.imageSmoothingEnabled = false;
    alignCtx.drawImage(preview(), 0, 0, PREVIEW_SIZE, PREVIEW_SIZE);

    // ── Template overlay ──

    // Faint head outline (ellipse)
    alignCtx.save();
    alignCtx.strokeStyle = "rgba(255, 60, 40, 0.25)";
    alignCtx.lineWidth = 2;
    alignCtx.beginPath();
    alignCtx.ellipse(
      PREVIEW_SIZE / 2,
      PREVIEW_SIZE * 0.46,
      PREVIEW_SIZE * 0.28,
      PREVIEW_SIZE * 0.38,
      0,
      0,
      Math.PI * 2,
    );
    alignCtx.stroke();
    alignCtx.restore();

    // Red eye-zone band (40–59% of preview height)
    const bandTop = PREVIEW_SIZE * 0.4;
    const bandBottom = PREVIEW_SIZE * 0.59;
    alignCtx.fillStyle = "rgba(255, 30, 0, 0.18)";
    alignCtx.fillRect(0, bandTop, PREVIEW_SIZE, bandBottom - bandTop);

    // Band border lines
    alignCtx.strokeStyle = "rgba(255, 50, 20, 0.4)";
    alignCtx.lineWidth = 1;
    alignCtx.beginPath();
    alignCtx.moveTo(0, bandTop);
    alignCtx.lineTo(PREVIEW_SIZE, bandTop);
    alignCtx.moveTo(0, bandBottom);
    alignCtx.lineTo(PREVIEW_SIZE, bandBottom);
    alignCtx.stroke();

    // Eye crosshair dots
    const eyeY = PREVIEW_SIZE / 2;
    const leftEyeX = PREVIEW_SIZE * 0.38;
    const rightEyeX = PREVIEW_SIZE * 0.62;
    alignCtx.fillStyle = "#fffbc4";
    for (const ex of [leftEyeX, rightEyeX]) {
      alignCtx.beginPath();
      alignCtx.arc(ex, eyeY, 4, 0, Math.PI * 2);
      alignCtx.fill();

      // Crosshair lines
      alignCtx.strokeStyle = "#fffaaf";
      alignCtx.lineWidth = 2;
      alignCtx.lineWidth = 1;
      alignCtx.beginPath();
      alignCtx.moveTo(ex - 10, eyeY);
      alignCtx.lineTo(ex + 10, eyeY);
      alignCtx.moveTo(ex, eyeY - 10);
      alignCtx.lineTo(ex, eyeY + 10);
      alignCtx.stroke();
    }
  }

  alignCanvas.tabIndex = 0;
  alignCanvas.setAttribute("aria-label", "Adjust portrait with arrow keys");
  alignCanvas.onkeydown = (e) => {
    if (!e.key.startsWith("Arrow")) return;
    e.preventDefault();
    offsetX += 2 * (Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft"));
    offsetY += 2 * (Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp"));
    draw();
  };
  draw();

  // ── Drag to pan ──

  let dragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let startOffsetX = 0;
  let startOffsetY = 0;

  alignCanvas.addEventListener("mousedown", (e) => {
    dragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    startOffsetX = offsetX;
    startOffsetY = offsetY;
    alignCanvas.style.cursor = "grabbing";
  });

  const alignmentEvents = new AbortController();
  window.addEventListener(
    "mousemove",
    (e) => {
      if (!dragging) return;
      offsetX = startOffsetX + (e.clientX - dragStartX);
      offsetY = startOffsetY + (e.clientY - dragStartY);
      draw();
    },
    { signal: alignmentEvents.signal },
  );

  window.addEventListener(
    "mouseup",
    () => {
      dragging = false;
      alignCanvas.style.cursor = "grab";
    },
    { signal: alignmentEvents.signal },
  );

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

  // ── Touch support for drag ──

  let touchId: number | null = null;

  alignCanvas.addEventListener(
    "touchstart",
    (e) => {
      if (touchId !== null) return;
      const touch = e.touches[0];
      touchId = touch.identifier;
      dragStartX = touch.clientX;
      dragStartY = touch.clientY;
      startOffsetX = offsetX;
      startOffsetY = offsetY;
      e.preventDefault();
    },
    { passive: false },
  );

  alignCanvas.addEventListener(
    "touchmove",
    (e) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        if (touch.identifier === touchId) {
          offsetX = startOffsetX + (touch.clientX - dragStartX);
          offsetY = startOffsetY + (touch.clientY - dragStartY);
          draw();
          e.preventDefault();
          break;
        }
      }
    },
    { passive: false },
  );

  alignCanvas.addEventListener("touchend", (e) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === touchId) {
        touchId = null;
        break;
      }
    }
  });

  function preview() {
    return portrait(
      img,
      offsetX / PREVIEW_SIZE,
      offsetY / PREVIEW_SIZE,
      (img.width * scale) / PREVIEW_SIZE,
      (img.height * scale) / PREVIEW_SIZE,
    );
  }
  document.getElementById("back")!.onclick = () => {
    alignmentEvents.abort();
    showUploadScreen();
  };
  document.getElementById("lock-in-btn")!.onclick = () => {
    alignmentEvents.abort();
    userUploadedImage = loadedImage = spriteImage(preview());
    showUploadScreen();
  };
}

function launchGame() {
  if (!loadedImage) return;
  uploadScreen.style.display = "none";
  canvas.style.display = "block";

  startGame(
    loadedImage,
    () => launchGame(), // restart
    () => showUploadScreen(), // back to upload (ESC skips align screen)
    1,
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
