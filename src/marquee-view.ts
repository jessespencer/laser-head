import { pixelSprite } from "./guardians-view";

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
  canvas.width = 368;
  canvas.height = 66;
  const ctx = canvas.getContext("2d")!;
  const pixels: { x: number; y: number; row: number; hot: boolean }[] = [];
  [..."LASERHEAD"].forEach((letter, i) => {
    letters[letter].forEach((bits, row) => {
      for (let col = 0; col < 8; col++) {
        if (bits & (128 >> col))
          pixels.push({
            x: 6 + i * 38 + (i >= 5 ? 12 : 0) + col * 4 + (10 - row),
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

const pilot = pixelSprite([
  "..........########......",
  "......####VVVHHHHH###...",
  "....##VVHHHHMMMMMHHHH##.",
  "...#VHHHMMMMMLLLLMMHHHH#",
  "..#VHHMMMHHMMMLLMMMHHHH#",
  "..#HHHMHHHHHHMMMMHHHH##.",
  ".#VHHHHHHH#ssHHHHHH##...",
  ".#VHHHHHH#sppss#####....",
  ".#HHHHHH#sppppppppps#...",
  ".#HHHHHH#sppppwwwppp#...",
  ".#HHHHH#sppppppwwwpp#...",
  ".#HHHHH#sppppppppppp#...",
  ".#HHHHH#sppppppppppp#...",
  ".#H##HH#spp#####ppp###..",
  ".##ps#H#sppssHH##ps##...",
  ".#pws#H#spppWWWWppspW#..",
  ".#pss#H#sppWW##WpspW###.",
  "..#sp#H#spppW##WpspW###.",
  "...#s#H#spppsssppswpp#..",
  "....##HHsppppppppswwp#..",
  ".....#HHHspppppsmsssp#..",
  ".....#HMMHsspsHHHmmmH#..",
  "......#HMMHHHHH#####H#..",
  "......#HHMMHH#WWWWW#H#..",
  ".......#HHMMHH#sss#MH#..",
  "........#HHMMHH###MMH#..",
  ".........#HHMMMMMMMH#...",
  "..........#HHMHMHMHH#...",
  "...........##HHHHH##....",
  ".............#####......",
], {
  V: ice[8], H: "#39203d", M: "#723239", L: "#bc5b42",
  m: "#a23f32", s: "#e9744c", p: "#ffad70", w: "#ffdb9f", W: fire[0],
});

function drawPilot(c: CanvasRenderingContext2D, t: number) {
  // Eight beats like the original preview. Start on the firing pose so
  // the still frame also shows both beams.
  const frame = Math.floor(t * 5) % 8;
  c.save();
  c.translate(2, frame === 1 ? 2 : 4);
  c.drawImage(pilot, 0, 0, pilot.width * 2, pilot.height * 2);
  if (frame <= 3 || frame === 7) {
    for (const x of [28, 42]) {
      c.fillStyle = fire[8];
      c.fillRect(x - 5, 30, 11, 5);
      c.fillRect(x - 2, 27, 5, 11);
      c.fillStyle = fire[2];
      c.fillRect(x - 3, 29, 7, 7);
      c.fillStyle = fire[0];
      c.fillRect(x - 1, 31, 3, 3);
      if (frame >= 3) continue;
      for (let i = 0; i < 62 - x; i += 2) {
        const y = 32 - i / 2;
        c.fillStyle = fire[7];
        c.fillRect(x + i, y - 2, 2, 5);
        c.fillStyle = fire[0];
        c.fillRect(x + i, y - 1, 2, 2);
      }
    }
  }
  c.restore();
}

const glints = [[23, 7], [141, 33], [223, 7], [342, 44]];

export function drawMarquee(canvas: HTMLCanvasElement) {
  const wordmark = lettering();
  const offset = 64;
  canvas.width = offset + wordmark.width;
  canvas.height = wordmark.height;
  const c = canvas.getContext("2d")!;
  c.imageSmoothingEnabled = false;
  return (t: number, custom: HTMLImageElement | null) => {
    c.clearRect(0, 0, canvas.width, canvas.height);
    if (custom) c.drawImage(custom, 0, 3, 60, 60);
    else drawPilot(c, t);
    c.drawImage(wordmark, offset, 0);
    c.fillStyle = ice[0];
    glints.forEach(([x, y], i) => {
      const r = Math.round(3 + 2.6 * Math.sin(t * 3 + i));
      c.fillRect(offset + x - r, y, r * 2 + 1, 1);
      c.fillRect(offset + x, y - r, 1, r * 2 + 1);
      if (r >= 4) c.fillRect(offset + x - 1, y - 1, 3, 3);
    });
  };
}
