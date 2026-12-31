import { createHash } from "node:crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.ts";
import { packPixels, unpackPixels, spriteSize } from "./pilot-pixels.ts";
import { readPilot, savePilot } from "./saved-pilot.ts";
import { worldNotice } from "./world.ts";

const pixels = btoa("\x01\x20\0" + "\x03".repeat(spriteSize ** 2 - 3));
const post = { name: "ACE", score: 1200, notice: worldNotice, eligible: true, share: false };
const origin = "https://jessespencer.dev";

function setup(t) {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../worker/schema.sql", import.meta.url), "utf8"));
  t.after(() => db.close());
  const env = {
    DB: {
      prepare(query) {
        const statement = db.prepare(query);
        return {
          bind(...args) {
            return {
              first: () => statement.get(...args) ?? null,
              run: () => ({ meta: statement.run(...args) }),
              all: () => ({ results: statement.all(...args) }),
            };
          },
        };
      },
      // D1 batch is one transaction; mirror that so merge tests see the same
      // all-or-nothing behaviour as production.
      async batch(statements) {
        db.exec("BEGIN");
        try {
          const results = [];
          for (const statement of statements) results.push(await statement.run());
          db.exec("COMMIT");
          return results;
        } catch (error) {
          db.exec("ROLLBACK");
          throw error;
        }
      },
    },
    WRITES: { limit: () => ({ success: true }) },
  };
  function guest() {
    let cookie = "";
    const request = async (path, input?, status = 200, source = origin, bearer = "") => {
      const body = JSON.stringify(input);
      const headers = new Headers({ origin: source, cookie });
      if (bearer) headers.set("Authorization", "Bearer " + bearer);
      if (body) {
        headers.set("Content-Type", "application/json");
        headers.set("Content-Length", String(Buffer.byteLength(body)));
      }
      const response = await worker.fetch(new Request("https://laser-scores.jessespencer.dev/" + path,
        { method: body ? "POST" : "GET", body, headers }), env);
      assert.equal(response.status, status, path);
      const updated = response.headers.get("set-cookie");
      if (updated) {
        assert.match(updated, /^__Host-laser-pilot=.*Path=\/; HttpOnly; SameSite=Strict;.*Secure$/);
        cookie = updated.split(";")[0];
      }
      assert.equal(response.headers.get("Cache-Control"), "no-store");
      return response.json();
    };
    // Legacy recovery tests seed pre-account rows directly. Guests cannot
    // create or list these through the production API anymore.
    const owner = () => {
      assert.ok(cookie);
      return createHash("sha256").update(cookie.split("=")[1]).digest("base64");
    };
    request.seed = entry => {
      db.prepare(`INSERT INTO pilots(owner,name,score,achieved,posted,notice,portrait,consented,default_head)
        VALUES(?,?,?,1,1,1,?,?,?) ON CONFLICT(owner) DO UPDATE SET name=excluded.name,score=excluded.score`)
        .run(owner(), entry.name, entry.score, entry.pixels ?? null, entry.share ? 1 : null, Number(!!entry.defaultHead));
    };
    request.rows = () => db.prepare("SELECT name,score,portrait,default_head,owner FROM pilots ORDER BY score DESC").all()
      .map(row => ({ name: row.name, score: row.score, portrait: row.portrait, defaultHead: !!row.default_head, mine: row.owner === owner() }));
    return request;
  }
  return { db, guest, env };
}

// A merge needs explicit confirmation of the exact entries: the first
// restore answers 409 merge_required naming both, the retry confirms them.
async function confirmMerge(api, code) {
  const prompt = await api("restore", { code }, 409);
  assert.equal(prompt.error, "merge_required");
  return api("restore", { code, confirmMerge: prompt.confirmation });
}

