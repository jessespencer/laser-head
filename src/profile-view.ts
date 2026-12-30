import { accountId, accountsEnabled, api, auth, email } from "./account";
import { guestBest, guestGear, guestPilot, profile, syncError, syncProfile } from "./profile";
import { readPilot, savePilot } from "./saved-pilot";

export function profileButton(host: HTMLElement) {
  if (!accountsEnabled) return;
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "profile-trigger";
  trigger.textContent = accountId ? "My profile" : "Save pilot";
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.onclick = showProfile;
  host.append(trigger);
  if (location.hash === "#profile") {
    history.replaceState(null, "", location.pathname + location.search);
    showProfile();
  }
}

function showProfile() {
  const dialog = document.createElement("dialog");
  dialog.className = "world pilot-profile";
  dialog.setAttribute("aria-labelledby", "profile-title");
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  function render(note = "") {
    dialog.innerHTML = `<h2 id="profile-title">${accountId ? "My profile" : "Save your pilot"}</h2>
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
    if (!accountId) {
      line("Keep your best score, initials, stats and unlocks across devices. You choose whether to import guest progress or save your pixel portrait. World posts stay optional.");
      line("Google and Supabase handle sign-in. Cloudflare stores your game profile. Anyone using this browser can play as you until you sign out.");
      const check = document.createElement("label");
      check.className = "world-check";
      check.innerHTML = '<input type="checkbox"> I’m at least 13 and old enough to consent where I live.';
      details.append(check);
      check.onchange = () => { status.textContent = ""; };
      button("Continue with Google", async () => {
        if (!check.querySelector("input")!.checked) {
          status.textContent = "Confirm your age to sign in.";
          return;
        }
        if (!auth) return location.reload();
        status.textContent = "Opening Google…";
        const { error } = await auth.signInWithOAuth({ provider: "google",
          options: { redirectTo: location.origin + location.pathname } });
        if (error) throw error;
      }).className = "primary";
      button("Keep playing as guest", () => dialog.close());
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
