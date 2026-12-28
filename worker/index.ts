import { type WorldEntry, validInitials, worldNotice } from "../src/world";
import { unpackPixels } from "../src/pilot-pixels";

// Only the subset of D1 used here. Tests use SQLite with the same SQL.
interface Statement {
  bind(...args: (string | number | null)[]): Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes: number } }>;
}
interface Env {
  DB: { prepare(query: string): Statement };
  WRITES: { limit(options: { key: string }): Promise<{ success: boolean }> };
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
    headers.set("Access-Control-Allow-Headers", "Content-Type");
    headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  }
  const reply = (data: unknown, status = 200) => Response.json(data, { status, headers });
  if (request.method === "OPTIONS") return new Response(null, { status: allowed ? 204 : 403, headers });

  const cookie = local ? "laser-dev" : "__Host-laser-pilot";
  const token = request.headers.get("Cookie")?.split(/;\s*/).find(s => s.startsWith(cookie + "="))?.slice(cookie.length + 1);
  const owner = token && uuid.test(token) ? await digest(token) : null;
  function setSession(value: string) {
    headers.set("Set-Cookie", cookie + "=" + value + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" +
      (value ? 31536000 : 0) + (local ? "" : "; Secure"));
  }

  const db = env.DB;
  if (pathname === "/board" && request.method === "GET") {
    const fields = "name,score,portrait,default_head AS defaultHead";
    const entry = (row: WorldEntry) => ({ ...row, defaultHead: !!row.defaultHead, mine: !!row.mine });
    const { results } = await db.prepare(`SELECT ${fields}, owner IS ? AS mine FROM pilots
      ORDER BY score DESC, achieved, id LIMIT 10`).bind(owner).all<WorldEntry>();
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
    setSession(owner ? token! : crypto.randomUUID());
    return reply({});
  }
  if (!owner) return reply({}, 401);
  if (pathname === "/restore" && typeof input.code === "string" && uuid.test(input.code)) {
    const next = crypto.randomUUID();
    const result = await db.prepare("UPDATE pilots SET owner=?, recovery=NULL WHERE recovery=?")
      .bind(await digest(next), await digest(input.code)).run();
    if (!result.meta.changes) return reply({}, 404);
    setSession(next);
    return reply({});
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
      VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(owner) DO UPDATE SET
        name=excluded.name, score=max(score,excluded.score),
        achieved=CASE WHEN excluded.score>score THEN excluded.achieved ELSE achieved END,
        posted=excluded.posted, notice=excluded.notice,
        consented=excluded.consented, portrait=excluded.portrait, default_head=excluded.default_head RETURNING score`)
      .bind(owner, name, score, now, now, notice, share ? pixels : null, share ? now : null,
        Number(defaultHead)).first<{ score: number }>();
    return reply({ score: saved!.score });
  }
  if (pathname === "/remove") {
    await db.prepare(`UPDATE pilots SET portrait=NULL, consented=NULL, default_head=0 WHERE owner=?`).bind(owner).run();
    return reply({});
  }
  if (pathname === "/delete") {
    await db.prepare("DELETE FROM pilots WHERE owner=?").bind(owner).run();
    setSession("");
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
