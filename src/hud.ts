import { usingMissiles } from "./airport";
import { aspenLocation } from "./aspen-chapters-view";
import { drawHeart } from "./ordnance-view";
import { CANVAS_W, COMBO_WINDOW } from "./types";
import { BOMB_CAPACITY, MAX_HEARTS, SPREAD_TICKS, bombReady, type Sim } from "./sim";
import { POWER_TIERS } from "./power";
import { musicMuted, soundMuted } from "./audio";

export function drawHUD(c: CanvasRenderingContext2D, sim: Sim) {
  const { state, sector, sectorFrame, bombCharge, bomb } = sim;
  const small = CANVAS_W < 940;
  const mid = CANVAS_W / 2;
  const pad = small ? 10 : 22;
  const right = CANVAS_W - pad;
  c.save();
  c.fillStyle = "#090822de";
  c.fillRect(0, 0, CANVAS_W, 65);
  const label = (text: string, x: number, y: number, color: string, size = 12) => {
    c.font = size + "px Circuit,monospace";
    c.fillStyle = color;
    c.fillText(text, x, y);
  };
  c.textAlign = "left";
  const heads = pad + (small ? 124 : 154);
  const portrait = small ? 26 : 32;
  c.imageSmoothingEnabled = false;
  c.drawImage(sim.player.image, heads, 5, portrait, portrait);
  label("X" + sim.attempts, heads + 1, 51, "#ffe26d", small ? 12 : 15);
  c.font = (small ? 18 : 21) + "px Circuit,monospace";
  c.fillStyle = "#fff";
  c.fillText(String(state.score).padStart(7, "0"), pad, 28, heads - pad - 6);
  const step = small ? 11 : 16;
  for (let i = 0; i < MAX_HEARTS; i++) {
    drawHeart(c, pad + i * (small ? 15 : 18), 38, 2, i < state.lives);
  }
  c.textAlign = "center";
  if (state.combo > 1) {
    label(state.multiplier + "X COMBO", mid, 26, "#ffe26d", small ? 12 : 17);
    c.fillStyle = "#513e61";
    c.fillRect(mid - 40, 39, 80, 5);
    c.fillStyle = "#ffe26d";
    c.fillRect(mid - 40, 39, (80 * state.comboTimer) / COMBO_WINDOW, 5);
  } else {
    label("SECTOR 0" + sector, mid, 24, "#9ff5ff", 14);
    label(
      sim.boss
        ? "BOSS"
        : sector === 1
          ? "FLATIRONS - WAVE " + String(sim.waveNumber || 1).padStart(2, "0")
          : sector === 2 ? "DOWNTOWN BOULDER" : sector === 3 ? "DENVER" : sector === 4 ? "SKI TRAIN"
          : sector === 6 ? aspenLocation(sectorFrame, sim.aspen.lakeAt) : sector === 7 ? "ARKANSAS RIVER"
          : sector === 8 ? "SAND DUNES" : sector === 9 ? "DENVER AIRPORT" : "WINTER PARK",
      mid,
      46,
      "#ccc1eb",
      CANVAS_W < 580 ? 10 : 12,
    );
  }
  if (!small) {
    label(Math.floor(sectorFrame / 60) + "S", mid + Math.min(240, CANVAS_W * 0.22), 26, "#ccc1eb", 11);
    label(
      "M " + (soundMuted() ? "OFF" : "SFX") + "   N " + (musicMuted() ? "OFF" : "MUSIC"),
      mid + Math.min(240, CANVAS_W * 0.22),
      46,
      "#ccc1eb",
      10,
    );
  }
  c.textAlign = "right";
  const ready = sector === 9 ? bombReady(sim) : bombCharge === BOMB_CAPACITY;
  const energy = bombCharge;
  const action = (matchMedia("(pointer: coarse)").matches ? "" : "X ") + (bomb?.fuse ? "BURST" : usingMissiles(sim) ? "MISSILE" : "BOMB");
  const stock = sim.reserveTicks ? " X2 " + Math.ceil(sim.reserveTicks / 60) + "S" : " READY";
  label(ready && !bomb ? action + stock : action, right, 26, ready ? "#ffe26d" : "#faafff", small ? 12 : 14);
  for (let i = 0; i < BOMB_CAPACITY; i++) {
    const x = right - (BOMB_CAPACITY - i) * step;
    c.fillStyle = "#58476f";
    c.fillRect(x, 40, step - 2, 9);
    c.fillStyle = ready ? "#ffe26d" : "#ed66ff";
    c.fillRect(x, 40, (step - 2) * Math.min(1, Math.max(0, energy - i)), 9);
  }
  if (sim.spreadTimer > 0) {
    // Keep the countdown clear of the center boss bar, even at 520px.
    const width = small ? 82 : 108;
    const seconds = Math.ceil(sim.spreadTimer / 60);
    const warning = seconds <= 2;
    const color = warning ? "#ffe26d" : "#b4ffcd";
    c.fillStyle = "#090822de";
    c.fillRect(right - width - 6, 65, width + 12, 32);
    label(`SPREAD ${seconds}S${warning ? "!" : ""}`, right, 81, color, small ? 10 : 12);
    c.fillStyle = "#58476f";
    c.fillRect(right - width, 87, width, 4);
    c.fillStyle = color;
    c.fillRect(right - width, 87, Math.ceil((width * sim.spreadTimer) / SPREAD_TICKS), 4);
  }
  if (state.powerTier) {
    const def = POWER_TIERS[state.powerTier];
    c.textAlign = "left";
    label(def.label, pad, 81, def.color, 11);
    c.fillRect(pad, 87, (82 * state.powerTimer) / def.duration, 4);
  }
  c.restore();
}
