// Tiny WebAudio synth: every sound is made here, no audio files ship.

let context = null;
let muted = false;

function ensureContext() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === "suspended") context.resume();
  return context;
}

function tone(frequency, seconds, type, volume, slideTo) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type || "triangle";
  oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
  if (slideTo) {
    oscillator.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
  }
  gain.gain.setValueAtTime(volume || 0.12, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start();
  oscillator.stop(ctx.currentTime + seconds);
}

export function isMuted() {
  return muted;
}

export function toggleMuted() {
  muted = !muted;
  return muted;
}

export const sounds = {
  pick() { tone(660, 0.08, "triangle", 0.08, 880); },
  play() { tone(220, 0.16, "square", 0.07, 440); tone(880, 0.1, "triangle", 0.06); },
  deal() { tone(520, 0.06, "sine", 0.05, 760); },
  clash() { tone(140, 0.22, "sawtooth", 0.12, 70); tone(1180, 0.09, "square", 0.05); },
  heroHit() { tone(98, 0.34, "sawtooth", 0.16, 55); },
  heal() { tone(523, 0.18, "sine", 0.09, 784); },
  combo() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.16, "triangle", 0.1), i * 70)); },
  win() { [392, 523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, "triangle", 0.13), i * 120)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.34, "sine", 0.12), i * 150)); },
  denied() { tone(180, 0.14, "square", 0.07, 140); },
};
