// EMBER CLASH — audio: tiny original WebAudio synth blips, no audio assets.
// A hit is a short noise burst plus a low thump; a block is a metallic tick;
// a KO is a falling tone. The context is created lazily on the first user
// gesture, so the page never needs autoplay permission up front.

let context = null;
let muted = false;

export function ensureAudio() {
  if (context) return;
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) context = new AudioContextClass();
  } catch {
    context = null;
  }
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function blip(frequency, duration, type, gainValue, slideTo) {
  if (!context || muted) return;
  try {
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain).connect(context.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    // Audio is decoration: a failure here must never stop the game.
  }
}

function noiseBurst(duration, gainValue) {
  if (!context || muted) return;
  try {
    const now = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const gain = context.createGain();
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(gain).connect(context.destination);
    source.start(now);
  } catch {
    // Audio is decoration.
  }
}

export function playHit(heavy) {
  noiseBurst(0.08, heavy ? 0.5 : 0.3);
  blip(heavy ? 160 : 220, 0.12, 'sine', 0.4, 60);
}

export function playBlock() {
  blip(880, 0.05, 'square', 0.12, 660);
}

export function playJump() {
  blip(300, 0.1, 'sine', 0.15, 520);
}

export function playSpecial() {
  blip(520, 0.18, 'sawtooth', 0.18, 1200);
}

export function playKo() {
  blip(320, 0.7, 'sawtooth', 0.3, 50);
  noiseBurst(0.4, 0.4);
}

export function playRoundStart() {
  blip(440, 0.09, 'square', 0.2);
  setTimeout(() => blip(660, 0.14, 'square', 0.2), 110);
}
