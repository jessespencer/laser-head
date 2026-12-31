import { collection, route, type Sector } from "./campaign";
import { profileKey } from "./profile-storage";

let unsaved: { key: string; choice?: Sector } | undefined;

export function equippedAccessory() {
  const key = profileKey("laserhead.hat");
  const mask = collection();
  let choice = unsaved?.choice;
  if (unsaved?.key !== key) {
    try {
      const saved = Number(localStorage.getItem(key));
      choice = route.find(level => level === saved);
    } catch { return undefined; }
  }
  return choice && (mask & (1 << (choice - 1))) ? choice : undefined;
}

export function toggleAccessory(level: Sector) {
  const current = equippedAccessory();
  if (!(collection() & (1 << (level - 1)))) return current;
  const key = profileKey("laserhead.hat");
  const choice = current === level ? undefined : level;
  try {
    localStorage.setItem(key, String(choice ?? 0));
    unsaved = undefined;
  } catch { unsaved = { key, choice }; }
  return choice;
}
