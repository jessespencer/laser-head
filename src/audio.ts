import { fxRandom } from "./rng";

type Sound =
  | "wind"
  | "whistle"
  | "steam"
  | "rail"
  | "boost"
  | "rumble"
  | "tunnel"
  | "start"
  | "laser"
  | "overdrive"
  | "plasma"
  | "hit"
  | "kill"
  | "blast"
  | "eruption"
  | "damage"
  | "pickup"
  | "warning"
  | "victory"
  | "ready"
  | "launch"
  | "neigh"
  | "beam"
  | "drop"
  | "land"
  | "heart"
  | "incoming"
  | "bomb"
  | "defeat";

function preference(key: string) {
  try {
    return localStorage.getItem("laserhead." + key) === "true";
  } catch {
    return false;
  }
}
function save(key: string, value: boolean) {
  try {
    localStorage.setItem("laserhead." + key, String(value));
  } catch {
    /* session only */
  }
}

let muted = preference("muted");
let silent = preference("musicOff");
let paused = false;
let context: AudioContext | undefined;
let effects: GainNode, music: GainNode, noise: AudioBuffer, limiter: DynamicsCompressorNode;
let voices = 0,
  beat = 0,
  nextBeat = 0;
const last = new Map<Sound, number>();
export const soundMuted = () => muted;
export const musicMuted = () => silent;

function volume() {
  if (!context) return;
  effects.gain.setTargetAtTime(muted || paused ? 0 : 0.32, context.currentTime, 0.012);
  music.gain.setTargetAtTime(silent || paused ? 0 : 0.18, context.currentTime, 0.012);
}

export function unlockAudio() {
  try {
    if (!context) {
      const ctx = new AudioContext();
      limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -13;
      limiter.connect(ctx.destination);
      effects = ctx.createGain();
      music = ctx.createGain();
      for (const bus of [effects, music]) {
        bus.gain.value = 0;
        bus.connect(limiter);
      }
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = fxRandom() * 2 - 1;
      context = ctx;
      volume();
    }
    if (context.state === "suspended") void context.resume().catch(() => {});
  } catch {
    /* Gameplay works without audio. */
  }
}
export function toggleSound() {
  muted = !muted;
  save("muted", muted);
  volume();
}
export function toggleMusic() {
  silent = !silent;
  save("musicOff", silent);
  volume();
}
export function pauseAudio(value: boolean) {
  paused = value;
  volume();
}

// Noise and pitched voices share a short attack and exponential release.
// Each voice disconnects itself, even if the game is paused during its tail.
function voice(
  bus: GainNode,
  type: OscillatorType | "noise",
  from: number,
  to: number,
  duration: number,
  level: number,
  delay = 0,
  attack = 0.003,
) {
  const ctx = context;
  if (!ctx || voices >= 36) return;
  const start = ctx.currentTime + delay;
  const gain = ctx.createGain();
  let source: AudioScheduledSourceNode;
  let filter: BiquadFilterNode | undefined;
  let pitch: AudioParam;
  if (type === "noise") {
    const buffer = ctx.createBufferSource();
    buffer.buffer = noise;
    filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    pitch = filter.frequency;
    buffer.connect(filter).connect(gain);
    source = buffer;
  } else {
    const oscillator = ctx.createOscillator();
    oscillator.type = type;
    pitch = oscillator.frequency;
    oscillator.connect(gain);
    source = oscillator;
  }
  pitch.setValueAtTime(from, start);
  pitch.exponentialRampToValueAtTime(to, start + duration);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(level, start + attack);
  gain.gain.linearRampToValueAtTime(level * 0.65, start + duration * 0.18);
  gain.gain.exponentialRampToValueAtTime(0.0005, start + duration);
  gain.connect(bus);
  voices++;
  source.onended = () => {
    source.disconnect();
    filter?.disconnect();
    gain.disconnect();
    voices--;
  };
  source.start(start);
  source.stop(start + duration + 0.01);
}

