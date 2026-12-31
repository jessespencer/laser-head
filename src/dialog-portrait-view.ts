import { equippedAccessory, toggleAccessory } from "./equipment";
import { collection, recordWin } from "./campaign";
import { spriteSize } from "./avatar-view";
import { reducedMotion } from "./flatirons-view";
import { getEyePositions } from "./player";
import type { Player } from "./types";
import type { Sim } from "./sim";

type Sector = Sim["sector"];
type Mood = "pause" | "out" | "dazed" | "win" | "locker";

export const gear = {
  1: { name: "Hipster fedora", pixels: [
    "....iiiii...iiii.....",
    "....iaaaaiiiaaaai....",
    "...ia++aaaaaaaaai....",
    "...iaaaaaaaaaaaai....",
    "...iaaaaaaaaaaaaai...",
    "...bbbbbbbbbbbbbbb...",
    "...baaabbbbbbbbbbb...",
    "..iiiiiiiiiiiiiiiii..",
    "aaaaaaaaaaaaaaaaaaaaa",
    ".iiiiiiiiiiiiiiiiiii.",
  ] },
  2: { name: "Boulder cap", pixels: [
    "....aaaaaaa.......",
    "..aaaaaaaaaaa.....",
    ".aaabbbbbbaaaa....",
    ".aaabb++bbaaaa....",
    ".aaab++++baaaa....",
    "aaaaabbaaaaaaa....",
    "bbbbbbbbbbbbbbbbbb",
    "..........aaaaaaaa",
  ] },
  3: { name: "Santa hat", pixels: [
    ".....rrrrrr...........",
    "...rrppprrrrr.........",
    "..rrr..rrrrrrr........",
    "..rr..rrprrrrrr.......",
    ".+++.rrprrrrrrrr......",
    "+++++rrprrrrrrrrr.....",
    "+++++rprrrrrrrrrrr....",
    ".+++.rrrrrrrrrrrrrr...",
    "....++++++++++++++++..",
    "...++++++++++++++++++.",
    "....++++++++++++++++..",
  ] },
  4: { name: "Conductor cap", pixels: [
    "...bbbbbbbbbbbb...",
    ".bbbvvvvvvvvvvbbb.",
    "bbvvvvvvgggvvvvvbb",
    ".bbvvvvgg+ggvvvbb.",
    "..bbbbbbgggbbbbb..",
    "..gggggggggggggg..",
    "..bbbbbbbbbbbbbbb.",
    ".......bbbbbbbbbbb",
  ] },
  5: { name: "Ski goggles", pixels: [] },
  6: { name: "Aspen beanie", pixels: [
    "....ppp...........",
    "...p++pp..........",
    "...ppppp..........",
    "....pppvvvvv......",
    "...vvvvllllvvv....",
    "..vvllvllvllvlv...",
    ".vvllvllvllvllvv..",
    ".vvllvllvllvllvvv.",
    ".vvvvvvvvvvvvvvvv.",
    "pppppppppppppppppp",
    "prpprpprpprpp+++pp",
    "prpprpprpprpp+v+pp",
    "prpprpprpprpp+++pp",
    ".rrrrrrrrrrrrrrrr.",
  ] },
  7: { name: "Raft helmet", pixels: [
    "......oooooo......",
    "....oggggggggo....",
    "...ogg++++ggggo...",
    "..ogg++ggggggggo..",
    ".oggggggggggggggo.",
    ".ogggbbggbbggbbgo.",
    "ooggbbggbbggbbgggo",
    "oggggggggggggggggo",
    "oggggggooooooooooo",
    "oogggoobbbbbbbbbb.",
    ".oggoo............",
    ".ogbgo............",
    ".ogbgo............",
    "..ogo.............",
    "..ooo.............",
  ] },
  8: { name: "Cowboy hat", pixels: [
    ".......ooo...ooo.......",
    "......ogggggggggo......",
    "......ogggggggggo......",
    ".....ogggggggggggo.....",
    ".....ogggggggggggo.....",
    "o....bbbbbbggbbbbb....o",
    "oo...bbbbbg++gbbbb...oo",
    ".ooooooooooooooooooooo.",
    "...ggggggggggggggggg...",
  ] },
  9: { name: "Champion crown", pixels: [
    ".......g.......",
    "g.....g+g.....g",
    "gg...ggggg...gg",
    ".ggggggggggggg.",
    ".ggagggpgggagg.",
    ".g+++g+++g+++g.",
    ".ooooooooooooo.",
    ".ggggggggggggg.",
  ] },
} satisfies Record<Sector, { name: string; pixels: string[] }>;

