import { type Gift } from "./gifts";
import { pixelSprite } from "./guardians-view";
import { renderX, renderY } from "./motion";
import { reducedMotion } from "./flatirons-view";

const ribbon = [
  "...##...##...",
  "..#WL#.#WL#..",
  "...#LM#LM#...",
  ".###########.",
  "#WLLLLWWLLLM#",
  "#LMMMMWLMMMB#",
  ".###########.",
  ".#WLLWWLLLM#.",
  ".#LLLWLLLMM#.",
  ".#LLLWLLLMM#.",
  ".#MMMWLMMMB#.",
  ".#BBBMBBBBB#.",
  "..#########..",
];
function parcel(L: string, M: string, B: string) {
  return pixelSprite(ribbon, { W: "#fff9d5", L, M, B });
}
const parcels = {
  gold: parcel("#ffe230", "#e88618", "#944322"),
  spread: parcel("#66ffad", "#11a98b", "#17656f"),
  heart: parcel("#ff7391", "#e22367", "#9e154b"),
  freeze: pixelSprite([
    ".....#W#.....", "...#.#W#.#...", "..#B#WWW#B#..", "...#BWWWB#...",
    ".#..#BWB#..#.", "#B##BWMWB##B#", "WWWWWM#MWWWWW", "#B##BWMWB##B#",
    ".#..#BWB#..#.", "...#BWWWB#...", "..#B#WWW#B#..", "...#.#W#.#...", ".....#W#.....",
  ], { W: "#ffffff", M: "#48faff", B: "#299fff" }),
};
const names = { gold: "BOMB", spread: "SPREAD", heart: "REPAIR", freeze: "FREEZE" };

export function drawGifts(c: CanvasRenderingContext2D, gifts: Gift[], width: number) {
  c.save();
  c.imageSmoothingEnabled = false;
  c.textAlign = "center";
  c.font = "11px Circuit, monospace";
  for (const g of gifts) {
    const x = Math.round(renderX(g)), y = Math.round(renderY(g));
    c.shadowColor = g.kind === "freeze" ? "#42ecff" : "#ffcc34";
    c.shadowBlur = reducedMotion.matches ? 8 : 12 + Math.cos(g.life * 0.1) * 5;
    c.drawImage(parcels[g.kind], x - 20, y - 20, 39, 39);
    c.shadowBlur = 0;
    const mid = Math.max(44, Math.min(width - 44, x));
    c.fillStyle = "#100721";
    c.fillRect(mid - 42, y + 23, 84, 18);
    c.fillStyle = "#fff4ac";
    c.fillText(names[g.kind], mid, y + 36);
    c.fillRect(mid - 42, y + 41, Math.ceil(g.life * 84 / 540), 2);
  }
  c.restore();
}