export function playSound(sound: Sound, combo = 1) {
  if (sound === "start") {
    beat = 0;
    nextBeat = 0;
    last.clear();
  }
  if (!context || muted || paused) return;
  const now = context.currentTime;
  if (now - (last.get(sound) ?? -1) < (sound === "kill" ? 0.075 : 0.042)) return;
  last.set(sound, now);
  const tone = (type: OscillatorType | "noise", a: number, b: number, len: number, amp: number, delay = 0) =>
    voice(effects, type, a, b, len, amp, delay);
  const chime = (notes: number[], speed: number) =>
    notes.forEach((f, i) => {
      tone("square", f, f, 0.18, 0.1, i * speed);
      tone("triangle", f / 2, f / 2, 0.24, 0.32, i * speed);
    });
  switch (sound) {
    case "wind":
      voice(effects, "noise", 185, 960, 0.95, 0.86 * combo, 0, 0.16);
      voice(effects, "noise", 1460, 280, 0.92, 0.68 * combo, 0.32, 0.15);
      break;
    case "steam":
      tone("noise", 3200, 820, 0.48, 0.9);
      break;
    case "whistle":
      for (const f of [392, 494, 587]) {
        tone("triangle", f * 0.93, f, 0.83, 0.38);
        tone("sine", f * 2, f * 1.95, 0.6, 0.13, 0.09);
      }
      tone("noise", 1300, 2900, 0.88, 0.35);
      break;
    case "boost":
      tone("triangle", 80, 330 * combo, 0.58, 0.54);
      tone("noise", 360, 3800, 0.65, 0.45);
      if (combo === 3) tone("sawtooth", 110, 880, 0.7, 0.095, 0.1);
      break;
    case "tunnel":
      tone("noise", 1300, 130, 0.85, 0.7);
      for (let i = 0; i < 3; i++) {
        tone("triangle", 196, 184, 0.62, 0.32 / (i + 1), i * 0.19);
        tone("sine", 294, 276, 0.55, 0.24 / (i + 1), i * 0.19);
      }
      break;
    case "rumble":
      tone("noise", 430, 90, 0.98, 0.34 + combo * 0.75);
      tone("sine", 82, 44, 0.87, combo * 0.44);
      break;
    case "rail":
      for (const delay of [0, 0.095]) {
        tone("noise", 900, 185, 0.09, 0.29, delay);
        tone("triangle", 174, 50, 0.08, 0.18, delay);
      }
      break;
    case "laser":
    case "overdrive":
    case "plasma": {
      const pitch = { laser: 880, overdrive: 660, plasma: 1320 }[sound];
      tone(sound === "plasma" ? "sine" : "square", pitch, pitch / 5, 0.092, 0.095);
      tone("triangle", pitch / 3, 54, 0.12, 0.36);
      if (sound !== "laser") tone("sawtooth", pitch / 2, 88, 0.08, 0.1, 0.014);
      break;
    }
    case "hit":
      tone("noise", 4200, 580, 0.065, 0.46);
      tone("square", 240, 80, 0.055, 0.16);
      break;
    case "kill": {
      const note = 440 * 2 ** ([0, 0, 3, 5, 7, 10, 12, 15, 19][combo] / 12);
      tone("noise", 2100, 100, 0.26, 0.82);
      tone("triangle", 155, 32, 0.25, 0.65);
      tone("square", note, note, 0.115, 0.115, 0.025);
      break;
    }
    case "neigh":
      tone("noise", 580, 2100, 0.43, 0.37);
      tone("sawtooth", 240, 1140, 0.54, 0.15);
      for (let i = 0; i < 8; i++) {
        const pitch = 1070 - 90 * i;
        tone("triangle", pitch, pitch * 0.68, 0.22, 0.34, 0.22 + 0.09 * i);
        tone("sawtooth", pitch / 2, pitch / 3, 0.19, 0.1, 0.22 + 0.09 * i);
      }
      break;
    case "beam":
      tone("sawtooth", 460, 48, 0.39, 0.24);
      tone("noise", 5400, 410, 0.42, 0.65);
      tone("sine", 188, 40, 0.36, 0.56);
      break;
    case "drop":
      tone("noise", 1100, 180, 0.14, 0.43);
      tone("triangle", 1050, 115, 0.4, 0.33);
      break;
    case "launch":
      tone("triangle", 130, 1580, 0.33, 0.6);
      tone("square", 240, 980, 0.22, 0.1);
      tone("noise", 700, 2800, 0.28, 0.36);
      break;
    case "land":
      tone("triangle", 136, 42, 0.16, 0.62);
      tone("noise", 2600, 460, 0.23, 0.42);
      break;
    case "heart":
      chime([523, 659, 784, 1046], 0.065);
      break;
    case "incoming":
      tone("sine", 1650, 460, 0.39, 0.19);
      tone("triangle", 840, 235, 0.38, 0.23);
      break;
    case "bomb":
      tone("noise", 4000, 85, 0.86, 1.15);
      tone("sine", 185, 31, 0.95, 0.95);
      tone("triangle", 480, 42, 0.47, 0.6);
      tone("noise", 960, 120, 0.74, 0.82, 0.12);
      break;
    case "eruption":
      tone("noise", 3200, 120, 0.85, 1.1);
      tone("triangle", 125, 32, 1.6, 0.85);
      tone("noise", 610, 55, 0.96, 1.2, 0.16);
      tone("sine", 76, 27, 1.85, 0.72, 0.2);
      tone("noise", 390, 65, 0.98, 0.86, 0.68);
      tone("noise", 740, 75, 0.96, 0.68, 1.52);
      tone("sine", 86, 28, 1.72, 0.65, 1.55);
      break;
    case "blast":
      tone("noise", 1300, 55, 0.79, 1.3);
      tone("sine", 155, 27, 0.65, 0.95);
      break;
    case "damage":
      tone("sawtooth", 270, 32, 0.42, 0.42);
      tone("noise", 810, 130, 0.5, 0.9);
      break;
    case "start":
      chime([220, 330, 440, 660], 0.055);
      break;
    case "ready":
      chime([880, 1320, 1760], 0.065);
      break;
    case "pickup":
      chime([440, 554, 659, 880], 0.055);
      break;
    case "warning":
      chime([196, 147, 196, 147], 0.175);
      break;
    case "victory":
      chime([330, 440, 554, 660, 880, 1108, 1320], 0.095);
      break;
    case "defeat":
      chime([330, 294, 220, 165, 110], 0.15);
      break;
  }
}

