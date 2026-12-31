import { clearScorePortraits, hasScorePortraits } from "./leaderboard";
import { openCamera } from "./portrait-camera";
import { savePilot } from "./saved-pilot";
import "./portrait.css";

/** Ask before reading a dropped file, opening the picker or requesting video. */
export function bindPortraitConsent(trigger: HTMLElement, onPhoto: (file: File) => void, avatar = false) {
  function ask(photo?: File) {
    const dialog = document.createElement("dialog");
    dialog.className = "portrait-consent photo-picker";
    dialog.setAttribute("aria-labelledby", "photo-title");
    dialog.setAttribute("aria-describedby", "photo-details");
    dialog.innerHTML = `
      <h2 id="photo-title">${avatar ? "Edit avatar" : "Create your pilot"}</h2>
      <div id="photo-details">
        <p><strong>Your photo stays on this device.</strong> ${avatar
          ? "Your profile saves only your pixel avatar and laser positions."
          : "You choose whether to share your pixel avatar on the leaderboard."}</p>
        <p>Choose a photo you have permission to use.</p>
      </div>
      <div class="portrait-actions ${photo ? "" : "photo-sources"}">
        <button class="primary">${photo ? "Use photo" : "Choose photo"}</button>
        <button class="open-camera" ${photo ? "hidden" : ""}>Use camera</button>
        <button class="back-action" autofocus>Back</button>
      </div>`;
    (trigger.closest(".cabinet") ?? document.body).append(dialog);
    const [confirm, camera, cancel] = dialog.querySelectorAll("button");
    function accept(file: File) {
      dialog.close();
      onPhoto(file);
    }
    function choosePhoto() {
      dialog.close();
      // Keep the picker inside the button gesture for mobile browsers.
      const picker = document.createElement("input");
      picker.type = "file";
      picker.accept = "image/*";
      picker.onchange = () => {
        if (picker.files?.[0]) onPhoto(picker.files[0]);
      };
      picker.click();
    }
    confirm.onclick = () => photo ? accept(photo) : choosePhoto();
    camera.onclick = () => openCamera(dialog, accept, choosePhoto);
    cancel.onclick = () => dialog.close();
    dialog.onclose = () => dialog.remove();
    trigger.focus();
    dialog.showModal();
  }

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

// Local pilot, score thumbnails and the public portrait have separate lifetimes.
export function bindClearPhotos(board: HTMLDialogElement, clearFace: () => void) {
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
          ? "Remove older portraits from this browser? Your initials and scores will stay."
          : "Forget this pilot and its laser positions in this browser? You can choose the photo again later."}</p>
        <p>To remove your leaderboard portrait, open Leaderboard → Manage my score.</p>
        ${!scoresOnly && hasScorePortraits() ? `
          <label><input type="checkbox">Also remove older portraits from this browser.</label>` : ""}
      </div>
      <p role="alert"></p>
      <div class="portrait-actions">
        <button class="back-action" autofocus>Back</button>
        <button class="danger">${scoresOnly ? "Clear portraits" : "Clear photo"}</button>
      </div>`;
    board.after(dialog);
    const [cancel, confirm] = dialog.querySelectorAll("button");
    cancel.onclick = () => dialog.close();
    confirm.onclick = () => {
      if (!scoresOnly && !savePilot(null)) {
        dialog.querySelector('[role="alert"]')!.textContent = "Couldn’t forget this pilot. Check browser storage and try again.";
        return;
      }
      if (scoresOnly || dialog.querySelector("input")?.checked) {
        if (!clearScorePortraits()) {
          dialog.querySelector('[role="alert"]')!.textContent = "Couldn’t clear portraits. Check browser storage and try again.";
          return;
        }
      }
      dialog.close("clear");
    };
    dialog.onclose = () => {
      dialog.remove();
      if (scoresOnly) {
        if (dialog.returnValue === "clear") {
          boardButton.hidden = true;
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
