import { bound, EXPERT_BOOST, PURSUIT, SECTION, SIGHT, TUCK, slopeAt, trailCenter, type Ski, type SkiKind, type SkiUnit } from "./ski-route";

// Distance cues give braking and tucking the same course. Each fork has a
// clear approach, followed by optional extra traffic on its shortcut.
const armor = { snowboarder: 2, snowman: 3, patrol: 4, goblin: 2, snowcat: 5, goat: 2, skier: 3, turret: 3 };
type Raider = keyof typeof armor;
type Entry = [kind: Raider, lane: number, expertOnly?: boolean];
const course: [at: number, ...pack: Entry[]][] = [
  // Give each encounter its own stretch of slope. The first gun fires once.
  [9, ["snowman", -0.6]],
  [245, ["skier", -0.56]],
  [395, ["snowman", 0.58]],
  [610, ["goat", 1]],
  [810, ["turret", 0.8]],
  [1020, ["snowboarder", -0.76]],
  [1190, ["turret", -0.74], ["patrol", 1, true]],
  // Blue cruiser. Two-shot guns alternate sides from here on.
  [1350, ["goblin", 0.84]],
  [1500, ["turret", -0.72]],
  [1700, ["snowman", 0.65]],
  [1860, ["patrol", -1]],
  [2080, ["turret", 0.8]],
  [2290, ["skier", 0.56]],
  [2500, ["turret", -0.76]],
  // Black diamond. Stagger the moving wall and crossfire around the fork.
  [2700, ["snowcat", -0.66]],
  [2900, ["goat", -1]],
  [3125, ["turret", 0.66]],
  [3290, ["skier", -0.56]],
  [3500, ["turret", -0.7], ["goat", 1, true]],
  [3700, ["goblin", 0.8]],
  [3880, ["snowman", -0.66]],
  // Terrain park. Skipping a ramp puts the skier in the next gun's sights.
  [4050, ["snowboarder", 0.8]],
  [4250, ["turret", 0.72]],
  [4420, ["skier", 0.56]],
  [4610, ["turret", -0.7]],
  [4790, ["snowcat", 0.7]],
  [4950, ["turret", 0.68]],
  [5130, ["snowman", -0.58]],
];

// Stagger paired entries in depth. Goats launch from the trees and patrol
// overtakes from beside the skier before cutting back into the run.
const entryZ = {
  snowboarder: 245, snowman: 218, patrol: 28, goblin: 238, snowcat: 232, goat: 158, skier: -52, turret: 218,
};

function spawn(s: Ski) {
  // A full tuck can carry us past a cue in one tick. Keep that cue while
  // skipping older waves when starting from a playtest checkpoint.
  const index = course.findIndex(([at]) => at >= s.distance - TUCK * EXPERT_BOOST);
  const cue = course[index];
  if (!cue || cue[0] > s.distance) {
    s.nextSpawn = cue?.[0] ?? PURSUIT;
    return;
  }
  s.nextSpawn = course[index + 1]?.[0] ?? PURSUIT;
  const [, ...pack] = cue;
  for (const [kind, lane, expertOnly] of pack) {
    if (expertOnly && !s.hard) continue;
    // Pass on the open side if the pilot is already near the preferred edge.
    const flank = Math.abs(s.x - trailCenter(s.distance, s.hard) + lane) <= 0.92 ? lane : -lane;
    const z = entryZ[kind];
    const origin = kind === "skier" ? s.x + flank : kind === "patrol" ? 1.26 * lane : lane;
    const x = kind === "skier" ? origin : trailCenter(s.distance + z, s.hard) + origin;
    const repeat = kind === "turret" && cue[0] >= SECTION;
    s.units.push({ kind, x, z, age: 0, hp: armor[kind], hit: 0, dir: -Math.sign(origin), origin, repeat });
  }
}

type Missile = Exclude<SkiKind, Raider>;

// The second shot has its own warning and aim. Even on the fastest Expert
// line the gun remains downhill through both shots (218 / 2.944 > 74 ticks).
const lockTick = 6, fireTick = 34;
function gunTick(u: SkiUnit) {
  return u.repeat && u.age > fireTick ? u.age - 32 : u.age;
}
export function turretCharging(u: SkiUnit) {
  return u.kind === "turret" && gunTick(u) >= lockTick && gunTick(u) < fireTick;
}

// The destination lane is fixed at release. Launches can be dodged by
// carving away from that lane, even if the skier changes speed afterwards.
export function launch(s: Ski, kind: Missile, x: number, z: number, target = x) {
  s.units.push({
    kind,
    x,
    z,
    origin: target,
    age: 0,
    hit: 0,
    dir: target < x ? -1 : 1,
    hp: kind === "wall" ? 3 : 1,
  });
}