// An eight-bar call and answer over an alternating octave bass. Two slightly
// detuned partials and a short noise burst give each sleigh bell its jingle.
const carol = [
  [4, 7, 12, 11, 7], [9, 7, 4, 2, 0], [5, 9, 12, 9, 5], [7, 11, 14, 12, 11],
  [12, 7, 4, 7, 12], [16, 14, 12, 9, 7], [5, 4, 2, 7, 11], [12, 7, 4, 2, 0],
];
function winterBeat(step: number, delay: number, boss: boolean, finale: boolean) {
  const bar = Math.floor(beat / 16) % 8;
  const pitch = (n: number) => 65.41 * 2 ** (n / 12);
  const root = (boss ? [-3, -3, -4, -5] : [0, -3, 5, 7, 0, -3, 5, 0])[bar % (boss ? 4 : 8)];
  if (step % 4 === 0 || (boss && step % 2 === 0)) {
    const bass = pitch(root + (step % 8 ? 12 : 0));
    voice(music, "triangle", bass, bass, 0.31, 0.7, delay);
    voice(music, "square", bass, bass, 0.15, 0.08, delay);
    if (boss || step % 8 === 0) voice(music, "sine", 140, 38, 0.19, 0.65, delay);
  }
  if (step % 4 === 2) {
    voice(music, "noise", 8500, 5800, 0.105, 0.31, delay);
    for (const f of [2460, 3320]) voice(music, "sine", f, f * 0.99, 0.13, 0.05, delay);
  }
  const note = [0, 3, 6, 10, 12].indexOf(step);
  if (note < 0) return;
  const f = pitch(boss ? root + [0, 7, 12, 15, 7][note] : carol[bar][note]) * (boss ? 2 : 4);
  voice(music, "square", f, f, 0.22, 0.105, delay);
  voice(music, "triangle", f * 2, f * 2, 0.41, 0.19, delay);
  if (finale) voice(music, "sine", f * 3, f * 3, 0.45, 0.2, delay);
}

