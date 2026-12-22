import { strictEqual } from "node:assert";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { gameVersion } from "./version.mjs";

test("only a successful release tag advances the next Pages version", t => {
  const cwd = mkdtempSync(join(tmpdir(), "laser-version-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync("git", [
    "-c", "user.name=Test", "-c", "user.email=test@example.org",
    "-c", "commit.gpgsign=false", "-c", "tag.gpgsign=false",
    "-c", "core.hooksPath=/dev/null", ...args,
  ], { cwd });
  const commit = () => git("commit", "--allow-empty", "-m", "test");
  const version = (base = "3.0.0") => gameVersion(base, cwd);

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