test("the fixed grid preserves exact visible colors and transparency across visits", t => {
  const rgba = unpackPixels(pixels);
  assert.deepEqual([...rgba.slice(0, 12)], [20, 15, 41, 255, 178, 119, 243, 255, 0, 0, 0, 0]);
  assert.equal(packPixels(rgba), pixels);
  let data = "";
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: () => data,
    setItem: (_, value) => { data = value; },
    removeItem: () => { data = ""; },
  } });
  t.after(() => previous ? Object.defineProperty(globalThis, "localStorage", previous) : delete globalThis.localStorage);
  const pilot = { pixels, eyes: [{ x: -0.125, y: 0 }, { x: 0.25, y: -0.125 }] };
  assert.ok(savePilot(pilot));
  assert.deepEqual(readPilot(), pilot);
  for (const bad of ["{", JSON.stringify({ ...pilot, eyes: [{ x: 9, y: 0 }, pilot.eyes[1]] }),
    JSON.stringify({ ...pilot, pixels: "data:image/png;base64,invalid" })]) {
    data = bad;
    assert.equal(readPilot(), null);
  }
  savePilot(pilot);
  assert.ok(savePilot(null));
  assert.equal(readPilot(), null);
});

test("World requires a verified account, valid consent and exact palette bytes before accepting a portrait", async t => {
  const { guest, signed, env } = accounts(t);
  const browser = guest();
  await browser("score", post, 401);
  await browser("board", undefined, 401);
  await browser("session", {}, 403, "https://other.example");
  await browser("session", {});
  browser.seed({ ...post, score: 999999 });
  await browser("board", undefined, 401);
  await browser("score", post, 401);
  await signed("invalid", browser)("board", undefined, 401);
  await signed("invalid", browser)("score", post, 401);
  const api = signed("pilot", browser);
  assert.deepEqual(await api("board"), { top: [], own: null });
  for (const extra of [{ notice: 1 }, { score: 0 }, { score: 1.5 }, { score: "2" }, { name: "<i>" },
    { defaultHead: "yes" }, { defaultHead: true, pixels }, { defaultHead: true, share: true, pixels },
    { notice: 0 }, { eligible: false }, { pixels }, { share: true }, { share: true, pixels: "a" },
    { share: true, pixels: btoa("\xff".repeat(1936)) }, { share: true, pixels: btoa("\0".repeat(1936)) }]) {
    await api("score", { ...post, ...extra }, 400);
  }
  await api("score", { ...post, pixels: "x".repeat(4100) }, 413);
  env.WRITES.limit = () => ({ success: false });
  await api("score", post, 429);
  assert.deepEqual(await api("board"), { top: [], own: null });
});

test("World exposes only public fields, keeps one best and can forget just the portrait", async t => {
  const { signed, db } = accounts(t);
  const mine = signed("mine"), other = signed("other");
  await mine("session", {});
  await mine("score", { ...post, share: true, pixels });
  const first = db.prepare("SELECT achieved FROM pilots").get().achieved;
  await other("session", {});
  await other("delete", {});
  assert.deepEqual(await other("board"), { top: [{ name: "ACE", score: 1200, portrait: pixels, defaultHead: false, mine: false }], own: null });
  await mine("remove", {});
  assert.equal((await mine("board")).top[0].portrait, null);
  await mine("score", { ...post, name: "BEE", score: 10, share: true, pixels });
  assert.equal(db.prepare("SELECT achieved FROM pilots").get().achieved, first);
  assert.deepEqual((await mine("board")).top, [{ name: "BEE", score: 1200, portrait: pixels, defaultHead: false, mine: true }]);
  await mine("score", { ...post, score: 2400 });
  assert.deepEqual((await mine("board")).top, [{ name: "ACE", score: 2400, portrait: null, defaultHead: false, mine: true }]);
});

