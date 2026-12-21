export interface PortraitMask {
  /** Lower edge in percent of the square. Eyes always sit at 50%. */
  chin: number;
  /** Zero gives a straight cut, 100 a tapered jaw. */
  roundness: number;
}

/** Trim before the pixel outline is drawn. Never fill transparent hair gaps. */
export function trimPortrait(data: Uint8ClampedArray, size: number, mask: PortraitMask) {
  const depth = mask.chin / 100 - 0.5;
  for (let row = Math.floor(size / 2); row < size; row++) {
    const y = ((row + 0.5) / size - 0.5) / depth;
    for (let col = 0; col < size; col++) {
      // Start at full width on the eye line and taper towards the chin.
      const x = ((col + 0.5) / size * 2 - 1) * (mask.roundness / 100) * (1 + 0.4 * y);
      if (x * x + y * y > 1) data[(row * size + col) * 4 + 3] = 0;
    }
  }
}
