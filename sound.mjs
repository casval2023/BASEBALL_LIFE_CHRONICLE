const patterns = {
  roll: [[125, 0, 0.11]],
  suspense: [[110, 0, 0.22], [110, 0.32, 0.22], [139, 0.64, 0.33]],
  mirai: [[98, 0, 0.34], [147, 0.12, 0.31], [207, 0.30, 0.42]],
  growth: [[392, 0, 0.11], [523, 0.066, 0.12]],
  streak: [[330, 0, 0.14], [494, 0.09, 0.19], [659, 0.19, 0.23], [988, 0.28, 0.25]],
  gold: [[262, 0, 0.15], [392, 0.09, 0.18], [523, 0.17, 0.21], [784, 0.25, 0.28]],
  rainbow: [[392, 0, 0.15], [523, 0.075, 0.19], [659, 0.15, 0.19], [784, 0.225, 0.23], [1047, 0.30, 0.32]],
  fanfare: [[98, 0, 0.22], [262, 0.08, 0.24], [392, 0.18, 0.27], [523, 0.29, 0.36], [784, 0.39, 0.38]],
  failure: [[169, 0, 0.20], [127, 0.14, 0.27], [92, 0.27, 0.36]],
  landmark: [[196, 0, 0.18], [330, 0.12, 0.26], [392, 0.22, 0.31], [587, 0.31, 0.29]],
  retirement: [[392, 0, 0.21], [330, 0.12, 0.25], [262, 0.24, 0.33]]
};
const events = { 'experiment-offer': 'landmark', 'mirai-offer': 'mirai', 'experiment-success': 'rainbow', 'experiment-failure': 'failure', breakthrough: 'rainbow', draft: 'fanfare', tournament: 'fanfare', award: 'fanfare', pro: 'growth', summer: 'growth' };
let context;
let output;
const voices = new Set();

export function enableSound() {
  const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Audio) return;
  try {
    if (!context) {
      context = new Audio();
      output = context.createGain();
      output.gain.value = 0.65;
      output.connect(context.destination);
    }
    output.gain.setTargetAtTime(0.65, context.currentTime, 0.012);
    if (context.state !== 'running') context.resume().catch(() => {});
  } catch {
    // Browsers can restrict audio where a user gesture cannot unlock it.
  }
}

export function muteSound() {
  if (!output) return;
  output.gain.setTargetAtTime(0, context.currentTime, 0.018);
  for (const voice of voices) voice.stop(context.currentTime + 0.036);
}

export function playCue(kind, mode) {
  if (!output) return;
  const notes = patterns[events[kind] || kind] || patterns.growth;
  const intense = mode === 'intense';
  const volume = intense ? 0.14 : 0.07;
  const start = context.currentTime + 0.008;
  for (const [frequency, offset, length] of notes) {
    const tone = context.createOscillator();
    const envelope = context.createGain();
    const at = start + offset;
    tone.type = kind === 'roll' ? 'triangle' : 'sine';
    tone.frequency.value = frequency;
    if (kind === 'roll') tone.frequency.exponentialRampToValueAtTime(52, at + length);
    envelope.gain.setValueAtTime(0.001, at);
    envelope.gain.exponentialRampToValueAtTime(volume, at + 0.025);
    envelope.gain.exponentialRampToValueAtTime(0.001, at + length);
    tone.connect(envelope).connect(output);
    tone.start(at);
    tone.stop(at + length + 0.015);
    voices.add(tone);
    tone.onended = () => {
      voices.delete(tone);
      tone.disconnect();
      envelope.disconnect();
    };
  }
}
