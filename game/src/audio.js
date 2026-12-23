// audio.js — tiny WebAudio synth: countdown beeps, pickups, boosts, spins
// and a finish jingle. No files, no network; starts on the first key press.

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}
export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'square', vol = 0.08, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  count(final) { tone(final ? 880 : 440, final ? 0.45 : 0.18, 'square', 0.1); },
  pickup() { tone(660, 0.09, 'triangle', 0.12); tone(990, 0.14, 'triangle', 0.12, null, 0.07); },
  boost() { tone(220, 0.5, 'sawtooth', 0.07, 880); },
  driftBoost() { tone(330, 0.35, 'sawtooth', 0.07, 990); },
  spin() { tone(700, 0.55, 'square', 0.08, 140); },
  shield() { tone(520, 0.25, 'sine', 0.12, 780); },
  tag() { tone(1180, 0.12, 'square', 0.08); tone(1180, 0.12, 'square', 0.08, null, 0.16); },
  lap() { tone(784, 0.12, 'triangle', 0.11); tone(1046, 0.2, 'triangle', 0.11, null, 0.1); },
  bump() { tone(120, 0.12, 'square', 0.1, 60); },
  finish(win) {
    const notes = win ? [523, 659, 784, 1046] : [392, 370, 349, 311];
    notes.forEach((f, i) => tone(f, 0.28, 'triangle', 0.12, null, i * 0.16));
  },
};
