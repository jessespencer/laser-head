// Class order from the versioned MediaPipe Selfie Multiclass model. Keep
// accessories (glasses, hats), but discard background, body skin and clothing.
export function maskPortrait(rgba: Uint8ClampedArray, classes: Uint8Array) {
  if (rgba.length !== classes.length * 4) throw new Error("Incorrect portrait mask size");
  let facePixels = 0;
  for (let i = 0; i < classes.length; i++) {
    const label = classes[i];
    if (label === 3 && rgba[4 * i + 3] > 0) facePixels++;
    if (label !== 1 && label !== 3 && label !== 5) rgba[4 * i + 3] = 0;
  }
  return facePixels > 0;
}
