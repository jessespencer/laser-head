import type { Sector } from "./campaign";

export const controlsButton = `<button class="controls-help" aria-haspopup="dialog">
  <svg aria-hidden="true" width="24" height="24" viewBox="0 0 16 16" shape-rendering="crispEdges">
    <path fill="currentColor" d="M5 6h2v5H5zM2 10h12v1h1v4H1v-4h1z"/>
    <path fill="#ff4779" d="M4 1h4v1h1v4H8v1H4V6H3V2h1zM11 8h3v2h-3z"/>
    <path fill="#fff" d="M4 2h2v1H5v1H4z"/>
    <path fill="#34275e" d="M2 12h12v2H2z"/>
    <path fill="#68eeff" d="M3 12h7v1H3z"/>
  </svg>
  Controls
</button>`;

export function showControls(level: Sector, detached = false, onPlane = false, missiles = false) {
  const dialog = document.createElement("dialog");
  dialog.id = "controls";
  dialog.setAttribute("aria-labelledby", "controls-title");
  const train = level === 4 && !detached;
  const ski = level === 5;
  const river = level === 7;
  const flying = level === 9 || detached;
  const blast = ski ? "Snowbomb" : river ? "Water blast" : missiles ? "Missile" : onPlane ? "Bomb on green" : "Bomb";
  const movement = train
    ? "<span><kbd>A/D</kbd> Speed</span><span><kbd>Down</kbd> Duck</span><span><kbd>Up</kbd> Jump</span><span><kbd>W</kbd> Boost</span>"
    : ski || river
    ? `<span><kbd>A/D</kbd> ${ski ? "Carve" : "Steer"}</span><span><kbd>S</kbd> ${ski ? "Tuck" : "Paddle"}</span><span><kbd>W</kbd> Brake</span>`
    : `<span><b><kbd>WASD</kbd> or <kbd>Arrows</kbd></b> ${flying ? "Fly" : "Move"}</span>`;
  const touch = train
    ? "Drag right for speed or down to duck\nHold Jump for canyons\nHold Whistle to boost\nHold Fire to shoot\nTap Bomb to launch"
    : ski || river
    ? `Drag to ${ski ? "carve" : "steer"} and fire\nDown to ${ski ? "tuck" : "paddle"}\nUp to brake\nTap Bomb for a ${blast.toLowerCase()}`
    : missiles ? "Drag to fly and fire\nTap Missile to launch, then Burst to detonate"
    : onPlane ? "Drag to fly and fire\nTap Bomb when the sight turns green"
    : `Drag to ${flying ? "fly" : "move"} and fire\nTap Bomb to launch`;

  dialog.innerHTML = `<h2 id="controls-title">Controls</h2>
    <div class="keys">
      ${movement}
      <span><kbd>Space</kbd> ${level === 9 ? "Lasers" : "Fire"}</span>
      <span><kbd>X</kbd> ${blast}</span>
      <span><kbd>Esc</kbd> Pause / resume</span>
    </div>
    <p class="touch">${touch}</p>
    <form method="dialog"><button class="back-action" autofocus>Back</button></form>`;
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
  return dialog;
}
