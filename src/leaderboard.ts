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
  avatarThumb: string; // 64×64 WebP as a base64 data URL ("" if none)
  playerToken: string; // stable per-browser UUID
  ts: number; // epoch ms
}

// A row as returned by the store: a RunSummary plus its board rank (1-based).
export interface LeaderboardEntry extends RunSummary {
  rank: number;
}

const TOKEN_KEY = "laserhead.playerToken";
const NAME_KEY = "laserhead.playerName";
const BOARD_KEY = "laserhead.board.v1";

export const DEFAULT_NAME = "AAA";
export const MAX_NAME_LEN = 12;

// The visible board size: how many rows we show and the bar for "placing".
export const LEADERBOARD_SIZE = 10;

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

// Retain run history separately from the one-row-per-profile standings.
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

export async function submitRun(summary: RunSummary): Promise<LeaderboardEntry[]> {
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
  return rank(trimmed);
}

// Read the top `limit` rows, best score first.
export async function fetchTop(limit = LEADERBOARD_SIZE): Promise<LeaderboardEntry[]> {
  return rank(readBoard()).slice(0, limit);
}

export function hasScorePortraits(): boolean {
  return readBoard().some((run) => run.avatarThumb);
}

// Include runs outside the visible top ten. Report storage failures so the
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

// Ask for initials only when this run improves the player's visible standing or score.
export async function qualifies(score: number): Promise<boolean> {
  if (score <= 0) return false;
  const ranked = rank(readBoard());
  const token = getPlayerToken();
  const best = ranked.find(entry => entry.playerToken === token);
  if (best && score <= best.score) return false;
  if (ranked.length < LEADERBOARD_SIZE) return true;
  return score > ranked[LEADERBOARD_SIZE - 1].score;
}

// This browser's best score, or null if it has never submitted a run.
export async function getPersonalBest(): Promise<RunSummary | null> {
  const token = getPlayerToken();
  const mine = readBoard().filter((r) => r.playerToken === token);
  if (mine.length === 0) return null;
  return mine.reduce((best, r) => (r.score > best.score ? r : best));
}

// Downscale an avatar to a tiny square WebP data URL for board rows. 64px keeps
// it at ~2–4 KB so it can live inline in the local record. WebP preserves the head's
// transparent background. Returns "" if encoding isn't available.
export function makeThumbnail(img: HTMLImageElement, size = 64): string {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return "";

  // Contain the source within the square, preserving aspect ratio.
  const s = Math.min(size / img.width, size / img.height);
  const w = img.width * s;
  const h = img.height * s;
  ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);

  const url = c.toDataURL("image/webp", 0.8);
  // Browsers without WebP encoding return a PNG data URL instead; accept it.
  return url.startsWith("data:image/") ? url : "";
}

// ── internals ────────────────────────────────────────────────────────

function rank(board: RunSummary[]): LeaderboardEntry[] {
  // Filter after sorting so existing histories work without a storage migration.
  const seen = new Set<string>();
  return [...board]
    .sort((a, b) => b.score - a.score || a.ts - b.ts)
    .filter(run => {
      if (seen.has(run.playerToken)) return false;
      seen.add(run.playerToken);
      return true;
    })
    .map((r, i) => ({ ...r, rank: i + 1 }));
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