test("only default pilots get a built-in head, and private posts clear both kinds of portrait", async t => {
  const { signed, db } = accounts(t);
  const mine = signed("mine"), other = signed("other");
  await mine("session", {});
  await mine("score", { ...post, defaultHead: true });
  assert.deepEqual((await other("board")).top, [
    { name: "ACE", score: 1200, portrait: null, defaultHead: true, mine: false },
  ]);
  assert.equal(db.prepare("SELECT consented FROM pilots").get().consented, null);
  await mine("score", { ...post, score: 10, defaultHead: false });
  assert.deepEqual((await other("board")).top, [
    { name: "ACE", score: 1200, portrait: null, defaultHead: false, mine: false },
  ]);
  await mine("score", { ...post, defaultHead: true });
  await mine("score", { ...post, share: true, pixels });
  const shared = (await other("board")).top[0];
  assert.equal(shared.defaultHead, false);
  assert.equal(shared.portrait, pixels);
  await mine("remove", {});
  assert.equal((await other("board")).top[0].defaultHead, false);
  await mine("score", { ...post, defaultHead: true });
  await mine("score", post); // Legacy clients omit defaultHead.
  assert.equal((await other("board")).top[0].defaultHead, false);
});

test("the default head migration keeps old initials private and existing portraits intact", t => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec("CREATE TABLE pilots (portrait TEXT) STRICT");
  db.prepare("INSERT INTO pilots VALUES (NULL), (?)").run(pixels);
  db.exec(readFileSync(new URL("../worker/add-default-head.sql", import.meta.url), "utf8"));
  assert.deepEqual(db.prepare("SELECT * FROM pilots ORDER BY rowid").all().map(row => ({ ...row })), [
    { portrait: null, default_head: 0 }, { portrait: pixels, default_head: 0 },
  ]);
});

test("one-time recovery rotates ownership and prevents old codes or cookies from editing the entry", async t => {
  const { guest } = setup(t);
  const first = guest(), second = guest();
  await first("session", {});
  first.seed({ ...post, share: true, pixels });
  const expired = await first("recovery", {});
  const current = await first("recovery", {});
  await second("session", {});
  await second("restore", expired, 404);
  await second("restore", current);
  await first("restore", current, 404);
  assert.equal(first.rows()[0].mine, false);
  await first("remove", {});
  assert.deepEqual(second.rows(), [{ name: "ACE", score: 1200, mine: true, defaultHead: false, portrait: pixels }]);
  await second("delete", {});
  assert.deepEqual(first.rows(), []);
});

test("restoring after a cookie-loss repost merges the duplicate and keeps the higher score", async t => {
  const { guest, db } = setup(t);
  const first = guest(), second = guest();
  await first("session", {});
  first.seed({ ...post, name: "APK", score: 28650, share: true, pixels });
  const { code } = await first("recovery", {});
  // The cookie is gone, so posting again mints a second guest entry.
  await second("session", {});
  second.seed({ ...post, name: "APK", score: 8100 });
  assert.equal(second.rows().length, 2);
  assert.deepEqual(await confirmMerge(second, code), { merged: true });
  assert.deepEqual(second.rows(),
    [{ name: "APK", score: 28650, mine: true, defaultHead: false, portrait: pixels }]);
  assert.equal(db.prepare("SELECT count(*) AS n FROM pilots").get().n, 1);
  assert.equal(first.rows()[0].mine, false);
  // The consumed code cannot merge or delete anything a second time.
  await second("restore", { code }, 404);
  assert.equal(db.prepare("SELECT count(*) AS n FROM pilots").get().n, 1);
});

test("a merge keeps the duplicate's higher score and its portrait choice", async t => {
  const { guest, db } = setup(t);
  const first = guest(), second = guest();
  await first("session", {});
  first.seed({ ...post, name: "OLD", score: 1200, share: true, pixels });
  const { code } = await first("recovery", {});
  await second("session", {});
  second.seed({ ...post, name: "NEW", score: 2400, defaultHead: true });
  assert.deepEqual(await confirmMerge(second, code), { merged: true });
  assert.deepEqual(second.rows(),
    [{ name: "NEW", score: 2400, mine: true, defaultHead: true, portrait: null }]);
  assert.equal(db.prepare("SELECT count(*) AS n FROM pilots").get().n, 1);
});

