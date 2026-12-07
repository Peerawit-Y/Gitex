import fs from 'node:fs';
import path from 'node:path';

const SAMPLE_RATE = 44100;
const DURATION = 30.0;
const TOTAL_SAMPLES = Math.floor(SAMPLE_RATE * DURATION);

const left = new Float32Array(TOTAL_SAMPLES);
const right = new Float32Array(TOTAL_SAMPLES);

function addTone(startSec, durSec, freqStart, freqEnd, amp, type = 'sine', pan = 0) {
  const startIdx = Math.max(0, Math.floor(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.floor((startSec + durSec) * SAMPLE_RATE));
  const len = endIdx - startIdx;
  if (len <= 0) return;

  const panL = Math.cos(((pan + 1) * Math.PI) / 4);
  const panR = Math.sin(((pan + 1) * Math.PI) / 4);
  let phase = 0;

  for (let i = 0; i < len; i++) {
    const t = i / len;
    const freq = freqStart + (freqEnd - freqStart) * t;
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;

    // Smooth attack & exponential release envelope
    const attack = Math.min(1, i / (SAMPLE_RATE * 0.012));
    const release = Math.pow(1 - t, 1.8);
    const env = attack * release;

    let s = 0;
    if (type === 'sine') s = Math.sin(phase);
    else if (type === 'tri') s = (2 / Math.PI) * Math.asin(Math.sin(phase));
    else if (type === 'saw') s = 2 * ((phase / (2 * Math.PI)) % 1) - 1;
    else if (type === 'square') s = Math.sin(phase) >= 0 ? 0.6 : -0.6;

    const val = s * amp * env;
    left[startIdx + i] += val * panL;
    right[startIdx + i] += val * panR;
  }
}

function addNoiseWhoosh(startSec, durSec, amp, pan = 0) {
  const startIdx = Math.max(0, Math.floor(startSec * SAMPLE_RATE));
  const endIdx = Math.min(TOTAL_SAMPLES, Math.floor((startSec + durSec) * SAMPLE_RATE));
  const len = endIdx - startIdx;
  if (len <= 0) return;

  const panL = Math.cos(((pan + 1) * Math.PI) / 4);
  const panR = Math.sin(((pan + 1) * Math.PI) / 4);
  let lp = 0;

  for (let i = 0; i < len; i++) {
    const t = i / len;
    const env = Math.sin(t * Math.PI);
    const cutoff = 0.03 + 0.25 * Math.sin(t * Math.PI);
    const noise = Math.random() * 2 - 1;
    lp += cutoff * (noise - lp);
    const val = lp * amp * env;
    left[startIdx + i] += val * panL;
    right[startIdx + i] += val * panR;
  }
}

// 1. Dark Tech Electronic Groove (120 BPM = 0.5s per beat, starts pulsing subtly at 0s, full groove at 4.5s)
const bassNotes = [73.42, 73.42, 87.31, 98.0, 65.41, 65.41, 82.41, 73.42]; // D2, F2, G2, C2, E2
for (let step = 0; step < 120; step++) {
  const t = step * 0.25; // 16th-ish eighth pulse
  if (t >= 29.2) break;
  const note = bassNotes[Math.floor(step / 4) % bassNotes.length];
  const isMainGroove = t >= 4.5 && t < 27.5;

  // Sub bass pulse
  addTone(t, 0.22, note, note, isMainGroove ? 0.22 : 0.1, 'tri', 0);

  // Tech arpeggio sparkle
  if (isMainGroove && step % 2 === 0) {
    const arpFreq = note * (step % 4 === 0 ? 4 : 6);
    addTone(t, 0.18, arpFreq, arpFreq, 0.055, 'sine', step % 4 === 0 ? -0.35 : 0.35);
  }

  // Punchy electronic kick on beats
  if (isMainGroove && step % 2 === 0) {
    addTone(t, 0.14, 130, 38, 0.34, 'sine', 0);
  }

  // Crisp hi-hat tick on off-beats
  if (isMainGroove && step % 2 === 1) {
    addNoiseWhoosh(t, 0.04, 0.08, 0.2);
  }
}

// 2. Ambient Dark Pad Chords
const padChords = [
  { t: 0.0, d: 4.5, freqs: [146.83, 220.0, 261.63] }, // Dm7
  { t: 4.5, d: 4.5, freqs: [146.83, 220.0, 293.66, 349.23] }, // Dm
  { t: 9.0, d: 6.5, freqs: [174.61, 220.0, 261.63, 329.63] }, // Fmaj7
  { t: 15.5, d: 6.0, freqs: [130.81, 196.0, 246.94, 293.66] }, // Cmaj9
  { t: 21.5, d: 4.5, freqs: [196.0, 246.94, 293.66, 392.0] }, // G
  { t: 26.0, d: 4.0, freqs: [146.83, 220.0, 293.66, 440.0] }, // Dm resolve
];
for (const chord of padChords) {
  for (const f of chord.freqs) {
    addTone(chord.t, chord.d, f, f, 0.055, 'sine', 0);
  }
}

// 3. Synchronized Motion SFX
// Scene 1: Laser sweep at 3.5s
addNoiseWhoosh(3.4, 0.85, 0.32, 0);
addTone(3.45, 0.65, 1100, 180, 0.18, 'saw', 0);

// Scene 2: Brand Reveal Impact at 4.5s
addTone(4.5, 0.7, 140, 34, 0.45, 'sine', 0);
addTone(4.55, 1.2, 587.33, 587.33, 0.12, 'sine', -0.2);
addTone(4.62, 1.2, 880.0, 880.0, 0.1, 'sine', 0.2);

// Scene 3: Swimlane transition whoosh (9.0s) & commit node pops
addNoiseWhoosh(8.9, 0.55, 0.24, -0.3);
[9.9, 10.4, 10.8, 11.2, 11.6, 12.0].forEach((t, idx) => {
  addTone(t, 0.12, 520 + idx * 70, 620 + idx * 70, 0.09, 'sine', idx % 2 === 0 ? -0.3 : 0.3);
});

// Scene 4: Conflict Radar alert (15.5s) & PR Approved chime (17.2s)
addNoiseWhoosh(15.4, 0.5, 0.22, 0.3);
addTone(16.0, 0.18, 880, 660, 0.12, 'tri', -0.2);
addTone(17.3, 0.25, 587.33, 880, 0.12, 'sine', 0.2);
addTone(17.5, 0.35, 880, 1174.66, 0.12, 'sine', 0.2);

// Scene 5: Inline Blame pop (22.4s) & Git Pet Level-Up chime (23.6s)
addNoiseWhoosh(21.4, 0.5, 0.2, 0);
addTone(22.4, 0.16, 659.25, 987.77, 0.11, 'sine', 0);
addTone(23.5, 0.18, 523.25, 523.25, 0.11, 'tri', -0.15);
addTone(23.65, 0.18, 659.25, 659.25, 0.11, 'tri', 0);
addTone(23.8, 0.35, 783.99, 1046.5, 0.13, 'tri', 0.15);

// Scene 6: Outro Swell & Final Impact (26.0s)
addNoiseWhoosh(25.8, 0.6, 0.25, 0);
addTone(26.0, 0.8, 130, 36, 0.4, 'sine', 0);
addTone(26.9, 1.8, 587.33, 587.33, 0.1, 'sine', 0);

// Master limiter + smooth fade-out at 29.0s-30.0s
const outDir = path.resolve('promo-video/out');
fs.mkdirSync(outDir, { recursive: true });
const wavPath = path.join(outDir, 'soundtrack.wav');

const dataSize = TOTAL_SAMPLES * 4; // 16-bit stereo
const buffer = Buffer.alloc(44 + dataSize);

// WAV header
buffer.write('RIFF', 0);
buffer.writeUInt32LE(36 + dataSize, 4);
buffer.write('WAVE', 8);
buffer.write('fmt ', 12);
buffer.writeUInt32LE(16, 16);
buffer.writeUInt16LE(1, 20); // PCM
buffer.writeUInt16LE(2, 22); // Stereo
buffer.writeUInt32LE(SAMPLE_RATE, 24);
buffer.writeUInt32LE(SAMPLE_RATE * 4, 28);
buffer.writeUInt16LE(4, 32);
buffer.writeUInt16LE(16, 34);
buffer.write('data', 36);
buffer.writeUInt32LE(dataSize, 40);

for (let i = 0; i < TOTAL_SAMPLES; i++) {
  const sec = i / SAMPLE_RATE;
  const fadeOut = sec > 28.8 ? Math.max(0, (30.0 - sec) / 1.2) : 1;
  const l = Math.tanh(left[i] * 0.9) * fadeOut;
  const r = Math.tanh(right[i] * 0.9) * fadeOut;
  buffer.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(l * 32767))), 44 + i * 4);
  buffer.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(r * 32767))), 44 + i * 4 + 2);
}

fs.writeFileSync(wavPath, buffer);
console.log('Generated soundtrack:', wavPath);
