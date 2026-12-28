import { execFileSync } from "node:child_process";
import { featurePrefix } from "./version.mjs";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
const play = "[Play Laser Head](https://jessespencer.dev/laser-head/)";

// A feature PR can carry a name and story without predicting the next version.
// Only newly added files count, so editing an old release never republishes it.
function releaseStories(previous) {
  const paths = git("diff", "--name-only", "-z", "--diff-filter=A", previous, "HEAD", "--", "docs/releases/*.md");
  const stories = [];
  for (const path of paths.split("\0").filter(Boolean)) {
    const text = git("show", `HEAD:${path}`).trim();
    const match = /^# ([^\r\n]+)\r?\n([\s\S]+)$/.exec(text);
    if (match?.[1].trim()) stories.push({ name: match[1].trim(), body: match[2].trim() });
  }
  return stories;
}

function features(ref) {
  if (!git("ls-tree", "--name-only", ref, "--", "README.md")) return new Map();
  const readme = git("show", `${ref}:README.md`);
  const section = readme.split(/^## Features\r?$/m)[1]?.split(/^## /m)[0] ?? "";
  const entries = section.matchAll(/^- \*\*(.+?)\*\* — (.+)$/gm);
  return new Map([...entries].map(([, label, text]) => [label, text]));
}

// The README has one bullet per feature. Include the new player instructions
// even when a PR only changes part of an existing bullet.
function highlights(previous) {
  const before = features(previous);
  const old = [...before.values()].join("\n");
  const additions = [];
  const revisions = [];
  for (const [label, text] of features("HEAD")) {
    if (old.includes(text)) continue;
    const added = text.split(/(?<=[.!?]) +/).filter(sentence => !old.includes(sentence));
    if (!added.length) continue;
    const excerpt = added.slice(0, 2).join(" ");
    // A bold caption can contain more than one sentence. Never split it in half.
    const complete = excerpt.split("**").length % 2 === 1 ? excerpt : text;
    const list = before.has(label) ? revisions : additions;
    list.push({ label, excerpt: complete });
  }
  return [...additions, ...revisions];
}

function updateName(subject, label) {
  // Prefer the thing added, then a proper name (e.g. Ski Train) or a README heading.
  const addition = subject.match(/^(?:add|introduce|launch|unlock|bring) (?:an? |the )?(.+)/i);
  const properName = subject.match(/\b[A-Z][\w'-]*(?: [A-Z][\w'-]*)*/);
  const topic = addition?.[1] || properName?.[0] || label || subject || "Arcade";
  const name = topic.split(/, | (?:and|with|to|for) /)[0]
    .replace(/(^|[ -])[a-z]/g, start => start.toUpperCase());
  return `The ${name} Update`;
}

function fallback(previous) {
  const subjects = git("log", "--reverse", "--format=%s", `${previous}..HEAD`).split("\n");
  const changes = subjects.filter(subject => featurePrefix.test(subject))
    .map(subject => subject.replace(featurePrefix, "").replace(/ \(#\d+\)$/, "").trim())
    .filter(Boolean);
  const bullets = highlights(previous);
  const name = updateName(changes[0] ?? "", bullets[0]?.label);
  const details = bullets.length
    ? bullets.map(({ label, excerpt }) => `- **${label}** — ${excerpt}`)
    : changes.map(change => `- ${change[0].toUpperCase()}${change.slice(1)}`);
  return { name, body: details.length ? `## Highlights\n\n${details.join("\n")}` : "" };
}

function releaseNotes(previous, tag) {
  const before = /^v(\d+)\.(\d+)\.\d+$/.exec(previous);
  const next = /^v(\d+)\.(\d+)\.0$/.exec(tag);
  if (!before || !next || before[1] !== next[1] || Number(next[2]) <= Number(before[2])) {
    return { title: `Laser Head ${tag}`, notes: "" };
  }

  const [lead = fallback(previous), ...others] = releaseStories(previous);
  const sections = others.map(story => `## ${story.name}\n\n${story.body}`);
  return {
    title: `Laser Head ${tag.slice(1)} — ${lead.name}`,
    notes: [lead.body, ...sections, play].filter(Boolean).join("\n\n"),
  };
}

// One JSON line safely carries multiline Markdown between the two Actions jobs.
console.log(JSON.stringify(releaseNotes(process.argv[2], process.argv[3])));
