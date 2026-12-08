// Tiny UI sounds, synthesised with Web Audio (no sound files). Off by default.
const KEY = 'pea-princess:sound';
let on = false;
try { on = localStorage.getItem(KEY) === 'on'; } catch { /* storage blocked: stay off */ }
let ctx = null;

export const soundOn = () => on;

export function setSound(value) {
  on = value;
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* ignore */ }
  if (on) play('toggle');
}

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

/** One short tone: frequency glides from f0 to f1 over `dur` seconds. */
function tone(a, { f0, f1 = f0, dur = 0.12, type = 'sine', vol = 0.18, at = 0 }) {
  const t = a.currentTime + at;
  const o = a.createOscillator();
  const v = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  v.gain.setValueAtTime(0.0001, t);
  v.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(v).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

const SOUNDS = {
  tick: (a) => tone(a, { f0: 1400, f1: 1100, dur: 0.04, type: 'triangle', vol: 0.08 }),
  plop: (a, at = 0) => tone(a, { f0: 520, f1: 140, dur: 0.16, type: 'sine', vol: 0.25, at }),
  pop: (a) => { tone(a, { f0: 300, f1: 900, dur: 0.08, type: 'sine', vol: 0.22 }); tone(a, { f0: 1200, dur: 0.06, type: 'triangle', vol: 0.06, at: 0.05 }); },
  undo: (a) => tone(a, { f0: 700, f1: 300, dur: 0.12, type: 'triangle', vol: 0.12 }),
  chime: (a) => [784, 988, 1175, 1568].forEach((f, i) => tone(a, { f0: f, dur: 0.5, type: 'sine', vol: 0.1, at: i * 0.11 })),
  toggle: (a) => tone(a, { f0: 660, f1: 990, dur: 0.1, type: 'triangle', vol: 0.12 }),
};

/** Play a named sound; `at` delays it (seconds). Does nothing while sound is off. */
export function play(name, at = 0) {
  if (!on) return;
  const a = audio();
  if (a && SOUNDS[name]) SOUNDS[name](a, at);
}