export function collectAccessory(level: Sector, preview: boolean) {
  return recordWin(level, preview) ? `Unlocked · ${gear[level].name}` : gear[level].name;
}

// Bake the portrait once per selection. Keep the original head bounds for lasers and collisions.
const headLeft = 34, headTop = 14;
let flightArt: HTMLCanvasElement | undefined;

export function prepareFlightArt(player: Player, level: Sector | undefined) {
  flightArt = level && dialogPortrait(player, "locker", level);
}

export function drawPilotHead(c: CanvasRenderingContext2D, player: Player, x: number, y: number, w: number, h: number) {
  if (!flightArt) return c.drawImage(player.image, x, y, w, h);
  const sx = w / spriteSize, sy = h / spriteSize;
  c.drawImage(flightArt, x - headLeft * sx, y - headTop * sy, flightArt.width * sx, flightArt.height * sy);
}

export function accessoryShelf(player: Player) {
  const unlocked = collection();
  const levels = Object.keys(gear).map(Number) as Sector[];
  const shelf = document.createElement("section");
  shelf.className = "run-panel gear-picker";
  const count = levels.filter(level => unlocked & (1 << (level - 1))).length;
  shelf.innerHTML = `<h2 tabindex="-1">Accessories · ${count} / ${levels.length}</h2>
    <ol class="accessories"></ol>
    <p role="status"></p>
    <div class="level-actions">
      <button class="primary">Resume</button>
      <button class="back">Back</button>
    </div>`;
  const list = shelf.querySelector("ol")!;
  const buttons = new Map<Sector, HTMLButtonElement>();
  function select(worn: Sector | undefined) {
    for (const [level, button] of buttons) button.setAttribute("aria-pressed", String(level === worn));
    shelf.querySelector("p")!.textContent = worn ? gear[worn].name + " equipped. Select again to remove."
      : count ? "Choose gear to wear in flight." : "Clear a level to unlock flight gear.";
  }
  for (const level of levels) {
    const item = document.createElement("li");
    if (unlocked & (1 << (level - 1))) {
      const button = document.createElement("button");
      button.type = "button";
      button.append(dialogPortrait(player, "locker", level), gear[level].name);
      buttons.set(level, button);
      button.onclick = () => {
        const worn = toggleAccessory(level);
        prepareFlightArt(player, worn);
        select(worn);
      };
      item.append(button);
    } else {
      item.textContent = `Clear level ${level}`;
    }
    list.append(item);
  }
  select(equippedAccessory());
  return shelf;
}

const shine = ["..a..", "..a..", "aa+aa", "..a..", "..a.."];
const star = ["...g...", "..ggg..", "ggg+ggg", ".ggggg.", "..ggg..", ".gg.gg.", ".g...g."];
const wing = ["++++++++++", ".aaaaaaaaa", "..aaaaaaaa", "...++++aaa", "....aaaaaa", "......++++", ".......aaa"];
const mirror = (rows: string[]) => rows.map(row => [...row].reverse().join(""));
const rightWing = mirror(wing);

