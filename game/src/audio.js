// Synthesized WebAudio cues — no audio files, no network.
// Short oscillator blips for select / move / strike / heal / fanfare,
// created lazily on first user gesture so browsers allow playback.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', gain = 0.08, when = 0, slideTo = null) {
  if (muted) return;
  try {
    ctx = ctx ?? new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  } catch { /* sound is decoration; never break the game for it */ }
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.05),
  move: () => tone(330, 0.12, 'triangle', 0.05, 0, 440),
  strike: () => { tone(180, 0.16, 'sawtooth', 0.09, 0, 70); tone(920, 0.08, 'square', 0.04); },
  miss: () => tone(500, 0.14, 'sine', 0.05, 0, 240),
  heal: () => { tone(523, 0.16, 'sine', 0.06); tone(784, 0.22, 'sine', 0.06, 0.1); },
  level: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, 'triangle', 0.07, i * 0.09)),
  turn: () => tone(440, 0.14, 'triangle', 0.06, 0, 587),
  enemy: () => tone(196, 0.22, 'sawtooth', 0.05, 0, 147),
  win: () => [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'triangle', 0.08, i * 0.13)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.34, 'triangle', 0.08, i * 0.16)),
};
