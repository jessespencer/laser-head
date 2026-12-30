import { profileKey } from "./profile-storage";
import type { Sim } from "./sim";

export type Sector = Sim["sector"];
export const route = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

// The old picker let players earn gear out of order. Only consecutive
// victories, starting at the Flatirons, open the road to the next fight.
export function campaign(mask: number) {
  const next = route.find(level => !(mask & (1 << (level - 1))));
  const cleared = next ? next - 1 : route.length;
  const destination = next ?? 9;
  return { cleared, destination, canPlay: (level: Sector) => level <= destination };
}

const storageKey = "laserhead.accessories";
let collected = 0;

export function resetCollection() { collected = 0; }

export function collection() {
  try {
    const saved = Number(localStorage.getItem(profileKey(storageKey)));
    if (Number.isInteger(saved) && saved >= 0 && saved < (1 << route.length)) collected |= saved;
  } catch { /* Keep session progress when storage is blocked. */ }
  return collected;
}

export function mergeCollection(mask: number) {
  collected |= mask;
  try {
    localStorage.setItem(profileKey(storageKey), String(collected));
  } catch { /* The session still has the unlock. */ }
}

export function recordWin(level: Sector, preview: boolean) {
  const bit = 1 << (level - 1);
  if (preview || (collection() & bit)) return false;
  mergeCollection(bit);
  return true;
}
