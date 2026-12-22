import { launch } from "./ski-raiders";
import { BOSS_HEALTH, YETI_Z, type Ski } from "./ski-route";

// The Yeti stays downhill for the whole fight. Its windup signals
// the next attack before the projectile travels back up the run.
export function stepPursuit(s: Ski) {
  if (s.bossHp <= 0 || s.finish) return;
  const tick = s.bossFrame;
  const beat = tick % 360;
  const side = Math.floor(tick / 360) % 2 ? -1 : 1;
  const enraged = s.bossHp <= BOSS_HEALTH / 3;
  // Cross the slope twice, easing into each attack position.
  s.bossX = side * 0.68 * Math.sin((beat * Math.PI) / 180);
  s.attack = "run";
  if (beat >= 30 && beat < 84) {
    s.attack = "throw";
    if (beat === 70) launch(s, "log", s.bossX, YETI_Z, s.x);
  } else if (beat >= 118 && beat < 175) {
    s.attack = "stomp";
    if (beat === 155) {
      // Sweep across the center, leaving the outside of the turn open.
      for (const x of [-0.32, 0.38]) launch(s, "wave", s.bossX, YETI_Z, x * side);
    }
  } else if (beat >= 210 && beat < 269) {
    s.attack = enraged ? "rage" : "throw";
    if (beat === 245) {
      if (enraged) {
        // Two waves block adjoining lanes and leave a clear escape on one edge.
        for (const x of [-0.66, 0.04]) launch(s, "wave", s.bossX, YETI_Z, x * side);
      } else launch(s, "log", s.bossX, YETI_Z, s.x);
    }
  } else if (beat === 310) {
    for (const x of [-0.68, 0]) launch(s, "snowball", x * side, YETI_Z);
    if (enraged) launch(s, "snowball", 0.83 * side, YETI_Z);
  }
}
