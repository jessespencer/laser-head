// Each hex row is an eight-pixel slice of a custom cabinet letter.
const letters: Record<string, number[]> = {
  L: [192, 192, 192, 192, 192, 192, 192, 192, 192, 255, 255],
  A: [60, 126, 231, 195, 195, 195, 255, 255, 195, 195, 195],
  S: [127, 255, 192, 192, 254, 255, 3, 3, 3, 255, 254],
  E: [255, 255, 192, 192, 252, 252, 192, 192, 192, 255, 255],
  R: [254, 255, 195, 195, 195, 255, 254, 220, 206, 199, 195],
  H: [195, 195, 195, 195, 255, 255, 195, 195, 195, 195, 195],
  D: [252, 254, 199, 195, 195, 195, 195, 195, 199, 254, 252],
};
const fire = [
  "#ffffef",
  "#fff6a3",
  "#ffdc56",
  "#ffbc3c",
  "#ff963b",
  "#ff7539",
  "#ff553d",
  "#ff414e",
  "#ff3058",
  "#ff2763",
  "#ff7691",
];
const ice = [
  "#ffffff",
  "#e2ffff",
  "#9ffaff",
  "#67eaff",
  "#45d8ff",
  "#21bfff",
  "#269eff",
  "#397cff",
  "#5864ff",
  "#7451fe",
  "#b38aff",
];

function lettering() {
  const canvas = document.createElement("canvas");
  canvas.width = 372;
  canvas.height = 66;
  const ctx = canvas.getContext("2d")!;
  const pixels: { x: number; y: number; row: number; hot: boolean }[] = [];
  [..."LASERHEAD"].forEach((letter, i) => {
    letters[letter].forEach((bits, row) => {
      for (let col = 0; col < 8; col++) {
        if (bits & (128 >> col))
          pixels.push({
            // The outer shadow reaches eight pixels left of the L.
            x: 9 + i * 38 + (i >= 5 ? 12 : 0) + col * 4 + (10 - row),
            y: 6 + row * 4,
            row,
            hot: i < 5,
          });
      }
    });
  });
  // Continuous dark keyline and stepped extrusion, with hot and cold facets.
  for (const [pad, depth, ink] of [
    [4, 8, "#0b0727"],
    [2, 6, "#452271"],
    [2, 2, "#0b0727"],
  ] as const) {
    ctx.fillStyle = ink;
    for (const { x, y } of pixels)
      ctx.fillRect(x - pad - depth / 2, y - pad, 4 + 2 * pad + depth / 2, 4 + 2 * pad + depth);
  }
  for (const { x, y, hot } of pixels) {
    ctx.fillStyle = hot ? "#a4154e" : "#302292";
    ctx.fillRect(x - 1, y + 2, 5, 6);
  }
  for (const { x, y, row, hot } of pixels) {
    ctx.fillStyle = (hot ? fire : ice)[row];
    ctx.fillRect(x, y, 4, 4);
    ctx.fillStyle = "#ffffff44";
    ctx.fillRect(x, y, 1, 4);
  }
  return canvas;
}

const glints = [[26, 7], [144, 33], [226, 7], [345, 44]];

export function drawMarquee(canvas: HTMLCanvasElement) {
  const wordmark = lettering();
  canvas.width = wordmark.width;
  canvas.height = wordmark.height;
  const c = canvas.getContext("2d")!;
  c.imageSmoothingEnabled = false;
  return (t: number) => {
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.drawImage(wordmark, 0, 0);
    c.fillStyle = ice[0];
    glints.forEach(([x, y], i) => {
      const r = Math.round(3 + 2.6 * Math.sin(t * 3 + i));
      c.fillRect(x - r, y, r * 2 + 1, 1);
      c.fillRect(x, y - r, 1, r * 2 + 1);
      if (r >= 4) c.fillRect(x - 1, y - 1, 3, 3);
    });
  };
}
