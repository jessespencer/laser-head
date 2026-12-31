import { accountId } from "./account";
import { worldNotice } from "./world";

// Remember the age check only. Never reuse permission to publish a new face.
function key() {
  return `laserhead.eligible.${worldNotice}.${accountId}`;
}

export function confirmedAge() {
  try { return !!accountId && localStorage.getItem(key()) === "yes"; }
  catch { return false; }
}

export function rememberAge() {
  try { if (accountId) localStorage.setItem(key(), "yes"); }
  catch { /* Ask again when storage is blocked. */ }
}
