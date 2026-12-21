import { getPlayerToken, type LeaderboardEntry } from "./leaderboard";

export function showBoard(board: HTMLElement, entries: LeaderboardEntry[]) {
  const me = getPlayerToken();
  board.replaceChildren();
  for (const e of entries) {
    const row = document.createElement("div");
    row.className = e.playerToken === me ? "rank mine" : "rank";
    const avatar = new Image(34, 34);
    avatar.alt = "";
    if (e.avatarThumb) avatar.src = e.avatarThumb;
    const score = document.createElement("b");
    score.textContent = String(e.score).padStart(6, "0");
    row.append(String(e.rank).padStart(2, "0"), avatar, e.name, score);
    board.append(row);
  }
}