// Offbeat bells over a galloping bass. The same rhythm turns into a
// lower, faster chase theme when the Yeti comes over the ridge.
function downhillBeat(step: number, delay: number, chase: boolean) {
  const bar = Math.floor(beat / 16) % 4;
  const root = (chase ? [55, 55, 43.65, 41.2] : [65.41, 49, 55, 43.65])[bar];
  const third = chase || bar === 2 ? 3 : 4;
  if (step % 2 === 0) {
    const bass = root * (step % 8 === 6 ? 2 : 1);
    voice(music, "triangle", bass, bass, 0.18, 0.64, delay);
  }
  if (step % 4 === 0) voice(music, "sine", 142, 37, 0.16, 0.68, delay);
  if (step % 8 === 4) voice(music, "noise", 2200, 480, 0.14, 0.38, delay);
  if (step % 4 === 2 || (chase && step % 2)) voice(music, "noise", 7400, 3900, 0.06, 0.19, delay);
  const melody = [0, -1, 7, 12, -1, -1, third, -1, 7, 12, -1, 12 + third, -1, -1, 7, -1];
  if (melody[step] < 0) return;
  const note = root * (chase ? 2 : 4) * 2 ** (melody[step] / 12);
  voice(music, "square", note, note, 0.13, 0.095, delay);
  voice(music, "sine", note * 2, note * 2, 0.28, 0.14, delay + 0.05);
}

const flatironsRoots = [55, 43.65, 65.41, 49];
let stopTitle: (() => void) | undefined;

// A quiet variation on the Flatirons progression. Leave the drums out and
// let the last bar breathe before looping back to A minor.
export function titleMusic(active: boolean) {
  if (!active || silent) {
    stopTitle?.();
    stopTitle = undefined;
    return;
  }
  // Retry on a gesture if the browser blocked playback on first load.
  unlockAudio();
  if (!context || stopTitle) return;
  const ctx = context;
  // Gameplay can still be paused here. Keep its clock and volume untouched.
  const bus = ctx.createGain();
  bus.gain.value = 0.055;
  bus.connect(limiter);
  const melody = [
    [12, 15, 10],
    [12, 16, 19],
    [12, 7, 4],
    [12, 7],
  ];
  let tick = 0, next = 0, timer = 0;
  function schedule() {
    window.clearTimeout(timer);
    if (ctx.state !== "running") return;
    const now = ctx.currentTime;
    next = Math.max(next, now);
    if (next <= now + 0.15) {
      const bar = Math.floor(tick / 3) % 4;
      const step = tick % 3;
      const bass = flatironsRoots[bar] * 2;
      const delay = next - now;
      if (step === 0) voice(bus, "sine", bass, bass, 2.4, 0.34, delay, 0.09);
      const interval = melody[bar][step];
      if (interval !== undefined) {
        const note = bass * 2 * 2 ** (interval / 12);
        voice(bus, "triangle", note, note, 1.1, 0.24, delay, 0.035);
      }
      tick++;
      // Three gently syncopated entries per bar at 84 BPM.
      next += [3, 2, 3][step] * (30 / 84);
    }
    timer = window.setTimeout(schedule, (next - now - 0.12) * 1000);
  }
  ctx.addEventListener("statechange", schedule);
  schedule();
  stopTitle = () => {
    ctx.removeEventListener("statechange", schedule);
    window.clearTimeout(timer);
    bus.gain.setTargetAtTime(0, ctx.currentTime, 0.018);
    window.setTimeout(() => bus.disconnect(), 120);
  };
}

