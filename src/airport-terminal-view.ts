import { BOARD, BOARDING, runway } from "./airport";
import { drawAirportLandscape } from "./airport-landscape-view";
import { glow, layer, rect, round, type Context } from "./denver-sky-view";
import { reducedMotion } from "./flatirons-view";
import { easeBetween } from "./motion";
import { CANVAS_W as W, CANVAS_H as H } from "./types";

const ink = "#171938", steel = "#8294bb", ice = "#b6ecfa", gold = "#ffcf79";
const span = 320;

// A bay of glass and the inside of the tent roof. Build the folds, seams and
// tension cables a column at a time at the same resolution as the runway.
function hall(h: number, floor: number, light: boolean) {
  const c = layer(span, h);
  rect(c, light ? "#19347832" : "#11184a48", 0, 0, span, floor);
  for (let y = 0; y < floor; y++) {
    const x = span - y * 0.62;
    rect(c, "#ddfaff16", x, y, 23);
    rect(c, "#ddfaff16", x + 28, y, 6);
    rect(c, "#ddfaff0c", x - 152, y, 39);
  }
  for (let x = 0; x < span; x += 80) {
    rect(c, "#303660", x - 1, 0, 3, floor);
    rect(c, "#c8eaff9c", x + 2, 0, 1, floor);
    rect(c, "#242850", x - 2, floor - 51, 6, 5);
    rect(c, steel, x - 1, floor - 50, 4);
  }
  rect(c, "#242850", 0, floor - 48, span, 2);
  rect(c, "#bee5ff84", 0, floor - 46, span);
  const dip = round(h * 0.31);
  for (let x = 0; x < span; x++) {
    const u = Math.abs(x - span / 2) / (span / 2);
    const edge = dip - round((1 - u) ** 2 * 80);
    const seam = dip - round((1 - u) * 74);
    rect(c, light ? "#98a7c9" : "#797fa7", x, 0, 1, edge);
    rect(c, light ? "#eff0ef" : "#bdc2d6", x, 0, 1, seam);
    rect(c, light ? "#fff6d9" : "#e4dbe1", x, 0, 1, seam - round(u * 35));
    rect(c, "#6a6896", x, seam - 1, 1, 2);
    rect(c, "#ffefd8", x, seam + 1);
    rect(c, ink, x, edge - 5, 1, 7);
    rect(c, steel, x, edge - 4, 1, 2);
    rect(c, ice, x, edge - 4);
    rect(c, ink, x, dip - round((1 - u) * 220), 1, 4);
    if (u > 0.79) rect(c, ink, x, dip + round((1 - u) * 66) - 2, 1, 3);
  }
  for (const x of [0, span]) {
    rect(c, ink, x - 8, 0, 17, floor);
    rect(c, steel, x - 6, 0, 12, floor);
    rect(c, "#424574", x - 6, 0, 5, floor);
    rect(c, ice, x + 4, 0, 2, floor);
    for (const y of [dip - 14, dip + 18, floor - 20]) {
      rect(c, ink, x - 10, y, 21, 7);
      rect(c, steel, x - 9, y + 1, 19);
      rect(c, ice, x + 4, y + 2, 3, 3);
    }
    for (const dir of [-1, 1]) {
      for (let i = 0; i < 48; i++) {
        const dx = x + dir * (48 - i), y = dip + i - 6;
        rect(c, ink, dx, y, 1, 10);
        rect(c, steel, dx, y + 2, 1, 4);
      }
      const lamp = x + dir * 34;
      rect(c, ink, lamp - 8, dip, 17, 5);
      rect(c, "#fff0b6", lamp - 6, dip + 3, 13, 2);
      glow(c, "#ffe1a483", lamp, dip + 5, 13);
    }
  }
  rect(c, ink, 0, floor - 7, span, h - floor + 7);
  rect(c, steel, 0, floor - 6, span, 2);
  rect(c, light ? "#464976" : "#30335a", 0, floor, span, h - floor);
  for (let x = 0; x < span; x += 40) {
    rect(c, x % 80 ? "#fcab921d" : "#97ddff23", x + 4, floor, 32, 14);
    rect(c, "#9dc6ff16", x + 7, floor + 14, 25, 22);
    rect(c, "#c5defc11", x + 10, floor + 36, 19, 20);
    rect(c, "#1b193977", x, floor, 1, h - floor);
  }
  for (const y of [6, 17, 34, 60, 95]) rect(c, "#1516387a", 0, floor + y, span);
  return c.canvas;
}