test("restoring your own entry's code rotates the cookie without deleting it", async t => {
  const { guest, db } = setup(t);
  const mine = guest();
  await mine("session", {});
  mine.seed(post);
  const { code } = await mine("recovery", {});
  assert.deepEqual(await mine("restore", { code }), { merged: false });
  assert.deepEqual(mine.rows(),
    [{ name: "ACE", score: 1200, mine: true, defaultHead: false, portrait: null }]);
  assert.equal(db.prepare("SELECT count(*) AS n FROM pilots").get().n, 1);
});

test("a merge tie keeps this browser's initials and portrait choice", async t => {
  const { guest } = setup(t);
  const first = guest(), second = guest();
  await first("session", {});
  first.seed({ ...post, name: "OLD", share: true, pixels });
  const { code } = await first("recovery", {});
  await second("session", {});
  second.seed({ ...post, name: "NEW" }); // Same score, portrait removed.
  assert.deepEqual(await confirmMerge(second, code), { merged: true });
  assert.deepEqual(second.rows(),
    [{ name: "NEW", score: 1200, mine: true, defaultHead: false, portrait: null }]);
});

test("a concurrent change during restore conflicts, keeps the code valid and resurrects nothing", async t => {
  const { guest, db, env } = setup(t);
  const first = guest(), second = guest();
  await first("session", {});
  first.seed({ ...post, name: "APK", score: 28650, share: true, pixels });
  const { code } = await first("recovery", {});
  await second("session", {});
  second.seed({ ...post, name: "APK", score: 8100 });
  const prompt = await second("restore", { code }, 409);
  assert.equal(prompt.error, "merge_required");
  const batch = env.DB.batch.bind(env.DB);
  // Another tab deletes the duplicate and removes the portrait after the
  // Worker read both rows but before its batch lands.
  env.DB.batch = async statements => {
    db.prepare("DELETE FROM pilots WHERE score=8100").run();
    db.prepare("UPDATE pilots SET portrait=NULL, consented=NULL WHERE score=28650").run();
    return batch(statements);
  };
  assert.deepEqual(await second("restore", { code, confirmMerge: prompt.confirmation }, 409), {});
  env.DB.batch = batch;
  // Nothing merged, nothing resurrected, and the code still works.
  assert.deepEqual(second.rows(),
    [{ name: "APK", score: 28650, mine: false, defaultHead: false, portrait: null }]);
  assert.deepEqual(await second("restore", { code }), { merged: false });
  assert.equal(second.rows()[0].mine, true);
});

test("restore opened before this browser had an entry cannot merge one posted meanwhile unconfirmed", async t => {
  const { guest, db } = setup(t);
  const first = guest(), browser = guest();
  await first("session", {});
  first.seed({ ...post, name: "AAA", score: 500 });
  const { code } = await first("recovery", {});
  // Tab A opens Restore in a browser with no World entry, so its prompt only
  // mentions signing out the previous browser. Tab B of the same browser
  // then posts BBB; tab A submits AAA's code without refreshing.
  await browser("session", {});
  browser.seed({ ...post, name: "BBB", score: 100 });
  const prompt = await browser("restore", { code }, 409);
  assert.equal(prompt.error, "merge_required");
  assert.deepEqual(prompt.recovered, { name: "AAA", score: 500, portrait: false, defaultHead: false });
  assert.deepEqual(prompt.current, { name: "BBB", score: 100, portrait: false, defaultHead: false });
  // Both entries and the recovery code survive the unconfirmed request.
  assert.deepEqual(db.prepare("SELECT name, score FROM pilots ORDER BY score DESC").all()
    .map(row => ({ ...row })), [{ name: "AAA", score: 500 }, { name: "BBB", score: 100 }]);
  assert.equal(db.prepare("SELECT count(*) AS n FROM pilots WHERE recovery IS NOT NULL").get().n, 1);
  // Confirming the entries actually shown merges them.
  assert.deepEqual(await browser("restore", { code, confirmMerge: prompt.confirmation }),
    { merged: true });
  assert.deepEqual(browser.rows(),
    [{ name: "AAA", score: 500, mine: true, defaultHead: false, portrait: null }]);
  assert.equal(db.prepare("SELECT count(*) AS n FROM pilots").get().n, 1);
});

