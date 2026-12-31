// Match the square, mirrored preview even when a phone delivers portrait video.
function snapshot(video: HTMLVideoElement) {
  const { videoWidth: width, videoHeight: height } = video;
  const side = Math.min(width, height);
  if (!side || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) throw new Error("No camera frame");
  const canvas = document.createElement("canvas");
  const size = Math.min(side, 1024);
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.translate(size, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, (width - side) / 2, (height - side) / 2, side, side, 0, 0, size, size);
  canvas.setAttribute("aria-label", "Captured photo");
  return canvas;
}

function cameraError(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError")
      return "Camera access is blocked. Allow it in your browser or choose a photo.";
    if (error.name === "NotFoundError")
      return "No camera found. Connect a camera or choose a photo.";
  }
  return "Couldn’t start the camera. Close other apps using it or choose a photo.";
}

export async function openCamera(dialog: HTMLDialogElement, accept: (file: File) => void, choosePhoto: () => void) {
  dialog.innerHTML = `
    <h2 id="photo-title">Take a photo</h2>
    <p id="photo-details" role="status">Waiting for camera access…</p>
    <div class="viewfinder" hidden>
      <video muted playsinline aria-label="Mirrored camera preview"></video>
      <div class="head-guide" aria-hidden="true">
        <svg class="look-right" viewBox="0 0 34 14" shape-rendering="crispEdges">
          <g id="guide-eye">
            <path fill="var(--ink)" d="M3 0h5v1h2v2h1v8h-1v2H8v1H3v-1H1v-2H0V3h1V1h2z"/>
            <path fill="var(--aqua-light)" d="M3 1h5v1h1v1h1v8H9v1H8v1H3v-1H2v-1H1V3h1V2h1z"/>
            <path fill="var(--ink)" d="M6 3h2v1h1v6H8v1H6v-1H5V4h1z"/>
            <path fill="var(--aqua)" d="M6 4h1v2H6z"/>
          </g>
          <use href="#guide-eye" x="12"/>
          <path fill="var(--gold)" stroke="var(--ink)" d="M28 2l5 5-5 5V9h-4V5h4z"/>
        </svg>
      </div>
    </div>
    <div class="portrait-actions camera-actions">
      <button class="primary" hidden>Take photo</button>
      <button hidden>Retake</button>
      <button class="back-action">Back</button>
    </div>`;
  const title = dialog.querySelector("h2")!;
  const status = dialog.querySelector("p")!;
  const video = dialog.querySelector("video")!;
  const frame = video.parentElement!;
  const [action, retake, cancel] = dialog.querySelectorAll("button");
  cancel.onclick = leave;
  cancel.focus();
  retake.onclick = () => openCamera(dialog, accept, choosePhoto);

  const session = new AbortController();
  const { signal } = session;
  let stream: MediaStream | undefined;
  function stop() {
    session.abort();
    stream?.getTracks().forEach((track) => track.stop());
    video.srcObject = null;
  }
  function leave() {
    stop();
    dialog.close();
  }
  function fail(message: string) {
    stop();
    if (!dialog.open) return;
    title.textContent = "Camera unavailable";
    status.textContent = message;
    frame.hidden = true;
    retake.textContent = "Try again";
    retake.hidden = !navigator.mediaDevices?.getUserMedia;
    action.textContent = "Choose photo";
    action.onclick = choosePhoto;
    action.hidden = false;
    action.focus();
  }
  function takePhoto() {
    let photo: HTMLCanvasElement;
    try {
      photo = snapshot(video);
    } catch {
      return fail("Camera interrupted. Try again or choose a photo.");
    }
    stop();
    frame.replaceChildren(photo);
    title.textContent = "Review photo";
    status.textContent = "";
    retake.hidden = false;
    action.textContent = "Use photo";
    action.onclick = () => {
      action.onclick = null;
      photo.toBlob((blob) => {
        // The player may have cancelled or started another take during encoding.
        if (!dialog.open || !photo.isConnected) return;
        if (!blob) return fail("Couldn’t save this shot. Try again or choose a photo.");
        accept(new File([blob], "camera.png", { type: blob.type }));
      });
    };
  }

  if (!navigator.mediaDevices?.getUserMedia) {
    fail(window.isSecureContext
      ? "This browser can’t open a camera. Choose a photo instead."
      : "Camera access needs HTTPS or localhost. You can still choose a photo.");
    return;
  }
  dialog.addEventListener("close", stop, { signal });
  window.addEventListener("pagehide", leave, { signal });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) leave();
  }, { signal });
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
    // A permission prompt can outlive the dialog. Release late grants too.
    if (signal.aborted || !dialog.open) return stop();
    stream.getVideoTracks()[0].addEventListener("ended", () => fail("Camera disconnected."), { signal });
    video.addEventListener("error", () => fail("Couldn’t show the camera preview."), { signal });
    video.srcObject = stream;
    await video.play();
  } catch (error) {
    if (!signal.aborted) fail(cameraError(error));
    return;
  }
  if (signal.aborted || !dialog.open) return;
  status.textContent = "Fill the oval with your head. Look slightly to the right.";
  frame.hidden = action.hidden = false;
  action.onclick = takePhoto;
  action.focus();
}
