import { boardPortrait } from "./board-view";
import { defaultSprite, pilotCanvas, pilotPixels, spriteSize } from "./avatar-view";
import type { Pilot } from "./types";
import { validInitials, worldNotice, type WorldBoard, type WorldEntry } from "./world";
import "./world.css";

const origin = import.meta.env.DEV ? "/laser-head/api" : "https://laser-scores.jessespencer.dev";

async function api(path: string, body?: object) {
  const response = await fetch(origin + path, {
    credentials: "include",
    cache: "no-store",
    signal: AbortSignal.timeout(9500),
    ...(body && {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  });
  if (!response.ok) {
    if (response.status === 429) throw new Error("Too many attempts. Try again in a minute.");
    if (response.status === 401) throw new Error("Enable cookies to manage your World entry.");
    if (path === "/restore" && response.status === 404) throw new Error("That recovery code is invalid or has already been used.");
    if (path === "/restore" && response.status === 409) {
      // A merge needs explicit confirmation of the exact entries; hand that
      // prompt back to the caller instead of treating it as a failure.
      const data = await response.json().catch(() => null);
      if (data?.error === "merge_required") return data;
      throw new Error("Your entry changed just now. Try restoring again.");
    }
    throw new Error("World is unavailable. You can still play locally.");
  }
  return response.json();
}

function button(text: string, action: () => void) {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = text;
  element.onclick = action;
  return element;
}

function message(host: HTMLElement, text: string) {
  host.querySelector<HTMLElement>('[role="status"]')!.textContent = text;
}

function failure(error: unknown) {
  return error instanceof Error && error.name === "Error" ? error.message : "Couldn’t reach World. Please try again.";
}

// A player who switched away from an uploaded pilot (null) keeps initials.
export type WorldPilot = "default" | Pilot | null;

function defaultBadge() {
  const badge = new Image(spriteSize, spriteSize);
  badge.alt = "Default pilot";
  void defaultSprite.then(({ image }) => { badge.src = image.src; });
  return boardPortrait(badge);
}

function editor(host: HTMLElement, pilot: WorldPilot, name: string, score: number, cancel: () => void, current?: WorldEntry) {
  const useDefault = pilot === "default" && (!current || current.defaultHead);
  const pixels = pilot && pilot !== "default" ? pilotPixels(pilot.image) : current?.portrait;
  host.innerHTML = `
    <form class="world-editor">
      <h2>${current ? "Edit entry" : "Post to World"}</h2>
      <div class="world-preview">
        <label>Initials<input name="initials" maxlength="3" autocapitalize="characters" autocomplete="off" required></label>
        <b>${score.toLocaleString()}</b>
      </div>
      <p>Everyone can see your initials and best posted score. <span class="sharing-note"></span></p>
      <label class="world-check" ${pixels ? "" : "hidden"}><input type="checkbox" name="share">
        <span><strong>Show my pixel portrait</strong> (optional)<br>I have permission to share it. Anyone can copy it.</span></label>
      <label class="world-check"><input type="checkbox" name="eligible" required>
        I’m at least 13 and old enough to consent where I live.</label>
      <details><summary>Privacy &amp; removal</summary>
        <p>In Leaderboard → World, remove your portrait and keep your score, or delete your whole entry.</p>
        <p>Cloudflare stores your initials, best score, sharing choices and any shared portrait until deletion. Recovery backups may last seven days.</p>
        <p>A cookie lets anyone using this browser manage your entry. Get a recovery code in World before clearing cookies.</p>
      </details>
      <div class="world-actions"><button type="submit" class="primary">${current ? "Save changes" : "Post to World"}</button></div>
      <p role="status"></p>
    </form>`;
  const form = host.querySelector("form")!;
  const field = form.querySelector<HTMLInputElement>('[name="initials"]')!;
  const share = form.querySelector<HTMLInputElement>('[name="share"]')!;
  const submit = form.querySelector("button")!;
  field.value = (name.replace(/[^A-Z0-9]/g, "") + "AAA").slice(0, 3);
  field.oninput = () => { field.value = field.value.toUpperCase().replace(/[^A-Z0-9]/g, ""); };
  const note = form.querySelector(".sharing-note")!;
  const preview = form.querySelector(".world-preview")!;
  if (useDefault) {
    preview.prepend(defaultBadge());
    note.textContent = "The default pilot replaces any previous portrait.";
  } else {
    note.textContent = "Posting initials only removes any previous portrait.";
    if (pixels) {
      const face = boardPortrait(pilotCanvas(pixels)!);
      const slot = document.createElement("span");
      slot.className = "world-badge";
      slot.setAttribute("aria-hidden", "true");
      preview.prepend(slot);
      const update = () => {
        slot.replaceChildren(share.checked ? face : "★");
        note.textContent = share.checked
          ? "Your pixel portrait will be public. Your original photo stays here."
          : "Your photo stays here. This replaces any public portrait with a star.";
      };
      share.onchange = update;
      update();
    }
  }
  const actions = form.querySelector(".world-actions")!;
  actions.append(button("Cancel", cancel));
  field.focus();
  field.select();
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    if (!validInitials(field.value)) {
      message(form, "Enter three letters or numbers.");
      field.focus();
      return;
    }
    const post = {
      name: field.value, score, eligible: true, notice: worldNotice,
      ...(pixels && share.checked ? { share: true, pixels } : { share: false, defaultHead: useDefault }),
    };
    const controls = form.querySelectorAll("input,button");
    controls.forEach(control => control.setAttribute("disabled", ""));
    message(form, "Posting score…");
    try {
      await api("/session", {});
      if (!form.isConnected) return;
      const saved = await api("/score", post);
      const note = useDefault ? "Score posted with the default pilot."
        : post.share ? "Score and portrait posted." : "Score posted with initials only.";
      const best = saved.score > score ? " Kept your higher score." : "";
      if (form.isConnected) void renderWorld(host, pilot, note + best);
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
  else badge.textContent = "★";
  badge.setAttribute("aria-hidden", "true");
  row.append(position, badge, entry.name, score);
  if (entry.mine) {
    const you = document.createElement("small");
    you.textContent = "You";
    score.before(you);
  }
  return row;
}

async function renderWorld(host: HTMLElement, pilot: WorldPilot, note = "") {
  host.innerHTML = '<p role="status">Loading World…</p><div class="world-list"></div><div class="world-actions"></div>';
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
    const cancel = button("Cancel", () => refresh());
    actions.replaceChildren(cancel, confirm);
    cancel.focus();
  }
  try {
    const board: WorldBoard = await api("/board");
    if (!list.isConnected) return;
    message(host, note || (board.top.length ? "Best posted scores · All starting levels" : "Be the first to post a score."));
    for (const [i, entry] of board.top.entries()) {
      list.append(entryRow(entry, String(i + 1).padStart(2, "0")));
    }
    if (board.own) {
      const target = document.createElement("p");
      target.textContent = "Your best · Beat " + board.top[9].score.toLocaleString() + " to enter the top 10";
      list.append(target, entryRow(board.own, "–"));
    }
    const mine = board.own ?? board.top.find(entry => entry.mine);
    // Restore stays available even with an entry in this browser: losing the
    // cookie and posting again creates a duplicate, and restoring the earlier
    // entry is how the two merge back into one.
    const restoreEntry = () => button("Restore entry", () => {
      list.innerHTML = '<label>Private recovery code<input name="code" autocomplete="off" maxlength="36"></label>';
      const code = list.querySelector("input")!;
      message(host, mine
        ? "Restore an earlier entry? You’ll confirm the exact entries before anything merges."
        : "Recover your World entry. This signs out the previous browser.");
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
            refresh(result.merged ? "Entries merged. Save a new recovery code."
              : "Entry restored. Save a new recovery code.");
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
          const cancel = button("Cancel", () => refresh());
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
      actions.classList.remove("manage-pilot");
      actions.replaceChildren(button("Cancel", () => refresh()), restore);
      code.focus();
    });
    if (mine) {
      const place = board.top.indexOf(mine);
      if (place >= 0) {
        const chase = place === 0 ? "You lead the world!"
          : `Beat ${board.top[place - 1].score.toLocaleString()} for #${place}.`;
        message(host, [note, chase].filter(Boolean).join(" "));
      }
      actions.classList.add("manage-pilot");
      actions.append(button("Edit entry", () => editor(host, pilot, mine.name, mine.score, () => refresh(), mine)));
      if (mine.portrait) actions.append(button("Remove portrait", () =>
        confirmAction("Remove", "Remove your public portrait and keep your score?", "/remove", "Portrait removed.")));
      actions.append(button("Delete entry", () =>
        confirmAction("Delete", "Permanently delete your World score and portrait?", "/delete", "World entry deleted.")));
      const recovery = button("Get recovery code", async () => {
        recovery.disabled = true;
        try {
          const { code } = await api("/recovery", {});
          if (!list.isConnected) return;
          message(host, "Keep this one-use code private. It replaces any earlier code and restores your World entry only.");
          list.innerHTML = '<label>Recovery code<input readonly autocomplete="off"></label>';
          const field = list.querySelector("input")!;
          field.value = code;
          field.onclick = () => field.select();
          actions.classList.remove("manage-pilot");
          actions.replaceChildren(button("Done", () => refresh()));
          field.focus();
          field.select();
        } catch (error) {
          recovery.disabled = false;
          if (list.isConnected) message(host, failure(error));
        }
      });
      actions.append(recovery, restoreEntry());
    } else {
      actions.append(restoreEntry());
    }
  } catch (error) {
    if (!list.isConnected) return;
    message(host, [note, failure(error)].filter(Boolean).join(" "));
    actions.append(button("Try again", () => refresh()));
  }
}

export function bindWorldBoard(dialog: HTMLDialogElement, pilot: () => WorldPilot) {
  const world = dialog.querySelector<HTMLElement>(".world")!;
  const local = dialog.querySelector<HTMLElement>("#leaderboard")!;
  const clear = dialog.querySelector<HTMLButtonElement>("#clear-scores-photos")!;
  const [global, here] = dialog.querySelectorAll<HTMLButtonElement>(".board-switch button");
  function select(showWorld: boolean) {
    here.setAttribute("aria-pressed", String(!showWorld));
    global.setAttribute("aria-pressed", String(showWorld));
    local.hidden = showWorld;
    world.hidden = !showWorld;
    clear.style.display = showWorld ? "none" : "";
    if (showWorld || location.hash === "#world") {
      history.replaceState(null, "", location.pathname + location.search + (showWorld ? "#world" : ""));
    }
    if (showWorld) void renderWorld(world, pilot());
    else world.replaceChildren();
  }
  here.onclick = () => select(false);
  global.onclick = () => select(true);
  dialog.addEventListener("close", () => select(false));
  function open() {
    select(true);
    dialog.showModal();
    global.focus();
  }
  if (location.hash === "#world") open();
  return open;
}

export function bindWorldPost(dialog: HTMLDialogElement, pilot: WorldPilot, name: string, score: number) {
  const run = dialog.querySelector<HTMLElement>(".run-panel")!;
  const post = button("Post to World", () => {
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
    dialog.replaceChildren(host, button("Back to results", close));
    editor(host, pilot, name, score, close);
  });
  post.className = "world-post";
  run.querySelector(".run-board")!.before(post);
}
