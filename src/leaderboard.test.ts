import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_NAME, MAX_NAME_LEN, clearScorePortraits, hasScorePortraits, getPersonalBest, getPlayerName,
  getPlayerToken, sanitizeName, setPlayerName, submitRun, type RunSummary,
} from './leaderboard.ts';

// The store reads `localStorage` at call time, so a fake on globalThis is all
// the browser it needs.
let stored: Map<string, string>;
function installStorage(storage: Pick<Storage, 'getItem' | 'setItem'>) {
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
}
beforeEach(() => {
  stored = new Map();
  installStorage({
    getItem: key => stored.get(key) ?? null,
    setItem: (key, value) => { stored.set(key, String(value)); },
  });
});

let clock = 1000;
function run(score: number, overrides: Partial<RunSummary> = {}): RunSummary {
  return {
    name: 'AAA', score, kills: 0, maxCombo: 0, framesSurvived: 0, difficulty: 0,
    avatarThumb: '', playerToken: String(clock), ts: clock++, ...overrides,
  };
}

test('names are upper-cased, stripped of anything unsafe, and capped', () => {
  assert.equal(sanitizeName('  jesse  '), 'JESSE');
  assert.equal(sanitizeName('<b>x</b>"\'&'), 'BXB');
  assert.equal(sanitizeName('a.b_c-d 9'), 'A.B_C-D 9');
  assert.equal(sanitizeName('x'.repeat(40)).length, MAX_NAME_LEN);
  assert.equal(sanitizeName('   '), DEFAULT_NAME);
  assert.equal(sanitizeName('💥'), DEFAULT_NAME);
});

test('the player name is remembered, sanitised on the way in', () => {
  assert.equal(getPlayerName(), DEFAULT_NAME);
  assert.equal(setPlayerName('jes<script>'), 'JESSCRIPT');
  assert.equal(getPlayerName(), 'JESSCRIPT');
});

test('the player token is generated once and then reused', () => {
  const token = getPlayerToken();
  assert.ok(token.length >= 32);
  assert.equal(getPlayerToken(), token);
  stored.clear();
  assert.notEqual(getPlayerToken(), token, 'a fresh browser is a fresh player');
});

test('private history keeps the earliest best on ties and ignores later initials changes', async () => {
  const playerToken = getPlayerToken();
  const best = run(1086600, { playerToken, name: 'JWS', avatarThumb: 'photo' });
  stored.set('laserhead.board.v1', JSON.stringify([best, run(1086600, { playerToken })]));
  await submitRun(run(256750, { playerToken, name: 'NEW' }));
  assert.deepEqual(await getPersonalBest(), best);
  const improved = run(best.score + 1, { playerToken, name: 'NEW' });
  await submitRun(improved);
  assert.deepEqual(await getPersonalBest(), improved);
});

function history(): RunSummary[] {
  return JSON.parse(stored.get('laserhead.board.v1') ?? '[]');
}

test('private history retains at most fifty scores', async () => {
  for (let score = 1; score <= 60; score++) await submitRun(run(score));
  const all = history();
  assert.equal(all.length, 50);
  assert.equal(all[0].score, 60);
  assert.equal(all[49].score, 11);
});

test('personal best is this browser\'s top run, ignoring everyone else', async () => {
  assert.equal(await getPersonalBest(), null);
  const me = getPlayerToken();
  await submitRun(run(9000));
  await submitRun(run(300, { playerToken: me }));
  await submitRun(run(700, { playerToken: me }));
  assert.equal((await getPersonalBest())?.score, 700);
});

test('a corrupt or foreign payload reads as an empty board', async () => {
  stored.set('laserhead.board.v1', '{not json');
  assert.equal(await getPersonalBest(), null);
  stored.set('laserhead.board.v1', '{"an":"object"}');
  assert.equal(await getPersonalBest(), null);
});

