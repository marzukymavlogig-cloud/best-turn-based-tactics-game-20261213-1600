// Lanternfall Command — every sound synthesised with WebAudio.
// No audio files, no network: oscillators, noise bursts and a slow
// harbour drone under the title screen.

let ctx = null;
let muted = false;
let droneNodes = null;

export function setMuted(value) { muted = value; return muted; }
export function isMuted() { return muted; }

function ensureCtx() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.15, freq = 1200, delay = 0) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buffer;
  const filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = freq;
  const g = ac.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.06); },
  move() { noise(0.12, 0.05, 700); tone(220, 0.1, 'sine', 0.04, 180); },
  shoot() { noise(0.16, 0.22, 2600); tone(880, 0.14, 'square', 0.05, 220); },
  pierce() { noise(0.2, 0.18, 3400); tone(1560, 0.22, 'sawtooth', 0.05, 520); },
  hit() { noise(0.14, 0.2, 900); tone(160, 0.16, 'triangle', 0.14, 70); },
  crit() { noise(0.22, 0.26, 1800); tone(1240, 0.25, 'square', 0.08, 310); },
  miss() { noise(0.18, 0.07, 3200); tone(980, 0.16, 'sine', 0.04, 1400); },
  grenade() { noise(0.5, 0.32, 500); tone(90, 0.5, 'sine', 0.24, 40); },
  heal() { tone(523, 0.22, 'sine', 0.09); tone(784, 0.3, 'sine', 0.09, null, 0.1); tone(1046, 0.36, 'sine', 0.07, null, 0.2); },
  suppress() { for (let i = 0; i < 5; i++) noise(0.07, 0.13, 2200, i * 0.07); },
  overwatch() { tone(440, 0.12, 'triangle', 0.07); tone(587, 0.16, 'triangle', 0.07, null, 0.09); },
  dash() { noise(0.24, 0.09, 1600); tone(392, 0.2, 'sine', 0.06, 784); },
  death() { tone(220, 0.5, 'triangle', 0.14, 55); noise(0.3, 0.1, 600); },
  turn() { tone(587, 0.1, 'triangle', 0.06); tone(880, 0.14, 'triangle', 0.06, null, 0.08); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.42, 'triangle', 0.11, null, i * 0.14)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.5, 'triangle', 0.11, null, i * 0.18)); },
  ui() { tone(520, 0.06, 'triangle', 0.05); },
};

export function startDrone() {
  if (muted || droneNodes) return;
  const ac = ensureCtx();
  if (!ac) return;
  const g = ac.createGain(); g.gain.value = 0.028; g.connect(ac.destination);
  const oscs = [110, 164.8, 220].map((f) => {
    const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(g); o.start();
    return o;
  });
  droneNodes = { g, oscs };
}

export function stopDrone() {
  if (!droneNodes) return;
  try {
    droneNodes.g.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
    droneNodes.oscs.forEach((o) => o.stop(ctx.currentTime + 0.45));
  } catch { /* already stopped */ }
  droneNodes = null;
}
