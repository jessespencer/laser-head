import { launch } from "./ski-raiders";
import { BOSS_HEALTH, YETI_Z, type Ski } from "./ski-route";

const REAR = 330,
  CYCLE = REAR + 150;

// A brief downhill opening, then a look back at the charging Yeti. The
// projectile speeds in stepRaiders let each volley pass before the next turn.
export function stepPursuit(s: Ski) {
  const tick = s.bossFrame - 60;
  if (tick < 0 || s.bossHp <= 0 || s.finish) return;
  const beat = tick % CYCLE;
  const side = Math.floor(tick / CYCLE) % 2 ? -1 : 1;
  const enraged = s.bossHp <= BOSS_HEALTH / 3;
  s.reverse = beat < REAR;
  s.attack = "run";

  if (!s.reverse) {
    // Debris races downhill from the crest. A pair of exposed lanes lets
    // the skier slip between snowballs even during the final avalanche.
    if (beat === REAR + 12) {
      launch(s, "snowball", -0.68 * side, 146);
      launch(s, "snowball", 0.15 * side, 146);
      if (enraged) launch(s, "snowball", 0.83 * side, 146);
    }
    return;
  }

  // The boss crosses predictable lanes instead of mirroring the player.
  s.bossX = side * 0.64 * Math.sin(beat / 44);
  if (beat >= 24 && beat < 78) {
    s.attack = "throw";
    if (beat === 61) launch(s, "log", s.bossX, YETI_Z, s.x);
  } else if (beat >= 130 && beat < 180) {
    s.attack = "stomp";
    if (beat === 164) launch(s, "wave", s.bossX, YETI_Z, s.x);
  } else if (beat >= 201 && beat < 261 && s.bossHp <= (2 * BOSS_HEALTH) / 3) {
    s.attack = enraged ? "rage" : "throw";
    if (beat === 231) {
      if (enraged) {
        // The avalanche collapses one side of the run. Leave the far edge clear.
        launch(s, "wave", s.bossX, YETI_Z, -0.7 * side);
        launch(s, "wave", s.bossX, YETI_Z, 0.04 * side);
      } else launch(s, "log", s.bossX, YETI_Z, s.x);
    }
  }
}
