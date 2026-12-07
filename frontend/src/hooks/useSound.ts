import { useRef, useCallback } from 'react';
import { useTheme } from '@/context/ThemeContext';

export type SoundType = 'move' | 'capture' | 'check' | 'castle' | 'promote' | 'end';

function createCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const w = window as Window & { webkitAudioContext?: typeof AudioContext };
  const Ctor = window.AudioContext ?? w.webkitAudioContext;
  return Ctor ? new Ctor() : null;
}

function playTone(ctx: AudioContext, freq: number, dur: number, vol = 0.18, type: OscillatorType = 'sine') {
  const osc  = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  gain.gain.setValueAtTime(vol, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  osc.start(ctx.currentTime);
  osc.stop(ctx.currentTime + dur);
}

const SOUNDS: Record<SoundType, (ctx: AudioContext) => void> = {
  move:    (ctx) => { playTone(ctx, 440, 0.08, 0.14); },
  capture: (ctx) => { playTone(ctx, 280, 0.12, 0.20, 'sawtooth'); playTone(ctx, 200, 0.10, 0.12); },
  check:   (ctx) => { playTone(ctx, 520, 0.06, 0.22); playTone(ctx, 660, 0.10, 0.18); },
  castle:  (ctx) => { playTone(ctx, 380, 0.08, 0.14); playTone(ctx, 480, 0.10, 0.14); },
  promote: (ctx) => { [523, 659, 784].forEach((f, i) => setTimeout(() => playTone(ctx, f, 0.15, 0.18), i * 80)); },
  end:     (ctx) => { [392, 330, 262].forEach((f, i) => setTimeout(() => playTone(ctx, f, 0.25, 0.20), i * 120)); },
};

export function useSound() {
  const ctxRef = useRef<AudioContext | null>(null);
  const { sound, setSound } = useTheme();
  const muted = !sound;

  const play = useCallback((type: SoundType) => {
    if (muted) return;
    if (!ctxRef.current) ctxRef.current = createCtx();
    const ctx = ctxRef.current;
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    SOUNDS[type]?.(ctx);
  }, [muted]);

  const toggleMute = useCallback(() => setSound(!sound), [setSound, sound]);

  return { play, muted, toggleMute };
}
