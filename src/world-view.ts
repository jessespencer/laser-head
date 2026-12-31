import { confirmedAge, rememberAge } from "./eligibility";
import { loadingOwl } from "./aspen-sprites-view";
import { ram, riftling, turtle } from "./river-sprites-view";
import { questButton } from "./locker-view";
import { profile } from "./profile";
import { api } from "./account";
import { getPersonalBest, getPlayerName } from "./leaderboard";
import { boardPortrait } from "./board-view";
import { defaultSprite, pilotCanvas, pilotPixels, portrait, spriteSize } from "./avatar-view";
import type { Pilot } from "./types";
import { validInitials, worldNotice, type WorldBoard, type WorldEntry } from "./world";
import "./world.css";

function button(text: string, action: () => void) {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = text;
  if (text === "Back") element.className = "back-action";
  element.onclick = action;
  return element;
}

function message(host: HTMLElement, text: string) {
  host.querySelector<HTMLElement>('[role="status"]')!.textContent = text;
}

function failure(error: unknown) {
  return error instanceof Error && error.name === "Error" ? error.message : "Couldn’t load the leaderboard. Please try again.";
}

// A player who switched away from an uploaded pilot (null) keeps initials.
export type WorldPilot = "default" | Pilot | null;

function defaultBadge() {
  const badge = new Image(spriteSize, spriteSize);
  badge.alt = "Default pilot";
  void defaultSprite.then(({ image }) => { badge.src = image.src; });
  return boardPortrait(badge);
}

// Pack game art in the same palette as portraits. No photo is read for these choices.
const mascots = ["Owl", "Ram", "Riftling", "Turtle"];
export function mascot(index: number) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = spriteSize;
  const ctx = tile.getContext("2d")!;
  if (!index) ctx.drawImage(loadingOwl().querySelector("canvas")!, 10, 13);
  else [ram, riftling, turtle][index - 1](ctx, 22, 22);
  return portrait(tile);
}

function editor(host: HTMLElement, pilot: WorldPilot, name: string, score: number, cancel: () => void, current?: WorldEntry, posted?: (note: string) => void) {
  const pixels = profile?.pilot?.pixels ?? (pilot && pilot !== "default" ? pilotPixels(pilot.image) : null);
  host.innerHTML = `
    <form class="world-editor">
      <h2>${current?.score === score ? "Edit entry" : "Post score"}</h2>
      <div class="world-preview">
        <strong></strong><b>${score.toLocaleString()}</b>
      </div>
      <label class="badge-choice">Portrait<select name="badge"></select></label>
      <p class="sharing-note"></p>
      <label class="world-check" hidden><input type="checkbox" name="share">
        I have permission to share this face.</label>
      ${confirmedAge() ? "" : `<label class="world-check"><input type="checkbox" name="eligible" required>
        I’m 13+ and old enough to consent where I live.</label>`}
      <div class="world-actions"><button type="submit" class="primary">${current?.score === score ? "Save changes" : "Post score"}</button></div>
      <p role="status"></p>
      <a class="post-privacy" href="./privacy.html#world" target="_blank" rel="noopener" aria-label="Privacy (opens in a new tab)">Privacy ↗</a>
    </form>`;
  const form = host.querySelector("form")!;
  const field = form.querySelector("select")!;
  const share = form.querySelector<HTMLInputElement>('[name="share"]')!;
  const submit = form.querySelector("button")!;
  const note = form.querySelector(".sharing-note")!;
  const preview = form.querySelector(".world-preview")!;
  const initials = profile?.name ?? name;
  preview.querySelector("strong")!.textContent = initials;
  const slot = document.createElement("span");
  slot.className = "world-badge";
  preview.prepend(slot);
  if (current?.portrait) field.add(new Option("Keep current portrait", "keep"));
  if (current?.defaultHead || (!current && pilot === "default")) field.add(new Option("Default pilot", "default"));
  mascots.forEach((label, i) => field.add(new Option(label, String(i))));
  if (pixels && pixels !== current?.portrait) field.add(new Option("Share my pixel face", "face"));
  field.add(new Option("Initials only", "none"));
  if (current && !current.portrait && !current.defaultHead) field.value = "none";
  function update() {
    const face = field.value === "face";
    share.checked = false;
    share.required = face;
    share.closest("label")!.hidden = !face;
    const encoded = face ? pixels : field.value === "keep" ? current?.portrait : null;
    slot.replaceChildren(field.value === "default" ? defaultBadge() : field.value === "none" ? "" :
      boardPortrait(encoded ? pilotCanvas(encoded)! : mascot(Number(field.value))));
    note.textContent = face ? "Other players can see and copy this portrait."
      : field.value === "none" ? "Players see only your initials and score."
      : "Signed-in players see this entry.";
  }
  field.onchange = update;
  update();
  const actions = form.querySelector(".world-actions")!;
  actions.append(button("Back", cancel));
  field.focus();
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    if (!validInitials(initials)) {
      message(form, "Set three initials in Profile before posting.");
      return;
    }
    const eligible = form.querySelector<HTMLInputElement>('[name="eligible"]')?.checked ?? confirmedAge();
    if (!eligible) {
      message(form, "Reopen this form to confirm your age.");
      return;
    }
    const image = field.value === "face" ? pixels : field.value === "keep" ? current?.portrait :
      field.value === "none" || field.value === "default" ? null : pilotPixels(mascot(Number(field.value)));
    const post = {
      name: initials, score, eligible, notice: worldNotice,
      ...(image ? { share: true, pixels: image } : { share: false, defaultHead: field.value === "default" }),
    };
    const controls = form.querySelectorAll("input,button,select");
    controls.forEach(control => control.setAttribute("disabled", ""));
    message(form, "Posting score…");
    try {
      if (!form.isConnected) return;
      const saved = await api("/score", post);
      rememberAge();
      const note = current?.score === score ? "Entry updated." : "Score posted.";
      const best = saved.score > score ? " Kept your higher score." : "";
      if (!form.isConnected) return;
      if (posted) posted(note + best);
      else void renderWorld(host, pilot, note + best);
    } catch (error) {
      controls.forEach(control => control.removeAttribute("disabled"));
      message(form, failure(error));
    }
  };
}

