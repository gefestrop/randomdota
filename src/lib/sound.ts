import { useSettingsStore } from '../store/useSettingsStore';

/**
 * Tiny WebAudio synth for UI accents. No audio assets are loaded — every
 * sound is generated on the fly and respects the "Sound" setting.
 */

let context: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!context) {
    try {
      context = new Ctor();
    } catch {
      return null;
    }
  }
  if (context.state === 'suspended') {
    context.resume().catch(() => undefined);
  }
  return context;
}

function enabled(): boolean {
  try {
    return useSettingsStore.getState().sound;
  } catch {
    return false;
  }
}

interface Note {
  freq: number;
  start: number;
  duration: number;
  type?: OscillatorType;
  gain?: number;
}

function playNotes(notes: Note[]): void {
  if (!enabled()) return;
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  for (const note of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = note.type ?? 'sine';
    osc.frequency.setValueAtTime(note.freq, now + note.start);
    const peak = note.gain ?? 0.06;
    gain.gain.setValueAtTime(0.0001, now + note.start);
    gain.gain.exponentialRampToValueAtTime(peak, now + note.start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + note.start);
    osc.stop(now + note.start + note.duration + 0.03);
  }
}

export const sfx = {
  roll(): void {
    playNotes([
      { freq: 392, start: 0, duration: 0.11, type: 'triangle', gain: 0.05 },
      { freq: 523.25, start: 0.06, duration: 0.12, type: 'triangle', gain: 0.05 },
      { freq: 659.25, start: 0.12, duration: 0.18, type: 'triangle', gain: 0.055 },
    ]);
  },
  pin(on: boolean): void {
    if (on) {
      playNotes([
        { freq: 880, start: 0, duration: 0.08, type: 'sine', gain: 0.045 },
        { freq: 1318.5, start: 0.055, duration: 0.14, type: 'sine', gain: 0.04 },
      ]);
    } else {
      playNotes([
        { freq: 659.25, start: 0, duration: 0.08, type: 'sine', gain: 0.04 },
        { freq: 440, start: 0.05, duration: 0.12, type: 'sine', gain: 0.035 },
      ]);
    }
  },
  save(): void {
    playNotes([
      { freq: 523.25, start: 0, duration: 0.1, type: 'triangle', gain: 0.05 },
      { freq: 659.25, start: 0.08, duration: 0.1, type: 'triangle', gain: 0.05 },
      { freq: 783.99, start: 0.16, duration: 0.1, type: 'triangle', gain: 0.05 },
      { freq: 1046.5, start: 0.24, duration: 0.22, type: 'triangle', gain: 0.055 },
    ]);
  },
  copy(): void {
    playNotes([
      { freq: 740, start: 0, duration: 0.07, type: 'sine', gain: 0.04 },
      { freq: 987.75, start: 0.06, duration: 0.11, type: 'sine', gain: 0.04 },
    ]);
  },
  click(): void {
    playNotes([{ freq: 620, start: 0, duration: 0.05, type: 'sine', gain: 0.025 }]);
  },
  error(): void {
    playNotes([
      { freq: 220, start: 0, duration: 0.12, type: 'sawtooth', gain: 0.03 },
      { freq: 185, start: 0.1, duration: 0.18, type: 'sawtooth', gain: 0.03 },
    ]);
  },
};
