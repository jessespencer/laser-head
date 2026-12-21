import { layer, rect, glow, round, type Context } from "./denver-sky-view";
import { reducedMotion } from "./flatirons-view";

function train() {
  const c = layer(292, 32);
  for (let i = 0; i < 3; i++) {
    const x = i * 92;
    rect(c, "#0e1224", x, 8, 92, 21);
    rect(c, "#879cc5", x + 3, 8, 86, 17);
    rect(c, "#cae9ef", x + 3, 8, 86, 2);
    rect(c, "#0f2341", x + 3, 11, 86, 8);
    rect(c, "#b53254", x + 3, 20, 86, 3);
    for (let j = x + 6; j < x + 84; j += 8) {
      rect(c, "#ffd092", j, 12, 6, 5);
      rect(c, "#8e5a4f", j + 1, 16, 4, 2);
    }
    for (const j of [x + 10, x + 72]) {
      rect(c, "#314373", j, 10, 10, 15);
      rect(c, "#76a4cd", j + 2, 12, 6, 12);
      rect(c, "#16203c", j + 5, 11, 1, 14);
      rect(c, "#496089", j, 27, 10, 2);
    }
    for (let j = x + 4; j < x + 88; j += 5) {
      rect(c, j % 2 ? "#fe586f" : "#61ffd8", j, 9, 2);
    }
    rect(c, "#5d6592", x + 36, 6, 20, 2);
    rect(c, "#c5d6e2", x + 35, 5, 22);
  }
  for (let j = 0; j < 14; j++) {
    rect(c, j < 6 ? "#29466f" : "#a3b2bf", 269, 10 + j, 6 + j);
    rect(c, "#e3efff", 274 + j, 10 + j, 2);
  }
  rect(c, "#fff6c0", 282, 19, 5, 2);
  glow(c, "#ffee99bc", 284, 20, 8);
  return c.canvas;
}

const cars = train();

export function traffic(c: Context, tick: number, w: number, h: number, scale: number) {
  if (reducedMotion.matches) return;
  c.save();
  c.translate(0, h);
  c.scale(scale, scale);
  const width = w / scale;
  const progress = (tick - 1080) / 540;
  if (progress >= 0 && progress <= 1) {
    c.drawImage(cars, round(progress * (width + cars.width)) - cars.width, -32);
  } else {
    for (let i = 0; i < 4; i++) {
      const x = round((tick * 0.61 + i * 211) % (width + 42)) - 21;
      const y = i % 2 ? -10 : -16;
      rect(c, "#282441", x - 9, y - 2, 20, 5);
      rect(c, "#5478a9", x - 4, y - 5, 11, 3);
      rect(c, "#180e25", x - 2, y - 4, 5, 3);
      rect(c, "#ff4a5e", x - 9, y, 2, 2);
      rect(c, "#ffedc0", x + 9, y, 3, 2);
      rect(c, "#ffd69975", x + 12, y + 2, 9, 1);
      glow(c, "#ffe68f8a", x + 11, y + 1, 8);
    }
  }
  c.restore();
}
