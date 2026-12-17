let context;
let enabled = true;

export function toggleSound() {
  enabled = !enabled;
  return enabled;
}

export function unlockAudio() {
  if (!enabled || !window.AudioContext) return;
  context ??= new AudioContext();
  if (context.state === 'suspended') context.resume().catch(() => {});
}

const cues = {
  select: [490], add: [440, 660], heal: [440, 660, 880],
  damage: [170, 90], grenade: [130, 75, 55], destroy: [640, 220, 130],
  block: [850, 540], reflect: [540, 320, 160], win: [392, 494, 587, 784],
  single: [195, 90], double: [195, 85], ambush: [350, 135],
  hook: [780, 520, 390], fist: [140, 78], knife: [990, 730, 380],
  eliminated: [260, 196, 130],
};

export function play(cue) {
  if (!enabled || !context || !cues[cue]) return;
  cues[cue].forEach((frequency, i) => {
    const t = context.currentTime + i * 0.075;
    const oscillator = context.createOscillator();
    const volume = context.createGain();
    oscillator.type = frequency < 200 ? 'triangle' : 'sine';
    oscillator.frequency.value = frequency;
    volume.gain.setValueAtTime(0, t);
    volume.gain.linearRampToValueAtTime(0.075, t + 0.008);
    volume.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    oscillator.connect(volume).connect(context.destination);
    oscillator.start(t);
    oscillator.stop(t + 0.2);
  });
}
