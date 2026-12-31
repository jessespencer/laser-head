import { campaign, collection, route, type Sector } from "./campaign";
import { stops } from "./cinematic";
import { defaultSprite, pilotCanvas, spriteImage } from "./avatar-view";
import { gear, dialogPortrait } from "./dialog-portrait-view";
import { profileKey } from "./profile-storage";
import type { SavedPilot } from "./saved-pilot";
import type { Pilot } from "./types";

export function questButton() {
  const { cleared } = campaign(collection());
  const play = document.createElement("button");
  play.className = "primary quest";
  play.textContent = "▶ " + (cleared === route.length ? "Replay" : cleared ? "Continue" : "Start") + " quest";
  play.onclick = () => { location.hash = "quest"; };
  return play;
}

export function locker(portrait: HTMLElement, pilot: SavedPilot | null) {
  const mask = collection();
  const { destination, cleared } = campaign(mask);
  const unlocked = route.filter(level => mask & (1 << (level - 1)));
  const key = profileKey("laserhead.hat");
  let worn: Sector | undefined;
  try { worn = unlocked.find(level => level === Number(localStorage.getItem(key))); } catch { /* session only */ }
  const shelf = document.createElement("section");
  shelf.className = "locker";
  shelf.innerHTML = `<h3>Collection <span>${unlocked.length} / ${route.length}</span></h3>
    <div class="items"></div><p role="status"></p>`;
  const items = shelf.querySelector(".items")!;
  const hint = shelf.querySelector("p")!;
  const unlock = (level: Sector) => `Clear Level ${level} (${stops[level].name}) to unlock the ${gear[level].name}.`;
  const next = cleared === route.length ? "All nine levels cleared!" : unlock(destination);
  const frame = document.createElement("span");
  frame.className = "pilot-art";
  portrait.replaceWith(frame);
  frame.append(portrait);
  let model: Pilot | undefined;
  const buttons = new Map<Sector, HTMLButtonElement>();
  function equip() {
    for (const [level, button] of buttons) button.setAttribute("aria-pressed", String(worn === level));
    hint.textContent = worn ? `${gear[worn].name} equipped · Earned in Level ${worn} (${stops[worn].name})` : unlocked.length ? "Tap gear to wear it. " + next : next;
    frame.replaceChildren(portrait);
    if (worn && model) frame.replaceChildren(dialogPortrait(model, "win", worn));
  }
  for (const level of route) {
    const item = document.createElement("button");
    item.type = "button";
    const locked = !unlocked.includes(level);
    item.setAttribute("aria-label", locked ? `Unlock ${gear[level].name} by clearing ${stops[level].name}` : gear[level].name);
    item.innerHTML = '<span role="tooltip"></span>';
    item.querySelector("span")!.textContent = locked ? "Clear Level " + level : gear[level].name;
    item.onfocus = item.onpointerenter = () => item.removeAttribute("data-dismissed");
    if (locked) item.className = "locked";
    else buttons.set(level, item);
    item.onclick = () => {
      if (locked) {
        hint.textContent = unlock(level);
        return;
      }
      worn = worn === level ? undefined : level;
      try { localStorage.setItem(key, String(worn ?? 0)); } catch { /* session only */ }
      equip();
    };
    items.append(item);
  }
  equip();
  async function paint() {
    if (pilot) {
      const image = spriteImage(pilotCanvas(pilot.pixels)!);
      await image.decode();
      model = { image, eyeOffsets: pilot.eyes };
    } else model = await defaultSprite;
    if (!items.isConnected) return;
    route.forEach((level, i) => {
      const art = dialogPortrait(model!, "locker", level);
      const tile = document.createElement("canvas");
      // Center the full silhouette, including chins and tall or wide gear.
      const { width, height } = art;
      const { data } = art.getContext("2d")!.getImageData(0, 0, width, height);
      let left = width, top = height, right = 0, bottom = 0;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          if (!data[4 * (y * width + x) + 3]) continue;
          left = Math.min(left, x);
          right = Math.max(right, x);
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
        }
      }
      const size = Math.max(56, right - left + 5, bottom - top + 5);
      tile.width = tile.height = size;
      tile.getContext("2d")!.drawImage(art,
        Math.floor((size - left - right - 1) / 2), Math.floor((size - top - bottom - 1) / 2));
      items.children[i].prepend(tile);
    });
    equip();
  }
  void paint();
  return shelf;
}
