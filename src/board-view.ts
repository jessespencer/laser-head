// Trim only the display copy. Gameplay sprites need their original eye coordinates.
export function boardPortrait(source: HTMLImageElement | HTMLCanvasElement) {
  const face = document.createElement("canvas");
  face.className = "board-portrait";
  face.setAttribute("aria-hidden", "true");
  function draw() {
    const w = face.width = source.width;
    const h = face.height = source.height;
    const ctx = face.getContext("2d")!;
    ctx.drawImage(source, 0, 0);
    const data = ctx.getImageData(0, 0, w, h).data;
    let left = w, top = h, right = -1, bottom = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] < 128) continue;
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x);
        bottom = y;
      }
    }
    if (right < 0) return;
    const size = Math.max(right - left, bottom - top) + 1;
    face.width = face.height = size;
    ctx.drawImage(source, Math.floor((size - left - right - 1) / 2), Math.floor((size - top - bottom - 1) / 2));
  }
  if (source instanceof HTMLImageElement && !source.naturalWidth) source.addEventListener("load", draw, { once: true });
  else draw();
  return face;
}
