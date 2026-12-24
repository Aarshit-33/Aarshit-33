// Small sound effects, generated with the Web Audio API. There are no audio files to download.
let ctx = null, out = null, noise = null, on = true;
try { on = localStorage.getItem('sound') !== 'off'; } catch { /* private mode */ }

// Browsers only allow audio after a click, tap or key press, so the context is created there.
export const unlock = () => {
  if (!on) return;
  if (!ctx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    ctx = new Ctx();
    out = ctx.createGain();
    out.gain.value = 0.5;
    const limiter = ctx.createDynamicsCompressor();
    out.connect(limiter).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
};

export const isOn = () => on;
export const setOn = (value) => {
  on = value;
  try { localStorage.setItem('sound', on ? 'on' : 'off'); } catch { /* private mode */ }
  if (on) unlock();
};

const shape = (g, t, peak, attack, length) => {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + length);
};
const tone = (from, to, length, { at = 0, type = 'sine', gain = 0.25, attack = 0.004 } = {}) => {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + length);
  shape(g, t, gain, attack, length);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + attack + length + 0.05);
};
const hiss = (from, to, length, { at = 0, q = 1, gain = 0.25, attack = 0.004, type = 'bandpass' } = {}) => {
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise;
  s.loop = true;
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + length);
  shape(g, t, gain, attack, length);
  s.connect(f).connect(g).connect(out);
  s.start(t, Math.random() * 0.8);
  s.stop(t + attack + length + 0.05);
};
const around = (v, by = 0.12) => v * (1 + (Math.random() * 2 - 1) * by);
const key = (at = 0, gain = 0.2) => {
  hiss(around(3200), 1800, 0.03, { at, q: 1.2, gain });
  tone(around(210), 120, 0.04, { at, gain: gain * 0.6, type: 'triangle' });
};
const thud = (at = 0, gain = 0.4) => {
  tone(around(150), 60, 0.12, { at, gain });
  hiss(700, 200, 0.06, { at, gain: gain * 0.5 });
};

const SOUNDS = {
  key: () => key(),
  keyboard: () => { for (let i = 0; i < 9; i++) key(i * 0.045 + Math.random() * 0.02, 0.15); },
  lamp: () => { hiss(4200, 2200, 0.018, { gain: 0.4, q: 2 }); tone(900, 420, 0.03, { gain: 0.15, type: 'square' }); hiss(2600, 1500, 0.02, { at: 0.07, gain: 0.22, q: 2 }); },
  monitor: () => { tone(900, 70, 0.22, { gain: 0.16, type: 'sawtooth' }); tone(330, 660, 0.14, { at: 0.62, gain: 0.16 }); tone(660, 990, 0.2, { at: 0.76, gain: 0.14 }); },
  laptop: () => { thud(0.42, 0.45); hiss(500, 1400, 0.3, { at: 0.75, gain: 0.07 }); tone(520, 780, 0.18, { at: 1.35, gain: 0.13 }); },
  mouse: () => { key(0, 0.22); key(0.09, 0.16); hiss(900, 1700, 0.5, { at: 0.14, gain: 0.05, attack: 0.15 }); },
  mug: () => { tone(1900, 1850, 0.35, { gain: 0.14 }); tone(3120, 3050, 0.25, { gain: 0.08 }); tone(1750, 1700, 0.25, { at: 0.17, gain: 0.07 }); },
  plant: () => { for (let i = 0; i < 6; i++) hiss(around(4800, 0.3), 3000, 0.07, { at: i * 0.07, gain: 0.1, attack: 0.02 }); },
  book: () => { hiss(900, 1900, 0.16, { gain: 0.1, attack: 0.05 }); thud(0.5, 0.35); },
  note: () => { for (let i = 0; i < 5; i++) hiss(around(2600, 0.3), 1400, 0.05, { at: i * 0.12, gain: 0.16, attack: 0.012 }); },
  certificate: () => { thud(0, 0.22); thud(0.38, 0.14); thud(0.74, 0.08); },
  cap: () => { hiss(500, 2600, 0.38, { gain: 0.16, attack: 0.12 }); thud(0.72, 0.28); thud(0.93, 0.12); },
  trophy: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, f, i === 3 ? 0.5 : 0.16, { at: i * 0.1, gain: 0.17, type: 'triangle' })); hiss(3000, 6000, 0.5, { gain: 0.06, attack: 0.05 }); },
  drawer: () => { hiss(320, 520, 0.5, { gain: 0.2, attack: 0.1, q: 0.8 }); thud(0.52, 0.3); },
  folder: () => { hiss(1500, 3200, 0.12, { gain: 0.18, attack: 0.03 }); },
  paper: () => { hiss(600, 2000, 0.4, { gain: 0.1, attack: 0.15 }); hiss(1500, 500, 0.12, { at: 0.8, gain: 0.3 }); thud(0.82, 0.3); [784, 1047].forEach((f, i) => tone(f, f, 0.14, { at: 1 + i * 0.09, gain: 0.1, type: 'triangle' })); },
  clock: () => { for (let i = 0; i < 6; i++) hiss(i % 2 ? 2600 : 3600, 2200, 0.015, { at: i * 0.17, gain: 0.3, q: 4 }); },
  arshit: () => { tone(420, 640, 0.11, { gain: 0.2, type: 'triangle' }); tone(640, 520, 0.16, { at: 0.13, gain: 0.18, type: 'triangle' }); },
  all: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, f, 0.6, { at: i * 0.09, gain: 0.13, type: 'triangle' }); }); },
  toggle: () => tone(620, 880, 0.09, { gain: 0.16 }),
};

const last = {};
export const play = (name) => {
  if (!on || !ctx || !SOUNDS[name]) return;
  const now = performance.now();
  if (now - (last[name] || 0) < (name === 'key' ? 30 : 160)) return;
  last[name] = now;
  if (ctx.state === 'running') SOUNDS[name]();
  else ctx.resume().then(() => SOUNDS[name]()).catch(() => {});
};
