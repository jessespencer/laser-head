import { SIGHT, YETI_Z, type Ski, type SkiUnit } from "./ski-route";

export function radius(u: SkiUnit) {
  switch (u.kind) {
    case "wall":
    case "wave":
      return 0.34;
    case "snowcat":
    case "log":
      return 0.21;
    case "bolt":
      return 0.07;
    case "snowball":
    case "dynamite":
      return 0.115;
    default:
      return 0.145;
  }
}

// Both eye bolts trace one manual firing lane. No steering after release.
export function volley(s: Ski) {
  s.shots.push({ x: s.x, z: 0, lift: s.lift });
}

export function collisions(s: Ski, onKill: (unit: SkiUnit) => void, onBoss: () => void) {
  for (let i = s.shots.length - 1; i >= 0; i--) {
    const shot = s.shots[i];
    const last = shot.z;
    shot.z += 12;
    if (shot.z > SIGHT) {
      s.shots.splice(i, 1);
      continue;
    }
    let first: SkiUnit | undefined;
    for (const u of s.units) {
      if (u.hp <= 0 || u.z < 0 || u.z < last - 4 || u.z > shot.z + 4 || Math.abs(shot.x - u.x) > radius(u))
        continue;
      if (!first || first.z > u.z) first = u;
    }
    if (
      s.stage === 4 &&
      (s.bossHp > 0 || (s.air > 0 && shot.lift > 0)) &&
      last < YETI_Z &&
      shot.z >= YETI_Z &&
      (!first || first.z > YETI_Z) &&
      Math.abs(shot.x - s.bossX) < 0.24
    ) {
      onBoss();
    } else if (first) {
      first.hit = 6;
      if (!--first.hp) onKill(first);
    } else continue;
    s.shots.splice(i, 1);
  }
}

// Snow spreads across the run from the skier. A single pulse catches
// thrown obstacles as well as raiders on the visible run.
export function snowbomb(s: Ski, onKill: (unit: SkiUnit) => void) {
  s.bomb = 35;
  for (const u of s.units) {
    if (u.z < 0 || u.z > 225 || u.hp <= 0) continue;
    u.hp = 0;
    onKill(u);
  }
}
