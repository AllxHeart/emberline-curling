// Synthesised rink audio — no files, no network. Granite clack, stone rumble,
// brush swish and a soft bonspiel chime, all from WebAudio oscillators/noise.
let ctx = null, master = null, muted = false, rumble = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  } catch { /* silent rink */ }
}
export const toggleMute = () => { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; };
export const isMuted = () => muted;

function noiseBuffer(seconds) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}
/** Granite-on-granite: a short bright clack, louder with impact speed. */
export function playClack(impact) {
  if (!ctx || muted) return;
  const t = ctx.currentTime, gain = Math.min(0.9, 0.18 + impact * 0.16);
  const src = ctx.createBufferSource(); src.buffer = noiseBuffer(0.09);
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400 + impact * 260; bp.Q.value = 2.2;
  const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
  src.connect(bp).connect(g).connect(master); src.start(t);
  const osc = ctx.createOscillator(); osc.frequency.value = 1180 + impact * 90;
  const og = ctx.createGain(); og.gain.setValueAtTime(gain * 0.35, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  osc.connect(og).connect(master); osc.start(t); osc.stop(t + 0.18);
}
/** Low rumble while a stone travels; call with speed each frame, 0 to stop. */
export function setRumble(speed) {
  if (!ctx || muted) return;
  if (!rumble) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(2); src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 240;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(lp).connect(g).connect(master); src.start();
    rumble = { lp, g };
  }
  const t = ctx.currentTime;
  rumble.g.gain.setTargetAtTime(Math.min(0.32, speed * 0.045), t, 0.08);
  rumble.lp.frequency.setTargetAtTime(160 + speed * 55, t, 0.08);
}
export function playBrush() {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource(); src.buffer = noiseBuffer(0.16);
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(900, t);
  bp.frequency.linearRampToValueAtTime(1700, t + 0.14); bp.Q.value = 1.1;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  src.connect(bp).connect(g).connect(master); src.start(t);
}
export function playChime(good) {
  if (!ctx || muted) return;
  const notes = good ? [523.25, 659.25, 783.99] : [392, 329.63];
  notes.forEach((f, i) => {
    const t = ctx.currentTime + i * 0.13;
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    o.connect(g).connect(master); o.start(t); o.stop(t + 0.6);
  });
}
