import { clearScorePortraits, hasScorePortraits } from "./leaderboard";
import "./portrait.css";

/** A drop already has a file, but neither path reads it before confirmation. */
export function bindPortraitConsent(trigger: HTMLElement, onPhoto: (file: File) => void) {
  const dialog = document.createElement("dialog");
  dialog.className = "portrait-consent";
  dialog.setAttribute("aria-labelledby", "photo-title");
  dialog.setAttribute("aria-describedby", "photo-details");
  dialog.innerHTML = `
    <h2 id="photo-title">Use your photo?</h2>
    <div id="photo-details">
      <p>Your browser downloads a cutout tool. Your photo stays on this device.</p>
      <p>This browser saves a small pixel portrait with local scores, even if you skip initials.</p>
      <p>Continue only if you have permission to use this photo.</p>
    </div>
    <div class="portrait-actions">
      <button class="primary"></button>
      <button autofocus>Cancel</button>
    </div>`;
  trigger.closest(".cabinet")!.append(dialog);
  const [confirm, cancel] = dialog.querySelectorAll("button");
  let pending: File | undefined;
  function ask(photo?: File) {
    pending = photo;
    confirm.textContent = photo ? "Use photo" : "Choose photo";
    trigger.focus();
    dialog.showModal();
  }
  dialog.onclose = () => {
    pending = undefined;
  };
  cancel.onclick = () => dialog.close();
  confirm.onclick = () => {
    const photo = pending;
    dialog.close();
    if (photo) {
      onPhoto(photo);
      return;
    }
    // Keep the picker inside the button gesture for mobile browsers.
    const picker = document.createElement("input");
    picker.type = "file";
    picker.accept = "image/*";
    picker.onchange = () => {
      if (picker.files?.[0]) onPhoto(picker.files[0]);
    };
    picker.click();
  };
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.onclick = () => ask();
  trigger.ondragover = (event) => {
    event.preventDefault();
    trigger.classList.add("drag");
  };
  trigger.ondragleave = () => trigger.classList.remove("drag");
  trigger.ondrop = (event) => {
    event.preventDefault();
    trigger.classList.remove("drag");
    if (event.dataTransfer?.files[0]) ask(event.dataTransfer.files[0]);
  };
}

// The locked face belongs to this tab. Score thumbnails live across sessions
// and can also be removed from the board after the tab has been closed.
export function bindClearPhotos(board: HTMLDialogElement, refreshBoard: () => Promise<void>, clearFace: () => void) {
  const faceButton = document.getElementById("clear-photo");
  const boardButton = board.querySelector<HTMLButtonElement>("#clear-scores-photos")!;
  boardButton.hidden = !hasScorePortraits();
  boardButton.onclick = () => ask(true);
  if (faceButton) faceButton.onclick = () => ask(false);

  function ask(scoresOnly: boolean) {
    if (scoresOnly) board.close();
    const dialog = document.createElement("dialog");
    dialog.className = "portrait-consent";
    dialog.setAttribute("aria-labelledby", "clear-title");
    dialog.setAttribute("aria-describedby", "clear-details");
    dialog.innerHTML = `
      <h2 id="clear-title">${scoresOnly ? "Clear portraits?" : "Clear photo?"}</h2>
      <div id="clear-details">
        <p>${scoresOnly
          ? "Remove all portraits from this browser’s leaderboard? Names and scores will stay."
          : "Remove this face and its eye positions from this tab? You can choose the photo again later."}</p>
        ${!scoresOnly && hasScorePortraits() ? `
          <label><input type="checkbox">Also clear all portraits from local scores. Keep names and scores.</label>` : ""}
      </div>
      <p role="alert"></p>
      <div class="portrait-actions">
        <button autofocus>Cancel</button>
        <button class="danger">${scoresOnly ? "Clear portraits" : "Clear photo"}</button>
      </div>`;
    board.after(dialog);
    const [cancel, confirm] = dialog.querySelectorAll("button");
    cancel.onclick = () => dialog.close();
    confirm.onclick = () => {
      if (scoresOnly || dialog.querySelector("input")?.checked) {
        if (!clearScorePortraits()) {
          dialog.querySelector('[role="alert"]')!.textContent = "Couldn’t clear portraits. Check browser storage and try again.";
          return;
        }
      }
      dialog.close("clear");
    };
    dialog.onclose = async () => {
      dialog.remove();
      if (scoresOnly) {
        if (dialog.returnValue === "clear") {
          boardButton.hidden = true;
          await refreshBoard();
        }
        board.showModal();
        if (!boardButton.hidden) boardButton.focus();
      } else if (dialog.returnValue === "clear") {
        clearFace();
      } else {
        faceButton?.focus();
      }
    };
    dialog.showModal();
  }
}
