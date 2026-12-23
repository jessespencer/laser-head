import { getPlayerToken, type LeaderboardEntry } from "./leaderboard";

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
      const avatar = new Image(34, 34);
      avatar.alt = "";
      if (e.avatarThumb) avatar.src = e.avatarThumb;
      else avatar.style.visibility = "hidden";
      row.append(avatar);
    }
    const score = document.createElement("b");
    score.textContent = String(e.score).padStart(6, "0");
    row.append(e.name, score);
    board.append(row);
  }
}
