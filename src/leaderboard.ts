import { profileKey } from "./profile-storage";
// This record stays local, including when the player skips entering initials.
// World posts use a separate, explicitly approved set of fields.
export interface RunSummary {
  name: string;
  score: number;
  kills: number;
  maxCombo: number;
  framesSurvived: number;
  difficulty: number; // max difficulty reached
  avatarThumb?: string; // Legacy thumbnails can still be cleared in About.
  playerToken: string; // stable per-browser UUID
  ts: number; // epoch ms
}

const TOKEN_KEY = "laserhead.playerToken";
const NAME_KEY = "laserhead.playerName";
const BOARD_KEY = "laserhead.board.v1";

export const DEFAULT_NAME = "AAA";
export const MAX_NAME_LEN = 12;

// The display name for this browser, remembered across runs. Sanitized on write
// so the board never holds control chars or oversized strings.
export function getPlayerName(): string {
  return safeGet(NAME_KEY) || DEFAULT_NAME;
}

export function setPlayerName(name: string): string {
  const clean = sanitizeName(name);
  safeSet(NAME_KEY, clean);
  return clean;
}

// Uppercased, visible ASCII only, trimmed and length-capped. Empty falls back
// to DEFAULT_NAME. World requires exactly three letters or digits.
export function sanitizeName(name: string): string {
  const clean = name
    .toUpperCase()
    .replace(/[^A-Z0-9 ._-]/g, "")
    .trim()
    .slice(0, MAX_NAME_LEN);
  return clean || DEFAULT_NAME;
}

// Stable per-browser identity, generated once and reused. Not a login — just a
// dedup key so the board shows distinct people rather than one player's runs.
export function getPlayerToken(): string {
  let token = safeGet(TOKEN_KEY);
  if (!token) {
    token = generateUUID();
    safeSet(TOKEN_KEY, token);
  }
  return token;
}

// Private history supports personal bests and guest recovery.
const MAX_STORED = 50;

export interface GuestStats {
  device: string;
  games: number;
  kills: number;
  chain: number;
  lastRun: number;
}

const GUEST_STATS = "laserhead.guestStats.v1";

// Read before selecting an account. A copied account best is a zero-frame
// placeholder, not another game. Old browsers may have several player tokens.
export function guestHistory(): GuestStats {
  const device = getPlayerToken();
  const stats = { device, games: 0, kills: 0, chain: 0, lastRun: 0 };
  if (profileKey(BOARD_KEY) !== BOARD_KEY) return stats;
  try {
    const cached = JSON.parse(safeGet(GUEST_STATS) ?? "null");
    if (cached?.device === device && [cached.games, cached.kills, cached.chain, cached.lastRun]
      .every(n => Number.isSafeInteger(n) && n >= 0)) Object.assign(stats, cached);
  } catch { /* Recover from the retained board. */ }
  // Sort a copy by completion time. The board itself is ordered by score.
  for (const run of readBoard().filter(r => r?.playerToken === device).sort((a, b) => a.ts - b.ts)) {
    addGuestRun(stats, run);
  }
  return stats;
}

function addGuestRun(stats: GuestStats, run: RunSummary) {
  if (run.playerToken !== stats.device || !Number.isSafeInteger(run.ts) || run.ts <= stats.lastRun ||
      !Number.isSafeInteger(run.framesSurvived) || run.framesSurvived <= 0 ||
      ![run.kills, run.maxCombo].every(n => Number.isSafeInteger(n) && n >= 0)) return;
  stats.games++;
  stats.kills += run.kills;
  stats.chain = Math.max(stats.chain, run.maxCombo);
  stats.lastRun = run.ts;
}

export async function submitRun(summary: RunSummary): Promise<void> {
  const board = readBoard();
  // Count before trimming so even a low-scoring 51st game survives.
  if (profileKey(BOARD_KEY) === BOARD_KEY && summary.playerToken === getPlayerToken()) {
    const stats = guestHistory();
    addGuestRun(stats, summary);
    safeSet(GUEST_STATS, JSON.stringify(stats));
  }
  board.push(summary);
  const trimmed = [...board]
    .sort((a, b) => b.score - a.score || a.ts - b.ts)
    .slice(0, MAX_STORED);
  writeBoard(trimmed);
}

export function hasScorePortraits(): boolean {
  return readBoard().some((run) => run.avatarThumb);
}

// Include all older runs. Report storage failures so the
// player never gets a false confirmation that the photos have been removed.
export function clearScorePortraits(): boolean {
  try {
    const raw = localStorage.getItem(profileKey(BOARD_KEY));
    if (!raw) return true;
    const runs: RunSummary[] = JSON.parse(raw);
    for (const run of runs) run.avatarThumb = "";
    localStorage.setItem(profileKey(BOARD_KEY), JSON.stringify(runs));
    return true;
  } catch {
    return false;
  }
}

// This browser's best score, or null if it has never submitted a run.
export async function getPersonalBest(): Promise<RunSummary | null> {
  const token = getPlayerToken();
  const mine = readBoard().filter((r) => r.playerToken === token);
  if (mine.length === 0) return null;
  return mine.reduce((best, r) => (r.score > best.score ? r : best));
}

function readBoard(): RunSummary[] {
  const raw = safeGet(BOARD_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return []; // corrupt payload — start clean rather than throw
  }
}

function writeBoard(board: RunSummary[]): void {
  safeSet(BOARD_KEY, JSON.stringify(board));
}

function generateUUID(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  // Fallback for older browsers without crypto.randomUUID.
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// localStorage can throw (private mode, quota, disabled). Degrade to a
// no-op / null rather than crashing the game.
function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(profileKey(key));
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    localStorage.setItem(profileKey(key), value);
  } catch {
    /* Local scores are best-effort when browser storage is unavailable. */
  }
}
