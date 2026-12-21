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
