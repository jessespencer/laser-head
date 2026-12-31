import { accountOwner, syncProfile } from "./profile";
import { type WorldEntry, validInitials, worldNotice } from "../src/world";
import { unpackPixels } from "../src/pilot-pixels";

// Only the subset of D1 used here. Tests use SQLite with the same SQL.
interface Statement {
  bind(...args: (string | number | null)[]): Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes: number } }>;
}
export interface Env {
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
  DB: {
    prepare(query: string): Statement;
    batch(statements: Statement[]): Promise<{ meta: { changes: number } }[]>;
  };
  WRITES: { limit(options: { key: string }): Promise<{ success: boolean }> };
}

interface PilotRow {
  id: number;
  owner: string;
  name: string;
  score: number;
  achieved: number;
  posted: number;
  notice: number;
  portrait: string | null;
  consented: number | null;
  defaultHead: number;
  recovery: string | null;
}

const gameOrigin = "https://jessespencer.dev";
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;

async function digest(secret: string) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return btoa(String.fromCharCode(...new Uint8Array(hash)));
}

async function handle(request: Request, env: Env) {
  const { pathname, hostname } = new URL(request.url);
  const origin = request.headers.get("Origin");
  const local = hostname === "localhost" || hostname === "127.0.0.1";
  const allowed = origin === gameOrigin || (local && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin ?? ""));
  const headers = new Headers({ "Cache-Control": "no-store", Vary: "Origin" });
  if (allowed) {
    headers.set("Access-Control-Allow-Origin", origin!);
    headers.set("Access-Control-Allow-Credentials", "true");
    headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
    headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  }
  const reply = (data: unknown, status = 200) => Response.json(data, { status, headers });
  if (request.method === "OPTIONS") return new Response(null, { status: allowed ? 204 : 403, headers });

  const cookie = local ? "laser-dev" : "__Host-laser-pilot";
  const token = request.headers.get("Cookie")?.split(/;\s*/).find(s => s.startsWith(cookie + "="))?.slice(cookie.length + 1);
  const guest = token && uuid.test(token) ? await digest(token) : null;
  function setSession(value: string) {
    headers.set("Set-Cookie", cookie + "=" + value + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" +
      (value ? 31536000 : 0) + (local ? "" : "; Secure"));
  }

  const authorization = request.headers.get("Authorization");
  if (authorization !== null && !allowed) return reply({}, 403);
  const account = authorization !== null ? await accountOwner(env, authorization) : null;
  if (authorization !== null && !account) return reply({}, 401);
  if ((pathname === "/board" || pathname === "/score") && !account) return reply({}, 401);
  const owner = account ?? guest;
  const db = env.DB;
  if (pathname === "/board" && request.method === "GET") {
    const fields = "name,score,portrait,default_head AS defaultHead";
    const entry = (row: WorldEntry) => ({ ...row, defaultHead: !!row.defaultHead, mine: !!row.mine });
    const { results } = await db.prepare(`SELECT ${fields}, owner IS ? AS mine FROM pilots
      WHERE owner GLOB 'account:*' ORDER BY score DESC, achieved, id LIMIT 10`).bind(owner).all<WorldEntry>();
    const top = results.map(entry);
    const own = owner && !top.some(row => row.mine)
      ? await db.prepare(`SELECT ${fields} FROM pilots WHERE owner=?`).bind(owner).first<WorldEntry>() : null;
    return reply({ top, own: own && entry({ ...own, mine: true }) });
  }

  if (!allowed || request.method !== "POST" || request.headers.get("Content-Type") !== "application/json") {
    return reply({}, 403);
  }
  const size = Number(request.headers.get("Content-Length"));
  if (!(size > 0 && size <= 4096)) return reply({}, 413);
  const ip = request.headers.get("CF-Connecting-IP") ?? "local";
  if (!(await env.WRITES.limit({ key: ip })).success) return reply({}, 429);
  const input = await request.json().catch(() => null);
  if (!input || typeof input !== "object" || Array.isArray(input)) return reply({}, 400);

  if (pathname === "/session") {
    if (account) return reply({});
    setSession(owner ? token! : crypto.randomUUID());
    return reply({});
  }
  if (!owner) return reply({}, 401);
  if (pathname === "/profile") return account ? syncProfile(db, account, input, reply) : reply({}, 401);
  if (account && (pathname === "/recovery" || pathname === "/restore")) return reply({}, 403);
  const linking = pathname === "/link";
  if (linking && (!account || !guest)) return reply({}, 404);
  if (linking || (pathname === "/restore" && typeof input.code === "string" && uuid.test(input.code))) {
    const code = linking ? "" : await digest(input.code);
    const fields = "id,owner,name,score,achieved,posted,notice,portrait,consented,default_head AS defaultHead,recovery";
    const recovered = await db.prepare(`SELECT ${fields} FROM pilots WHERE ${linking ? "owner" : "recovery"}=?`)
      .bind(linking ? guest : code).first<PilotRow>();
    if (!recovered) return reply({}, 404);
    const current = owner === recovered.owner ? recovered
      : await db.prepare(`SELECT ${fields} FROM pilots WHERE owner=?`).bind(owner).first<PilotRow>();
    const next = crypto.randomUUID();
    const nextOwner = await digest(next);
    // Both rows are read before the write, so every write is guarded on the
    // exact snapshots it was computed from. A concurrent edit, removal or
    // deletion then changes nothing — the code stays valid and the player
    // retries (409) instead of a stale snapshot overwriting newer state or
    // orphaning the merged entry under a secret nobody holds.
    const snapshot = `id=? AND owner=? AND name=? AND score=? AND achieved=? AND posted=?
      AND notice=? AND portrait IS ? AND consented IS ? AND default_head=? AND recovery IS ?`;
    const values = (row: PilotRow) => [row.id, row.owner, row.name, row.score, row.achieved,
      row.posted, row.notice, row.portrait, row.consented, row.defaultHead, row.recovery];
    if (linking) {
      const confirmation = await digest(JSON.stringify([owner, values(recovered), current && values(current)]));
      const show = (row: PilotRow) => ({ name: row.name, score: row.score, portrait: !!row.portrait });
      if (input.confirmMerge !== confirmation) {
        return reply({ confirmation, guest: show(recovered), account: current && show(current) });
      }
      // One guarded statement transfers the cookie-owned row. REPLACE removes
      // the account's previous row only if both confirmed snapshots still match.
      const winner = current && current.score >= recovered.score ? current : recovered;
      const result = await db.prepare(`UPDATE OR REPLACE pilots SET owner=?, recovery=NULL,
        name=coalesce((SELECT name FROM profiles WHERE owner=?),?),score=?,achieved=?,posted=?,notice=?,portrait=?,consented=?,default_head=?
        WHERE ${snapshot} AND ${current ? "EXISTS (SELECT 1 FROM pilots WHERE " + snapshot + ")"
          : "NOT EXISTS (SELECT 1 FROM pilots WHERE owner=?)"}`)
        .bind(owner, owner, winner.name, winner.score, winner.achieved, winner.posted, winner.notice,
          winner.portrait, winner.consented, winner.defaultHead, ...values(recovered),
          ...(current ? values(current) : [owner])).run();
      if (!result.meta.changes) return reply({}, 409);
      setSession("");
      return reply({ linked: true });
    }
    const conflict = async () => reply({}, await db.prepare("SELECT id FROM pilots WHERE recovery=?")
      .bind(code).first() ? 409 : 404);
    if (!current || current.id === recovered.id) {
      const result = await db.prepare(`UPDATE pilots SET owner=?, recovery=NULL WHERE ${snapshot}
          ${current ? "" : "AND NOT EXISTS (SELECT 1 FROM pilots WHERE owner=? AND id<>?)"}`)
        .bind(nextOwner, ...values(recovered), ...(current ? [] : [owner, recovered.id])).run();
      if (!result.meta.changes) return conflict();
      setSession(next);
      return reply({ merged: false });
    }
    // A merge permanently deletes one entry, so it needs explicit
    // confirmation of the exact two entries involved. The client may have
    // opened Restore before this browser had an entry (another tab can post
    // one meanwhile), so a warning shown at form-open time is not enough:
    // without a confirmation bound to both row snapshots, change nothing —
    // both entries and the code stay intact — and name the entries that
    // would merge. Any change to either row invalidates the confirmation
    // and earns a fresh prompt instead of merging something unseen.
    const confirmation = await digest(JSON.stringify([values(recovered), values(current)]));
    if (input.confirmMerge !== confirmation) {
      const shown = (row: PilotRow) => ({ name: row.name, score: row.score,
        portrait: !!row.portrait, defaultHead: !!row.defaultHead });
      return reply({ error: "merge_required", recovered: shown(recovered),
        current: shown(current), confirmation }, 409);
    }
    // Losing the cookie and posting again creates a second guest entry.
    // Restoring the first must merge that duplicate instead of orphaning it:
    // keep the higher score with its name and portrait choice (including a
    // removed portrait; on a tie the current browser's choice wins), then
    // delete the duplicate in the same transaction. The delete only fires if
    // the snapshot-guarded update landed.
    const winner = current.score >= recovered.score ? current : recovered;
    const results = await db.batch([
      db.prepare(`UPDATE pilots SET owner=?, recovery=NULL, name=?, score=?, achieved=?,
          posted=?, notice=?, portrait=?, consented=?, default_head=?
        WHERE ${snapshot} AND EXISTS (SELECT 1 FROM pilots WHERE ${snapshot})`)
        .bind(nextOwner, winner.name, winner.score,
          current.score === recovered.score ? Math.min(current.achieved, recovered.achieved) : winner.achieved,
          winner.posted, winner.notice, winner.portrait, winner.consented, winner.defaultHead,
          ...values(recovered), ...values(current)),
      db.prepare(`DELETE FROM pilots WHERE id=? AND owner=?
        AND EXISTS (SELECT 1 FROM pilots WHERE id=? AND owner=?)`)
        .bind(current.id, owner, recovered.id, nextOwner),
    ]);
    if (results.some(result => result.meta.changes !== 1)) return conflict();
    setSession(next);
    return reply({ merged: true });
  }
  if (pathname === "/score") {
    const { name, score, notice, share, eligible, pixels, defaultHead = false } = input;
    if (!validInitials(name) || !Number.isSafeInteger(score) || score < 1 || score > 99_999_999 ||
        eligible !== true || notice !== worldNotice || typeof share !== "boolean") return reply({}, 400);
    if (typeof defaultHead !== "boolean" || (defaultHead && share)) return reply({}, 400);
    // Both fallback options omit the image entirely. The only accepted
    // image format is the fixed-size game palette, never a file or URL.
    if (share ? !unpackPixels(pixels)?.some(value => value !== 0) : pixels !== undefined) return reply({}, 400);
    const now = Date.now();
    // Profile edits can update the portrait without resetting the best or
    // displacing an earlier tie. One atomic write per confirmed post.
    const saved = await db.prepare(`INSERT INTO pilots(owner,name,score,achieved,posted,notice,portrait,consented,default_head)
      VALUES(?,coalesce((SELECT name FROM profiles WHERE owner=?),?),?,?,?,?,?,?,?) ON CONFLICT(owner) DO UPDATE SET
        name=excluded.name, score=max(score,excluded.score),
        achieved=CASE WHEN excluded.score>score THEN excluded.achieved ELSE achieved END,
        posted=excluded.posted, notice=excluded.notice,
        consented=excluded.consented, portrait=excluded.portrait, default_head=excluded.default_head RETURNING score`)
      .bind(owner, owner, name, score, now, now, notice, share ? pixels : null, share ? now : null,
        Number(defaultHead)).first<{ score: number }>();
    return reply({ score: saved!.score });
  }
  if (pathname === "/remove") {
    await db.prepare(`UPDATE pilots SET portrait=NULL, consented=NULL, default_head=0 WHERE owner=?`).bind(owner).run();
    return reply({});
  }
  if (pathname === "/delete") {
    await db.prepare("DELETE FROM pilots WHERE owner=?").bind(owner).run();
    if (!account) setSession("");
    return reply({});
  }
  if (pathname === "/recovery") {
    const code = crypto.randomUUID();
    const result = await db.prepare("UPDATE pilots SET recovery=? WHERE owner=?").bind(await digest(code), owner).run();
    return result.meta.changes ? reply({ code }) : reply({}, 404);
  }
  return reply({}, 404);
}

export default {
  async fetch(request: Request, env: Env) {
    try {
      return await handle(request, env);
    } catch {
      // Do not log request bodies, cookies or D1 errors.
      return new Response(null, { status: 503 });
    }
  },
};
