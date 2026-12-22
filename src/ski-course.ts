import { bound, BRAKE, CRUISE, TUCK, EXPERT_BOOST, SECTION, SIGHT, type Gate, type Ski } from "./ski-route";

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
  for (const fork of [1150, 3120]) add("fork", fork, 0, 1);
  tree(1380, 0.84);
  tree(1440, 0.45);
  tree(1650, -0.2);
  coins(1640, 0.5);
  ramp(1840, 0.38);
  for (let i = 0; i < 5; i++) add("mogul", 2060 + 95 * i, i % 2 ? 0.52 : -0.22, 0.25);
  tree(2370, 0.83);
  tree(2580, 0.28);
  coins(2540, -0.42, 2);
  tree(2750, -0.6);
  tree(2750, 0.65);
  ramp(2900, 0);
  for (let i = 0; i < 5; i++) {
    const lane = i % 2 ? 0.39 : -0.39;
    const at = 3360 + i * 135;
    tree(at, -lane);
    tree(at, -lane * 2.3);
    if (i % 2) add("mogul", at, lane, 0.21);
    else coins(at, lane, 2);
  }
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
  const turning = s.air ? 0.024 : 0.03;
  const edging = !steer || steer * s.vx < 0;
  const response = s.air ? 0.105 : edging ? 0.36 : 0.22;
  s.vx += (steer * turning - s.vx) * response;
  s.x = bound(s.x + s.vx);
  if (Math.abs(s.x) === 1) s.vx = 0;
  s.distance += s.speed * (s.hard ? EXPERT_BOOST : 1);
  s.stage = Math.min(4, Math.floor(s.distance / SECTION));
  if (s.distance >= s.forkEnd) s.hard = false;
  advanceJump(s);
  // Commit to a full rotation by leaning during the first half of the jump.
  if (s.air > 0.48 * s.airTime && Math.abs(steer) > 0.35 && !s.spin) s.spin = Math.sign(steer) * s.air;
  if (s.air || !s.spin) return false;
  s.spin = 0;
  s.tricks++;
  return true;
}

export function chooseLine(s: Ski, at: number) {
  s.forkEnd = at + 860;
  s.hard = s.x > 0;
  if (!s.hard) return;
  // The chute is faster, with a bonus line between extra trees.
  for (const [i, x] of [0.61, -0.56, 0.48].entries()) {
    const d = at + 120 + 250 * i;
    s.gates.push({ kind: "tree", at: d, x: -x, width: 0.17 }, { kind: "star", at: d, x, width: 0.23 });
  }
  s.gates.sort((a, b) => a.at - b.at);
}

export function visibleGates(s: Ski) {
  return s.passed.concat(s.gates.filter((g) => g.at - s.distance <= SIGHT));
}
