import { glowingSprite } from "./enemies-view";
import { guardianSprite, mirror, pixelSprite } from "./guardians-view";
import type { AspenUnit } from "./aspen-waves";

const palette = {
  W: "#fffef2", C: "#88fbff", L: "#b4d8ff", T: "#19cbef", B: "#3979be", D: "#232855",
  O: "#ff9425", Y: "#fff453", R: "#fa284a", A: "#941d40", M: "#667cb0", P: "#ff67d9",
};
export const aura = {
  scout: "#3fffe1", drone: "#a66bff", hunter: "#45caff", mine: "#30ffed",
  owl: "#ffa133", gondola: "#ff3249", cannon: "#ff8b39",
};

const owl = [
  "............", "............", ".......#....", ".......#W###",
  ".......#LWWW", "......#LWLLW", "......#W#WWW", "......#L####",
  "......#W#YY#", "......#W#YO#", "......#LW##O", "......#LLWW#",
  "......#MLWWW", ".......#LBWL", "........#LLW", "........#O##",
  ".......#YY#.", "........##..",
];
const feathers = ["#..", "#W##", "#WLW##", ".#WLWL#", ".#WLLLM#", "..#WLML#", "...#MLM#", "....#M#", ".....#"];
function flyingOwl(up: boolean) {
  return owl.map((row, i) => {
    const wing = feathers[up ? i : 16 - i];
    return mirror(wing ? wing + row.slice(wing.length) : row);
  });
}

// Keep the loading animation separate from the cached combat sprites.
export function loadingOwl() {
  const down = flyingOwl(false);
  const blink = down.slice();
  blink[8] = mirror("......#W#WW#");
  blink[9] = mirror("......#W####");
  const owl = document.createElement("div");
  owl.className = "loading-owl";
  owl.setAttribute("role", "status");
  owl.setAttribute("aria-label", "Loading Laser Head");
  owl.style.setProperty("--owl-glow", aura.owl);
  for (const frame of [down, flyingOwl(true), blink]) {
    const sprite = pixelSprite(frame, palette);
    sprite.setAttribute("aria-hidden", "true");
    owl.append(sprite);
  }
  return owl;
}

const gondola = [
  "........##", ".......#LM", ".......#DM", "....######",
  "..##WWWWWW", ".#RRROORRR", ".#RAAAAAAA", ".#########",
  ".#R#WWCCCT", ".#R#WCCTTB", "#RR#TTBBBB", "#OR#BBDDDD",
  "#RR#DDDDDD", "#RR#######", "#YRRRRRRRR", ".#A#WWRRWW",
  ".#RAAARRAA", "..#######D", "......#M##", "......#D#O",
  "......###Y", ".......###",
].map(mirror);
const gun = [
  ".......####", ".....##WWLL", "....#CLMMBB", "...#MBBDDDD",
  "..#MLD#####", ".#MMB#ROYWW", ".#LMD#RYWWW", ".#MBD#ROYWW",
  "..#MBD#####", "...#DDBBBMB", "..##DDDDDDD", ".#LMMMMMMMM",
  ".#LD#OO##OO", "#MMB#O##OO#", "#DDD#######", "###########",
].map(mirror);

// Reuse the Level 1 outlines and wingbeat poses. Tint only at cache creation
// so armor shading and translucent gaps survive the palette swap.
function frost(kind: "scout" | "drone" | "hunter" | "bomb", active: boolean) {
  const sprite = guardianSprite(kind, active, false);
  const c = sprite.getContext("2d")!;
  const frame = c.getImageData(0, 0, sprite.width, sprite.height);
  const pixels = frame.data;
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
    if (!pixels[i + 3] || (r === 16 && g === 9 && b === 33)) continue;
    if (kind === "drone") {
      pixels[i] = (b + r) / 2;
      pixels[i + 1] = g * 0.78;
    } else if (kind === "scout") {
      pixels[i] = r * 0.7;
      pixels[i + 2] = g + 24;
    } else if (kind !== "bomb" || b < 100) {
      pixels[i] = b;
      pixels[i + 1] = g + (r - g) * 0.3;
      pixels[i + 2] = r;
    }
  }
  c.putImageData(frame, 0, 0);
  return sprite;
}

const cache = new Map<string, HTMLCanvasElement>();
export function aspenSprite(kind: AspenUnit["kind"], active: boolean, hit: boolean) {
  const key = kind + (active ? "+" : "-") + (hit ? "!" : "");
  let sheet = cache.get(key);
  if (!sheet) {
    const pixels = kind === "gondola" ? pixelSprite(gondola, palette)
      : kind === "cannon" ? pixelSprite(gun, palette)
      : kind === "owl" ? pixelSprite(flyingOwl(active), palette)
      : frost(kind === "mine" ? "bomb" : kind, active);
    sheet = glowingSprite(pixels, aura[kind], hit ? "#fff" : "");
    cache.set(key, sheet);
  }
  return sheet;
}
