import { getPlayerToken, type LeaderboardEntry } from "./leaderboard";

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

export function showBoard(board: HTMLElement, entries: LeaderboardEntry[]) {
  const me = getPlayerToken();
  const withPortraits = entries.some((entry) => entry.avatarThumb);
  board.replaceChildren();
  for (const e of entries) {
    const row = document.createElement("div");
    row.className = e.playerToken === me ? "rank mine" : "rank";
    const rank = document.createElement("span");
    rank.textContent = String(e.rank).padStart(2, "0");
    row.append(rank);
    if (withPortraits) {
      const avatar = new Image();
      const face = boardPortrait(avatar);
      if (e.avatarThumb) avatar.src = e.avatarThumb;
      else face.style.visibility = "hidden";
      row.append(face);
    }
    const score = document.createElement("b");
    score.textContent = String(e.score).padStart(6, "0");
    row.append(e.name, score);
    board.append(row);
  }
}
