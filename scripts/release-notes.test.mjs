import { deepStrictEqual, doesNotMatch, match, ok, strictEqual } from "node:assert";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./release-notes.mjs", import.meta.url));
const quest = "feat(quest): add the Colorado quest map and full-screen boss cinematics (#218)";

function releaseRepo(t, files = {}) {
  const cwd = mkdtempSync(join(tmpdir(), "laser-notes-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync("git", [
    "-c", "user.name=Test", "-c", "user.email=test@example.org",
    "-c", "commit.gpgsign=false", "-c", "tag.gpgsign=false",
    "-c", "core.hooksPath=/dev/null", ...args,
  ], { cwd });
  const commit = (subject, changes = {}) => {
    for (const [file, text] of Object.entries(changes)) writeFileSync(join(cwd, file), text);
    git("add", ".");
    git("commit", "--allow-empty", "-m", subject);
  };
  // Pages prepares its single-line job output before tagging HEAD.
  const release = (tag = "v3.1.0") => {
    const output = execFileSync(process.execPath, [script, "v3.0.24", tag], { cwd, encoding: "utf8" });
    doesNotMatch(output.trimEnd(), /[\r\n]/);
    return JSON.parse(output);
  };
  git("init", "-q", "-b", "main");
  mkdirSync(join(cwd, "docs/releases"), { recursive: true });
  commit("initial release", files);
  git("tag", "v3.0.24");
  return { commit, release };
}

test("a minor uses the authored title, preserves Markdown and includes only new release files", t => {
  const { commit, release } = releaseRepo(t, {
    "docs/releases/flight.md": "# Flight\n\nOld flight details.",
    "docs/releases/skis.md": "# Skis\n\nOld ski details.",
  });
  const body = [
    "**Beat the bosses. Seal the sky.**",
    "",
    "## On the map",
    "- Follow the pilot's trail to \"Denver\".",
    "- Close the portal. Keep `$HOME` & $(echo stars) intact.",
  ].join("\n");
  commit(quest, {
    "docs/releases/portals.md": `# The Portal Update\n\n${body}\n`,
    "docs/releases/flight.md": "# Flight\n\nEdited flight details.",
  });
  const { title, notes } = release();
  strictEqual(title, "Laser Head 3.1.0 — The Portal Update");
  ok(notes.includes(body));
  ok(notes.includes("https://jessespencer.dev/laser-head/"));
  doesNotMatch(notes, /flight details|ski details/);
});

test("a single deployment includes highlights from both feature PRs", t => {
  const { commit, release } = releaseRepo(t);
  commit(quest, { "docs/releases/portals.md": "# Portals\n\nSeal the sky." });
  commit("feat: add the train", { "docs/releases/train.md": "# Ski Train\n\nRace the avalanche." });
  const { notes } = release();
  match(notes, /Seal the sky\./);
  match(notes, /Race the avalanche\./);
});

test("without authored notes the feature names the update and only new README highlights appear", t => {
  const unchanged = "## Features\n\n- **Ski Train** — Race the avalanche.\n";
  const { commit, release } = releaseRepo(t, {
    "README.md": unchanged + "- **Opening story** — Watch the old intro.\n",
  });
  commit(quest, {
    "README.md": unchanged + "- **Opening story** — Seal the sky.\n\n## Setup\n\n- **Tools** — Install Node.\n",
  });
  commit("fix: smooth the airport blackout (#219)");
  const { title, notes } = release();
  match(title, /Colorado Quest Map/);
  doesNotMatch(title, /airport|#218|feat\(/i);
  strictEqual(notes.match(/Seal the sky\./g)?.length, 1);
  doesNotMatch(notes, /old intro|avalanche|Install Node/);
});

test("a feature alone can name the release without a README", t => {
  const { commit, release } = releaseRepo(t);
  commit(quest);
  const { title, notes } = release();
  match(title, /Colorado Quest Map/);
  match(notes, /full-screen boss cinematics/);
});

test("README fallback keeps the complete caption and skips existing instructions", t => {
  const intro = "## Features\n\n- **Map** — Press Start.";
  const { commit, release } = releaseRepo(t, { "README.md": intro });
  commit("feat: fly through the Maroon Bells", {
    "README.md": intro + " Follow the marker.\n- **Story** — Watch the opening. **Beat the bosses. Seal the sky.**",
  });
  const { title, notes } = release();
  match(title, /The Maroon Bells Update/);
  ok(notes.includes("**Beat the bosses. Seal the sky.**"));
  match(notes, /Follow the marker/);
  doesNotMatch(notes, /Press Start/);
});

test("patches and major releases retain the default GitHub release format", t => {
  const { commit, release } = releaseRepo(t);
  commit(quest, { "docs/releases/portals.md": "# Portals\n\nSeal the sky." });
  for (const tag of ["v3.0.25", "v4.0.0"]) {
    deepStrictEqual(release(tag), { title: `Laser Head ${tag}`, notes: "" });
  }
});