// The boss paces the skier. Elsewhere the slope scrolls beneath the
// missile, including the extra speed of the expert shortcut.
function closingSpeed(s: Ski, kind: Missile, scroll: number) {
  if (s.stage === 4) return 3.2;
  if (kind === "dynamite") return scroll + 0.85;
  // Never step over the entire four-unit player collision window in a tick.
  return Math.min(4, scroll + (kind === "wall" ? 0.48 : kind === "bolt" ? 1.85 : 1.12));
}

function overtake(s: Ski, u: SkiUnit) {
  // Relative speed keeps each pass readable even when the player brakes.
  if (u.age <= 36) {
    const t = u.age / 36;
    u.z = -5 + (entryZ.skier + 5) * (1 - t) ** 2;
  } else if (u.age <= 68) {
    u.z = -5 + ((u.age - 36) * 10) / 32;
    if (u.age === 68) u.target = s.x;
  } else {
    u.z += Math.min(2.4, 0.3 + (u.age - 68) * 0.12);
    // Cut across only after pulling ahead. A late carve dodges the mine.
    const t = bound((u.age - 75) / 42, 0, 1);
    const dx = (u.target ?? u.origin) - u.origin;
    u.dir = Math.sign(dx) || u.dir;
    u.x = u.origin + dx * t * t * (3 - 2 * t);
  }
  // A rival can travel far enough downhill during a pass to round a bend.
  const { inner, outer } = slopeAt(s.distance + u.z);
  if (inner) {
    const side = s.hard ? 1 : -1;
    u.x = side * bound(side * u.x, inner + 0.13, outer - 0.13);
  }
  if (u.age === 120) launch(s, "dynamite", u.x, u.z);
}

function move(s: Ski, u: SkiUnit) {
  const z = u.z;
  const scroll = s.speed * (s.hard ? EXPERT_BOOST : 1);
  u.age++;
  switch (u.kind) {
    case "skier":
      overtake(s, u);
      break;
    case "turret":
      u.z -= scroll;
      if (gunTick(u) === lockTick) u.target = s.x;
      if (gunTick(u) === fireTick) launch(s, "bolt", u.x, u.z, u.target);
      break;
    case "snowboarder": {
      u.z -= scroll * 0.82;
      // Sweep across, hold the outside edge, then cut back through the center.
      const t = 1 - u.z / entryZ.snowboarder;
      u.x = trailCenter(s.distance + u.z, s.hard) + u.origin * Math.cos(t * Math.PI * 1.65);
      u.dir = -Math.sign(u.origin * Math.sin(t * Math.PI * 1.65)) || u.dir;
      break;
    }
    case "snowman":
      u.z -= scroll;
      if (z > 165 && u.z <= 165) launch(s, "snowball", u.x, u.z, s.x);
      break;
    case "patrol":
      if (u.age <= 72) {
        u.z += 1.15;
        u.x = trailCenter(s.distance + u.z, s.hard) + u.origin * (1 - 0.48 * (u.age / 72) ** 2);
        if (u.age === 72) u.origin = s.x;
      } else {
        u.z -= scroll * 0.9;
        u.x += (u.origin - u.x) * 0.048;
      }
      break;
    case "goblin":
      u.z -= scroll;
      u.x = trailCenter(s.distance + u.z, s.hard) + u.origin * Math.cos((entryZ.goblin - u.z) / 62);
      if ((z > 197 && u.z <= 197) || (z > 96 && u.z <= 96)) launch(s, "dynamite", u.x, u.z);
      break;
    case "snowcat":
      u.z -= scroll * 0.94;
      if (z > 165 && u.z <= 165) launch(s, "wall", u.x, u.z, u.x * 0.58);
      break;
    case "goat":
      u.z -= scroll + 0.26;
      // Charge out of the tree line, then commit to the crossing.
      u.x = trailCenter(s.distance + u.z, s.hard) + u.origin * bound((u.z - 31) / 95);
      break;
    default: {
      const dz = closingSpeed(s, u.kind, scroll);
      u.z -= dz;
      const aimZ = u.kind === "bolt" ? 4 : 32;
      u.x += (u.origin - u.x) * Math.min(1, dz / Math.max(1, z - aimZ));
    }
  }
}

export function stepRaiders(s: Ski) {
  if (s.stage < 4 && s.distance >= s.nextSpawn) spawn(s);
  // Skip newly launched shots until next tick, and retire spent actors in
  // place so no per-frame allocation is needed on the downhill run.
  const n = s.units.length;
  for (let i = 0; i < n; i++) {
    const u = s.units[i];
    if (u.hp > 0) move(s, u);
  }
  for (let i = s.units.length - 1; i >= 0; i--) {
    const u = s.units[i];
    if (u.hp <= 0 || (u.kind === "skier" ? u.z > SIGHT : u.z < -16)) s.units.splice(i, 1);
  }
}
