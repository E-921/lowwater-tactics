// Synthesised WebAudio: water, bowstring, shield thud. No assets.
let ctx = null;
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', gain = 0.08, slide = 0) {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.value = freq;
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), c.currentTime + dur);
  g.gain.setValueAtTime(gain, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + dur);
}
function noise(dur, gain = 0.05, freq = 800) {
  const c = ac(); if (!c) return;
  const buf = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = c.createGain(); g.gain.value = gain;
  src.connect(f).connect(g).connect(c.destination); src.start();
}
export const sfx = {
  select: () => tone(620, 0.06, 'triangle', 0.04),
  move: () => noise(0.18, 0.035, 500),
  shoot: () => { tone(900, 0.12, 'sawtooth', 0.03, -600); },
  hit: () => { tone(140, 0.16, 'square', 0.07, -60); noise(0.1, 0.05, 900); },
  miss: () => noise(0.14, 0.03, 1800),
  splash: () => { noise(0.4, 0.09, 700); tone(220, 0.3, 'sine', 0.04, -120); },
  tide: () => { noise(0.9, 0.06, 420); tone(98, 0.9, 'sine', 0.05, 40); },
  mark: () => tone(1180, 0.1, 'triangle', 0.05),
  win: () => [392, 494, 587, 784].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.06), i * 130)),
  lose: () => [330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.06), i * 180)),
};
