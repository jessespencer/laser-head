import { worldNotice } from "./world";
import { rememberAge } from "./eligibility";
import { accountId, api, initAuth } from "./account";
import { collection, mergeCollection, resetCollection } from "./campaign";
import { guestHistory, type GuestStats, getPersonalBest, getPlayerName, getPlayerToken, setPlayerName, submitRun, type RunSummary } from "./leaderboard";
import { profileKey, selectAccount } from "./profile-storage";
import { readPilot, savePilot, type SavedPilot } from "./saved-pilot";

interface Stats { games: number; kills: number; chain: number }
interface Profile extends Stats { name: string; best: number; gear: number; pilot: SavedPilot | null }
export let profile: Profile | undefined;
export let syncError = "";
export let guestBest: RunSummary | null = null;
export let guestPilot: SavedPilot | null = null;
export let guestGear = 0;
let guestStats: GuestStats | undefined;
export let pendingGuestGames = 0;

function importedKey(device: string) {
  return profileKey("laserhead.importedGames." + device);
}

function counters(): Stats & { device: string } {
  const key = profileKey("laserhead.stats");
  const raw = localStorage.getItem(key);
  if (raw) return JSON.parse(raw);
  const stats = { device: crypto.randomUUID(), games: 0, kills: 0, chain: 0 };
  localStorage.setItem(key, JSON.stringify(stats));
  return stats;
}

async function sync(pilot?: SavedPilot | null, importing = false, initials?: string, share = false) {
  const best = await getPersonalBest();
  const high = importing && guestBest && guestBest.score > (best?.score ?? 0) ? guestBest : best;
  const name = initials ?? ((high?.name ?? getPlayerName()).replace(/[^A-Z0-9]/g, "") + "AAA").slice(0, 3);
  const guest = importing && guestStats?.games ? guestStats : undefined;
  const result: Profile & { guestImported?: boolean; portraitUpdated?: boolean } = await api("/profile", {
    ...counters(), name, best: high?.score ?? 0, gear: collection() | (importing ? guestGear : 0),
    pilot, initials,
    ...(share && { share, eligible: true, notice: worldNotice }),
    guestStats: guest && { device: guest.device, games: guest.games, kills: guest.kills, chain: guest.chain },
  });
  if (guest && result.guestImported) {
    pendingGuestGames = 0;
    // This receipt only controls the prompt. D1 handles deduplication even
    // if the browser loses the receipt or the response never arrives.
    try { localStorage.setItem(importedKey(guest.device), String(guest.games)); } catch { /* best effort */ }
  }
  mergeCollection(result.gear);
  const current = await getPersonalBest();
  if (result.best > (current?.score ?? 0)) {
    await submitRun({ name: result.name, score: result.best, playerToken: getPlayerToken(), ts: Date.now(),
      kills: 0, maxCombo: 0, framesSurvived: 0, difficulty: 0 });
  }
  setPlayerName(result.name);
  profile = result;
  syncError = "";
  return result.portraitUpdated;
}

// Serialize writes so a delayed progress response cannot undo a pilot change.
let pending = Promise.resolve();
export function syncProfile(pilot?: SavedPilot | null, importing = false, initials?: string, share = false) {
  if (!accountId) return Promise.resolve();
  const task = pending.then(() => sync(pilot, importing, initials, share));
  pending = task.then(() => {}, () => { syncError = "Couldn’t save progress. We’ll try again next time."; });
  return task;
}

export async function bootProfile() {
  try {
    const intent = await initAuth();
    if (!accountId) return;
    // A completed OAuth intent follows the required age check in showProfile.
    if (intent) rememberAge();
    guestStats = guestHistory();
    guestBest = await getPersonalBest();
    guestPilot = readPilot();
    guestGear = collection();
    selectAccount(accountId);
    pendingGuestGames = Math.max(0, guestStats.games - Number(localStorage.getItem(importedKey(guestStats.device)) ?? 0));
    resetCollection();
    const flight = intent?.kind === "pilot" ? intent : undefined;
    await syncProfile(flight?.pilot, !!flight || intent?.kind === "progress", flight?.name);
    if (flight && !savePilot(flight.pilot)) {
      syncError = "Pilot saved online. Could not save on this device.";
      return;
    }
    // Only restore automatically on a fresh device. Respect a local Clear photo.
    const initialized = profileKey("laserhead.pilotInitialized");
    if (profile?.pilot && !localStorage.getItem(initialized) && !readPilot()) savePilot(profile.pilot);
    localStorage.setItem(initialized, "1");
    if (intent) history.replaceState(null, "", location.pathname + (intent.kind === "world" || intent.kind === "progress" ? "#world" : intent.kind === "pilot" ? "" : "#profile"));
    return !!flight;
  } catch {
    syncError = accountId ? "Couldn’t sync. Playing with this device’s save." : "Sign-in didn’t finish. Try again or play as a guest.";
  }
}

export function recordStats(run: RunSummary) {
  if (!accountId) return;
  try {
    const stats = counters();
    stats.games++;
    stats.kills += run.kills;
    stats.chain = Math.max(stats.chain, run.maxCombo);
    localStorage.setItem(profileKey("laserhead.stats"), JSON.stringify(stats));
    void syncProfile().catch(() => {});
  } catch { syncError = "Could not save stats. Check browser storage."; }
}
