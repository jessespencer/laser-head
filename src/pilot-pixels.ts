// Shared sprite palette. Dark outlines lean violet, highlights warm up
// towards peach, and the saturated ramps keep dyed hair and glasses distinct.
export const palette = [
  0x140f29, 0x2e1b36, 0x50253a, 0x72343c, 0x98473e, 0xb95c44, 0xde7950, 0xf79b65, 0xffbb83, 0xffd59e,
  0xffedd0, 0xfffaff, 0x473455, 0x725471, 0x9b7896, 0xdda6aa, 0xef496c, 0xff7da8, 0xc32c52, 0xff542e,
  0xfeba37, 0xffed79, 0x15615a, 0x43c77c, 0x94f7af, 0x282d64, 0x4357ab, 0x309bea, 0x58efff, 0x88a5ce,
  0x7546bc, 0xb277f3,
];

export const spriteSize = 44;

// One byte per pixel. Zero is transparent. The board never accepts an image
// URL, file header, metadata, or arbitrary dimensions from an untrusted player.
const pixels = spriteSize * spriteSize;
export function packPixels(data: Uint8ClampedArray) {
  if (data.length !== pixels * 4) throw new Error("Wrong pilot size");
  const bytes = new Uint8Array(pixels);
  for (let i = 0; i < pixels; i++) {
    const j = i * 4;
    if (!data[j + 3]) continue;
    const color = palette.indexOf(data[j] << 16 | data[j + 1] << 8 | data[j + 2]);
    if (color < 0 || data[j + 3] !== 255) throw new Error("Invalid pilot color");
    bytes[i] = color + 1;
  }
  return btoa(String.fromCharCode(...bytes));
}

export function unpackPixels(encoded: unknown) {
  if (typeof encoded !== "string" || encoded.length !== Math.ceil(pixels / 3) * 4) return null;
  let bytes: string;
  try { bytes = atob(encoded); } catch { return null; }
  if (bytes.length !== pixels || btoa(bytes) !== encoded) return null;
  const data = new Uint8ClampedArray(pixels * 4);
  for (let i = 0; i < pixels; i++) {
    const index = bytes.charCodeAt(i);
    if (!index) continue;
    const rgb = palette[index - 1];
    if (rgb === undefined) return null;
    data.set([rgb >> 16, (rgb >> 8) & 255, rgb & 255, 255], i * 4);
  }
  return data;
}
