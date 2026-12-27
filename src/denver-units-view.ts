import type { Denver, DenverUnit } from "./denver";
import { mirror, pixelSprite } from "./guardians-view";
import { reducedMotion } from "./flatirons-view";
import { renderX, renderY } from "./motion";

// Ivory snow, blue steel, gold trim and saturated signal lights. Outline each
// silhouette at atlas resolution so the night skyline never eats an edge.
const paint = {
  W: "#fffef6", I: "#b5f8ff", C: "#49e6fe", B: "#2385e5", D: "#2a3a81",
  S: "#323052", M: "#766d9b", L: "#bfbddf", Y: "#fff08b", G: "#ffae30",
  O: "#e85625", R: "#f1254c", A: "#8a173c", T: "#18a882", P: "#83ffb7",
};
function sprite(rows: string[]) {
  const w = Math.max(...rows.map((r) => r.length)) + 2;
  const grid = [".", ...rows, "."].map((r) => ("." + r).padEnd(w, "."));
  const filled = (x: number, y: number) => (grid[y]?.[x] ?? ".") !== ".";
  return pixelSprite(grid.map((row, y) => [...row].map((ink, x) => {
    if (ink !== ".") return ink;
    return filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1) ? "#" : ".";
  }).join("")), paint);
}

function frostBat(high: boolean) {
  const wing = ["WIC..", "ICCB.", "CIBCB", "CBDBD", "B.DD.", "B..D."];
  return sprite([
    "........", ".....I..", ".....CC.", ".....BCB", ".....D##",
    ".....#WR", ".....D##", "......CB", "......DI", ".......B",
  ].map((r, i) => mirror((wing[i - (high ? 0 : 4)] ?? ".....") + r.slice(5))));
}
const bats = [frostBat(true), frostBat(false)];

// A snow-covered supply depot with a ribboned parcel on the sign.
const depot = sprite([
  "...........W",
  "..........WW",
  ".........WWI",
  "........WWIT",
  ".......WWITT",
  "......WWITTP",
  ".....WWITTPP",
  "....WWITT###",
  "...WWITT#GYG",
  "..WWITT#SSGY",
  ".WWITTT#PPPY",
  "WWITTTT#TTTY",
  "IITTTTT#TPTY",
  ".T######TPTY",
  "..TYYYI#TPTY",
  "..TYGGS#TTTG",
  "..TSSSSS####",
  "..TYGGSW#LLM",
  "..TYYYSW#LLM",
  "..TTTTTW#LMG",
  "..DTTTTW#LMM",
  "..DDDDDD#MMM",
  ".WWWWWWWWIII",
  ".IILLLLLLLLL",
].map(mirror));

// Two copper coils flank a round dynamo. Power lines meet the bolt
// at its center, the same point the pilot aims for.
const dynamo = sprite([
  "...II..............II...",
  "..IWWC............IWWC..",
  "...CB..............CB...",
  ".YGGGO............YGGGO.",
  "..ODD.....CCCC.....ODD..",
  ".YGGGO..CIWWWWIC..YGGGO.",
  "..ODD..IBBBDDYDBI..ODD..",
  ".YGGGOIBDDDDYYGDBIYGGGO.",
  "..ODD.IBDDDYYGDDDI.ODD..",
  ".YGGGOIBDDYYYGDDDIYGGGO.",
  "..ODD.IBDYYYGDDDDI.ODD..",
  ".LMMMICBDYYYYYYYDICMMML.",
  ".MDDDCIBDGGGYYYGDBCDDDM.",
  ".MCCDCIBDDDYYYGDDIBDCCM.",
  ".MCCDCIBDDDYYGDDDIBDCCM.",
  ".MDDDCIBDDYYGDDDDIBDDDM.",
  ".MLLLMCIBDYGDDDDBIMLLLM.",
  "..MSMS.CIBGDDDDBIC.SMS..",
  "..MSMS..CIBBBBLIC..SMS..",
  ".LLMMLL..BCCCCB..LLMMLL.",
  "SSSSSSSSSSSSSSSSSSSSSSSS",
]);

const fuel = sprite([
  "...LLLLLLLLL...",
  ".LLWWWWIIIIMML.",
  "LMMSSSSSSLLSSSM",
  "LWWLLLLLLLLMMMS",
  ".ARRRRRRRRRAAA.",
  ".ROWOORRRRRAAA.",
  "SLLLLLLLLLLMMMS",
  "SMMMMMMMMMMMSSS",
  ".RRRRAAAYAAARR.",
  ".ROOAAAYYAARAA.",
  ".ROAAYAYYOGAAA.",
  ".ROAYYGYYOYAAA.",
  ".ROAYYYWYYYAAA.",
  ".ROAOYWWWYOAAA.",
  ".ROAAOGWGOAAAA.",
  ".RRRRAAAAAARRA.",
  "SLLLLLLLLLLMMMS",
  "SMMMMMMMMMMMSSS",
  ".ROORRRRRRRAAA.",
  ".ARRRRRRRRAAAA.",
  "SLLLLLLLLLLMMMS",
  ".SSMMMMMMMMSSS.",
  "...SSSSSSSSS...",
]);