function entryRow(entry: WorldEntry, rank: string) {
  const row = document.createElement("div");
  row.className = entry.mine ? "rank mine" : "rank";
  const position = document.createElement("span");
  position.textContent = rank;
  const score = document.createElement("b");
  score.textContent = entry.score.toLocaleString();
  const portrait = entry.portrait && pilotCanvas(entry.portrait);
  const badge = document.createElement("span");
  badge.className = "world-badge";
  if (entry.defaultHead) badge.append(defaultBadge());
  else if (portrait) badge.append(boardPortrait(portrait));
  else {
    badge.classList.add("monogram");
    badge.textContent = entry.name[0];
  }
  badge.setAttribute("aria-hidden", "true");
  const label = document.createElement("strong");
  label.textContent = entry.name;
  row.append(position, badge, label, score);
  if (entry.mine) {
    const you = document.createElement("small");
    you.textContent = "You";
    score.before(you);
  }
  return row;
}

export async function renderWorld(host: HTMLElement, pilot: WorldPilot, note = "", editPortrait = false) {
  host.innerHTML = '<p role="status">Loading leaderboard…</p><div class="world-list"></div><div class="world-actions"></div>';
  const list = host.querySelector<HTMLElement>(".world-list")!;
  const actions = host.querySelector<HTMLElement>(".world-actions")!;
  const refresh = (status = "") => void renderWorld(host, pilot, status);
  function confirmAction(label: string, question: string, path: string, success: string) {
    list.replaceChildren();
    actions.classList.remove("manage-pilot");
    message(host, question);
    const confirm = button(label, async () => {
      confirm.disabled = true;
      try {
        await api(path, {});
        if (list.isConnected) refresh(success);
      } catch (error) {
        confirm.disabled = false;
        if (list.isConnected) message(host, failure(error));
      }
    });
    confirm.className = "danger";
    const cancel = button("Back", () => refresh());
    actions.replaceChildren(cancel, confirm);
    cancel.focus();
  }
  try {
    const board: WorldBoard = await api("/board");
    if (!list.isConnected) return;
    message(host, note);
    const place = board.top.findIndex(entry => entry.mine);
    const mine = board.own ?? board.top[place];
    if (mine && editPortrait) {
      editor(host, pilot, mine.name, mine.score, () => refresh(), mine);
      return;
    }
    const target = board.top[place > 0 ? place - 1 : 9];
    const best = Math.max(profile?.best ?? 0, (await getPersonalBest())?.score ?? 0);
    if (!list.isConnected) return;
    const summary = document.createElement("div");
    summary.className = "standing";
    const heading = document.createElement("strong");
    heading.textContent = mine ? `${place < 0 ? "Your score" : "#" + (place + 1)} · ${mine.name} · ${mine.score.toLocaleString()}`
      : best ? "Personal best · " + best.toLocaleString() : "Ready for your first score?";
    const goal = document.createElement("span");
    const projected = board.top.filter(row => !row.mine && row.score >= best).length + 1;
    goal.textContent = best > (mine?.score ?? 0) && projected <= 10 && board.top.length && (place < 0 || projected < place + 1)
      ? `Post your personal best for #${projected}.` : place === 0 ? "You’re #1 on the leaderboard!" : !board.top.length ? "Be first on the leaderboard." :
      target ? `Beat ${target.score.toLocaleString()} for ${place > 0 ? "#" + place : "the top 10"}.` :
      best ? "Post your best to join the top ten." : "Finish a run to join the top ten.";
    summary.append(heading, goal);
    if (best > (mine?.score ?? 0)) {
      const post = button(mine ? "Post " + best.toLocaleString() : "Post personal best", () =>
        editor(host, pilot, getPlayerName(), best, () => refresh(), mine));
      post.className = "primary";
      summary.append(post);
    }
    summary.append(questButton());
    list.append(summary);
    const podium = document.createElement("div");
    podium.className = "podium";
    if (board.top.length) list.append(podium);
    for (const [i, entry] of board.top.entries()) {
      const row = entryRow(entry, String(i + 1).padStart(2, "0"));
      if (i === 0) row.querySelector(".world-badge")!.insertAdjacentHTML("beforeend",
        '<svg class="crown" aria-hidden="true" viewBox="0 0 17 10" shape-rendering="crispEdges"><path fill="var(--gold-edge)" d="M0 2h2v2h2v1h2V3h1V1h3v2h1v2h2V4h2V2h2v4h-1v4H1V6H0z"/><path fill="var(--gold)" d="M0 1h2v2h2v1h2V2h1V0h3v2h1v2h2V3h2V1h2v4h-2v2H2V5H0zM1 8h15v1H1z"/><path fill="var(--pilot-pink)" d="M7 4h3v2H7z"/></svg>');
      (i < 3 ? podium : list).append(row);
    }
    if (mine) {
      const manage = document.createElement("details");
      manage.innerHTML = "<summary>Manage my score</summary>";
      manage.append(button("Edit portrait", () => editor(host, pilot, mine.name, mine.score, () => refresh(), mine)));
      if (mine.portrait || mine.defaultHead) manage.append(button("Remove portrait", () =>
        confirmAction("Remove", "Remove your leaderboard portrait and keep your score?", "/remove", "Portrait removed.")));
      manage.append(button("Delete entry", () =>
        confirmAction("Delete", "Delete your leaderboard entry? Your private stats and best score stay saved.", "/delete", "Leaderboard entry deleted.")));
      actions.append(manage);
    }
  } catch (error) {
    if (!list.isConnected) return;
    message(host, [note, failure(error)].filter(Boolean).join(" "));
    actions.append(button("Try again", () => refresh()), questButton());
  }
}