// Seven rows of five lamps on each split flap.
const letters: Record<string, number[]> = {
  A: [14,17,17,31,17,17,17], B: [30,17,17,30,17,17,30], E: [31,16,16,30,16,16,31],
  F: [31,16,16,30,16,16,16], G: [14,17,16,23,17,17,14], H: [17,17,17,31,17,17,17],
  I: [31,4,4,4,4,4,31], K: [17,18,20,24,20,18,17], L: [16,16,16,16,16,16,31],
  N: [17,25,25,21,19,19,17], O: [14,17,17,17,17,17,14], R: [30,17,17,30,20,18,17],
  S: [15,16,16,14,1,1,30], T: [31,4,4,4,4,4,4], U: [17,17,17,17,17,17,14],
  W: [17,17,17,21,21,21,10], 0: [14,17,19,21,25,17,14], 2: [14,17,1,2,4,8,31],
  4: [2,6,10,18,31,2,2], 9: [14,17,17,15,1,2,12], ">": [0,4,2,31,2,4,0],
  "↓": [4,4,4,4,21,14,4],
};

function board(exit: boolean) {
  const c = layer(166, exit ? 48 : 68);
  rect(c, ink, 0, 0, 166, c.canvas.height);
  rect(c, steel, 1, 1, 164);
  rect(c, gold, 3, 3, 160, 20);
  const rows = exit ? ["FLIGHT 2094", "GATE 09   >"] : ["FLIGHT 2094", "ROSWELL   >", "BUNKER 09 ↓"];
  rows.forEach((text, row) => {
    const y = 6 + 20 * row;
    for (let i = 0; i < text.length; i++) {
      const x = 8 + i * 14;
      if (row) rect(c, "#303153", x - 1, y - 1, 12, 17);
      const color = [ink, "#ffe6a4", "#ff8189"][row];
      letters[text[i]]?.forEach((bits, j) => {
        for (let k = 0; k < 5; k++)
          if (bits & (16 >> k)) rect(c, color, x + 2 * k, y + 2 * j, 2, 2);
      });
      if (row) rect(c, "#07082a9c", x - 1, y + 7, 12);
    }
  });
  return c.canvas;
}

// A tiled prophecy. The horse's mane echoes the ridge line below it.
function mural() {
  const c = layer(164, 148);
  rect(c, ink, 0, 0, 164, 148);
  rect(c, "#c99a70", 4, 4, 156, 140);
  rect(c, "#363366", 6, 6, 152, 136);
  for (let y = 6; y < 142; y++) {
    for (let x = 6; x < 158; x++) {
      const r = Math.hypot(x - 82, y - 69);
      if (r < 48) rect(c, y < 60 ? "#f9c477" : "#e87e5c", x, y);
      else if (r < 51 || (r >= 54 && r < 55)) rect(c, "#f1a26e", x, y);
      else if (Math.sin(21 * Math.atan2(x - 82, y - 69)) > 0.35) rect(c, "#725179", x, y);
    }
  }
  // Draw sharp shards with stepped edges, even on a scaled canvas.
  function shard(color: string, points: number[][]) {
    for (let y = 0; y < 142; y++) {
      const edge: number[] = [];
      points.forEach(([x0, y0], i) => {
        const [x1, y1] = points[(i + 1) % points.length];
        if ((y < y0) !== (y < y1)) edge.push(round(x0 + (y - y0) * (x1 - x0) / (y1 - y0)));
      });
      edge.sort((a,b) => a - b);
      for (let i = 0; i < edge.length; i += 2) rect(c, color, edge[i], y, edge[i + 1] - edge[i]);
    }
  }
  for (const [x, y] of [[31, 87], [110, 91], [134, 76]]) {
    shard("#201e49", [[Math.max(6, x-35), 118], [x, y], [Math.min(158, x+35), 118]]);
    shard("#c3c5e2", [[x-12,y+12], [x,y], [x+10,y+9], [x+1,y+5], [x-3,y+10], [x-5,y+8]]);
  }
  rect(c, "#201e49", 6, 114, 152, 28);
  shard(ink, [[26,120],[58,90],[70,62],[41,72],[59,54],[85,37],[104,40],[123,64],
    [115,60],[149,103],[125,94],[152,126],[118,117],[130,142],[23,142]]);
  shard("#2557b2", [[34,129],[81,79],[88,44],[102,46],[128,88],[106,76],[136,116],[102,97],[114,132]]);
  shard("#1a2d72", [[22,142],[61,104],[72,77],[49,90],[39,97],[22,94],[21,83],[48,49],[48,24],
    [63,41],[71,18],[77,39],[90,44],[103,72],[94,106],[113,142]]);
  shard("#3178d3", [[24,88],[26,82],[51,49],[51,34],[62,46],[73,28],[71,44],[88,48],[73,77],[47,78],[34,90]]);
  shard("#58cdec", [[28,81],[51,49],[64,46],[55,54],[54,60]]);
  shard("#1b459b", [[30,139],[72,105],[80,81],[92,56],[93,96],[82,120],[81,139]]);
  shard("#478ee1", [[31,127],[63,101],[74,83],[68,103]]);
  shard(ink, [[49,58],[67,50],[62,62],[51,64]]);
  shard("#ff323e", [[51,59],[64,55],[59,61],[52,61]]);
  rect(c, "#ffdf88", 55, 58, 4, 2);
  rect(c, ink, 29, 82, 5, 4);
  for (let x = 6; x < 158; x += 8) rect(c, "#100e392c", x, 6, 1, 136);
  for (let y = 6; y < 142; y += 8) rect(c, "#100e392c", 6, y, 152);
  return c.canvas;
}