const plant = sprite([
  "..................WWWW..",
  ".................WLLLLM.",
  "..................RRRA..",
  ".............WWWW.RRRA..",
  "............WLLLLMIWIL..",
  ".............RRRA.IWIL..",
  ".......W.....RRRA.RRRA..",
  ".....WWW....WIWIL.RRRA..",
  "...WWIIW..WWWIWIL.IWIL..",
  ".WWIIGOWWWIIGRRRA.IWIL..",
  "WIIGGOOWIIGGOIIIIIIIIIIW",
  "IGGOOOOIGGOOOOAAAAAAAAAL",
  "OOOOOOOORRROOOOOOOOOOOOA",
  "A####AAARRRRRYAARAA####A",
  "AYYGYARRRRRRYWYRAAAYGYYA",
  "AGGOGARRRRYYRYRROOAGOGGA",
  "A####ARRR##LGRRRARA####A",
  "AOAOARR#####RRRRRAAOAOAA",
  "A####RR##WW###RRRRA####A",
  "AYYGYR##W######RRRRYGYYA",
  "AGGOGR##W####S#RRRRGOGGA",
  "A####RR#####SS#RRRA####A",
  "AAAAAARR#####SRRRAAAAAAA",
  "SLLLMSARRRRRRRRRASMMLLLS",
  "SSSSSSSSSSSSSSSSSSSSSSSS",
]);

// A low hull on four bright road wheels. Keep the turret separate so
// the barrel can follow its actual aim without covering the tracks.
const tread = sprite([
  "........WWWWWWW.........",
  "......WWIIIIIIIL........",
  ".....ITTTTTPPTTTL.......",
  "....ITTTGTTTTTTTD.......",
  "....TTTGGGTTTDDDD.......",
  "....DDDDDDDDDDDDD.......",
  "..WWWWIIIIIIIIIIIIIIWW..",
  ".IPPPPTTTTTTTTTTTTTTTTL.",
  "WYYTTDDDDDDDDDDDDDDTRRAA",
  "TTTTTTTTTTTTTTTTTTTTTTTD",
  ".DDDDDDDDDDDDDDDDDDDDDD.",
  ".LLLLMLLLLMLLLLMLLLLMLL.",
  "MS####################SM",
  "S##LLL##LLL##LLL##LLL##S",
  "M##LGM##LGM##LGM##LGM##M",
  ".S#MMM##MMM##MMM##MMM#S.",
  "..S##################S..",
  "...MLMLMLMLMLMLMLMLML...",
]);

const barrel = sprite([
  ".............IIIIL",
  "WWWWWWWWWWWWWLLYLL",
  "CCCCCCCCCCCCCBBGBB",
  "DDDDDDDDDDDDDSSGSS",
  ".............SSSSS",
]);

const launcher = sprite([
  ".YY...YY......", "..YG.GY....I..", "RROGGORRR.CCI.",
  "ARRYYRRRR.BCC.", "RRAOORARA.BBD.", "A.OGGAAAR.LMS.", "A.AYGRRRA.MDS.",
  ".SLSLLLLLSMSS.", ".MSLSMSLGSDDG.", ".SSSMSMSSSSSS.", ".LGGLSSGLGGGS.",
  "WWIIIIIIIIILML", "ILSSSSDDSSMMSM", "MLMGGMSDGGMLLS", "SSSSSSSSSSSSSS",
]);

// An exposed snowball, flared muzzle and splayed legs give the mortar a
// different profile from the flat trajectory of the tank cannon.
const mortar = sprite([
  "....WWW...............",
  "...WWWWI..............",
  "..WWWWWWI.............",
  "..WWWWIIIL............",
  "..IWWIIILLW...........",
  "...IILL#WWC#..........",
  ".....##WWCBBD.........",
  "....#WWCBBBDDI........",
  "...#WWCBBBDDILB.......",
  "..#WWCBBBDDILBBG......",
  "...CCBBBDDILBBGGY.....",
  "....BBBDDILBBGGYCB....",
  ".....DDDILBBGGYCBB#...",
  "........LBBGGYCBBDS...",
  ".........BGGYCBBDS....",
  "..........GGCCBDS.....",
  ".........###BBDSS.....",
  "........LLMM#SSLL.....",
  ".......LSYYGMS.SLL....",
  "......LSYGGOOS..SLL...",
  ".....LSO#MS#OO...SLL..",
  "....LSO..MS..OO...SLL.",
  "...LSO...MS...OO...SLL",
  "..LLL...LLMM..LLM..LLL",
]);