// Keep existing recovery codes usable without exposing rankings to guests.
export function bindGuestRestore(trigger: HTMLElement) {
  trigger.onclick = () => {
    trigger.closest("dialog")?.close();
    const dialog = document.createElement("dialog");
    dialog.className = "world";
    dialog.setAttribute("aria-label", "Restore guest entry");
    dialog.innerHTML = '<p role="status"></p><div class="world-list"></div><div class="world-actions"></div>';
    document.body.append(dialog);
    dialog.onclose = () => dialog.remove();
    dialog.showModal();
    const host = dialog;
    const list = host.querySelector<HTMLElement>(".world-list")!;
    const actions = host.querySelector<HTMLElement>(".world-actions")!;
    list.innerHTML = '<label>Private recovery code<input name="code" autocomplete="off" maxlength="36"></label>';
    const code = list.querySelector("input")!;
    message(host, "Restore your guest score on this browser. Then sign in and open Account & saves to add it to the leaderboard.");
    // The Worker decides at submission time whether a merge is needed —
    // another tab may have posted an entry since this form opened — and
    // answers merge_required naming both entries. Nothing changes until
    // the player confirms that exact pair; if either entry changed since
    // the prompt, the Worker asks again with the fresh pair.
    const attempt = async (confirmMerge?: string) => {
      try {
        await api("/session", {});
        if (!list.isConnected) return;
        const result = await api("/restore",
          { code: code.value.trim(), ...(confirmMerge && { confirmMerge }) });
        if (!list.isConnected) return;
        if (result.error !== "merge_required") {
          list.replaceChildren();
          actions.replaceChildren(button("Done", () => dialog.close()));
          message(host, "Restored. Sign in and open Account & saves to review your guest score.");
          return;
        }
        type Shown = { name: string; score: number; portrait: boolean; defaultHead: boolean };
        const current: Shown = result.current, recovered: Shown = result.recovered;
        const shown = (entry: Shown, where: string) =>
          `${entry.name} (${entry.score.toLocaleString()}, ${where})`;
        // Name exactly what survives and what is lost, tie included: the
        // higher score wins, and this browser's entry wins a tie.
        const survivor = current.score >= recovered.score
          ? shown(current, "this browser") : shown(recovered, "being restored");
        const loser = current.score >= recovered.score
          ? shown(recovered, "being restored") : shown(current, "this browser");
        const winner = current.score >= recovered.score ? current : recovered;
        const loserEntry = winner === current ? recovered : current;
        const face = winner.portrait ? "its portrait"
          : winner.defaultHead ? "the default pilot" : "initials only, no portrait";
        message(host, `Merge ${shown(current, "this browser")} with ` +
          `${shown(recovered, "being restored")}? ${survivor} survives with ${face}; ` +
          `${loser} is deleted permanently${loserEntry.portrait && !winner.portrait
            ? ", including its portrait" : ""}, its recovery code stops working, ` +
          "and the previous browser is signed out. Nothing has changed yet.");
        code.disabled = true;
        const cancel = button("Back", () => dialog.close());
        const merge = button("Merge entries", async () => {
          merge.disabled = true;
          cancel.disabled = true;
          await attempt(result.confirmation);
          merge.disabled = false;
          cancel.disabled = false;
        });
        merge.className = "danger";
        actions.replaceChildren(cancel, merge);
        cancel.focus();
      } catch (error) {
        if (list.isConnected) message(host, failure(error));
      }
    };
    const restore = button("Restore", async () => {
      restore.disabled = true;
      await attempt();
      restore.disabled = false;
    });
    actions.replaceChildren(button("Back", () => dialog.close()), restore);
    code.focus();
  };
}

export function bindWorldPost(dialog: HTMLDialogElement, pilot: WorldPilot, name: string, score: number, posted: (note: string) => void) {
  const run = dialog.querySelector<HTMLElement>(".run-panel")!;
  const post = button("Post score", async () => {
    const host = document.createElement("div");
    host.className = "world";
    const previousCancel = dialog.oncancel;
    function close() {
      dialog.oncancel = previousCancel;
      dialog.replaceChildren(run);
      post.focus();
    }
    dialog.oncancel = event => {
      event.preventDefault();
      close();
    };
    dialog.replaceChildren(host, button("Back", close));
    host.textContent = "Checking your posted score…";
    try {
      const board: WorldBoard = await api("/board");
      if (!host.isConnected) return;
      const current = board.own ?? board.top.find(row => row.mine);
      if (current && current.score >= score) {
        host.textContent = "Your best score of " + current.score.toLocaleString() + " stays on the leaderboard.";
        host.append(button("View leaderboard", () => posted("")));
        return;
      }
      editor(host, pilot, name, score, close, current, posted);
    } catch (error) { host.textContent = failure(error); }
  });
  post.className = "world-post";
  run.querySelector(".run-board")!.append(post);
}
