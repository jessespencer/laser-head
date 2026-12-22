// All enemies and projectiles use the same overhead sprite scale.
// Ink is added around the silhouette after posing the individual parts.
type Context = CanvasRenderingContext2D;
const colors: Record<string, string> = {
  k: "#101633", d: "#28365d", b: "#4560a1", s: "#84b7e1", i: "#bbebff", w: "#fffefa",
  y: "#ffda4f", o: "#ff8723", a: "#b44425", r: "#ff314a", t: "#a31046",
  m: "#ff539d", p: "#8c35bc", v: "#552280", c: "#55fff0", u: "#1a9cb8",
  l: "#ccff6f", g: "#72ce39", f: "#11856d", h: "#79423d", n: "#e5ac72",
};

function pose(c: Context, kind: string, step: number, charging: boolean) {
  const bob = [0, -1, 0, 1][step];
  const box = (color: string, x: number, y: number, w: number, h: number) => {
    c.fillStyle = colors[color];
    c.fillRect(x, y, w, h);
  };
  const part = (x: number, y: number, rows: string[]) => {
    for (const [j, row] of rows.entries()) {
      for (let i = 0; i < row.length; i++) if (row[i] !== ".") box(row[i], x + i, y + j, 1, 1);
    }
  };
  switch (kind) {
    case "skier": {
      // Poles trail behind the shoulders. The two downhill tips stay split
      // while the racer leans from the hips, keeping the boots planted.
      for (const side of [-1, 1]) {
        const ski = side * 5;
        box("k", ski - 2, 5, 5, 26);
        box("r", ski - 1, 5, 3, 27);
        box("y", ski - 1, 24, 3, 5);
        box("w", ski - 1, 26, 3, 1);
        const basket = side * 15;
        box("d", basket - 2, 3 + side * bob, 5, 2);
        for (let j = 0; j < 6; j++) {
          const x = basket - side * j;
          box("b", x, 1 + j * 3 + side * bob, 1, 4);
          box("s", x - 1, 1 + j * 3 + side * bob, 1, 3);
        }
        box("t", ski - 3, 14, 7, 7);
        box("r", ski - 3, 15, 6, 4);
        box("k", ski - 2, 19, 5, 5);
        box("i", ski - 2, 21, 4, 1);
        const hand = side * 10;
        box("r", hand - 2, 10 + bob, 5, 7);
        box("o", hand - 2, 11 + bob, 5, 2);
        box("y", hand - 2, 13 + bob, 5, 2);
        box("k", hand - 2, 15 + bob, 5, 4);
        box("b", hand - 1, 16 + bob, 3, 1);
      }
      part(-9 + bob, 7 + bob, [
        ".yoooorrrrrrooooy.", "oooorrrrrrrrrroooo", "oorrrrrrrrrrrrrroo", "rrrwwrrrrrrrrwwrrr",
        "rrtwwwrrrrrrwwwtrr", ".rtrowwwrrwwwortr.", "..ttrroowwoorrtt..", "...ktrrroorrtk....",
        "....ktttrrtttk....", "....kddddddddk....", ".....kkkkkkkk.....",
      ]);
      part(-7 + bob * 2, 1 + bob, [
        "....oyyyyo....", "..ooryyyyrro..", ".oyworyyrrrro.", ".oworryyrrrro.", "oorrrrrrrrrrrr",
        "rrkkkkkkkkkkrr", "rkcwwccccccukt", "tkcwiucccuuukt", "tkuuuukuuuubkt", ".kkkkkkkkkkkk.",
        "..tdwwwwwwdt..", "...kkddddkk...", ".....kkkk.....",
      ]);
      break;
    }
    case "turret": {
      // The two warning lamps and barrel change together as it charges.
      const heat = charging ? (step % 2 ? "y" : "o") : "t";
      box("k", -12, 12, 24, 12);
      box("k", -10, 10, 20, 16);
      for (const side of [-1, 1]) {
        const x = side * 10;
        box("b", x - 2, 11, 5, 11);
        box("s", x - 2, 11, 5, 2);
        box(heat, x - 1, 14, 3, 4);
        box("d", x - 2, 20, 5, 3);
      }
      part(-7, 8, [
        "..ssssssssss..", ".siibbbbbbbbs.", "sbbdddddddddbb", "sbdkkkkkkkkkdb", "sbdkkkkkkkkkdb",
        "sbdkkkkkkkkkdb", "bbddbbbbbbbbdb", ".bddddddddddb.", "..bbbbbbbbbb..", "...dddddddd...",
      ]);
      box("b", -3, 4, 6, 9);
      box("s", -3, 4, 2, 9);
      box("k", -5, 0, 10, 6);
      box(charging ? "o" : "b", -4, 1, 8, 4);
      box(charging ? "w" : "k", -3, 1, 6, 2);
      box(heat, -3, 3, 6, 1);
      for (let j = 0; j < 4; j++) {
        for (let x = -10; x < 10; x++) if ((x + 12 + j) % 6 < 3) box("y", x, 19 + j, 1, 1);
      }
      break;
    }
    case "bolt":
      part(-4, 0, [
        "....y....", "...ywy...", "..oywyo..", ".roywyor.", "royywyyor",
        "roowwwoor", "rrrywyrrr", "..oywyo..", "..royor..", "..royor..", "...oyo...", "...ror...",
      ]);
      box("o", -1, 12, 3, 1 + step % 2);
      box("y", 0, 12, 1, 3 + step % 2);
      break;
    case "snowboarder":
      // Carve on an angled, upturned lime board.
      for (let x = -12; x <= 12; x++) {
        const y = 24 - Math.floor((x + 12) / 6) - (Math.abs(x) > 10 ? 2 : 0);
        box("f", x, y, 1, 3);
        box("l", x, y, 1, 2);
      }
      part(-8, 15, [
        "...bbbbbbbbbd...", "..bdbdddddddbd..", ".bdddk....ddbbd.", ".dddk.....kkkkd.",
        "dddbk.....kkcckk", "kkkkk...........", "kuuckk..........",
      ]);
      part(-10 + bob, 9 + bob, [
        ".....pppppppppp.......", "....pmmpmmmmmmmp......", "...pmmmpmyyyymmppppdd.",
        ".ppmmmppmmmyypppmmmbbk", "dmmmpppmmmyyppvvpppkkk", "bbpp..ppmyyyyyvv......",
        "kkk...vpppppppv.......", ".......vvvvvvv........",
      ]);
      part(-4 + bob, 2 + bob, [
        "......yy....", ".....ywoo...", "....ppoo....", "..pmmmmppp..", ".pmmpppmppp.",
        "vvyyooyyyoov", "vkkccwwcccck", "pkkucwccuukk", ".vvkkkkkkkk.", "..pvvvvvvv..",
      ]);
      break;
    case "snowman":
      for (const side of [-1, 1]) {
        for (let j = 0; j < 6; j++) box("h", side * (6 + j) - 1, 17 - j + bob, 2, 3);
        box("h", 10 * side, 10 + bob, 1, 5);
      }
      part(-7, 13, [
        "....iiiiii....", "..iwwwwwwiii..", ".iwwwwkkwwiis.", ".wwwwwkkwwiis.", "iwwwwwwwwwiiis",
        "iwwwwwkkwwiiis", "iwwwwwkkwwiiss", "iiwwwwwwwiisss", ".iiiiikkiisss.", "..ssssiissss..",
      ]);
      part(-6, 1 + bob, [
        "..ddbbdddd..", "..dbdddddk..", "..dbdddddk..", "..rrrrrrrt..", "dddddddddddk",
        ".iwwwwwwwii.", "iwkkwwwwkkii", "iwrkkwwkkrii", "iwwwwooooyyy", ".iwwkaawwis.",
        "..ikwwwwki..", "...ikkkki...", ".rrrrrrrrrt.", "..ttttrrrtt.", "......rwwt..", "......rrrt..",
      ]);
      break;
    case "patrol":
      part(-6, 1 + bob, [
        "...rrrrrr...", ".rrrwwwwrrr.", "rrwrwwwwrwrr", "rwwwwwwwwwwr", "rkkkkkkkkkkt",
        "tkcwwccucckt", ".kkccccuukk.", ".rdkkkkkkdr.", "rrrdrrrrdrrr",
      ]);
      for (const side of [-1, 1]) {
        box("r", 8 * side - 3, 9 + bob, 6, 5);
        box("d", 9 * side - 3, 10, 6, 3);
        box("k", 9 * side - 1, 15, 2, 7);
        box("b", 10 * side - 4, 21, 8, 2);
        box("k", 10 * side - 4, 22, 8, 2);
        box("s", 12 * side - 2, 20, 4, 1);
      }
      part(-9, 9, [
        "...uuccccccccuu...", "..uuuuiiiccccuuu..", ".dddbbbbbbbbbbddd.", ".rrrrrrrwwrrrrrrr.",
        "rryyyyrrwwrryyyyrr", "rwwwwrwwwwwwrwwwwr", "trryyrrrwwrrryyrrt", ".ttrrrrrwwrrrrrtt.",
        "..dttttttttttttd..", "....kkbbbbbbkk....", ".....dddddddd.....", ".....kkkkkkkk.....",
        ".....bbbbbbbb.....", ".....kkkkkkkk.....",
      ]);
      break;
    case "goblin":
      box("d", -1, 0, 2, 7);
      box("s", -1, 0, 1, 7);
      box("d", -9, 5, 18, 2);
      for (const side of [-1, 1]) {
        box("b", side * 9 - 1, 5, 2, 14);
        box("g", side * 6 - 1, 10, 3, 8);
        box("l", side * 8 - 1, 8, 3, 4);
        box("v", side * 3 - 1, 17, 3, 6);
        box("k", side * 3 - 2, 21 + side * bob, 5, 3);
      }
      part(-9, 3 + bob, [
        ".......yooy.......", ".....oooooooo.....", "....oyyyyyyyyo....", "....yaaaaaaaay....",
        "l..llllllgggggg..l", "glgggggggggggggglg", ".flgkkggggggkkggf.", "..fgyykkggkkyygf..",
        "....gyrkllkryg....", "....foggggggof....", ".....fkwkkwkf.....", "......fkkkkf......",
        ".....ppmmmmpp.....", ".....pppmmppp.....", ".....vppppppv.....",
      ]);
      box("d", -10, 18, 20, 3);
      box("s", -10, 18, 20, 1);
      break;
    case "snowcat":
      box("d", -13, 8, 26, 11);
      for (const side of [-1, 1]) {
        box("k", side * 12 - 4, 10, 8, 11);
        for (let j = 0; j < 3; j++) box("b", side * 12 - 4, 10 + 3 * j + step % 3, 8, 2);
        box("k", side * 10 - 1, 2, 2, 7);
        box("y", side * 10 - 1, 2, 2, 2);
      }
      box(step % 2 ? "r" : "y", -2, 0, 4, 3);
      part(-9, 2, [
        "..yyyyyyyyyyyyyy..", ".oooooooooooooooo.", ".okkkkkkkkkkkkkko.", ".okccwcckkcccccko.",
        ".okcwccukkcccuuko.", ".okwccuukkccuuuko.", "yokuuuubkkuuuubkoy", "ooaaaaaaaaaaaaaaoo",
        "ywwwwoookkooowwwwy", "oyyyyoddddddoyyyyo", ".aaaakkkkkkkkaaaa.",
      ]);
      box("a", -17, 14, 34, 7);
      box("o", -17, 14, 34, 5);
      for (let x = -16; x <= 12; x += 7) for (let y = 0; y < 5; y++) box("k", x + 4 - y, 14 + y, 3, 1);
      box("y", -17, 13, 34, 1);
      box("s", -17, 20, 34, 2);
      box("w", -17, 20, 34, 1);
      break;
    case "goat":
      for (const side of [-1, 1]) {
        for (const x of [3, 6]) {
          const foot = 18 + side * bob * (x === 3 ? -2 : 2);
          box("s", side * x - 1, 12, 3, foot - 12);
          box("k", side * x - 1, foot, 3, 2);
        }
      }
      part(-11, 1 + Math.abs(bob), [
        "..nnnn..........nnnn..", ".nhhynn........nnyhhn.", ".nh..hyn......nyh..hn.", ".hn..hyn......nyh..nh.",
        "..hh..hyn.ww.nyh..hh..", "......hiwwiwwiih......", "iiww.iwwwwwwwwiii.wwii", ".snnwwwwwwwwwwwwinnns.",
        "..ssiwkkwwwwwwkkwiss..", "....iwrkkwwwwkkrwi....", "....swrrkiwwikrrws....", ".....iiwwinnniwii.....",
        "....wiisshkkhssiiw....", "....wwiisnnnnsiiiw....", ".....wwisswwssiis.....", "......wiiswisiss......",
        "........swwis.........", "..........is..........",
      ]);
      break;
    case "snowball":
      part(-6, 0, [
        "....bbbb....", "..bsiiiisb..", ".biwwwwwisb.", ".swwwwwwwis.", "biwwwwwwwisb", "biwwwwwwiisb",
        "biwwwwwiiusb", "bsiiwiiiussb", ".bsiiiussbb.", ".bbssssbbdb.", "..bbbbbddb..", "....dddd....",
      ]);
      box("s", -1 + bob, 7 - 2 * step, 2, 2);
      box("b", 2 + bob, 8 - 2 * step, 1, 1);
      break;
    case "dynamite":
      box("d", 0, 2, 1, 6);
      box("o", -2, 1, 5, 3);
      box("y", -1 + bob, 0, 3, 5);
      box("w", -1, 2, 3, 1);
      for (const x of [-6, -2, 2]) {
        box("t", x, 6, 4, 9);
        box("r", x, 6, 3, 8);
        box("w", x, 6, 1, 7);
      }
      box("k", -6, 9, 12, 3);
      box("y", -6, 10, 12, 1);
      break;
    case "wall":
      // Match the snowcat's plough stripe so the weapon reads as a barrier.
      box("d", -24, 2, 48, 10);
      for (let x = -24; x < 24; x += 8) {
        box("s", x, 1, 7, 10);
        box("i", x, 1, 5, 9);
        box("w", x, 0, 7, 2);
      }
      box("k", -24, 4, 48, 6);
      for (let x = -24; x < 24; x += 8) {
        for (let y = 0; y < 4; y++) box("y", x + 3 - y, 5 + y, 4, 1);
      }
      break;
    case "wave":
      box("d", -24, 9, 48, 3);
      for (let i = 0; i < 6; i++) {
        const x = -20 + i * 8;
        const top = (step + i) % 2 ? 2 : 0;
        for (let y = top; y < 11; y++) {
          const r = Math.min(4, 1 + Math.floor((y - top) / 2));
          box("u", x - r, y, 2 * r, 1);
          box("c", x - r, y, r, 1);
          box(y < 5 ? "w" : "b", x - r, y, 1, 1);
        }
      }
      break;
    case "log":
      box("h", -24, 3, 48, 7);
      box("n", -24, 3, 48, 2);
      for (let j = -16; j < 21; j += 9) {
        box("n", j, 7 + bob, 6, 1);
        box("k", j + 2, 5 + bob, 7, 1);
      }
      for (const x of [-12, 9]) {
        for (let j = 0; j < 4; j++) box("h", x + j * Math.sign(x), 3 - j, 3, 2);
        box("i", x - 4, 2, 7, 2);
      }
      box("k", -23, 3, 7, 7);
      box("n", -23, 3, 6, 7);
      box("h", -22, 4, 4, 5);
      box("n", -21, 5, 2, 3);
      break;
  }
}