function luggage(color: string, w: number, h: number) {
  const c = layer(w, h);
  rect(c, ink, w / 2 - 4, 0, 8, 5);
  rect(c, steel, w / 2 - 3, 1, 6, 3);
  rect(c, ink, 2, 3, w - 4, h - 3);
  rect(c, ink, 0, 5, w, h - 7);
  rect(c, color, 1, 5, w - 2, h - 9);
  rect(c, "#ffeaca86", 2, 5, w - 4);
  rect(c, "#17214c77", 1, h - 7, w - 2, 3);
  for (const x of [4, w - 6]) rect(c, "#262448bf", x, 5, 2, h - 9);
  rect(c, "#faf3d9", w - 8, 6, 4, 3);
  return c.canvas;
}

function terminal(w: number, h: number, floor: number, light: boolean) {
  const bags = [luggage("#d27647", 23, 19), luggage("#5183ae", 16, 22),
    luggage("#a1568b", 26, 17), luggage("#418a8c", 19, 21)];
  return { w, h, light, frame: layer(w, h), glass: hall(h, floor, light),
    flights: board(false), gate: board(true), horse: mural(), bags };
}
let cached: ReturnType<typeof terminal> | undefined;

function baggageClaim(c: Context, bags: HTMLCanvasElement[], x: number, y: number, t: number) {
  rect(c, "#16133182", x - 17, y + 20, 270, 6);
  rect(c, ink, x + 6, y, 228, 22);
  rect(c, "#49517b", x + 10, y + 5, 220, 12);
  rect(c, "#291638", x + 56, y + 8, 128, 13);
  rect(c, "#e44357", x + 56, y + 18, 128, 3);
  for (let i = 0; i < 128; i += 8) rect(c, ink, x + 56 + i, y + 8, 4, 13);
  glow(c, "#fd1e4691", x + 120, y + 21, 41);
  rect(c, ink, x, y - 3, 240, 11);
  rect(c, steel, x + 2, y + 5, 236);
  const move = Math.floor(t * 0.55);
  for (let i = 0; i < 240; i += 8)
    rect(c, "#666c91", x + i - move % 8, y - 2, 7, 5);
  for (const dx of [0, 231]) {
    rect(c, ink, x + dx, y - 3, 9, 10);
    rect(c, steel, x + dx + 2, y - 1, 5, 5);
    rect(c, ink, x + dx + 3, y, 3, 3);
  }
  // The cases arriving at the end of the belt fall into a pile on the floor.
  for (let i = 0; i < 8; i++) {
    const dx = (i * 48 - move % 384 + 384) % 384 - 48;
    if (dx > 244 || dx < -23) continue;
    const bag = bags[i % bags.length];
    const drop = Math.max(0, -dx / 23);
    c.save();
    c.translate(x + dx, y - 2 - round(bag.height / 2) + round(26 * drop * drop));
    if (drop) c.rotate(-drop * Math.PI / 2);
    c.drawImage(bag, -round(bag.width / 2), -round(bag.height / 2));
    c.restore();
  }
  c.drawImage(bags[1], x - 32, y + 3);
  c.drawImage(bags[2], x - 21, y + 9);
  rect(c, ink, x + 218, y - 29, 40, 42);
  rect(c, "#40436a", x + 227, y - 27, 28, 36);
  rect(c, steel, x + 222, y - 27, 3, 34);
  rect(c, gold, x + 233, y - 23, 16, 3);
  for (let i = 0; i < 4; i++) rect(c, ink, x + 233, y - 16 + 3 * i, 16);
}

