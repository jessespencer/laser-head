import { getPlayerName, setPlayerName } from "./leaderboard";
import { validInitials } from "./world";
import { accountId, accountsEnabled, api, auth, email, signIn } from "./account";
import { guestBest, guestGear, guestPilot, profile, syncError, syncProfile } from "./profile";
import { readPilot, savePilot, type SavedPilot } from "./saved-pilot";

type Flight = { pilot: SavedPilot; preview: string; fly: () => void };
type Entry = "home" | "progress" | "board";

export function profileButton(host: HTMLElement, entry: Entry = "board") {
  if (!accountsEnabled) return;
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "profile-trigger";
  trigger.textContent = accountId ? "My profile" : entry === "progress" ? "Save progress with Google"
    : entry === "home" ? "Sign in with Google" : "Save pilot";
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.onclick = () => showProfile(entry);
  host.append(trigger);
  if (entry === "home" && accountId && profile) {
    const welcome = document.createElement("div");
    welcome.className = "pilot-welcome";
    welcome.textContent = `Welcome back, ${profile.name}` + (profile.best ? " · Best " + profile.best.toLocaleString() : "");
    host.prepend(welcome);
  }
  if (location.hash === "#profile") {
    history.replaceState(null, "", location.pathname + location.search);
    showProfile();
  }
}

export function showProfile(entry: Entry = "board", flight?: Flight) {
  const dialog = document.createElement("dialog");
  dialog.className = "world pilot-profile";
  dialog.setAttribute("aria-labelledby", "profile-title");
  if (!accountId) dialog.classList.add("pilot-sign-in");
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  function render(note = "") {
    dialog.innerHTML = `<h2 id="profile-title">${flight ? "Your pilot is ready" : accountId ? "My profile" : entry === "home" ? "Sign in" : "Save your pilot"}</h2>
      <div class="details"></div><p role="status"></p><div class="world-actions"></div>`;
    const details = dialog.querySelector(".details")!;
    const status = dialog.querySelector('[role="status"]')!;
    const actions = dialog.querySelector(".world-actions")!;
    status.textContent = note || syncError;
    function line(text: string) {
      const p = document.createElement("p");
      p.textContent = text;
      details.append(p);
    }
    function button(label: string, action: () => void | Promise<void>) {
      const b = document.createElement("button");
      b.textContent = label;
      actions.append(b);
      b.onclick = async () => {
        for (const el of actions.querySelectorAll("button")) el.disabled = true;
        try { await action(); }
        catch (error) { status.textContent = error instanceof Error ? error.message : "Try again."; }
        finally { for (const el of actions.querySelectorAll("button")) el.disabled = false; }
      };
      return b;
    }
    function confirm(text: string, label: string, action: () => Promise<void>) {
      details.replaceChildren();
      line(text);
      actions.replaceChildren();
      status.textContent = "";
      button("Cancel", () => render()).focus();
      button(label, action);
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
          : "Sign in to save this pixel pilot, laser positions, best score and unlocks across devices. This replaces any previous account pilot.");
        line("Your original photo stays here. Posting to World is optional.");
      } else if (entry === "progress") {
        line("Keep your best score and unlocks on any device. Your guest save stays here.");
      } else {
        line("Take your pilot, high score and unlocks to any device.");
      }
      const check = document.createElement("label");
      if (!accountId) {
        check.className = "world-check";
        check.innerHTML = '<input type="checkbox"> I’m at least 13 and old enough to consent where I live.';
        details.append(check);
        check.onchange = () => { status.textContent = ""; };
        const privacy = document.createElement("details");
        privacy.innerHTML = "<summary>How your save works</summary><p>Laser Head stores only your game profile and stats. Only save faces you have permission to use. Sign out on shared devices.</p>";
        dialog.append(privacy);
      }
      const fly = () => {
        dialog.close();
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
            if (dialog.open) fly();
            return;
          }
          status.textContent = "Opening Google…";
          await signIn({ kind: "pilot", pilot: flight.pilot, name });
        } else {
          status.textContent = "Opening Google…";
          await signIn({ kind: entry === "progress" ? "progress" : "home" });
        }
      }).className = "primary";
      button(flight ? accountId ? "Fly without saving online" : "Fly as guest" : "Keep playing as guest", () => {
        if (initials && validInitials(initials.value)) setPlayerName(initials.value);
        fly();
      });
      return;
    }
    line(email);
    if (profile) {
      const best = document.createElement("strong");
      best.textContent = `${profile.name} · Best ${profile.best.toLocaleString()}`;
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
      details.append(best, stats);
    }
    button("Sync now", async () => { await syncProfile(); location.reload(); });
    if ((guestBest?.score ?? 0) > (profile?.best ?? 0) || (guestGear & ~(profile?.gear ?? 0))) button("Import guest progress", () =>
      confirm(`Combine this browser’s guest unlocks and best score (${guestBest?.score.toLocaleString() ?? 0}) with your account? The higher score wins. Your guest save stays here.`,
        "Import", async () => { await syncProfile(undefined, true); location.reload(); }));
    const pilot = readPilot() ?? guestPilot;
    if (pilot) button("Save face to account", () =>
      confirm(`Replace your private account pilot with this browser’s ${readPilot() ? "saved" : "guest"} pixel face and laser positions? Your original photo stays here. Only save a face you have permission to use.`,
        "Save face", async () => {
          await syncProfile(pilot);
          if (!savePilot(pilot)) throw new Error("Saved online. Could not save locally.");
          location.reload();
        }));
    if (profile?.pilot) {
      button("Use account face", () => confirm("Replace this device’s saved account pilot and laser positions?", "Use face", async () => {
        if (!savePilot(profile!.pilot)) throw new Error("Could not save locally.");
        location.reload();
      }));
      button("Remove cloud face", () => confirm("Delete the private cloud face and laser positions? Device saves and World portraits stay as they are.", "Remove", async () => {
        await syncProfile(null);
        render("Cloud face removed.");
      }));
    }
    button("Link guest World score", async () => {
      status.textContent = "Checking World…";
      const { guest, account, confirmation } = await api("/link", {});
      const show = (row: { name: string; score: number; portrait: boolean }) =>
        row.name + " · " + row.score.toLocaleString() + (row.portrait ? " with portrait" : "");
      confirm(`Move ${show(guest)} to this account${account ? " and permanently merge with " + show(account) : ""}? The higher score keeps its initials and portrait. Your account wins ties. Guest recovery codes stop working.`,
        "Link score", async () => {
          const result = await api("/link", { confirmMerge: confirmation });
          if (!result.linked) return render("Entries changed. Check them again.");
          location.reload();
        });
    });
    button("Sign out", async () => {
      const { error } = await auth!.signOut({ scope: "local" });
      if (error) throw error;
      location.reload();
    });
    button("Back", () => dialog.close());
  }
  render();
  dialog.showModal();
}
