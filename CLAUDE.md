# Laser Head

Global preferences apply. This file records only what is specific to this repo.

## Commands

- `pnpm dev`, `pnpm build` (runs `tsc` first), `pnpm test`, `pnpm bench [seed]`.
- Tests run on Node's type stripping, with `scripts/ts-resolve.mjs` resolving
  the source's extensionless imports. No test framework, no `@types/node`:
  test files are excluded from `tsc`, and import siblings with a `.ts` suffix.
- To test World, run `npx wrangler@4 d1 execute laser-head-world --local --file worker/schema.sql` then `npx wrangler@4 dev --local`. Vite proxies /laser-head/api to port 8793.

## Architecture

- `src/sim.ts` is the game: one fixed 60 Hz tick, no DOM. `src/game.ts` is the
  browser shell (canvas, input, frame loop, game-over screens) that drives it.
- Rules and drawing live in separate files: `enemies.ts` / `enemies-view.ts`,
  `powerup.ts` / `powerup-view.ts`, `boss.ts` / `boss-view.ts`. Anything the
  simulation imports must load without a DOM, so no `new Image()` or
  `document` at module scope outside a `-view` file.
- `worker/` is the separately deployed Cloudflare Worker and D1 schema. The
  private run history never posts automatically. World reads and posts require a verified account. Only `src/world-view.ts` submits a World entry.
  `src/world.ts` and `src/pilot-pixels.ts` are shared with the Worker and stay DOM-free.
- `privacy.html` is the public OAuth policy. Keep its link and the Search Console verification tag in `index.html`.
- `src/account.ts` handles optional Supabase sessions. `src/profile.ts` syncs private saves with `worker/profile.ts`. See `docs/LEADERBOARD.md` for configuration.
- `src/slim/` is a separate page and shares no code with the rest of `src/`.

## Conventions

- Choose the release type in the PR title and keep it in the squash subject.
  Reserve `feat:` or `feat(scope):` for substantial player-facing additions
  such as a new level, campaign or gameplay system. Use `fix:` for fixes and
  `chore:` for polish or maintenance. Any feature since the last stable tag
  triggers one minor release. Other deployments get a patch.
- For each `feat:` PR, write `docs/releases/<feature-slug>.md` in the same PR.
  Choose a short, distinctive name for its `#` heading. Follow it with a hook,
  what changed for players, how to try it and any effect on saved progress.
  Use [The Portal Update](https://github.com/jessespencer/laser-head/releases/tag/v3.1.0)
  as the style guide. Pages adds the version, play link, PRs and comparison.
  Leave previous release files alone. Patches need no file.
- Only raise the version in `package.json` for an explicit override. Fetch
  tags before building locally. About and `dist/version.txt` share the same value.
- Never call `Math.random` in game code. Use `random()` from `src/rng.ts` for
  anything the player can feel and `fxRandom()` for anything purely visual.
  Seeded runs depend on it, and a test enforces it.
- Type-only imports must be marked `type` (`verbatimModuleSyntax`); an unmarked
  one fails at runtime under Node.
- A change meant to be behaviour-neutral must leave the `pnpm bench` digests
  unchanged. Tie performance work to a bench or profile number.
- This is plain TypeScript on canvas, not React.