// The modal uses the same sprite and normalized eye anchors as the lasers.
// Leave room around all four edges, including for eyes on the very last pixel.
export function dialogPortrait(player: Pick<Player, "image" | "eyeOffsets">, mood: Mood, level: Sector, record = false) {
  const art = document.createElement("canvas");
  art.width = 112;
  art.height = 64;
  art.className = "dialog-portrait";
  art.setAttribute("aria-hidden", "true");
  const c = art.getContext("2d")!;
  c.imageSmoothingEnabled = false;
  const style = getComputedStyle(document.documentElement);
  const colors: Record<string, string> = {};
  for (const [key, token] of Object.entries({
    b: "ink", g: "gold", a: "aqua", p: "pilot-pink", "+": "beam", v: "violet-edge", l: "violet",
    o: "gold-edge", r: "danger", i: "aqua-edge", k: "shade-lens", w: "shade-glint",
  })) colors[key] = style.getPropertyValue("--" + token);
  const eyes = getEyePositions({ ...player, x: 0, y: 0, width: spriteSize, height: spriteSize }, 56, 36);

  function stamp(rows: string[], x: number, y: number, size = 1, outline = true) {
    const left = Math.round(x - rows[0].length * size / 2);
    const top = Math.round(y - rows.length * size / 2);
    for (const border of outline ? [1, 0] : [0]) {
      rows.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) {
          if (row[i] === ".") continue;
          c.fillStyle = border ? colors.b : colors[row[i]];
          c.fillRect(left + i * size - border, top + j * size - border, size + 2 * border, size + 2 * border);
        }
      });
    }
  }

  function glasses(ski: boolean, drop: number) {
    const [first, second] = eyes;
    const distance = Math.hypot(second.x - first.x, second.y - first.y);
    const size = distance >= 15 ? 2 : 1;
    const [left, right] = first.x <= second.x ? [first, second] : [second, first];
    if (ski) {
      // Wrap the band to the silhouette of the actual portrait, behind the lenses.
      c.save();
      c.globalCompositeOperation = "source-atop";
      for (const side of [-1, 1]) {
        const eye = side < 0 ? left : right;
        for (let i = 0; i < spriteSize; i++) {
          const x = Math.floor(eye.x) + side * i;
          const y = Math.round(eye.y) - Math.floor(i / 8);
          c.fillStyle = colors.b;
          c.fillRect(x, y - 2 * size - 1, 1, 4 * size + 2);
          c.fillStyle = colors.v;
          c.fillRect(x, y - 2 * size, 1, 4 * size);
          c.fillStyle = colors.a;
          c.fillRect(x, y - size, 1, size);
        }
      }
      c.restore();
    } else {
      // Keep the brow flat across each lens, stepping the bridge for tilted faces.
      const top = (y: number) => Math.round(y) - 3 * size - drop;
      c.fillStyle = colors.k;
      const x1 = Math.min(41, Math.floor(left.x) - 4 * size);
      const x2 = Math.max(71, Math.ceil(right.x) + 4 * size);
      const mid = Math.round((left.x + right.x) / 2);
      c.fillRect(x1, top(left.y), mid - x1, 2 * size);
      c.fillRect(mid, top(right.y), x2 - mid, 2 * size);
      c.fillRect(mid - size, top(Math.min(left.y, right.y)), 2 * size, Math.abs(top(left.y) - top(right.y)) + 2 * size);
      const shades = ["kkkkkkk", "kkwkwkk", "kwkwkkk", "kkwkkkk", ".kkkkk.", "..kkk.."];
      for (const eye of eyes) stamp(shades, eye.x, eye.y - drop, size, false);
      return;
    }
    // Join the lenses along the actual eye line, even for tilted portraits.
    for (let i = 0; i <= distance; i++) {
      const t = i / Math.max(1, distance);
      const x = Math.round(first.x + t * (second.x - first.x));
      const y = Math.round(first.y + t * (second.y - first.y)) - drop;
      c.fillStyle = colors.b;
      c.fillRect(x - 1, y - 2, 3, 4);
      c.fillStyle = colors.a;
      c.fillRect(x, y - 1, 1, 2);
    }
    const lens = ["aaaaaaa", "ai++iva", "a++ivva", "aivvvpa", "avvpppa", ".aaaaa."];
    for (const eye of eyes) stamp(lens, eye.x, eye.y - drop, size);
  }

  function draw(ms: number) {
    c.clearRect(0, 0, art.width, art.height);
    c.save();
    if (mood === "out" && !record) c.translate(0, Math.round(4 * Math.cos(ms * Math.PI / 1100)));
    c.drawImage(player.image, headLeft, headTop, spriteSize, spriteSize);
    if (mood === "pause") {
      for (const eye of eyes) stamp(["+...+", ".+++."], eye.x, eye.y);
      const z = ["aaaaa", "...a.", "..a..", ".a...", "aaaaa"];
      stamp(z, 78, 24);
      stamp(z, 88, 14, 2);
    } else if (mood === "win" || mood === "locker") {
      if (level === 5) glasses(true, 0);
      else stamp(gear[level].pixels, 56, level === 6 ? 20 : level === 7 ? 26 : 17, 2);
      if (mood === "win") {
        stamp(shine, 24, 25, 2);
        stamp(shine, 88, 36, 2);
        stamp(shine, 28, 44);
        stamp(shine, 83, 16);
      }
    } else if (mood === "dazed") {
      const squint = ["+..", ".+.", "..+", ".+.", "+.."];
      for (const [i, eye] of eyes.entries()) stamp(i ? mirror(squint) : squint, eye.x, eye.y);
      for (let i = 0; i < 3; i++) {
        const angle = (ms / 1550 + i / 3) * Math.PI * 2 + Math.PI / 2;
        stamp(star, 56 + 26 * Math.cos(angle), 12 + 5 * Math.sin(angle), Math.sin(angle) > 0 ? 2 : 1);
      }
    } else if (mood === "out" && !record) {
      for (const eye of eyes) stamp(["+....+", ".+..+.", "..++..", "..++..", ".+..+.", "+....+"], eye.x, eye.y);
      const flap = Math.sin(ms * Math.PI / 260) * 0.55;
      for (const side of [-1, 1]) {
        c.save();
        c.translate(56 + side * 21, 37);
        c.rotate(side * flap);
        stamp(side < 0 ? wing : rightWing, side * 10, 0, 2);
        c.restore();
      }
      stamp([".ggggggg.", "g.......g", ".ggggggg."], 56, 8, 2);
      stamp(shine, 28, 19);
      stamp(shine, 84, 17);
    }
    c.restore();
    if (record || (mood === "win" && level === 9)) {
      const stream = [colors.g, colors.p, colors.a, colors.v];
      for (let i = 0; i < 36; i++) {
        const x = 4 + (i * 37) % 104;
        const y = (i * 23 + ms * (0.024 + (i % 5) * 0.006)) % 78 - 8;
        if (x > 30 && x < 82) continue;
        c.fillStyle = stream[i % 4];
        c.fillRect(x, Math.round(y), 2 + i % 2, 3 - i % 2);
      }
    }
    if (record) {
      const progress = Math.min(1, ms / 560);
      glasses(false, Math.round(68 * (1 - progress * progress)));
    }
  }

  const animated = record || mood === "out" || mood === "dazed";
  const duration = 4650; // Three complete star orbits, then hold the pose.
  const start = performance.now();
  function frame(now: number) {
    if (!art.closest("dialog[open]")) return;
    const ms = reducedMotion.matches ? duration : Math.min(duration, Math.max(0, now - start));
    draw(ms);
    if (ms < duration) requestAnimationFrame(frame);
  }
  if (animated && !reducedMotion.matches) {
    draw(0);
    requestAnimationFrame(frame);
  } else draw(duration);
  return art;
}
