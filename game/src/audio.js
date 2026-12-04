// Sound, synthesized live with WebAudio — no audio files, no network.
// A scan tick, a discovery chime, a fuel-cell blip, a warning, and a
// short fanfare for a finished survey. Silent until the first gesture.

let context = null;
let muted = false;
let scanOscillator = null;

/** Create the audio context on the first user gesture. */
export function ensureAudio() {
  if (!context) {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) context = new AudioContext();
    } catch {
      context = null;
    }
  }
  if (context && context.state === 'suspended') context.resume();
  return context;
}

export function isMuted() {
  return muted;
}

/** M toggles mute; returns the new state. */
export function toggleMute() {
  muted = !muted;
  if (muted) stopScanHum();
  return muted;
}

/** One short note: frequency, seconds, shape, and loudness. */
function tone(frequency, seconds, type, gainValue, when = 0) {
  if (!context || muted) return;
  const start = context.currentTime + when;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(gain);
  gain.connect(context.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.05);
}

export function playClick() {
  tone(620, 0.07, 'triangle', 0.08);
}

export function playPickup() {
  tone(880, 0.09, 'sine', 0.12);
  tone(1320, 0.12, 'sine', 0.10, 0.07);
}

export function playDiscovery(artefact) {
  tone(523, 0.16, 'triangle', 0.14);
  tone(659, 0.16, 'triangle', 0.14, 0.09);
  tone(784, 0.22, 'triangle', 0.14, 0.18);
  if (artefact) tone(1046, 0.3, 'sine', 0.12, 0.27);
}

export function playWarning() {
  tone(220, 0.18, 'square', 0.05);
  tone(196, 0.18, 'square', 0.05, 0.16);
}

export function playFanfare() {
  const notes = [523, 659, 784, 1046, 784, 1046];
  notes.forEach((frequency, i) => tone(frequency, 0.24, 'triangle', 0.13, i * 0.13));
}

export function playGameOver() {
  tone(392, 0.3, 'sine', 0.12);
  tone(311, 0.4, 'sine', 0.12, 0.22);
  tone(233, 0.6, 'sine', 0.12, 0.5);
}

/** A soft hum while a scan runs; call every frame with scanning true/false. */
export function scanHum(scanning) {
  if (!context || muted) {
    if (!scanning) stopScanHum();
    return;
  }
  if (scanning && !scanOscillator) {
    scanOscillator = context.createOscillator();
    const gain = context.createGain();
    scanOscillator.type = 'sine';
    scanOscillator.frequency.setValueAtTime(1180, context.currentTime);
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.035, context.currentTime + 0.1);
    scanOscillator.connect(gain);
    gain.connect(context.destination);
    scanOscillator.start();
    scanOscillator._gain = gain;
  } else if (!scanning && scanOscillator) {
    stopScanHum();
  }
}

function stopScanHum() {
  if (!scanOscillator) return;
  try {
    scanOscillator._gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.08);
    scanOscillator.stop(context.currentTime + 0.1);
  } catch {
    // The context may already be gone; the hum is best-effort either way.
  }
  scanOscillator = null;
}
