let audioCtx: AudioContext | null = null;

function getCtx() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export type AlertSoundKind = 'first_message' | 'watch_streak' | 'monetized' | 'mention';

export function playAlertSound(kind: AlertSoundKind, volume = 0.35) {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const vol = Math.max(0.02, Math.min(1, volume)) * 0.28;

  const patterns: Record<AlertSoundKind, Array<{ freq: number; delay: number; dur: number; type: OscillatorType }>> = {
    first_message: [
      { freq: 587.33, delay: 0, dur: 0.11, type: 'sine' },
      { freq: 880, delay: 0.09, dur: 0.16, type: 'sine' },
    ],
    watch_streak: [
      { freq: 523.25, delay: 0, dur: 0.1, type: 'triangle' },
      { freq: 659.25, delay: 0.08, dur: 0.1, type: 'triangle' },
      { freq: 783.99, delay: 0.16, dur: 0.12, type: 'triangle' },
      { freq: 1046.5, delay: 0.24, dur: 0.22, type: 'sine' },
    ],
    monetized: [
      { freq: 659.25, delay: 0, dur: 0.1, type: 'sine' },
      { freq: 987.77, delay: 0.09, dur: 0.12, type: 'sine' },
      { freq: 1318.5, delay: 0.18, dur: 0.25, type: 'sine' },
    ],
    mention: [
      { freq: 740, delay: 0, dur: 0.09, type: 'sine' },
      { freq: 740, delay: 0.13, dur: 0.11, type: 'sine' },
    ],
  };

  for (const note of patterns[kind] || patterns.first_message) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = note.type;
    osc.frequency.setValueAtTime(note.freq, now + note.delay);
    gain.gain.setValueAtTime(0.0001, now + note.delay);
    gain.gain.exponentialRampToValueAtTime(vol, now + note.delay + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + note.delay + note.dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + note.delay);
    osc.stop(now + note.delay + note.dur + 0.02);
  }
}
