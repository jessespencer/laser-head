import { rememberPosition } from "./motion";

export interface Launch {
  kind: "red" | "split" | "homing" | "ice" | "mortar" | "present";
  x: number;
  y: number;
  dx: number;
  dy: number;
}

export interface Ornament extends Launch {
  age: number;
  small: boolean;
}

export function launchOrnament(flight: Ornament[], launch: Launch, small = false) {
  if (flight.length < 48) flight.push({ ...launch, age: 0, small });
}

export const ICE_STOP = 22;
export const ICE_RELEASE = 68;
export const UNWRAP = 32;

export function advanceOrnaments(
  flight: Ornament[],
  player: { x: number; y: number },
  w: number,
  h: number,
) {
  for (let i = flight.length - 1; i >= 0; i--) {
    const b = flight[i];
    rememberPosition(b);
    b.age++;
    if (b.kind === "mortar") b.dy += 0.065;
    if (b.kind === "ice") {
      if (b.age >= ICE_STOP && b.age < ICE_RELEASE) continue;
      if (b.age === ICE_RELEASE) {
        b.dx *= 2.15;
        b.dy *= 2.15;
      }
    }
    if (b.kind === "present" && b.age === UNWRAP) b.kind = "homing";
    // A limited turn rate and a final straight run make a last-second dodge possible.
    if (b.kind === "homing" && b.age < 155 && b.x > player.x + 105) {
      const speed = Math.max(3, Math.hypot(b.dx, b.dy));
      const aim = Math.atan2(player.y - b.y, player.x - b.x);
      const angle = Math.atan2(b.dy, b.dx);
      const delta = Math.atan2(Math.sin(aim - angle), Math.cos(aim - angle));
      const turn = angle + Math.max(-0.029, Math.min(0.029, delta));
      b.dx = Math.cos(turn) * speed;
      b.dy = Math.sin(turn) * speed;
    }
    b.x += b.dx;
    b.y += b.dy;
    if (b.age > 520 || b.x < -30 || b.x > w + 120 || b.y > h + 40 || (b.y < -45 && b.kind !== "mortar")) {
      flight.splice(i, 1);
    } else if (b.kind === "split" && (b.age >= 70 || b.x <= w * 0.55)) {
      flight.splice(i, 1);
      for (const tilt of [-0.38, 0, 0.38]) {
        const dx = b.dx * Math.cos(tilt) - b.dy * Math.sin(tilt);
        const dy = b.dy * Math.cos(tilt) + b.dx * Math.sin(tilt);
        launchOrnament(flight, { kind: "red", x: b.x, y: b.y, dx, dy }, true);
      }
    }
  }
}

export interface CounterBlast {
  x: number;
  y: number;
  radius: number;
}

// A shot, friendly smart bomb or ruptured fuel cell can start a chain. Remove
// each intercepted shell before expanding the frontier so cycles score once.
export function intercept(flight: Ornament[], reaches: (b: Ornament) => boolean): CounterBlast[] {
  const blasts: CounterBlast[] = [];
  for (let i = -1; i < blasts.length; i++) {
    const blast = blasts[i];
    for (let j = flight.length - 1; j >= 0; j--) {
      const b = flight[j];
      const hit = blast ? Math.hypot(blast.x - b.x, blast.y - b.y) <= blast.radius : reaches(b);
      if (!hit) continue;
      flight.splice(j, 1);
      blasts.push({ x: b.x, y: b.y, radius: b.small ? 138 : 210 });
    }
  }
  return blasts;
}
