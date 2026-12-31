import { rememberPosition } from "./motion";
import { type EyeOffsets, type Player, CANVAS_W, CANVAS_H, PLAYER_SPEED, PLAYER_SIZE } from "./types";

export function createPlayer(image: HTMLImageElement, eyeOffsets?: EyeOffsets): Player {
  return {
    x: 120,
    y: CANVAS_H / 2,
    image,
    eyeOffsets,
    width: PLAYER_SIZE,
    height: PLAYER_SIZE,
    glowIntensity: 0,
    firing: false,
  };
}

export function updatePlayer(
  player: Player,
  keys: Set<string>,
  firing: boolean,
  target?: { x: number; y: number },
) {
  rememberPosition(player);
  // Movement
  const dx = Number(keys.has("arrowright") || keys.has("d")) - Number(keys.has("arrowleft") || keys.has("a"));
  const dy = Number(keys.has("arrowdown") || keys.has("s")) - Number(keys.has("arrowup") || keys.has("w"));
  if (target) {
    const x = target.x - player.x,
      y = target.y - player.y;
    const scale = Math.min(1, PLAYER_SPEED / (Math.hypot(x, y) || 1));
    player.x += x * scale;
    player.y += y * scale;
  } else {
    const scale = dx && dy ? Math.SQRT1_2 : 1;
    player.x += dx * PLAYER_SPEED * scale;
    player.y += dy * PLAYER_SPEED * scale;
  }

  // Clamp to bounds
  const hw = player.width / 2;
  const hh = player.height / 2;
  player.x = Math.max(hw, Math.min(CANVAS_W - hw, player.x));
  player.y = Math.max(hh, Math.min(CANVAS_H - hh, player.y));

  // Glow intensity
  player.firing = firing;
  if (firing) {
    player.glowIntensity = Math.min(1, player.glowIntensity + 1 / 6);
  } else {
    player.glowIntensity = Math.max(0, player.glowIntensity - 1 / 12);
  }
}

// The built-in portrait faces right.
const defaultEyes: EyeOffsets = [{ x: 0.06, y: 0 }, { x: 0.23, y: 0 }];

export function getEyePositions(player: Pick<Player, "x" | "y" | "width" | "height" | "eyeOffsets">, x = player.x, y = player.y) {
  return (player.eyeOffsets ?? defaultEyes).map((eye) => ({
    x: x + player.width * eye.x,
    y: y + player.height * eye.y,
  }));
}