test("a merge confirmation is bound to the entries shown, not a later active entry", async t => {
  const { guest, db } = setup(t);
  const first = guest(), browser = guest();
  await first("session", {});
  first.seed({ ...post, name: "AAA", score: 500 });
  const { code } = await first("recovery", {});
  await browser("session", {});
  browser.seed({ ...post, name: "BBB", score: 100 });
  const prompt = await browser("restore", { code }, 409);
  assert.equal(prompt.error, "merge_required");
  // Another tab changes the active entry after the prompt was shown.
  browser.seed({ ...post, name: "CCC", score: 700 });
  const fresh = await browser("restore", { code, confirmMerge: prompt.confirmation }, 409);
  assert.equal(fresh.error, "merge_required");
  assert.deepEqual(fresh.current, { name: "CCC", score: 700, portrait: false, defaultHead: false });
  assert.equal(db.prepare("SELECT count(*) AS n FROM pilots").get().n, 2);
  assert.deepEqual(await browser("restore", { code, confirmMerge: fresh.confirmation }),
    { merged: true });
  assert.deepEqual(browser.rows(),
    [{ name: "CCC", score: 700, mine: true, defaultHead: false, portrait: null }]);
});

test("an off-board account sees its own best below the signed-in ten, with stable earlier ties", async t => {
  const { signed } = accounts(t);
  const first = signed("first");
  await first("session", {});
  await first("score", { ...post, defaultHead: true });
  for (let i = 0; i < 11; i++) {
    const other = signed("other" + i);
    await other("session", {});
    await other("score", { ...post, name: String(100 + i), score: 1500 });
  }
  const board = await first("board");
  assert.equal(board.top.length, 10);
  assert.equal(board.top[0].name, "100");
  assert.equal(board.top[9].name, "109");
  assert.equal(board.own.score, 1200);
  assert.equal(board.own.defaultHead, true);
  assert.equal((await signed("none")("board")).own, null);
});

function accounts(t) {
  const { guest, db, env } = setup(t);
  env.SUPABASE_URL = "https://project.supabase.co";
  env.SUPABASE_PUBLISHABLE_KEY = "publishable";
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url, env.SUPABASE_URL + "/auth/v1/user");
    assert.equal(init.headers.apikey, "publishable");
    const id = init.headers.authorization.split(" ")[1];
    if (id === "invalid") return new Response(null, { status: 401 });
    return Response.json({ id, app_metadata: { providers: ["google"] } });
  });
  const signed = (id, request = guest()) => (path, input?, status = 200) => request(path, input, status, origin, id);
  return { guest, db, signed, env };
}

test("verified accounts combine devices without double counting retries or leaking private pilots", async t => {
  const { guest, signed } = accounts(t);
  const a = signed("a"), b = signed("a"), other = signed("other");
  const pilot = { pixels, eyes: [{ x: -0.1, y: 0 }, { x: 0.1, y: 0 }] };
  const body = { device: crypto.randomUUID(), name: "JWS", best: 900, games: 2, kills: 55, chain: 4, gear: 1 };
  await guest()("profile", body, 401);
  await a("profile", { ...body, pilot: { ...pilot, eyes: [] } }, 400);
  await a("profile", { ...body, gear: 512 }, 400);
  await a("profile", { ...body, pilot });
  await a("profile", body);
  const lower = { ...body, device: crypto.randomUUID(), name: "NEW", best: 30, gear: 2, chain: 7 };
  assert.deepEqual(await b("profile", lower),
    { name: "JWS", best: 900, games: 4, kills: 110, chain: 7, gear: 3, pilot });
  assert.equal((await other("profile", lower)).pilot, null);
  assert.equal((await b("profile", { ...lower, pilot: null })).pilot, null);
  assert.deepEqual((await signed("observer")("board")).top, []);
});

