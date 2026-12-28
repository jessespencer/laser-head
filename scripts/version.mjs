import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

export const featurePrefix = /^feat(?:\([^)]+\))?!?:\s/;

// Only shipped versions count. A retry of a tagged commit keeps its number.
export function gameVersion(base, cwd = process.cwd()) {
  if (!existsSync(join(cwd, ".git"))) return base;
  const git = (...args) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
  const latest = git("tag", "--merged", "HEAD", "--sort=-version:refname", "--list", "v[0-9]*")
    .split("\n").find(tag => /^v\d+\.\d+\.\d+$/.test(tag));
  if (!latest) return base;

  const version = latest.slice(1);
  if (git("rev-parse", `${latest}^{commit}`) === git("rev-parse", "HEAD")) return version;

  // An explicit release (for example, a new major) takes precedence.
  if (base.localeCompare(version, "en", { numeric: true }) > 0) return base;
  const [major, minor, patch] = version.split(".").map(Number);

  // Pages can ship several PRs together. A later fix must not hide a feature.
  const subjects = git("log", "--format=%s", `${latest}..HEAD`).split("\n");
  if (subjects.some(subject => featurePrefix.test(subject))) {
    return `${major}.${minor + 1}.0`;
  }
  return `${major}.${minor}.${patch + 1}`;
}