test('with storage unavailable the game still runs; it just forgets', async () => {
  const refuse = () => { throw new Error('storage disabled'); };
  installStorage({ getItem: refuse, setItem: refuse });
  assert.equal(getPlayerName(), DEFAULT_NAME);
  assert.equal(setPlayerName('jes'), 'JES');
  assert.ok(getPlayerToken());
  await submitRun(run(123));
  assert.equal(await getPersonalBest(), null);
});

test('clearing portraits removes hidden thumbnails and preserves every score and name', async () => {
  for (let i = 0; i < 13; i++) {
    await submitRun(run(100 + i, { avatarThumb: i < 3 ? 'photo' : '', name: 'P' + i }));
  }
  const all = history();
  assert.equal(hasScorePortraits(), true);
  assert.equal(clearScorePortraits(), true);
  assert.equal(hasScorePortraits(), false);
  assert.deepEqual(history(), all.map(entry => ({ ...entry, avatarThumb: '' })));
});

test('clearing portraits reports a failed write instead of claiming success', async () => {
  await submitRun(run(50, { avatarThumb: 'photo' }));
  installStorage({
    getItem: key => stored.get(key) ?? null,
    setItem: () => { throw new Error('storage unavailable'); },
  });
  assert.equal(clearScorePortraits(), false);
  assert.equal(hasScorePortraits(), true);
});

test('guest and two account saves remain separate on the same browser', async t => {
  const { selectAccount } = await import('./profile-storage.ts');
  t.after(() => selectAccount(''));
  const guest = getPlayerToken();
  await submitRun(run(450, { playerToken: guest }));
  selectAccount('first');
  assert.equal(await getPersonalBest(), null);
  await submitRun(run(900, { playerToken: getPlayerToken() }));
  selectAccount('second');
  assert.equal(await getPersonalBest(), null);
  selectAccount('first');
  assert.equal((await getPersonalBest())?.score, 900);
  selectAccount('');
  assert.equal((await getPersonalBest())?.score, 450);
});

test('guest recovery ignores repeated rows, other pilots, invalid stats and synced best placeholders', async t => {
  const { guestHistory } = await import('./leaderboard.ts');
  const { selectAccount } = await import('./profile-storage.ts');
  t.after(() => selectAccount(''));
  const playerToken = getPlayerToken();
  const first = run(400, { playerToken, kills: 5, maxCombo: 3, framesSurvived: 80 });
  const next = run(600, { playerToken, kills: 4, maxCombo: 2, framesSurvived: 100 });
  stored.set('laserhead.board.v1', JSON.stringify([next, first, { ...first, name: 'OLD' },
    run(500, { playerToken }), run(20, { framesSurvived: 50, kills: 6 }),
    run(30, { playerToken, framesSurvived: 99, kills: -3 })]));
  assert.deepEqual(guestHistory(), { device: playerToken, games: 2, kills: 9, chain: 3, lastRun: next.ts });
  selectAccount('account');
  await submitRun(run(400, { playerToken: getPlayerToken(), kills: 5, maxCombo: 3, framesSurvived: 80 }));
  assert.equal(guestHistory().games, 0);
  selectAccount('');
  assert.equal(guestHistory().games, 2);
});

test('guest totals retain legacy games and new runs outside the top 50, including on retry', async () => {
  const { guestHistory } = await import('./leaderboard.ts');
  const playerToken = getPlayerToken();
  const legacy = Array.from({ length: 50 }, () => run(100, { playerToken, framesSurvived: 10, kills: 2, maxCombo: 1 }));
  stored.set('laserhead.board.v1', JSON.stringify(legacy));
  const low = run(10, { playerToken, framesSurvived: 5, kills: 3, maxCombo: 3 });
  await submitRun(low);
  await submitRun(low);
  assert.deepEqual(guestHistory(), { device: playerToken, games: 51, kills: 103, chain: 3, lastRun: low.ts });
  assert.equal(JSON.parse(stored.get('laserhead.board.v1')!).length, 50);
});