const soldier = sprite([
  "....GY", "...GYY", "..SSSS", "..LMDG", "..MLSG", "..SGYY",
  ".GGGGG", ".IL###", ".WGR#G", ".IOYYO", "..####", "GSW#LL", "YGRW#W", "YROGWY",
  "ARSGMR", "A.SSYY", "G.RAOR", "..SMM#", "..#SG#", ".SSSS#",
].map(mirror));
const base = sprite([
  ".WWWWWWWIIWWWWIIL.", "LLIILLLLLMLLLMLLLM", "MSMSMSSSSSSSMSMSMS",
  ".SSYSDSMSMSDDSYSS.", ".MSMSMSDSSDSMSSSM.", "..SSSSSSSSSSSSSS..",
]);

function drawBattery(c: CanvasRenderingContext2D, u: DenverUnit) {
  if (u.kind === "nutcracker" || u.kind === "launcher") c.drawImage(base, -40, 24, 80, 32);
  if (u.kind === "depot") c.drawImage(depot, -39, -39, 78, 78);
  if (u.kind === "fuel") c.drawImage(fuel, -22, -33, 44, 66);
  if (u.kind === "generator") {
    c.drawImage(dynamo, -39, -36, 78, 69);
    // A short, jagged arc bridges the two terminals.
    const lift = reducedMotion.matches ? 0 : Math.floor(u.age / 6) % 3 * 2;
    c.beginPath();
    c.moveTo(-27, -29);
    c.lineTo(-12, -39 + lift);
    c.lineTo(-10, -33 + lift);
    c.lineTo(6, -42 + lift);
    c.lineTo(3, -34 + lift);
    c.lineTo(16, -38 + lift);
    c.lineTo(27, -29);
    c.lineJoin = "bevel";
    c.lineWidth = 6;
    c.strokeStyle = paint.B;
    c.stroke();
    c.lineWidth = 3;
    c.strokeStyle = paint.W;
    c.stroke();
  }
  if (u.kind === "factory") {
    c.drawImage(plant, -39, -45, 78, 81);
    if (u.charge) {
      c.fillStyle = paint.Y;
      c.fillRect(-5, -2, 17, 3);
      c.fillRect(2, -9, 3, 17);
    }
  }
  if (u.kind === "tank") {
    c.save();
    c.translate(0, -10);
    c.rotate(Math.atan2(u.aim.dy, u.aim.dx));
    c.drawImage(barrel, 0, -10, 60, 21);
    if (u.charge) {
      c.fillStyle = paint.Y;
      c.fillRect(56, -6, 4, 12);
    }
    c.restore();
    c.drawImage(tread, -39, -24, 78, 60);
  }

  if (u.kind === "launcher") c.drawImage(launcher, -32, -36, 64, 68);
  if (u.kind === "mortar") {
    c.save();
    if (u.aim.dx > 0) c.scale(-1, 1);
    c.drawImage(mortar, -36, -42, 72, 78);
    c.restore();
  }
  if (u.kind === "nutcracker") {
    c.drawImage(soldier, -24, -39, 48, 66);
    c.save();
    c.rotate(Math.atan2(u.aim.dy, u.aim.dx));
    c.fillStyle = "#100921";
    c.fillRect(0, -8, 34, 16);
    c.fillStyle = paint.M;
    c.fillRect(2, -5, 26, 9);
    c.fillStyle = u.charge ? paint.Y : paint.G;
    c.fillRect(25, -6, 7, 12);
    c.restore();
  }
  if (u.charge) {
    if (u.kind === "tank") c.translate(0, -10);
    for (let i = u.kind === "tank" ? 6 : 4; i < 14; i++) {
      const t = u.kind === "mortar" ? i * 2 : i * 10;
      const dx = Math.round(t * u.aim.dx);
      const dy = Math.round(t * u.aim.dy + (u.kind === "mortar" ? 0.065 * t * (t + 1) / 2 : 0));
      c.fillStyle = "#100921";
      c.fillRect(dx - 4, dy - 4, 8, 8);
      c.fillStyle = i - 4 < 10 * u.charge ? paint.Y : paint.R;
      c.fillRect(dx - 2, dy - 2, 4, 4);
    }
  }
}