test("account World ownership spans devices and invalid credentials never fall back to the guest cookie", async t => {
  const { signed, guest } = accounts(t);
  const browser = guest();
  await browser("session", {});
  browser.seed(post);
  await signed("invalid", browser)("delete", {}, 401);
  const a = signed("a", browser);
  const otherDevice = signed("a");
  await a("score", { ...post, score: 200 });
  const prompt = await a("link", {});
  assert.equal(prompt.guest.score, 1200);
  assert.equal(prompt.account.score, 200);
  await otherDevice("score", { ...post, score: 900 });
  const retry = await a("link", { confirmMerge: prompt.confirmation });
  assert.notEqual(retry.confirmation, prompt.confirmation);
  assert.equal((await a("board")).top.length, 1);
  assert.deepEqual(await a("link", { confirmMerge: retry.confirmation }), { linked: true });
  await otherDevice("score", { ...post, score: 10 });
  const board = await otherDevice("board");
  assert.equal(board.top.length, 1);
  assert.equal(board.top[0].score, 1200);
  assert.equal(board.top[0].mine, true);
  await browser("board", undefined, 401);
  await a("recovery", {}, 403);
  await a("restore", { code: crypto.randomUUID() }, 403);
});

test("claiming a lone guest entry requires confirmation and invalidates old recovery codes", async t => {
  const { guest, signed } = accounts(t);
  const browser = guest();
  await browser("session", {});
  browser.seed(post);
  const code = await browser("recovery", {});
  const a = signed("a", browser);
  const prompt = await a("link", {});
  assert.equal(prompt.account, null);
  assert.deepEqual(await a("board"), { top: [], own: null });
  await a("link", { confirmMerge: prompt.confirmation });
  await browser("session", {});
  await browser("restore", code, 404);
  assert.equal((await signed("a")("board")).top[0].mine, true);
});

test("pilot signup can update initials without lowering a returning player's best or posting to World", async t => {
  const { signed, guest } = accounts(t);
  const account = signed("pilot");
  const old = { device: crypto.randomUUID(), name: "OLD", best: 900, games: 2, kills: 55, chain: 4, gear: 1 };
  await account("profile", old);
  const pilot = { pixels, eyes: [{ x: -0.1, y: 0 }, { x: 0.1, y: 0 }] };
  const incoming = { ...old, name: "JWS", initials: "JWS", gear: 2, best: 100 };
  await account("profile", { ...incoming, initials: "BAD" }, 400);
  const result = await account("profile", { ...incoming, pilot });
  assert.deepEqual(result, { name: "JWS", pilot, best: 900, gear: 3, games: 2, kills: 55, chain: 4 });
  assert.equal((await account("profile", { ...old, pilot })).name, "JWS");
  const renamed = await account("profile", { ...old, name: "ACE", initials: "ACE" });
  assert.deepEqual(renamed, { ...result, name: "ACE" });
  assert.deepEqual(await account("profile", old), renamed);
  assert.deepEqual((await signed("observer")("board")).top, []);
});

