import { type PortraitMask, trimPortrait } from "./portrait-mask";

// Shared sprite palette. Dark outlines lean violet, highlights warm up
// towards peach, and the saturated ramps keep dyed hair and glasses distinct.
const colors = [
  0x140f29, 0x2e1b36, 0x50253a, 0x72343c, 0x98473e, 0xb95c44, 0xde7950, 0xf79b65, 0xffbb83, 0xffd59e,
  0xffedd0, 0xfffaff, 0x473455, 0x725471, 0x9b7896, 0xdda6aa, 0xef496c, 0xff7da8, 0xc32c52, 0xff542e,
  0xfeba37, 0xffed79, 0x15615a, 0x43c77c, 0x94f7af, 0x282d64, 0x4357ab, 0x309bea, 0x58efff, 0x88a5ce,
  0x7546bc, 0xb277f3,
].map((rgb) => [rgb >> 16, (rgb >> 8) & 255, rgb & 255]);

export const spriteSize = 44;
export function portrait(img: HTMLImageElement, x = 0, y = 0, w = 1, h = 1, crop?: PortraitMask) {
  const c = document.createElement("canvas");
  c.width = c.height = spriteSize;
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(img, x * spriteSize, y * spriteSize, w * spriteSize, h * spriteSize);
  const pixels = g.getImageData(0, 0, spriteSize, spriteSize);
  const data = pixels.data;
  if (crop) trimPortrait(data, spriteSize, crop);
  const mask = data.slice();
  for (let i = 0; i < data.length; i += 4) {
    if (mask[i + 3] < 128) {
      // One dark pixel around the silhouette, never wrapped to the next row.
      const col = (i / 4) % spriteSize;
      const edge =
        (col > 0 && mask[i - 1] >= 128) ||
        (col < spriteSize - 1 && mask[i + 7] >= 128) ||
        mask[i + 3 - spriteSize * 4] >= 128 ||
        mask[i + 3 + spriteSize * 4] >= 128;
      data.set([20, 15, 41, edge ? 255 : 0], i);
      continue;
    }
    let best = Infinity,
      color = colors[0];
    for (const candidate of colors) {
      const [r, g, b] = candidate;
      const distance = 2 * (data[i] - r) ** 2 + 3 * (data[i + 1] - g) ** 2 + (data[i + 2] - b) ** 2;
      if (distance < best) {
        best = distance;
        color = candidate;
      }
    }
    data.set(color, i);
    data[i + 3] = 255;
  }
  g.putImageData(pixels, 0, 0);
  return c;
}

export function spriteImage(sprite: HTMLCanvasElement) {
  const img = new Image();
  img.src = sprite.toDataURL();
  return img;
}
