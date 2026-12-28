import type { Sector } from "./campaign";

// All cut times are in milliseconds from the start of the score. Its final
// accent at 39.85s decays over the pullback to the map.
export const airportCuts = { eye: 3750, beam: 6200, impact: 7520, fleet: 11_200, lake: 19_200 };
export const pullbackMs = 1150;
export const openingMs = 41_000;
export const missionCuts = { pilot: 28_400, charge: 33_200, fire: 36_400, pullback: openingMs - pullbackMs };
const starts = [0, airportCuts.fleet, airportCuts.lake, missionCuts.pilot, missionCuts.pullback];
const mission = "Beat the bosses.";
const opening = [
  { shot: 0, until: airportCuts.eye, still: 2100, caption: "Denver International Airport. Midnight." },
  { shot: 0, until: airportCuts.beam, still: 5280, caption: "Blucifer awakens." },
  { shot: 0, until: airportCuts.fleet, still: 8230, caption: "His red eyes tear open a portal between worlds." },
  { shot: 1, until: 16_200, still: 14_900, caption: "From the depths, his armies emerge with one purpose..." },
  { shot: 1, until: airportCuts.lake, still: 18_700, caption: "Destroy Colorado.", emphasis: "order" },
  { shot: 2, until: 23_600, still: 23_350, caption: "Eight more portals rip open across the Rockies." },
  { shot: 2, until: missionCuts.pilot, still: 27_950, caption: "Nine bosses hold the sky open." },
  { shot: 3, until: missionCuts.charge, still: 32_900, caption: "You’re Colorado’s last hope." },
  { shot: 3, until: missionCuts.fire, still: 36_100, caption: mission, emphasis: "mission" },
  { shot: 3, until: missionCuts.pullback, still: 38_750, caption: mission + "\nSeal the sky.", emphasis: "mission" },
];

const firstAttack = ["The Flatiron Titan rises from the peaks.", "Defeat it to close the portal."];
// Each stop pairs the threat shown in the film with the aftermath on the map.
export const stops = {
  1: {
    name: "Flatirons",
    encounter: firstAttack.join(" "),
    cleared: "The Titan has fallen. The trails below the Flatirons are safe again.",
  },
  2: {
    name: "Boulder",
    encounter: "Helioforge drains the power from Pearl Street.",
    cleared: "The lights come back on along Pearl Street.",
  },
  3: {
    name: "Denver",
    encounter: "Krampus Prime powers his portal with Denver’s Christmas lights.",
    cleared: "The Christmas lights twinkle again at Union Station.",
  },
  4: {
    name: "Ski Train",
    encounter: "The Phantom Express drags the ski train toward its portal.",
    cleared: "The ski train makes it through Moffat Tunnel.",
  },
  5: {
    name: "Winter Park",
    encounter: "The Yeti stops the lifts. Skiers dangle above the portal.",
    cleared: "The lifts start moving again. Everyone makes it down the mountain.",
  },
  6: {
    name: "Aspen",
    encounter: "The Maroon Sentinels tear the sky apart over Aspen.",
    cleared: "The Maroon Bells stand alone in the lake’s reflection.",
  },
  7: {
    name: "Arkansas River",
    encounter: "Riftmaw sends the rapids rushing backward through Royal Gorge.",
    cleared: "The Arkansas River runs downstream again.",
  },
  8: {
    name: "Sand Dunes",
    encounter: "The Sandwyrm whips a sandstorm out of its portal.",
    cleared: "The storm dies down. The dunes stretch to the horizon.",
  },
  9: {
    name: "Denver Airport",
    encounter: "Blucifer guards the original portal. Defeat him to save Colorado.",
    cleared: "Blucifer has fallen. The last portal is closed. Colorado is safe.",
  },
} as const;

// The Titan's eruption and Blucifer's sunrise close their portals within
// the level itself. Other wins get a short cutaway back to the map.
const closures = {
  2: "Pearl Street lights up.",
  3: "Christmas returns to Denver.",
  4: "The ski train breaks free.",
  5: "The lifts start moving again.",
  6: "The portal shatters.",
  7: "The river swallows the portal.",
  8: "The sands bury the portal.",
} as const;
export const closureMs = 2200;

export function encounterMs(level: Sector) {
  return level === 1 ? 6650 : 4200;
}

export type Film =
  | { kind: "opening"; level: 1 }
  | { kind: "closure"; level: keyof typeof closures }
  | { kind: "preview" | "launch"; level: Sector };

export function victoryFilm(level: Sector): Film | null {
  return level === 1 || level === 9 ? null : { kind: "closure", level };
}

// A single clock keeps the caption, action and camera together even after a
// pause or resize. Only a level launch goes straight into gameplay.
function pullback(elapsed: number) {
  return Math.max(0, Math.min(1, elapsed / pullbackMs));
}

export function filmFrame({ kind, level }: Film, elapsed: number, still = false) {
  if (kind === "closure") {
    return {
      shot: "closure" as const, sector: level, caption: closures[level],
      t: still ? 1 : Math.min(1, elapsed / closureMs), zoom: pullback(elapsed - closureMs),
    };
  }
  if (kind === "opening") {
    const cue = opening.find(part => elapsed < part.until) ?? opening[opening.length - 1];
    const { shot, caption, emphasis } = cue;
    const start = starts[shot];
    const time = still ? cue.still : Math.min(elapsed, missionCuts.pullback);
    return {
      shot, caption, emphasis, t: (time - start) / (starts[shot + 1] - start),
      zoom: pullback(elapsed - missionCuts.pullback),
    };
  }
  const duration = encounterMs(level);
  const charging = level === 1 && elapsed < 3450;
  return {
    shot: null,
    caption: level === 1 ? firstAttack[charging ? 0 : 1] : stops[level].encounter,
    t: still ? (charging ? 0.48 : 1) : Math.min(1, elapsed / duration),
    zoom: kind === "launch" ? 0 : pullback(elapsed - duration),
  };
}
