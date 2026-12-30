# Laser Head leaderboards

## Local and World

Every normal run still uses `src/leaderboard.ts` to store up to 50 local scores
and thumbnails, including skipped initials. Rank only the best per profile.
Never publish a local score without an explicit World post. Remembering a playable pilot separately saves only the finished
sprite and two eye positions in browser storage. Forgetting a pilot, clearing
score thumbnails and removing a public portrait are separate actions.

Leaderboard opens World first. Local remains available even when World is offline. A direct link ending
in `#world` opens World without signing in. Benchmarks and playtests never offer
posting. Public scores are casual, client-reported results across all starting
levels. The Worker validates positive integers, initials and the sprite format.
It does not verify gameplay or guarantee one entry per human.

## Guest profiles

- On explicit submission the browser requests a host-only HttpOnly session cookie
  from the API, then posts the score using that cookie. Production requires HTTPS,
  the exact game origin and JSON for writes. Browser cookie lifetime is one year
  from creation or renewal. There is no email, password or provider account.
- D1 stores a hash of the session secret, optional recovery hash, three initials,
  best score, achievement time, post time, consent version and, only when opted
  in, the latest portrait and sharing time. Higher scores replace lower ones.
  Ties go to the earlier achievement, then the earlier row. The public API exposes
  initials, score, default head flag, optional sprite and a flag indicating ownership to that browser.
- New posts without a loaded photo set `defaultHead` and use the bundled game
  sprite. Both the default head and initials-only options omit image bytes.
  A loaded but unshared pilot shows initials even after switching to the default
  pilot. Existing entries without a flag retain their previous appearance.
  No upload history is tracked.
- Notice v1 in `src/world-view.ts` asks players to confirm they are at least 13
  and old enough to consent locally. The optional portrait control starts off.
  Players affirm permission to share the displayed portrait and are told anyone
  can see and copy it. Keep this text in version history and increment
  `worldNotice` if the sharing terms change.
- World accepts 1,936 palette indices encoded as base64. Transparent pixels
  are zero. The game and Worker share the palette. No raw uploads, external
  image URLs, eye positions, automated screening or approval queue. Valid
  pixels can still depict inappropriate content. Publishing is immediate.
- A fresh recovery code replaces the previous one. Redeeming it rotates
  the owner secret and consumes the code. It recovers the World entry only.
  Keep the code private. No self-service recovery is possible without it
  after losing the browser cookie. Restore stays available when this browser
  already has an entry: redeeming an earlier entry's code then merges the
  duplicate created by reposting after cookie loss, keeping the higher
  score's initials and portrait choice (this browser's on a tie) and deleting the other row (and its
  recovery code) in the same transaction. A merge first returns
  `409 merge_required` naming both entries and changes nothing; it proceeds
  only on a retry confirming that exact pair, so an entry posted in another
  tab after the Restore form opened cannot be merged unseen. Writes are
  guarded on the exact rows read, so a concurrent edit returns 409 and
  leaves the code valid.
  Deploy the Worker before a client that offers merge-on-restore.
- Removing a portrait clears the image and its sharing time. Deleting an entry
  removes the row and invalidates its recovery code. Active entries remain
  until deleted. Free D1 Time Travel can retain backups for seven days.
  Check for withdrawn entries before serving any restored database.

## Account setup

1. In [Laser Head Auth](https://supabase.com/dashboard/project/hyqoakyooneyklwvkipa/auth/url-configuration), set the site URL to `https://jessespencer.dev/laser-head/`. Allow that exact callback and the local Vite URL including its port and trailing slash.
2. Follow [Supabase’s Google provider setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-google). Register the web client redirect `https://hyqoakyooneyklwvkipa.supabase.co/auth/v1/callback` with Google. Save the Google client ID and secret only in Supabase’s Google provider settings and enable it.
3. Use the project URL without a trailing slash and its publishable key for `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Configure both as Worker bindings (Wrangler secrets persist across deployments) and GitHub Pages environment variables for Actions. The workflow supplies the Vite prefix. Never put a service role key or OAuth secret in Vite. See the README for local settings.
4. Apply the additive schema and deploy the Worker before enabling the Pages variables. Verify Google login, sign-out, guest import and two-device sync with a test account.

The SDK uses PKCE. The Worker validates bearer tokens with the configured Supabase Auth user endpoint and derives ownership from the returned user ID. Account requests never fall back to guest cookies. Only a confirmed link can move a guest row to an account. Recovery codes are guest-only. Keep the Supabase project identity stable across deployments.

D1 stores private best scores, initials, unlock masks and optional pixel pilots with eye coordinates in `profiles`. The `profile_stats` table holds monotonic counters by account and random device ID so retries do not inflate totals. Signed-in counters and imported guest counters use distinct device keys. A confirmed import writes cumulative guest totals under `guest:<browser UUID>` in the same batch. Maxima make repeated imports idempotent. The browser seeds totals from unique completed guest runs for its player token before switching account storage, then counts new guest runs before leaderboard trimming. Only the retained top 50 legacy rows can be recovered. These tables are separate from public `pilots`. Private sync never publishes to World. Deleting a World entry does not erase a private profile. Supabase handles email and sign-in sessions. No game tables are required in Supabase.

## Deployment

GitHub Pages serves the game. The API runs independently on
`laser-scores.jessespencer.dev`. Verify Workers Free in the account before
provisioning. Do not enable a paid subscription. The D1 database ID in
`wrangler.toml` is a binding identifier. Keep Cloudflare credentials out of
Git, browser code and Vite variables.

After reviewing the PR, prepare the D1 schema and deploy the Worker before
releasing a client that needs the new API. The Pages workflow does not deploy
Workers. Run from the repo root with an authenticated Wrangler session.

```sh
npx wrangler@4 d1 execute laser-head-world --remote --file worker/schema.sql
npx wrangler@4 deploy
curl --fail https://laser-scores.jessespencer.dev/board
```

For a pre-existing database, check `PRAGMA table_info(pilots)`. If `default_head`
is missing, run `npx wrangler@4 d1 execute laser-head-world --remote --file worker/add-default-head.sql`
once **before** deploying the Worker. The initial schema includes the column
for fresh databases. Older clients can keep posting without a flag.
For local testing see the [README](../README.md#local-world-board). The test
suite runs the same SQL against in-memory SQLite. To check a release, use two
independent browser profiles to verify the opt-in, public display, one-time
recovery, removal and deletion. Do not upload a player's private photo to test.

The Worker rate-limits writes. Reads happen when opening or refreshing World.
Free plan limits are shared across the account. Quota errors leave local play
available and never queue a post for later. See [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
and [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/).
