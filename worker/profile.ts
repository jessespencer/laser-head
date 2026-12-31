import { validInitials, worldNotice } from "../src/world";
import { unpackPixels } from "../src/pilot-pixels";
import type { Env } from "./index";

// Trust only the configured project's Auth server, never a browser-supplied ID.
export async function accountOwner(env: Env, authorization: string) {
  if (!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY || !/^Bearer [^\s]+$/.test(authorization)) return null;
  const response = await fetch(env.SUPABASE_URL + "/auth/v1/user", {
    headers: { authorization, apikey: env.SUPABASE_PUBLISHABLE_KEY },
    redirect: "manual", signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) return null;
  const user = await response.json();
  return user?.app_metadata?.providers?.includes("google") && typeof user.id === "string"
    ? "account:" + user.id : null;
}

type Reply = (data: unknown, status?: number) => Response;

export async function syncProfile(db: Env["DB"], owner: string, input: Record<string, unknown>, reply: Reply) {
  const { name, best, gear, device, games, kills, chain, pilot } = input;
  const count = (n: unknown, limit = 2147483647) => typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= limit;
  if (!validInitials(name) || !count(best, 99999999) || !count(gear, 511) ||
    typeof device !== "string" || !/^[a-f0-9-]{36}$/.test(device) ||
    !count(games) || !count(kills) || !count(chain)) return reply({}, 400);
  if (input.initials !== undefined && input.initials !== name) return reply({}, 400);
  const guest = input.guestStats as Record<string, unknown> | undefined;
  if (guest !== undefined && (!guest || typeof guest.device !== "string" || !/^[a-f0-9-]{36}$/.test(guest.device) ||
    !count(guest.games) || !count(guest.kills) || !count(guest.chain))) return reply({}, 400);
  const share = input.share === true;
  if (share && (!pilot || input.eligible !== true || input.notice !== worldNotice)) return reply({}, 400);
  let portrait = "";
  let sprite = null;
  if (pilot !== undefined && pilot !== null) {
    const { pixels, eyes } = pilot as { pixels: string; eyes: { x: number; y: number }[] };
    if (!unpackPixels(pixels)?.some(Boolean) || !Array.isArray(eyes) || eyes.length !== 2 ||
      !eyes.every(e => e && [e.x, e.y].every(n => Number.isFinite(n) && Math.abs(n) <= 0.5))) return reply({}, 400);
    portrait = pixels;
    sprite = JSON.stringify({ pixels, eyes: eyes.map(({ x, y }) => ({ x, y })) });
  }
  // Separate cumulative guest and signed-in counters, even on the same
  // browser. A repeated or stale import can never add a second copy.
  const stats = (id: string, games: unknown, kills: unknown, chain: unknown) =>
    db.prepare(`INSERT INTO profile_stats VALUES(?,?,?,?,?) ON CONFLICT(owner,device) DO UPDATE SET
      games=max(games,excluded.games),kills=max(kills,excluded.kills),chain=max(chain,excluded.chain)`)
      .bind(owner, id, Number(games), Number(kills), Number(chain));
  const results = await db.batch([
    db.prepare(`INSERT INTO profiles(owner,name,best,gear,pilot) VALUES(?,?,?,?,?)
      ON CONFLICT(owner) DO UPDATE SET gear=gear | excluded.gear,
        name=CASE WHEN ? THEN excluded.name ELSE name END,
        best=max(best,excluded.best), pilot=CASE WHEN ? THEN excluded.pilot ELSE pilot END`)
      .bind(owner, name, Number(best), Number(gear), sprite, Number(input.initials !== undefined), Number(pilot !== undefined)),
    ...(input.initials !== undefined ? [db.prepare("UPDATE pilots SET name=? WHERE owner=?").bind(name, owner)] : []),
    stats(device, games, kills, chain),
    ...(guest ? [stats("guest:" + guest.device, guest.games, guest.kills, guest.chain)] : []),
    // Never recreate a deleted score or change its rank when editing an avatar.
    ...(share ? [db.prepare("UPDATE pilots SET portrait=?, default_head=0, consented=?, notice=? WHERE owner=?")
      .bind(portrait, Date.now(), worldNotice, owner)] : []),
  ]);
  const row = await db.prepare(`SELECT name,best,gear,pilot,sum(games) games,sum(kills) kills,max(chain) chain
    FROM profiles JOIN profile_stats USING(owner) WHERE owner=? GROUP BY owner`)
    .bind(owner).first<{ pilot: string | null }>();
  return reply({ ...row, ...(share && { portraitUpdated: results[results.length - 1].meta.changes === 1 }), ...(guest && { guestImported: true }), pilot: row?.pilot ? JSON.parse(row.pilot) : null });
}
