import type { YetiAttack } from "./ski-route";

type Context = CanvasRenderingContext2D;
const ink = "#141435", night = "#2a3672", shadow = "#4164a5", blue = "#72b7dd";
const ice = "#abf4ff", fur = "#fffef8", gold = "#ffbe42", fire = "#ff3046";
const poses = new Map<string, HTMLCanvasElement>();

// Build a pose from the feet up. Positive X runs outwards on both
// halves so the opposite limbs can swing in counterpoint.
function paint(c: Context, step: number, attack: YetiAttack) {
  const crash = attack === "crash", rage = attack === "rage";
  const swing = [0, 1, 2, 1, 0, -1, -2, -1][step];
  const drop = crash ? 8 : attack === "stomp" ? 4 : Math.abs(swing);
  const box = (color: string, x: number, y: number, w: number, h: number) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  const flanks = (draw: (side: number) => void) => {
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      draw(side);
      c.restore();
    }
  };
  const tuft = (color: string, x: number, y: number, w: number, h: number) => {
    for (let i = 0; i < h; i++) {
      const cut = Math.floor(i * w / (2 * h));
      box(color, x + cut, y + i, w - 2 * cut, 1);
    }
  };
  c.translate(40, 0);
  flanks(side => {
    const lift = attack === "stomp" ? (side === 1 ? 10 : 0) : Math.max(0, side * swing * 3);
    c.translate(0, -lift);
    box(shadow, 3, 38, 11, 14);
    box(blue, 5, 43, 10, 10);
    box(ice, 8, 47, 6, 6);
    box(night, 3, 52, 14, 4);
    box(ink, 4, 56, 12, 1);
    for (const x of [4, 9, 14]) {
      box(ink, x - 1, 52, 5, 4);
      box(gold, x, 53, 3, 3);
    }
  });

  c.translate(0, drop);
  flanks(side => {
    // Furry shoulder, long swinging forearm and a heavy fist.
    const raise = crash || rage || attack === "throw";
    c.save();
    c.translate(attack === "throw" ? 10 : 17, 25);
    if (raise) c.scale(1, -1);
    const reach = attack === "throw" ? 5 : raise ? -2 : swing * side * 3;
    box(shadow, -5, -5, 14, 16);
    box(blue, -5, -6, 12, 14);
    box(shadow, 5, 0, 9, 17 + reach);
    box(ice, 6, 0, 8, 14 + reach);
    box(fur, 9, -1, 5, 9 + reach);
    for (let j = 0; j < 3; j++) {
      tuft(blue, 3 + j * 4, 5 + reach, 6, 9 - j);
      tuft(fur, 3 + j * 4, 2 + reach, 6, 8 - j);
    }
    c.translate(0, reach);
    box(ink, 3, 12, 14, 7);
    box(night, 4, 12, 12, 7);
    for (const x of [4, 8, 12]) {
      box(shadow, x, 13, 3, 4);
      box(blue, x, 13, 3, 1);
      tuft(gold, x, 17, 3, 4);
    }
    box(ink, 1, 11, 5, 6);
    box(blue, 2, 12, 3, 4);
    c.restore();
    box(shadow, 0, 27, 15, 15);
    box(blue, 0, 24, 13, 16);
    for (let j = 0; j < 3; j++) {
      tuft(ice, j * 4, 30, 6, 11 - j);
      tuft(shadow, j * 4, 39, 6, 6 - j);
    }
    for (let j = 0; j < 5; j++) {
      const x = 3 + j * 4, y = 14 + j;
      tuft(blue, x, y + 4, 8, 16 - j);
      tuft(ice, x, y + 1, 8, 17 - j);
      tuft(fur, x, y, 8, 14 - j);
    }
    // Striped horns and a gold hoop.
    for (let j = 0; j < 7; j++) {
      box(j % 2 ? "#b65937" : gold, 12 + j, 13 - j * 2, 7 - Math.floor(j / 2), 4);
      box("#fff095", 12 + j, 13 - j * 2, 2, 2);
    }
    box(gold, 19, 0, 2, 2);
    box(ink, 15, 14, 6, 6);
    box(gold, 16, 15, 4, 4);
    box(ink, 17, 16, 2, 2);
    box(ice, 0, 7, 13, 19);
    box(fur, 0, 5, 10, 13);
    box(fur, 7, 7, 6, 7);
    box(fur, 10, 9, 5, 9);
    box(fur, 0, 2, 3, 4);
    box(fur, 4, 4, 2, 3);
    tuft(ice, 8, 19, 8, 12);
    box(night, 0, 12, 12, 11);
    box(shadow, 0, 19, 10, 8);
    for (let j = 0; j < 4; j++) {
      box(ink, 1 + 2 * j, 14 - j, 4, 5);
      box(fur, 1 + 2 * j, 12 - j, 4, 2);
      box(blue, 1 + 2 * j, 13 - j, 4, 1);
    }
    if (crash) {
      for (let j = 0; j < 5; j++) {
        box(gold, j + 3, 12 + j, 2, 1);
        box(gold, j + 3, 16 - j, 2, 1);
      }
    } else {
      box(fire, 2, 15, 7, 2);
      box(fire, 4, 13, 5, 2);
      box(gold, 4, 15, 4, 2);
      box(fur, 5, 14, 2, 2);
    }
  });
  // Nose and alternating rows of fangs. The roar opens the entire jaw.
  const jaw = rage || crash || attack === "stomp" ? 9 : 5 + Math.abs(swing);
  box(ink, -9, 23, 18, jaw);
  box(ink, -7, 22, 14, jaw + 2);
  box("#972455", -6, 24, 12, jaw - 2);
  box(fire, -4, 22 + jaw, 8, 2);
  for (const x of [-8, -3, 0, 5]) tuft(fur, x, 23, 3, Math.abs(x) > 3 ? 5 : 2);
  for (const x of [-6, 3]) box(fur, x, 21 + jaw, 3, 2);
  box(ink, -4, 18, 8, 2);
  box(ink, -2, 20, 4, 1);
  box(blue, -2, 18, 4, 1);
  tuft(fur, -5, 24 + jaw, 10, 5);
}

function pose(attack: YetiAttack, step: number, hit: boolean) {
  const key = attack + step + Number(hit);
  let image = poses.get(key);
  if (image) return image;
  image = document.createElement("canvas");
  image.width = 80;
  image.height = 60;
  const c = image.getContext("2d")!;
  const body = document.createElement("canvas");
  body.width = image.width;
  body.height = image.height;
  const source = body.getContext("2d")!;
  source.save();
  source.translate(0, 1);
  paint(source, step, attack);
  source.restore();
  for (const d of [-1, 1]) {
    c.drawImage(body, d, 0);
    c.drawImage(body, 0, d);
  }
  c.globalCompositeOperation = "source-in";
  c.fillStyle = ink;
  c.fillRect(0, 0, image.width, image.height);
  c.globalCompositeOperation = "source-over";
  if (hit) {
    source.globalCompositeOperation = "source-atop";
    source.fillStyle = "#ffcab6ad";
    source.fillRect(0, 0, body.width, body.height);
  }
  c.drawImage(body, 0, 0);
  poses.set(key, image);
  return image;
}

export function drawYeti(
  c: Context, x: number, y: number, size: number, frame: number, hit: boolean, attack: YetiAttack,
) {
  const image = pose(attack, Math.floor(frame / 4) % 8, hit);
  const width = Math.round(size * image.width / image.height);
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(image, Math.round(x - width / 2), Math.round(y - size), width, Math.round(size));
  c.restore();
}
