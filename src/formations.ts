export type Pattern = 'swoop' | 'split' | 'dive';
export type Flight = {
  pattern: Pattern;
  age: number;
  lane: number;
  slot: number;
  count: number;
  speed: number;
};
export const WAVE_NAMES = ['SWOOP SQUADRON', 'SPLIT RAIDERS', 'DIVE WING'];

/** Fixed-tick paths; slots share a route and enter in a readable sequence. */
export function flightPosition(f: Flight, width: number, height: number, margin: number) {
  const t = Math.max(0, f.age);
  const center = height * f.lane;
  const amplitude = Math.min(100, height * 0.18);
  let x = width + 70 - t * f.speed;
  let y = center;
  if (f.pattern === 'swoop') {
    y += Math.sin(t * 0.035) * amplitude;
  } else if (f.pattern === 'split') {
    const side = f.slot % 2 === 0 ? -1 : 1;
    y += side * Math.sin(Math.min(1, t / 90) * Math.PI / 2) * amplitude;
    y += Math.sin(t * 0.045) * 12;
  } else {
    // Assemble at the right, show the formation, then commit to a dive.
    const slotY = (f.slot - (f.count - 1) / 2) * Math.min(42, height * 0.055);
    if (t < 70) {
      x = width + 70 + (width * 0.76 - width - 70) * t / 70;
      y += slotY;
    } else if (t < 100) {
      x = width * 0.76;
      y += slotY;
    } else {
      const dive = t - 100;
      x = width * 0.76 - dive * f.speed * 1.45;
      y += slotY * Math.max(0, 1 - dive / 100) + Math.sin(dive * 0.025) * amplitude;
    }
  }
  const inset = Math.min(margin, height / 2);
  return { x, y: Math.max(inset, Math.min(height - inset, y)) };
}

export function planWave(wave: number, random: () => number = Math.random) {
  const pattern: Pattern = (['swoop', 'split', 'dive'] as const)[(wave - 1) % 3];
  const count = Math.min(8, 5 + Math.floor((wave - 1) / 3));
  const lane = 0.35 + random() * 0.3;
  // Shooters join the line from wave 3, and squadrons field a second one later.
  const tanks = wave >= 6 ? 2 : wave >= 3 ? 1 : 0;
  return Array.from({ length: count }, (_, slot) => ({
    kind: slot >= count - tanks ? 'tank' as const :
      wave >= 2 && slot % 3 === 0 ? 'drone' as const : 'scout' as const,
    flight: { pattern, age: -slot * 12, lane, slot, count, speed: Math.min(8, 5.5 + wave * 0.15) },
  }));
}

/** Survival time drives pace even when the player is missing shots. */
export function combatPace(ticks: number, difficulty: number) {
  return Math.min(2.25, 1 + Math.max(0, ticks) / 3600 * 0.35 + Math.min(0.2, Math.max(0, difficulty) * 0.02));
}
export function encounterKind(stage: number) { return stage % 2 === 0 ? 'random' : 'formation'; }

// These wings enter as one group. Each fighter keeps its slot when a
// neighbour is shot down, leaving a real hole in the next firing line.
export type Wing = { shape: 'arrow' | 'ranks' | 'pincer'; slot: number };
export function wingCount(shape: Wing['shape']) {
  return shape === 'arrow' ? 7 : shape === 'ranks' ? 9 : 8;
}

// The silhouette and the volley must agree even after neighbours are killed.
export function wingGunner({ shape, slot }: Wing) {
  if (shape === 'arrow') return slot === 1 || slot === 2;
  return slot < (shape === 'ranks' ? 3 : 2);
}

export function wingPosition(wing: Wing, age: number, lane: number, w: number, h: number) {
  const { shape, slot } = wing;
  const armed = wingGunner(wing);
  const field = h - 142;
  const spacing = Math.min(94, Math.max(64, w * 0.09));
  // Level off for a half-second warning before the leading fighters shoot.
  const time = age < 54 ? age : Math.max(54, age - 30);
  const drift = Math.min(72, field * 0.12) * Math.sin((time - 54) / 34);
  let column: number, offset: number, extent: number;
  if (shape === 'arrow') {
    column = Math.ceil(slot / 2);
    extent = Math.min(148, field * 0.36);
    offset = (slot % 2 ? -1 : 1) * column * extent / 3;
  } else if (shape === 'ranks') {
    column = Math.floor(slot / 3);
    extent = Math.min(115, field * 0.27);
    offset = (slot % 3 - 1) * extent;
  } else {
    column = Math.floor(slot / 2);
    extent = Math.min(182, field * 0.38);
    const close = Math.min(1, Math.abs(time - 54) / 65);
    offset = (slot % 2 ? -1 : 1) * extent * (0.38 + 0.62 * close ** 2);
  }
  const center = Math.max(extent, Math.min(field - extent, field * lane + drift));
  return {
    x: w + 45 + column * spacing - age * (w + 110) / 198,
    y: 106 + center + offset,
    charge: armed && age >= 54 && age < 84 ? (age - 53) / 30 : 0,
    fire: armed && age === 84,
  };
}