test('backfill guest stats after a score-only import without counting retries or signed-in games twice', async t => {
  const { signed } = accounts(t);
  const account = signed("returning");
  const body = { device: crypto.randomUUID(), games: 2, kills: 10, chain: 5, gear: 7, best: 900, name: "JWS" };
  await account("profile", body);
  const guestStats = { device: crypto.randomUUID(), games: 4, kills: 42, chain: 11 };
  const importBody = { ...body, guestStats };
  const expected = { name: "JWS", best: 900, games: 6, kills: 52, chain: 11, gear: 7, pilot: null };
  await account("profile", { ...importBody, guestStats: { ...guestStats, games: -1 } }, 400);
  for (let i = 0; i < 2; i++) assert.deepEqual(await account("profile", importBody), { ...expected, guestImported: true });
  assert.deepEqual(await account("profile", body), expected);
  const advanced = { ...guestStats, games: 5, kills: 50 };
  await account("profile", { ...body, guestStats: advanced });
  await account("profile", importBody);
  await account("profile", { ...body, device: crypto.randomUUID(), games: 1, kills: 4, chain: 2 });
  assert.deepEqual(await account("profile", body), { ...expected, games: 8, kills: 64 });
  assert.equal((await signed("other")("profile", body)).games, 2);
});

test("hidden guest entries never consume signed-in leaderboard slots", async t => {
  const { guest, signed } = accounts(t);
  for (let i = 0; i < 11; i++) {
    const browser = guest();
    await browser("session", {});
    browser.seed({ ...post, score: 99000 + i });
  }
  const pilot = signed("visible");
  await pilot("score", post);
  const { top, own } = await pilot("board");
  assert.deepEqual(top.map(row => [row.name, row.score, row.mine]), [["ACE", 1200, true]]);
  assert.equal(own, null);
});

test("a guest cannot post or fetch scores after recovering a legacy entry", async t => {
  const { guest, signed } = accounts(t);
  const first = guest(), restored = guest();
  await first("session", {});
  first.seed(post);
  const recovery = await first("recovery", {});
  await restored("session", {});
  await restored("restore", recovery);
  await restored("score", post, 401);
  await restored("board", undefined, 401);
  assert.deepEqual((await signed("player", restored)("board")).top, []);
});

test("explicit initials follow the account across old runs and World edits without sharing a private face", async t => {
  const account = accounts(t).signed("one-pilot");
  const old = { device: crypto.randomUUID(), name: "OLD", best: 900, games: 2, kills: 55, chain: 4, gear: 1 };
  await account("profile", old);
  await account("score", post);
  await account("profile", { ...old, name: "JWS", initials: "JWS", pilot: { pixels, eyes: [{ x: -0.1, y: 0 }, { x: 0.1, y: 0 }] } });
  const expected = { name: "JWS", score: post.score, portrait: null, defaultHead: false, mine: true };
  assert.deepEqual((await account("board")).top, [expected]);
  assert.equal((await account("profile", { ...old, best: 3000 })).name, "JWS");
  await account("score", { ...post, score: 100 });
  assert.deepEqual((await account("board")).top, [expected]);
});

test("sharing an avatar changes only the existing account portrait and requires fresh consent", async t => {
  const { signed } = accounts(t);
  const account = signed("owner");
  const other = signed("other");
  const pilot = { pixels, eyes: [{ x: -0.1, y: 0 }, { x: 0.1, y: 0 }] };
  const save = { device: crypto.randomUUID(), name: "ACE", best: 4500, games: 2, kills: 55, chain: 4, gear: 1, pilot };
  const shared = { ...save, share: true, eligible: true, notice: worldNotice };
  await account("score", { ...post, defaultHead: true });
  await other("score", { ...post, name: "TIE" });
  await account("profile", { ...shared, eligible: false }, 400);
  await account("profile", { ...shared, notice: -1 }, 400);
  await account("profile", { ...shared, pilot: null }, 400);
  assert.equal((await account("profile", shared)).portraitUpdated, true);
  await account("profile", { ...save, pilot: { ...pilot, pixels: btoa("\x03".repeat(spriteSize ** 2)) } });
  const { top } = await account("board");
  assert.deepEqual(top[0], { name: "ACE", score: post.score, portrait: pixels, defaultHead: false, mine: true });
  assert.equal(top[1].portrait, null);
  await account("delete", {});
  assert.equal((await account("profile", shared)).portraitUpdated, false);
  assert.equal((await account("board")).top.length, 1);
});