function stag(hostile: boolean) {
  const rows = [
    "....Y...Y..Y...........",
    "..Y.Y.Y.Y..GGY.........",
    "..GGG.G.GYYG...........",
    "....GGGOOG...L.........",
    "...YLLLLOG.LMS.........",
    "..YLLM##MSMS...........",
    "..YYM#RR#S.............",
    "RYLLLMMMMG..........WW.",
    "AOMMMSSMMG.WWIIWW.IIL..",
    "..SS..SPPTLLMLLMLMMS...",
    "......SGYTCBDCCBDLMS...",
    ".......SGTBDICCBDSMS...",
    "........SSMSBSSBMMS....",
    "........LM...SS.LM.....",
    ".......LM......LM......",
    "......GB......GB.......",
  ];
  return sprite(hostile ? rows.map((r) => r.replace(/P/g, "R").replace(/T/g, "A").replace(/C/g, "O")) : rows);
}
const reindeer = stag(false);
const escort = stag(true);
const present = sprite([".GY.YG.", ".OGYGO.", "PPPYPPP", "TTTYTTT", "TPTGTPT", "TPTGTPT", "TTTGTTT"]);

const sleigh = sprite([
  "..............YYYY....",
  "..........YYYOGGYOG...",
  ".........YRGRYRORYG...",
  "........YPRGPRRRAAAG.L",
  "WWIIIIIIILLLLLMMMMMLIS",
  "ICRRRRRRRRRROOOOOOOOS.",
  ".YROOORROROSAASAAAALCS",
  ".GAYYGGGGGGOOOMSSSSBCS",
  "..SSMMMMMSSSSSSSSSSS..",
  "YY...GGO......GGO.....",
  ".GYYYYYYYYYYYYYYYYYY..",
  "..OOOOOOOOOOOOOOOOO...",
]);

export function drawDenverUnits(c: CanvasRenderingContext2D, d: Denver) {
  c.save();
  c.imageSmoothingEnabled = false;
  for (const u of d.units) {
    if (!u.source || u.disabled) continue;
    c.beginPath();
    c.moveTo(renderX(u.source), renderY(u.source));
    c.lineTo(renderX(u), renderY(u));
    c.strokeStyle = paint.D;
    c.lineWidth = 6;
    c.stroke();
    c.strokeStyle = paint.C;
    c.lineWidth = 2;
    c.stroke();
  }
  for (const u of d.units) {
    const x = Math.round(renderX(u)), y = Math.round(renderY(u));
    const frame = reducedMotion.matches ? 0 : Math.floor(u.age / 9) % 2;
    if (u.kind === "reindeer" || u.kind === "guard") {
      c.fillStyle = u.reward ? paint.C : paint.O;
      for (const dx of [-14, 10]) c.fillRect(x + dx, y + 20, 6, 8 + frame * 6);
      c.drawImage(u.reward ? reindeer : escort, x - 36, y - 30, 75, 54);
      if (u.reward) c.drawImage(present, x + 2, y - 32, 27, 27);
    }
    if (u.kind === "sleigh") {
      c.fillStyle = paint.B;
      c.fillRect(x + 30, y + 1, 16 + frame * 6, 7);
      c.fillStyle = paint.I;
      c.fillRect(x + 30, y + 3, 12 + frame * 4, 3);
      if (u.charge) {
        const r = Math.round(4 + u.charge * 7);
        c.fillStyle = paint.R;
        c.fillRect(x - r, y + 6, r * 2, r * 2);
        c.fillStyle = paint.Y;
        c.fillRect(x - 3, y + r, 6, 8);
      }
      c.drawImage(sleigh, x - 36, y - 21, 72, 42);
    }
    if (u.kind === "bat") {
      if (u.charge) {
        for (let i = 0; i < 8; i++) {
          const dx = x - 30 - i * 13;
          c.fillStyle = paint.S;
          c.fillRect(dx - 4, y - 4, 8, 8);
          c.fillStyle = i < 8 * u.charge ? paint.Y : paint.R;
          c.fillRect(dx - 2, y - 2, 4, 4);
        }
      }
      c.drawImage(bats[frame], x - 27, y - 18, 54, 36);
    } else if (u.kind !== "guard" && u.kind !== "sleigh" && u.kind !== "reindeer") {
      c.save();
      c.translate(x, y);
      if (u.disabled) c.globalAlpha = 0.55;
      drawBattery(c, u);
      if (u.source && !u.disabled) {
        c.beginPath();
        c.arc(0, 0, 41, 0, Math.PI * 2);
        c.strokeStyle = paint.D;
        c.lineWidth = 6;
        c.stroke();
        c.strokeStyle = paint.C;
        c.lineWidth = 3;
        c.stroke();
      }
      c.restore();
    }
    if (u.hp < u.maxHp) {
      c.fillStyle = "#100921";
      c.fillRect(x - 22, y + 30, 44, 7);
      c.fillStyle = paint.Y;
      c.fillRect(x - 20, y + 32, Math.round(40 * u.hp / u.maxHp), 3);
    }
  }
  c.restore();
}
