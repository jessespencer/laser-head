# Laser Head leaderboards

## Signed-in World leaderboard

The Worker requires an authenticated Google account to read `/board` or submit `/score`. Only account-owned rows are eligible, including for the top-ten cutoff. Signed-out players opening Leaderboard or `#world` see sign-in. Scores are opt-in and client-reported. Each account keeps one best posted score across levels. The Worker validates the score format, initials, consent and portrait, not the gameplay.

Private history in `src/leaderboard.ts` retains up to 50 scores for personal bests and guest import. There is no local ranking or automatic initials prompt. New runs do not store thumbnails. About can clear older thumbnails.

## Entry ownership and legacy recovery

Guest rows remain in D1 but are excluded from rankings. The signed-in owner may review and claim a cookie-owned guest score via `/link`. Old one-time codes remain usable via About → Restore guest entry while signed out. Guest recovery does not post to World. Ownership uses a hash of the guest cookie or the verified account ID. A guest cookie alone cannot authorize leaderboard access.

- Players may use initials alone, the default pilot, a game character or a shared pixel face. Characters are packed as palette sprites. Initials alone and the default pilot omit image bytes. New private faces are never preselected. Score updates preserve the existing portrait by default.
- Posting and claiming use the current profile initials when available. An explicit initials change updates the profile and its existing World row in one D1 batch. Older run names cannot overwrite that choice.
- Notice v2 in `src/world-view.ts` asks players to confirm they are at least 13
  and old enough to consent locally. A successful sign-in or confirmed post remembers the age check per account, browser and notice version. Missing confirmation triggers a required checkbox. New face sharing always starts off.
  Players affirm permission to share the displayed portrait and are told signed-in players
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

D1 stores private best scores, initials, unlock masks and optional pixel pilots with eye coordinates in `profiles`. The `profile_stats` table holds monotonic counters by account and random device ID so retries do not inflate totals. Signed-in counters and imported guest counters use distinct device keys. A confirmed import writes cumulative guest totals under `guest:<browser UUID>` in the same batch. Maxima make repeated imports idempotent. The browser seeds totals from unique completed guest runs for its player token before switching account storage, then counts new guest runs before leaderboard trimming. Only the retained top 50 legacy rows can be recovered. These tables are separate from public `pilots`. Private sync never creates a World entry. Only explicit consent for the current avatar lets the profile save update an existing leaderboard portrait. The score and tie order stay unchanged. Deleting a World entry does not erase a private profile. Supabase handles email and sign-in sessions. No game tables are required in Supabase.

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
curl -s -o /dev/null -w "%{http_code}" https://laser-scores.jessespencer.dev/board  # expect 401
```

For a pre-existing database, check `PRAGMA table_info(pilots)`. If `default_head`
is missing, run `npx wrangler@4 d1 execute laser-head-world --remote --file worker/add-default-head.sql`
once **before** deploying the Worker. The initial schema includes the column
for fresh databases. Use the current sharing notice when posting.
For local testing see the [README](../README.md#local-world-board). The test
suite runs the same SQL against in-memory SQLite. To check a release, use two
independent browser profiles to verify the opt-in, public display, one-time
recovery, removal and deletion. Do not upload a player's private photo to test.

The Worker rate-limits writes. Reads happen when opening or refreshing World.
Free plan limits are shared across the account. Quota errors leave local play
available and never queue a post for later. See [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
and [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/).
