import { strictEqual } from "node:assert";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { gameVersion } from "./version.mjs";

function releaseRepo(t) {
  const cwd = mkdtempSync(join(tmpdir(), "laser-version-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync("git", [
    "-c", "user.name=Test", "-c", "user.email=test@example.org",
    "-c", "commit.gpgsign=false", "-c", "tag.gpgsign=false",
    "-c", "core.hooksPath=/dev/null", ...args,
  ], { cwd });
  const commit = (message = "test") => git("commit", "--allow-empty", "-m", message);
  const version = (base = "3.0.0") => gameVersion(base, cwd);
  return { git, commit, version };
}

test("only a successful release tag advances the next Pages version", t => {
  const { git, commit, version } = releaseRepo(t);
  strictEqual(version(), "3.0.0");
  git("init", "-q", "-b", "main");
  commit();
  strictEqual(version(), "3.0.0");
  git("tag", "-a", "v3.0.0", "-m", "first release");
  strictEqual(version(), "3.0.0");
  commit();
  strictEqual(version(), "3.0.1");
  commit(); // The previous build never shipped.
  strictEqual(version(), "3.0.1");
  git("tag", "v3.0.1");
  strictEqual(version(), "3.0.1");
  commit();
  strictEqual(version(), "3.0.2");
  strictEqual(version("3.1.0"), "3.1.0");
  strictEqual(version("4.0.0"), "4.0.0");

  git("tag", "v3.0.9");
  git("tag", "v4.0.0-beta");
  commit();
  strictEqual(version(), "3.0.10");
  git("tag", "v3.0.10");
  commit();
  strictEqual(version(), "3.0.11");
});

test("a feature anywhere in the unshipped commits starts one minor release", t => {
  const { git, commit, version } = releaseRepo(t);
  git("init", "-q", "-b", "main");
  commit();
  git("tag", "v3.0.24");
  commit("feat: add the Colorado quest map and full-screen boss cinematics (#218)");
  commit("fix: ease the airport blackout and smooth Blucifer combat (#219)");
  strictEqual(version(), "3.1.0");
  commit("feat(map): add a new stop");
  strictEqual(version(), "3.1.0");
  strictEqual(version("4.0.0"), "4.0.0");

  git("tag", "v3.1.0");
  strictEqual(version(), "3.1.0");
  commit("fix(map): smooth the camera\n\nfeat: quoted from an earlier commit");
  commit("chore: document the feat: convention");
  strictEqual(version(), "3.1.1");
});

test("scoped features and breaking feature subjects never bump the major automatically", t => {
  const { git, commit, version } = releaseRepo(t);
  git("init", "-q", "-b", "main");
  commit();
  git("tag", "v3.1.9");
  commit("feat(pilot): add a new flight mode");
  strictEqual(version(), "3.2.0");
  git("tag", "v3.2.0");
  commit("feat(quest)!: replace the campaign map");
  strictEqual(version(), "3.3.0");
});
