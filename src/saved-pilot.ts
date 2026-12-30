import { profileKey } from "./profile-storage";
import type { EyeOffsets } from "./types";
import { unpackPixels } from "./pilot-pixels";

const key = "laserhead.pilot.v1";
export interface SavedPilot {
  pixels: string;
  eyes: EyeOffsets;
}

export function readPilot(): SavedPilot | null {
  try {
    const saved = JSON.parse(localStorage.getItem(profileKey(key)) ?? "null");
    const eyes = saved?.eyes;
    if (!Array.isArray(eyes) || eyes.length !== 2 || !eyes.every(eye =>
      [eye.x, eye.y].every(n => Number.isFinite(n) && Math.abs(n) <= 0.5))) return null;
    return unpackPixels(saved.pixels) ? saved : null;
  } catch {
    return null;
  }
}

export function savePilot(pilot: SavedPilot | null) {
  try {
    if (pilot) localStorage.setItem(profileKey(key), JSON.stringify(pilot));
    else localStorage.removeItem(profileKey(key));
    return true;
  } catch {
    return false;
  }
}