const heights: Record<string, number> = {
  skier: 32, turret: 26, bolt: 16,
  snowboarder: 27, snowman: 23, patrol: 24, goblin: 25, snowcat: 22, goat: 22,
  snowball: 12, dynamite: 15, wall: 12, wave: 12, log: 11,
};
const cache = new Map<string, HTMLCanvasElement>();

function sprite(kind: string, step: number, hit: boolean, height: number, charging: boolean) {
  const key = kind + step + Number(hit) + Number(charging);
  let frame = cache.get(key);
  if (frame) return frame;
  frame = document.createElement("canvas");
  frame.width = 52;
  frame.height = height + 2;
  const c = frame.getContext("2d")!;
  c.translate(26, 1);
  pose(c, kind, step, charging);
  if (hit) {
    c.globalCompositeOperation = "source-atop";
    c.fillStyle = "#fff9d9bf";
    c.fillRect(-26, 0, 52, height);
  }
  // Draw the outline from an unmodified copy to avoid growing it on each side.
  const mask = document.createElement("canvas");
  mask.width = frame.width;
  mask.height = frame.height;
  const ink = mask.getContext("2d")!;
  ink.drawImage(frame, 0, 0);
  ink.globalCompositeOperation = "source-in";
  ink.fillStyle = colors.k;
  ink.fillRect(0, 0, mask.width, mask.height);
  c.globalCompositeOperation = "destination-over";
  for (const d of [-1, 1]) {
    c.drawImage(mask, -26 + d, -1);
    c.drawImage(mask, -26, d - 1);
  }
  cache.set(key, frame);
  return frame;
}

export function drawSkiEnemy(
  c: Context, kind: string, x: number, y: number, size: number, frame: number, hit: boolean, dir: number,
  charging = false,
) {
  const h = heights[kind];
  if (!h || size < 1) return;
  const image = sprite(kind, Math.floor(frame / 6) % 4, hit, h, charging);
  const width = Math.round(size * image.width / image.height);
  c.save();
  c.imageSmoothingEnabled = false;
  c.translate(Math.round(x), Math.round(y));
  c.scale(dir < 0 ? -1 : 1, 1);
  c.drawImage(image, -width / 2, -Math.round(size), width, Math.round(size));
  c.restore();
}
