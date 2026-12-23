import {
  bound, BRAKE, CRUISE, TUCK, EXPERT_BOOST, SECTION, PURSUIT, SIGHT, forks, slopeAt, trailCenter, type Gate, type Ski,
} from "./ski-route";

// The trail is measured in distance, so braking buys time to choose a line.
// Gates use lane half-widths, independent of viewport size.
export function buildCourse() {
  const gates: Gate[] = [];
  const add = (kind: Gate["kind"], at: number, x: number, width: number) =>
    gates.push({ kind, at, x, width });
  const tree = (at: number, x: number) => add("tree", at, x, 0.16);
  const ramp = (at: number, x: number) => add("ramp", at, x, 0.36);
  const coins = (at: number, x: number, n = 3) => {
    for (let j = 0; j < n; j++) add("star", at + j * 31, x, 0.2);
  };
  // Lead into the first turn, then back across the slope to the ramp.
  for (const [i, x] of [0, -0.19, -0.38, -0.48, -0.31, -0.12].entries()) {
    add("star", 109 + i * 38, x, 0.2);
  }
  tree(265, 0.51);
  ramp(385, 0);
  tree(545, -0.85);
  tree(600, -0.52);
  coins(572, 0.39, 2);
  tree(790, 0.26);
  coins(774, -0.42);
  ramp(975, -0.28);
  // Both paths exist before the signs come into view. Scenic sweeps
  // through a pair of jumps. Expert weaves between trees and moguls.
  for (const [index, start] of forks.entries()) {
    add("fork", start, 0, 1);
    const bend = index ? -1 : 1;
    for (const side of [-1, 1]) {
      for (const d of [45, 100, 155, 210]) {
        add("star", start + d, trailCenter(start + d, side > 0), 0.23);
      }
    }
    for (const [i, d] of [260, 460, 660].entries()) {
      const at = start + d;
      const turn = (i % 2 ? -1 : 1) * bend;
      const scenic = trailCenter(at, false);
      const expert = trailCenter(at, true);
      tree(at, scenic + turn * 0.72);
      if (i === 1) coins(at, scenic - turn * 0.38);
      else ramp(at, scenic - turn * 0.34);
      tree(at, expert - turn * 0.35);
      tree(at + 38, trailCenter(at + 38, true) - turn * 0.76);
      coins(at, expert + turn * 0.46, 2);
      if (i < 2) add("mogul", at + 85, trailCenter(at + 85, true) + turn * 0.6, 0.22);
    }
    for (const d of [740, 785, 830]) {
      for (const side of [-1, 1]) add("star", start + d, trailCenter(start + d, side > 0), 0.2);
    }
  }
  // Optional wide lines across the open bowls.
  coins(510, -1.19, 2);
  ramp(765, 1.19);
  coins(2130, 1.23);
  ramp(2420, -1.22);
  for (let i = 0; i < 5; i++) add("mogul", 2060 + 95 * i, i % 2 ? 0.52 : -0.22, 0.25);
  tree(2370, 0.83);
  tree(2580, 0.28);
  coins(2540, -0.42, 2);
  tree(2750, -0.6);
  tree(2750, 0.65);
  ramp(2900, 0);
  for (let i = 0; i < 5; i++) {
    const at = 4100 + i * 235,
      lane = [0, -0.53, 0.5, -0.42, 0][i];
    coins(at - 63, lane, 2);
    ramp(at, lane);
    add("mogul", at + 42, lane, 0.28);
  }
  return gates.sort((a, b) => a.at - b.at);
}

export function launch(s: Ski, duration: number) {
  s.air = s.airTime = duration;
  s.landing = 0;
  s.spin = 0;
}

// The same parabolic arc plays through the victory animation if the last
// shot connects while the pilot is still rising.
export function advanceJump(s: Ski) {
  if (s.landing) s.landing--;
  if (!s.air) return;
  s.air--;
  const progress = 1 - s.air / s.airTime;
  s.lift = 4 * progress * (1 - progress);
  if (!s.air) s.landing = 14;
}

export function skiMotion(s: Ski, steer: number, throttle: number) {
  const range = throttle < 0 ? CRUISE - BRAKE : TUCK - CRUISE;
  const target = s.stumble ? 0.58 : CRUISE + throttle * range;
  if (s.stumble) s.stumble--;
  s.speed += (target - s.speed) * 0.11;
  // Edge into the snow on release or reversal. Keep the longer airborne drift.
  const turning = s.stage === 4 ? 0.03 : 0.039;
  const edging = !steer || steer * s.vx < 0;
  const response = s.air ? 0.105 : edging ? 0.4 : 0.22;
  s.vx += (steer * (s.air ? turning * 0.8 : turning) - s.vx) * response;
  s.distance += s.speed * (s.hard ? EXPERT_BOOST : 1);
  // Once the final pack is spent, let the Yeti run alongside the skier
  // while the camera finishes opening up at the player's downhill speed.
  const clearRun = s.nextSpawn === PURSUIT && !s.gates.length && !s.air &&
    !s.units.some(u => u.z >= 0);
  s.stage = s.bossFrame || clearRun ? 4 : Math.min(4, Math.floor(s.distance / SECTION));
  const { inner, outer } = slopeAt(s.distance);
  // Once the tips pass the trees, even a fast reversal can't skip across
  // the narrow end of the island. Release the inside edge at the merge.
  const next = s.x + s.vx;
  const right = (s.x || next) > 0;
  s.hard = inner > 0 && right;
  s.x = !inner ? bound(next, -outer, outer)
    : right ? bound(next, inner, outer) : bound(next, -outer, -inner);
  if (s.x !== next) s.vx = 0;
  advanceJump(s);
  // Commit to a full rotation by leaning during the first half of the jump.
  if (s.air > 0.48 * s.airTime && Math.abs(steer) > 0.35 && !s.spin) s.spin = Math.sign(steer) * s.air;
  if (s.air || !s.spin) return false;
  s.spin = 0;
  s.tricks++;
  return true;
}

export function visibleGates(s: Ski) {
  return s.passed.concat(s.gates.filter((g) => g.at - s.distance <= SIGHT));
}
