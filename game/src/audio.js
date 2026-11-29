// TUMBLEWORKS: synthesized sound effects, no audio files.
// One job: thuds, pops, chimes and booms from WebAudio oscillators + noise.

export function createSoundEngine() {
  const engine = {
    context: null,
    muted: false,
    unlocked: false,
  };
  return engine;
}

// The first user gesture unlocks audio (browsers block sound before that).
export function unlockAudio(engine) {
  if (engine.unlocked) return;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    engine.context = new AudioContext();
    engine.unlocked = true;
  } catch {
    // No audio in this browser: the game plays silent, nothing breaks.
  }
}

function noiseBuffer(engine, duration) {
  const length = Math.max(1, Math.floor(engine.context.sampleRate * duration));
  const buffer = engine.context.createBuffer(1, length, engine.context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function playTone(engine, frequency, duration, type, volume, slideTo) {
  if (!engine.context || engine.muted) return;
  const now = engine.context.currentTime;
  const oscillator = engine.context.createOscillator();
  const gain = engine.context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, now);
  if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  oscillator.connect(gain);
  gain.connect(engine.context.destination);
  oscillator.start(now);
  oscillator.stop(now + duration + 0.02);
}

function playNoise(engine, duration, volume, filterFrequency) {
  if (!engine.context || engine.muted) return;
  const now = engine.context.currentTime;
  const source = engine.context.createBufferSource();
  source.buffer = noiseBuffer(engine, duration);
  const filter = engine.context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFrequency;
  const gain = engine.context.createGain();
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(engine.context.destination);
  source.start(now);
}

// A wooden thud, scaled by impact strength (0..1).
export function playThud(engine, strength) {
  if (!engine.context || engine.muted) return;
  const volume = 0.12 + 0.5 * strength;
  playTone(engine, 110 + 60 * strength, 0.14, 'sine', volume, 55);
  playNoise(engine, 0.08, 0.25 * strength, 700);
}

// A soft pop when a part is placed.
export function playPop(engine) {
  playTone(engine, 520, 0.09, 'triangle', 0.25, 880);
}

// A bright chime arpeggio when a goal lands.
export function playChime(engine) {
  if (!engine.context || engine.muted) return;
  const notes = [523, 659, 784, 1047];
  notes.forEach((frequency, index) => {
    setTimeout(() => playTone(engine, frequency, 0.35, 'sine', 0.28), index * 90);
  });
}

// A deep boom for the bomb.
export function playBoom(engine) {
  playNoise(engine, 0.55, 0.8, 420);
  playTone(engine, 90, 0.5, 'sine', 0.7, 32);
}

// A short click for toolbar buttons.
export function playClick(engine) {
  playTone(engine, 700, 0.05, 'square', 0.08, 900);
}

export function setMuted(engine, muted) {
  engine.muted = muted;
}
