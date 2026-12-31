import { locker, questButton } from "./locker-view";
import type { WorldBoard } from "./world";
import { getPlayerName, setPlayerName } from "./leaderboard";
import { validInitials } from "./world";
import { accountId, accountsEnabled, api, auth, email, signIn } from "./account";
import { guestBest, guestGear, guestPilot, pendingGuestGames, profile, syncError, syncProfile } from "./profile";
import { readPilot, savePilot, type SavedPilot } from "./saved-pilot";
import { defaultSprite, pilotCanvas } from "./avatar-view";
import { bindPortraitConsent } from "./portrait-consent";

function avatar() {
  const image = profile?.pilot && pilotCanvas(profile.pilot.pixels);
  if (image) return image;
  const fallback = new Image();
  fallback.alt = "";
  void defaultSprite.then(({ image }) => { fallback.src = image.src; });
  return fallback;
}

type Flight = { pilot: SavedPilot; preview: string; fly: () => void };
type Entry = "home" | "progress" | "board";

export function profileButton(host: HTMLElement, entry: Entry, open: () => void) {
  if (!accountsEnabled) return;
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "profile-trigger";
  trigger.textContent = accountId ? "My profile" : entry === "progress" ? "Save progress with Google"
    : entry === "home" ? "Sign in with Google" : "Save pilot";
  if (entry === "home" && !accountId) trigger.innerHTML = "Sign in<span> with Google</span>";
  trigger.onclick = open;
  host.append(trigger);
  if (entry === "home" && accountId) refreshWelcome();
}

function refreshWelcome() {
  const trigger = document.querySelector(".home-account > .profile-trigger");
  if (trigger && profile) {
    trigger.classList.add("pilot-welcome");
    trigger.textContent = "Profile";
    trigger.prepend(avatar());
  }
}

const wing = `<svg aria-hidden="true" viewBox="0 0 28 22" shape-rendering="crispEdges">
  <path fill="var(--accent)" d="M0 5h9v2h9v2h7v2h3v10h-7v-2h-6v-2h-4v-3H7v-3H4V9H2V7H0z"/>
  <path fill="var(--surface)" d="M6 9h5v1h7v1h5v1h-7v-1h-6v-1H6zm6 5h6v1h5v1h-6v-1h-5z"/>
  <path fill="var(--gold)" d="M0 4h9v2h9v2h7v2h-7V8H9V6H0z"/>
  <path fill="var(--pilot-pink)" d="M19 0h2v2h2v2h-2v2h-2V4h-2V2h2z"/>
</svg>`;

