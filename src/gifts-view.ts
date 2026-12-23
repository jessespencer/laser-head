import { type Gift } from "./gifts";
import { pixelSprite } from "./guardians-view";
import { renderX, renderY } from "./motion";
import { reducedMotion } from "./flatirons-view";

const parcel = pixelSprite([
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
], { W: "#fff9d5", L: "#ffe230", M: "#e88618", B: "#944322" });

export function drawGifts(c: CanvasRenderingContext2D, gifts: Gift[]) {
  c.save();
  c.imageSmoothingEnabled = false;
  for (const g of gifts) {
    const x = Math.round(renderX(g)), y = Math.round(renderY(g));
    c.shadowColor = "#ffcc34";
    c.shadowBlur = reducedMotion.matches ? 8 : 12 + Math.cos(g.life * 0.1) * 5;
    c.drawImage(parcel, x - 20, y - 20, 39, 39);
    c.shadowBlur = 0;
    c.fillStyle = "#100721";
    c.fillRect(x - 21, y + 23, 41, 4);
    c.fillStyle = "#fff4ac";
    c.fillRect(x - 20, y + 24, Math.ceil(g.life * 39 / 540), 2);
  }
  c.restore();
}
