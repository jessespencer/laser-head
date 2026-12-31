import { type PortraitMask, trimPortrait } from "./portrait-mask";
import type { EyeOffsets } from "./types";
import { palette, spriteSize, packPixels, unpackPixels } from "./pilot-pixels";

export { spriteSize };

const original = new Image();
original.src = `${import.meta.env.BASE_URL}default-head.png`;
export const defaultSprite = original.decode().then(async () => {
  const img = spriteImage(portrait(original));
  await img.decode();
  return { image: img };
});

const colors = palette.map((rgb) => [rgb >> 16, (rgb >> 8) & 255, rgb & 255]);

export function pilotPixels(sprite: HTMLCanvasElement | HTMLImageElement) {
  const c = document.createElement("canvas");
  c.width = c.height = spriteSize;
  const g = c.getContext("2d")!;
  g.drawImage(sprite, 0, 0);
  return packPixels(g.getImageData(0, 0, spriteSize, spriteSize).data);
}

export function pilotCanvas(encoded: string) {
  const data = unpackPixels(encoded);
  if (!data) return null;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = spriteSize;
  canvas.getContext("2d")!.putImageData(new ImageData(data, spriteSize), 0, 0);
  return canvas;
}

export function portrait(img: HTMLImageElement | HTMLCanvasElement, x = 0, y = 0, w = 1, h = 1, crop?: PortraitMask) {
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

// Only the title uses this strip. Gameplay and score thumbnails keep the clean sprite.
export function laserPreview(sprite: CanvasImageSource, eyes: EyeOffsets) {
  const strip = document.createElement("canvas");
  strip.width = spriteSize * 8;
  strip.height = spriteSize;
  const c = strip.getContext("2d")!;
  for (let frame = 0; frame < 8; frame++) {
    drawLaserFrame(c, sprite, eyes, Math.min(frame, 8 - frame));
    c.translate(spriteSize, 0);
  }
  return strip.toDataURL();
}

// The editor shows the peak firing frame so the player can check both beams.
export function drawLaserFrame(c: CanvasRenderingContext2D, sprite: CanvasImageSource, eyes: EyeOffsets, phase = 4) {
  c.save();
  c.beginPath();
  c.rect(0, 0, spriteSize, spriteSize);
  c.clip();
  c.clearRect(0, 0, spriteSize, spriteSize);
  if (phase > 0 && phase < 4) c.translate(0, -1);
  c.drawImage(sprite, 0, 0);
  if (phase >= 2) {
    const x = spriteSize * (1 + eyes[0].x + eyes[1].x) / 2;
    const y = spriteSize * (1 + eyes[0].y + eyes[1].y) / 2;
    const glow = c.createRadialGradient(x, y, 1, x, y, spriteSize / 2);
    glow.addColorStop(0, "#ffed79");
    glow.addColorStop(0.55, "#feba37");
    glow.addColorStop(1, "#ff542e00");
    c.globalCompositeOperation = "source-atop";
    c.globalAlpha = phase === 2 ? 0.15 : 0.48;
    c.fillStyle = glow;
    c.fillRect(0, 0, spriteSize, spriteSize);
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
    drawLaserEyes(c, eyes, phase >= 3);
  }
  c.restore();
}

function drawLaserEyes(c: CanvasRenderingContext2D, eyes: EyeOffsets, firing: boolean) {
  const hot = "#ff542e";
  const core = "#ffedd0";
  for (const eye of eyes) {
    const x = Math.floor(spriteSize * (0.5 + eye.x));
    const y = Math.floor(spriteSize * (0.5 + eye.y));
    c.fillStyle = hot;
    c.fillRect(x - 1, y - 1, 3, 3);
    c.fillStyle = core;
    c.fillRect(x, y, 1, 1);
    if (!firing) continue;
    // Fan the beams apart a little so close-set eyes still read as two shots.
    const step = eye === eyes[0] ? 3 : 4;
    for (let col = x, row = y; col < spriteSize; col += step, row--) {
      c.fillStyle = hot;
      c.fillRect(col, row + 1, step, 1);
      c.fillStyle = core;
      c.fillRect(col, row, step, 1);
    }
  }
}