export function showProfile(entry: Entry = "board", flight?: Flight, upload?: (file: File) => void, message = "", page?: HTMLElement) {
  const modal = page ? null : document.createElement("dialog");
  const dialog = page ?? modal!;
  dialog.className = "world pilot-profile";
  dialog.setAttribute("aria-labelledby", "profile-title");
  if (!accountId) dialog.classList.add("pilot-sign-in");
  if (modal) {
    document.body.append(modal);
    modal.onclose = () => modal.remove();
  }
  let editing = false;
  let saving = false;
  const cancel = (event: Event) => {
    if (saving || editing) event.preventDefault();
    if (editing && !saving) render();
  };
  if (modal) modal.oncancel = cancel;
  else dialog.onkeydown = event => {
    if (event.key === "Escape" && !event.defaultPrevented) cancel(event);
  };
  function render(note = "", managing = false) {
    editing = managing;
    refreshWelcome();
    dialog.innerHTML = `<h2 id="profile-title">${flight ? "Your pilot is ready" : accountId ? "My profile" : entry === "board" ? "Leaderboard" : entry === "home" ? "Sign in" : "Save your pilot"}</h2>
      <div class="details"></div><p role="status"></p><div class="world-actions"></div>`;
    const title = dialog.querySelector("h2")!;
    title.tabIndex = -1;
    if (modal?.open ?? dialog.isConnected) {
      dialog.scrollTop = 0;
      title.focus({ preventScroll: true });
    }
    const details = dialog.querySelector(".details")!;
    const status = dialog.querySelector('[role="status"]')!;
    const actions = dialog.querySelector(".world-actions")!;
    let group = actions;
    status.textContent = note || syncError;
    function line(text: string) {
      const p = document.createElement("p");
      p.textContent = text;
      details.append(p);
    }
    function button(label: string, action: () => void | Promise<void>) {
      const b = document.createElement("button");
      b.textContent = label;
      if (label === "Back") b.className = "back-action";
      group.append(b);
      b.onclick = async () => {
        const buttons = dialog.querySelectorAll("button");
        for (const el of buttons) el.disabled = true;
        try { await action(); }
        catch (error) { status.textContent = error instanceof Error ? error.message : "Try again."; }
        finally {
          for (const el of buttons) el.disabled = false;
          if ((modal?.open ?? dialog.isConnected) && document.activeElement === document.body && b.isConnected) b.focus();
        }
      };
      return b;
    }
    function confirm(text: string, label: string, action: () => Promise<void>) {
      editing = true;
      group = actions;
      dialog.querySelector(".pilot-wings")?.remove();
      title.removeAttribute("aria-label");
      title.textContent = label;
      details.replaceChildren();
      line(text);
      actions.replaceChildren();
      status.textContent = "";
      button("Back", () => render()).focus();
      button(label, async () => {
        saving = true;
        try { await action(); }
        finally { saving = false; }
      });
    }
    if (!accountId || flight) {
      if (!flight) {
        dialog.insertAdjacentHTML("afterbegin", `<div class="pilot-banner" aria-hidden="true">
          <picture>
            <source media="(prefers-reduced-motion: reduce)" srcset="${import.meta.env.BASE_URL}default-preview-still.png">
            <img src="${import.meta.env.BASE_URL}default-preview-pixel.gif" alt="">
          </picture>
        </div>`);
      }
      let initials: HTMLInputElement | undefined;
      if (flight) {
        // Keep the keyboard closed on phones until the player taps their initials.
        dialog.querySelector("h2")!.setAttribute("tabindex", "-1");
        dialog.querySelector("h2")!.setAttribute("autofocus", "");
        details.innerHTML = `<div class="ready-pilot">
          <div><img class="laser-preview" alt="Your pixel pilot"></div>
          <label>Initials<input name="initials" maxlength="3" autocomplete="off" autocapitalize="characters"></label>
        </div>`;
        details.querySelector("img")!.src = flight.preview;
        const field = details.querySelector("input")!;
        initials = field;
        field.value = (getPlayerName().replace(/[^A-Z0-9]/g, "") + "AAA").slice(0, 3);
        field.onfocus = () => field.select();
        field.oninput = () => {
          field.value = field.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
        };
        line(accountId ? "Save this pixel pilot and laser positions to your account, replacing any previous pilot."
          : "Sign in to save this pixel pilot, laser positions, best score, stats and unlocks across devices. This replaces any previous account pilot.");
        line("Your photo stays on this device. These initials also appear on any leaderboard entry.");
      } else if (entry === "board") {
        line("Sign in to see the top ten and post your best score. Nothing is posted automatically.");
      } else if (entry === "progress") {
        line("Save your best score, stats and unlocks with Google. Then choose Post personal best on the leaderboard. Nothing is posted automatically.");
      } else {
        line("Take your pilot, high score and unlocks to any device.");
      }
      const check = document.createElement("label");
      if (!accountId) {
        check.className = "world-check";
        check.innerHTML = '<input type="checkbox"> I’m 13+ and old enough to consent where I live.';
        details.append(check);
        check.onchange = () => { status.textContent = ""; };
        const privacy = document.createElement("details");
        privacy.innerHTML = "<summary>How your save works</summary><p>Laser Head stores only your game profile and stats. Only save faces you have permission to use. Sign out on shared devices.</p>";
        dialog.append(privacy);
      }
      const fly = () => {
        if (modal) modal.close();
        else location.hash = "";
        flight?.fly();
      };
      button(accountId ? "Save and fly" : "Continue with Google", async () => {
        if (initials && !validInitials(initials.value)) {
          status.textContent = "Enter three letters or numbers.";
          initials.focus();
          return;
        }
        if (!accountId && !check.querySelector("input")!.checked) {
          status.textContent = "Confirm your age to sign in.";
          check.querySelector("input")!.focus();
          return;
        }
        if (flight && initials) {
          const name = setPlayerName(initials.value);
          if (accountId) {
            status.textContent = "Saving pilot…";
            await syncProfile(flight.pilot, false, name);
            if (modal?.open ?? dialog.isConnected) fly();
            return;
          }
          status.textContent = "Opening Google…";
          await signIn({ kind: "pilot", pilot: flight.pilot, name });
        } else {
          status.textContent = "Opening Google…";
          await signIn({ kind: entry === "progress" ? "progress" : entry === "board" ? "world" : "home" });
        }
      }).className = "primary";
      button(flight ? accountId ? "Fly without saving online" : "Fly as guest" : "Keep playing as guest", () => {
        if (initials && validInitials(initials.value)) setPlayerName(initials.value);
        fly();
      });
      return;
    }
    dialog.classList.add("account-profile");
    title.setAttribute("autofocus", "");
    if (!managing && profile) {
      const banner = document.createElement("div");
      banner.className = "pilot-wings";
      banner.innerHTML = wing + wing;
      const portrait = avatar();
      const receiveAvatar = (file: File) => {
        modal?.close();
        upload?.(file);
      };
      const edit = document.createElement("button");
      if (upload) {
        edit.className = "icon-button edit-avatar";
        edit.setAttribute("aria-label", "Edit avatar");
        edit.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M10 2h2V1h1v1h1v1h1v2h-1v1h-1V5h-1V4h-1V3h-1zM9 4h1v1h1v1h1v1h-1v1h-1v1H9v1H8v1H7v1H6v1H5v1H1v-4h1V9h1V8h1V7h1V6h1V5h1V4z"/>
        </svg><span role="tooltip">Edit avatar</span>`;
        edit.prepend(portrait);
        edit.onpointerenter = edit.onfocus = () => edit.removeAttribute("data-dismissed");
        edit.onkeydown = event => {
          if (event.key === "Escape" && !edit.hasAttribute("data-dismissed")) {
            event.preventDefault();
            edit.setAttribute("data-dismissed", "");
          }
        };
        bindPortraitConsent(edit, receiveAvatar, true);
        banner.firstChild!.after(edit);
      } else {
        banner.firstChild!.after(portrait);
      }
      title.before(banner);
      title.textContent = profile.name;
      title.setAttribute("aria-label", "My profile, " + profile.name);
      const best = document.createElement("strong");
      best.innerHTML = `<span>Personal best</span> ${profile.best.toLocaleString()}`;
      const stats = document.createElement("dl");
      for (const [label, value] of [["Games", profile.games], ["Kills", profile.kills], ["Best chain", profile.chain]] as const) {
        const cell = document.createElement("div");
        const title = document.createElement("dt");
        title.textContent = label;
        const count = document.createElement("dd");
        count.textContent = value.toLocaleString();
        cell.append(title, count);
        stats.append(cell);
      }
      const rank = document.createElement("a");
      rank.href = "#world";
      rank.className = "rank-link";
      rank.textContent = "View leaderboard →";
      details.append(best, rank, stats);
      void api("/board").then((board: WorldBoard) => {
        if (!rank.isConnected) return;
        const place = board.top.findIndex(row => row.mine);
        const entry = board.own ?? board.top[place];
        rank.textContent = place >= 0 ? `#${place + 1} on the leaderboard →` : entry ? "View posted score →" :
          profile?.best ? "Post personal best →" : "View leaderboard →";
        if (entry && profile && entry.score < profile.best) rank.textContent = (place >= 0 ? "#" + (place + 1) + " · " : "") + entry.score.toLocaleString() + " posted · Update →";
        if (entry && profile && entry.name !== profile.name) {
          const mismatch = document.createElement("p");
          mismatch.textContent = `Posted as ${entry.name}. Save initials to update both.`;
          details.append(mismatch);
        }
        if (entry && profile?.pilot && entry.portrait !== profile.pilot.pixels && (note.startsWith("Avatar saved") || entry.portrait)) {
          const change = document.createElement("a");
          change.href = "#portrait";
          change.textContent = "Change your leaderboard portrait too? →";
          details.append(change);
        }
      }).catch(() => { /* Profile stays usable offline. */ });
      const edits = document.createElement("div");
      edits.className = "profile-edits";
      actions.append(edits, locker(portrait, profile.pilot));
      group = edits;
      button("Change initials", () => {
        banner.querySelector("button")?.replaceWith(portrait);
        editing = true;
        title.textContent = "Change initials";
        title.removeAttribute("aria-label");
        status.textContent = "";
        details.innerHTML = '<label>Initials <input name="initials" maxlength="3" autocomplete="off" autocapitalize="characters"></label>';
        const field = details.querySelector("input")!;
        field.value = profile!.name;
        field.oninput = () => {
          field.value = field.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
          field.removeAttribute("aria-invalid");
          status.textContent = "";
        };
        line("This also updates your initials on the leaderboard.");
        group = actions;
        actions.replaceChildren();
        const save = button("Save initials", async () => {
          if (!validInitials(field.value)) {
            status.textContent = "Enter three letters or numbers.";
            field.setAttribute("aria-invalid", "true");
            field.focus();
            return;
          }
          status.textContent = "Saving initials…";
          saving = field.readOnly = true;
          try {
            await syncProfile(undefined, false, field.value);
            render("Initials saved.");
          } catch {
            status.textContent = "Couldn’t save initials. Check your connection and try again.";
            field.focus();
          } finally {
            saving = field.readOnly = false;
          }
        });
        save.className = "primary";
        field.onkeydown = event => { if (event.key === "Enter") save.click(); };
        button("Back", () => render());
        field.focus();
        field.select();
      });
      if (upload) {
        const uploadButton = document.createElement("button");
        uploadButton.textContent = "Change avatar";
        bindPortraitConsent(uploadButton, receiveAvatar, true);
        edits.append(uploadButton);
      }
    }
    const pilot = readPilot() ?? guestPilot;
    const sameAvatar = pilot && profile?.pilot && pilot.pixels === profile.pilot.pixels &&
      JSON.stringify(pilot.eyes) === JSON.stringify(profile.pilot.eyes);
    const avatarChoice = profile && !sameAvatar && (pilot || profile.pilot);
    if (!managing) {
      const notices = document.createElement("div");
      notices.className = "save-notices";
      actions.append(notices);
      group = notices;
      if (syncError || !profile) button("Retry save", async () => {
        status.textContent = "Saving progress…";
        await syncProfile();
        render("Progress saved.");
      });
      if (avatarChoice) button("Choose avatar", () => render("", true));
      if (pendingGuestGames || (guestBest?.score ?? 0) > (profile?.best ?? 0) || (guestGear & ~(profile?.gear ?? 0))) {
        const recovery = pendingGuestGames
          ? `Recover ${pendingGuestGames} guest ${pendingGuestGames === 1 ? "game" : "games"} from this browser with kills and best chain. `
          : "";
        button(pendingGuestGames ? `Import ${pendingGuestGames} guest ${pendingGuestGames === 1 ? "game" : "games"}` : "Import guest progress", () =>
          confirm(`${recovery}Combine unlocks and keep the higher best score? Games you’ve already added won’t count twice. Your guest save stays here.`,
            "Add progress", async () => {
              status.textContent = "Adding progress…";
              await syncProfile(undefined, true);
              if (pendingGuestGames) return render("Some stats didn’t save. Try again.");
              if (entry === "home") history.replaceState(null, "", location.pathname + "#profile");
              location.reload();
            }));
      }
      const footer = document.createElement("div");
      footer.className = "account-footer";
      if (profile) footer.append(questButton());
      actions.append(footer);
      group = footer;
      button("Manage account", () => render("", true));
      if (profile && !syncError && !note) footer.insertAdjacentHTML("beforeend", "<span>✓ Progress saved</span>");
      return;
    }

    title.textContent = "Manage account";
    title.focus();
    line(email);
    line("Your stats save after each game. You choose what to share on the leaderboard.");
    const settings = document.createElement("div");
    settings.className = "save-options";
    actions.append(settings);
    group = settings;
    if (avatarChoice) {
      const hint = document.createElement("p");
      hint.textContent = "Choose which avatar to keep on this device and your profile.";
      settings.append(hint);
    }
    if (pilot && !sameAvatar) button("Use browser avatar", () =>
      confirm(`Use this browser’s ${readPilot() ? "saved" : "guest"} avatar and laser positions for your profile? Only save faces you have permission to use.`,
        "Save avatar", async () => {
          await syncProfile(pilot);
          if (!savePilot(pilot)) throw new Error("Saved online. Could not save locally.");
          location.reload();
        }));
    if (profile?.pilot) {
      if (!sameAvatar) button("Use account avatar", () => confirm("Replace the avatar and laser positions on this device with the ones from your profile?", "Use avatar", async () => {
        if (!savePilot(profile!.pilot)) throw new Error("Could not save locally.");
        location.reload();
      }));
      button("Remove saved avatar", () => confirm("Remove your saved avatar and laser positions from your profile? Your browser copy and leaderboard portrait will stay.", "Remove", async () => {
        await syncProfile(null);
        render("Saved avatar removed. Your pilot on this device is unchanged.");
      }));
    }
    async function checkGuestScore() {
      let preview;
      try { preview = await api("/link", {}); }
      catch { return; } // No guest cookie or no posted entry on this browser.
      if (!settings.isConnected || !preview.guest) return;
      const { guest, account, confirmation } = preview;
      const show = (row: { name: string; score: number; portrait: boolean }) =>
        row.name + " · " + row.score.toLocaleString() + (row.portrait ? " with portrait" : "");
      const message = account
        ? `Combine guest ${show(guest)} with your leaderboard entry ${show(account)}? The leaderboard keeps the higher score and its portrait.`
        : `Move ${show(guest)} from this browser to your account on the leaderboard?`;
      group = settings;
      const move = button("Review guest score", () =>
        confirm(message + " Your profile initials will appear on the score. This is permanent. The guest recovery code will stop working. Private progress won’t change.",
          account ? "Combine scores" : "Move score", async () => {
            const result = await api("/link", { confirmMerge: confirmation });
            render(result.linked ? "Leaderboard score added to your account." : "Scores changed. Review them again.");
          }));
      settings.prepend(move);
    }
    void checkGuestScore();
    button("Sign out", async () => {
      const { error } = await auth!.signOut({ scope: "local" });
      if (error) throw error;
      location.replace(location.pathname + location.search);
    });
    group = actions;
    button("Back", () => render());
  }
  render(message);
  modal?.showModal();
}