// The opening uses the unlocked context even after a run has paused the
// gameplay buses. Read the film position *after* loading or resuming so the
// orchestral accents stay attached to the action on a slow connection.
export function openingMusic(positionMs: () => number) {
  let decoded: Promise<AudioBuffer | null> | undefined;
  let stop: (() => void) | undefined;
  let revision = 0;

  return async (playing: boolean) => {
    const request = ++revision;
    stop?.();
    stop = undefined;
    if (!playing || silent || !context) return;

    const ctx = context;
    decoded ??= fetch(`${import.meta.env.BASE_URL}blucifer-opening.mp3`)
      .then(response => response.arrayBuffer())
      .then(data => ctx.decodeAudioData(data))
      .catch(() => {
        // A temporary network failure shouldn't silence every later resume.
        decoded = undefined;
        return null;
      });
    const buffer = await decoded;
    const offset = positionMs() / 1000;
    if (!buffer || request !== revision || offset >= buffer.duration) return;

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const bus = ctx.createGain();
    source.connect(bus).connect(limiter);
    const now = ctx.currentTime;
    bus.gain.setValueAtTime(0, now);
    bus.gain.setTargetAtTime(0.45, now, 0.008);
    source.onended = () => bus.disconnect();
    source.start(now, offset);
    stop = () => {
      const time = ctx.currentTime;
      bus.gain.setTargetAtTime(0, time, 0.012);
      source.stop(time + 0.08);
    };
  };
}

// Schedule sixteenths against the audio clock, never against display FPS.
// Skip missed beats after suspending the tab instead of playing a backlog.
export function scoreMusic(sector: number, boss: boolean, combo: number, finale = false, trainSpeed = 0) {
  if (!context || silent || paused || context.state !== "running") return;
  const now = context.currentTime;
  nextBeat = Math.max(now, nextBeat);
  while (nextBeat < now + 0.09) {
    const delay = nextBeat - now,
      step = beat % 16;
    if (sector === 5) {
      downhillBeat(step, delay, boss);
      beat++;
      nextBeat += 15 / (boss ? 168 : 146);
      continue;
    }
    if (sector === 4 && !boss) {
      const root = [73.42, 98, 87.31, 65.41][Math.floor(beat / 16) % 4];
      if (!(step % 2)) voice(music, "triangle", root, root, 0.17, 0.7, delay);
      if (step % 4 === 2) voice(music, "noise", 3000, 620, 0.09, 0.15, delay);
      const note = root * 4 * 2 ** ([0, 7, 12, 15, 10, 7, 5, 3][step >> 1] / 12);
      if ([0, 3, 6, 9, 10, 14].includes(step)) voice(music, "square", note, note, 0.17, 0.1, delay);
      if (trainSpeed > 7 && step % 2) voice(music, "noise", 7200, 3600, 0.07, 0.19, delay);
      nextBeat += 15 / (136 + Math.max(0, trainSpeed - 4) * 8);
      beat++;
      continue;
    }
    if (sector === 3) {
      winterBeat(step, delay, boss && !finale, finale);
      beat++;
      nextBeat += 15 / (finale ? 128 : boss ? 166 : 144);
      continue;
    }
    const bar = Math.floor(beat / 16) % 4;
    const root = (
      boss ? [55, 55, 58.27, 49] : sector === 1 ? flatironsRoots : [73.42, 55, 65.41, 49]
    )[bar];
    const bass = root * (step === 6 || step === 14 ? 2 : 1);
    if (step % 2 === 0 || step === 11) voice(music, "triangle", bass, bass, 0.25, 0.64, delay);
    if (step % 8 === 0 || step === 10 || (boss && step % 4 === 0))
      voice(music, "sine", 145, 36, 0.2, 0.86, delay);
    if (step % 8 === 4) voice(music, "noise", 2200, 420, 0.17, 0.64, delay);
    if (step % 4 === 2 || (boss && step % 2 === 1)) voice(music, "noise", 7800, 5100, 0.07, 0.28, delay);
    if ([0, 3, 6, 10, 12].includes(step) || ((combo >= 3 || boss) && step % 2 === 1)) {
      const interval = [0, 7, 12, 15, 12, 7, 10, 7][(beat + bar) % 8];
      const note = root * 4 * 2 ** (interval / 12);
      voice(music, "square", note, note, 0.17, 0.105, delay);
      voice(music, "triangle", note * 2, note * 2, 0.25, 0.1, delay + 0.125);
    }
    beat++;
    nextBeat += 15 / (boss ? 158 : sector === 2 ? 140 : 128);
  }
}
