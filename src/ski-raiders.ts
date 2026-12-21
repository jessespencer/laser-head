import { bound, PURSUIT, type Ski, type SkiKind, type SkiUnit } from "./ski-route";

// Distance cues give braking and tucking the same course. Each fork has a
// clear approach, followed by optional extra traffic on its shortcut.
const armor = { snowboarder: 2, snowman: 3, patrol: 4, goblin: 2, snowcat: 5, goat: 2 };
type Raider = keyof typeof armor;
const course: [at: number, kind: Raider, lane: number, expertOnly?: boolean][] = [
  [160, "snowboarder", -0.77],
  [395, "snowman", 0.58],
  [640, "snowboarder", 0.67],
  [965, "goat", -1],
  [1210, "patrol", 1, true],
  [1270, "snowman", -0.64],
  [1420, "goblin", 0.78],
  [1580, "goat", 1, true],
  [1685, "snowboarder", -0.72],
  [1860, "patrol", -1],
  [2030, "snowcat", 0.52],
  [2250, "snowman", -0.62],
  [2400, "goat", 1],
  [2595, "goblin", -0.66],
  [2740, "snowboarder", 0.71],
  [2990, "snowcat", -0.56],
  [3160, "patrol", 1, true],
  [3255, "goat", -1],
  [3390, "snowman", 0.61],
  [3530, "goblin", 0.79, true],
  [3690, "snowcat", -0.45],
  [3820, "snowboarder", 0.73],
  [3950, "patrol", -1],
  [4170, "goblin", 0.68],
  [4340, "snowboarder", -0.75],
  [4490, "snowman", -0.58],
  [4620, "goat", 1],
  [4770, "snowcat", 0.52],
  [4910, "patrol", 1],
  [5030, "snowboarder", -0.7],
];

function spawn(s: Ski) {
  // Playtest shortcuts can skip entire sections. Never replay missed waves.
  const index = course.findIndex(([at]) => at >= s.distance - 2);
  const cue = course[index];
  if (!cue) {
    s.nextSpawn = PURSUIT;
    return;
  }
  const [at, kind, lane, expertOnly] = cue;
  if (at > s.distance) {
    s.nextSpawn = at;
    return;
  }
  s.nextSpawn = course[index + 1]?.[0] ?? PURSUIT;
  if (expertOnly && !s.hard) return;
  const dir = -Math.sign(lane);
  // Patrol overtakes from outside the player's path before cutting in.
  const x = kind === "patrol" ? 1.26 * lane : lane;
  s.units.push({ kind, x, z: kind === "patrol" ? 28 : 295, age: 0, hp: armor[kind], hit: 0, dir, origin: x });
}

type Missile = Exclude<SkiKind, Raider>;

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
    hp: kind === "wall" || kind === "log" ? 3 : 1,
  });
}

// Keep Yeti volleys on the countdown to the next camera turn. On the
// downhill sections the attack and skier both contribute to closing speed.
function closingSpeed(s: Ski, kind: Missile) {
  if (s.stage === 4) return kind === "log" ? 1.65 : 1.42;
  if (kind === "dynamite") return s.speed + 0.85;
  return s.speed + (kind === "wall" ? 0.48 : 1.12);
}

function move(s: Ski, u: SkiUnit) {
  const z = u.z;
  u.age++;
  switch (u.kind) {
    case "snowboarder": {
      u.z -= s.speed * 0.82;
      // Two broad slalom turns followed by a cut back across the fall line.
      const t = (295 - u.z) / 295;
      u.x = u.origin * Math.cos(t * Math.PI * 2.62);
      u.dir = -Math.sign(u.origin * Math.sin(t * Math.PI * 2.62)) || u.dir;
      break;
    }
    case "snowman":
      u.z -= s.speed;
      if (z > 190 && u.z <= 190) launch(s, "snowball", u.x, u.z, s.x);
      break;
    case "patrol":
      if (u.age <= 72) {
        u.z += 1.15;
        u.x = u.origin * (1 - 0.48 * (u.age / 72) ** 2);
        if (u.age === 72) u.origin = s.x;
      } else {
        u.z -= s.speed * 0.9;
        u.x += (u.origin - u.x) * 0.048;
      }
      break;
    case "goblin":
      u.z -= s.speed;
      u.x = u.origin * Math.cos((295 - u.z) / 86);
      if ((z > 210 && u.z <= 210) || (z > 120 && u.z <= 120)) launch(s, "dynamite", u.x, u.z);
      break;
    case "snowcat":
      u.z -= s.speed * 0.94;
      if (z > 165 && u.z <= 165) launch(s, "wall", u.x, u.z, u.x * 0.58);
      break;
    case "goat":
      u.z -= s.speed + 0.26;
      // Charge out of the tree line, then commit to the crossing.
      u.x = u.origin * bound((u.z - 31) / 95);
      break;
    default: {
      const dz = closingSpeed(s, u.kind);
      u.z -= dz;
      u.x += (u.origin - u.x) * Math.min(1, dz / Math.max(1, z - 32));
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
    if (u.hp <= 0 || u.z < -16) s.units.splice(i, 1);
  }
}
