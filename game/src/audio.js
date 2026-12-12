// Synthesised sound: no audio files, just WebAudio. Dripping water and a slow
// plucked arpeggio under the maze; footsteps, pickups, a key's chime, the warden
// warning drone and the portal swell on top. M mutes everything.
let ctx = null;
let master = null;
let muted = false;
let musicTimer = 0;
let noteIndex = 0;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain); gain.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, vol, filterFreq) {
  if (!ctx || muted) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = filterFreq;
  const gain = ctx.createGain(); gain.gain.value = vol;
  src.connect(filter); filter.connect(gain); gain.connect(master);
  src.start();
}

export const sfx = {
  step(wet) { noiseBurst(0.07, wet ? 0.16 : 0.07, wet ? 1400 : 700); },
  bump() { tone(90, 0.09, 'triangle', 0.12, 60); },
  gem() { tone(1180, 0.16, 'sine', 0.16); tone(1770, 0.22, 'sine', 0.1, null, 0.05); },
  key() { [880, 1174, 1568].forEach((f, i) => tone(f, 0.28, 'triangle', 0.16, null, i * 0.08)); },
  pickup() { tone(660, 0.14, 'triangle', 0.14, 990); },
  chalk() { noiseBurst(0.12, 0.1, 2600); },
  flare() { noiseBurst(0.4, 0.2, 3200); tone(520, 0.35, 'sawtooth', 0.05, 1180); },
  hurt() { tone(220, 0.3, 'sawtooth', 0.18, 90); noiseBurst(0.2, 0.14, 900); },
  wardenWarn() { tone(98, 0.5, 'sawtooth', 0.07, 104); tone(147, 0.5, 'sawtooth', 0.05, 155); },
  locked() { tone(180, 0.16, 'square', 0.08, 140); tone(180, 0.16, 'square', 0.08, 140, 0.18); },
  unlock() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, 'triangle', 0.15, null, i * 0.1)); },
  portal() { [392, 587, 784, 1175, 1568].forEach((f, i) => tone(f, 0.7, 'sine', 0.14, f * 1.01, i * 0.12)); },
  drip() { tone(1400 + Math.random() * 600, 0.18, 'sine', 0.045, 700); },
  click() { tone(740, 0.06, 'triangle', 0.1); },
};

// Called every frame while playing: sparse plucks in A minor pentatonic + drips.
export function updateMusic(dt, playing) {
  if (!ctx || muted || !playing) return;
  musicTimer -= dt;
  if (musicTimer > 0) return;
  musicTimer = 0.85 + Math.random() * 0.7;
  const scale = [220, 261.6, 329.6, 392, 440, 523.3, 659.3];
  noteIndex = Math.max(0, Math.min(scale.length - 1, noteIndex + (Math.random() < 0.5 ? -1 : 1) * (Math.random() < 0.25 ? 2 : 1)));
  tone(scale[noteIndex], 1.4, 'triangle', 0.055);
  tone(scale[noteIndex] / 2, 1.8, 'sine', 0.04);
  if (Math.random() < 0.3) sfx.drip();
}