// The edge of the glass and the parked jet share the same camera movement.
export function terminalExit(tick: number) {
  return reducedMotion.matches ? easeBetween(tick, BOARDING, BOARDING + 30)
    : easeBetween(tick, BOARDING, BOARD - 12);
}

export function drawAirportTerminal(screen: Context, tick: number) {
  const scale = Math.min(4, H / 360, W / 240);
  const w = Math.ceil(W / scale), h = Math.ceil(H / scale), floor = round(h * 0.8);
  const light = document.documentElement.dataset.theme === "light";
  const still = reducedMotion.matches;
  const t = still ? 0 : tick;
  // The interior slides away from the same skyline we see on the runway.
  // Bring the distant concourse to the runway's starting position at boarding.
  drawAirportLandscape(screen, t, (tick / BOARD - 1) * W * 0.14, runway());
  const leave = terminalExit(tick);
  if (leave >= 1) return;
  if (!cached || cached.w !== w || cached.h !== h || cached.light !== light)
    cached = terminal(w, h, floor, light);
  const { frame: c, glass, flights, gate, horse, bags } = cached;
  c.clearRect(0, 0, w, h);
  c.imageSmoothingEnabled = false;
  const speed = Math.max(0.64, w / 500);
  for (let x = -round(60 + t * speed * 0.8) % span; x < w; x += span) c.drawImage(glass, x, 0);
  // Keep the board clear of the opening title. With parallax disabled,
  // show the same three clues as stills at their respective stops.
  const departures = 360, prophecy = 740, boarding = 1180;
  const stop = still ? (tick < 540 ? departures : tick < 960 ? prophecy : boarding) : t;
  const center = (at: number) => round(w / 2 + (at - stop) * speed);
  const panel = center(prophecy) - horse.width / 2;
  if (panel < w && panel > -horse.width) {
    c.drawImage(horse, panel, floor - horse.height);
    glow(c, "#ff312caa", panel + 57, floor - 89, 9 + 3 * Math.sin(t / 13));
  }
  function suspend(sign: HTMLCanvasElement, at: number) {
    const x = center(at) - sign.width / 2, y = Math.max(round(98 / scale), round(h * 0.19));
    if (x >= w || x < -sign.width) return;
    for (const cord of [x + 19, x + sign.width - 22]) {
      rect(c, ink, cord, 0, 3, y);
      rect(c, steel, cord + 2, 0, 1, y);
    }
    c.drawImage(sign, x, y);
    const flap = Math.floor(t / 4) % 57;
    if (!still && flap < 11) rect(c, "#171938bf", x + 7 + 14 * flap, y + sign.height - 21, 12, 8);
  }
  suspend(flights, departures);
  suspend(gate, boarding);
  const beltY = round(h * 0.87);
  const travel = round(t * speed * 1.22);
  for (let x = 62 - travel % 368; x < w + 35; x += 368) {
    if (x > -260) baggageClaim(c, bags, x, beltY, t + (x + travel) * 0.05);
  }
  if (leave > 0 && !still) {
    // Retract the two halves of the original slim rail along the glass.
    const open = easeBetween(tick, BOARDING + 6, BOARDING + 40);
    const center = round(h * 0.54);
    const top = center - round(h * 0.23 * open);
    const bottom = center + round((floor - center) * open);
    c.save();
    c.globalAlpha = easeBetween(tick, BOARDING, BOARDING + 8);
    rect(c, ink, w - 10, 0, 10, h);
    rect(c, steel, w - 8, 0, 5, h);
    rect(c, ice, w - 5, 0, 2, h);
    for (let y = h - 30; y > 0; y -= 52) {
      rect(c, ink, w - 10, y, 10, 10);
      rect(c, gold, w - 7, y + 2, 4, 6);
    }
    if (bottom > top) {
      c.clearRect(w - 10, top, 10, bottom - top);
      for (const y of [top - 8, bottom]) {
        rect(c, ink, w - 13, y, 13, 8);
        rect(c, open === 1 ? ice : gold, w - 11, y + 2, 9, 4);
        glow(c, ice + "91", w - 6, y + 4, 12);
      }
    }
    c.restore();
  }
  screen.save();
  screen.imageSmoothingEnabled = false;
  if (still) screen.globalAlpha *= 1 - leave;
  screen.drawImage(c.canvas, still ? 0 : -round(W * leave), 0, w * scale, h * scale);
  screen.restore();
}
