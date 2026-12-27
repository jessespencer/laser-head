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
  // Aim at release. A late carve dodges the first ball, but the follow-up
  // takes a fresh aim at the skier's new position.
  if ((beat >= 30 && beat <= 70) || (enraged && beat >= 80 && beat <= 102) ||
      (beat >= 210 && beat <= 245)) {
    if (beat === 70 || beat === 102 || beat === 245) launch(s, "snowball", s.bossX, YETI_Z, s.x);
    else s.attack = "throw";
  } else if (beat >= 128 && beat < 160) {
    s.attack = "throw";
  } else if (beat === 160) {
    // Guard the flanks at the crossing. The center stays clear until rage.
    for (const x of [-0.44, 0.44]) launch(s, "snowball", s.bossX, YETI_Z, x);
    if (enraged) launch(s, "snowball", s.bossX, YETI_Z, 0);
  } else if (beat >= 282 && beat < 310) {
    s.attack = "throw";
  } else if (beat === 310) {
    for (const x of [-0.68, 0]) launch(s, "snowball", s.bossX, YETI_Z, x * side);
    if (enraged) launch(s, "snowball", s.bossX, YETI_Z, 0.83 * side);
  }
}
