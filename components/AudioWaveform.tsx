import React, { useEffect, useRef, useState } from 'react';
import { SmartVoiceState } from '../types';
import { ttsEngine } from '../services/ttsEngine';

export interface AudioWaveformProps {
  voiceState: SmartVoiceState;
  audioLevel: number;
  micMuted?: boolean;
  speakerMuted?: boolean;
  variant?: 'orb' | 'panel';
  className?: string;
}

const ORB_BAR_COUNT = 21;
const CENTER_IDX = Math.floor(ORB_BAR_COUNT / 2);

const BAR_PROFILES = Array.from({ length: ORB_BAR_COUNT }, (_, i) => {
  const dist = Math.abs(i - CENTER_IDX) / CENTER_IDX;
  const envelope = Math.pow(Math.cos((dist * Math.PI) / 2), 1.25);
  return {
    envelope: Math.max(0.24, envelope),
    freqA: 0.8 + (i % 5) * 0.22,
    freqB: 1.2 + ((i * 3) % 7) * 0.18,
    phase: i * 0.52,
  };
});

export const AudioWaveform: React.FC<AudioWaveformProps> = ({
  voiceState,
  audioLevel,
  micMuted = false,
  speakerMuted = false,
  variant = 'orb',
  className = '',
}) => {
  const [ttsLevel, setTtsLevel] = useState(0);
  const [bars, setBars] = useState<number[]>(() => new Array(ORB_BAR_COUNT).fill(0.14));

  const smoothedEnergyRef = useRef(0);
  const barsRef = useRef<number[]>(new Array(ORB_BAR_COUNT).fill(0.14));
  const micLevelRef = useRef(audioLevel);
  const ttsLevelRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  micLevelRef.current = audioLevel;

  useEffect(() => {
    const unsub = ttsEngine.subscribe((st) => {
      const next = st.isSpeaking ? st.audioLevel : 0;
      ttsLevelRef.current = next;
      setTtsLevel(next);
    });
    return unsub;
  }, []);

  const isListening = voiceState === 'LISTENING' && !micMuted;
  const isSpeaking = voiceState === 'SPEAKING';
  const isBusy = voiceState === 'PROCESSING' || voiceState === 'THINKING';

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      const staticBase = isSpeaking ? 0.62 : isListening ? Math.max(0.24, audioLevel) : isBusy ? 0.34 : 0.12;
      setBars(BAR_PROFILES.map((p) => Math.max(0.12, Math.min(1, staticBase * p.envelope))));
      return;
    }

    const animate = () => {
      const t = performance.now() / 1000;
      const targetEnergy = isSpeaking
        ? speakerMuted
          ? 0.24
          : Math.max(0.3, ttsLevelRef.current > 0.04 ? ttsLevelRef.current : 0.5)
        : isListening
        ? Math.max(0.1, micLevelRef.current)
        : isBusy
        ? 0.28
        : 0;

      const rate = targetEnergy > smoothedEnergyRef.current ? 0.44 : 0.18;
      smoothedEnergyRef.current += (targetEnergy - smoothedEnergyRef.current) * rate;
      const energy = smoothedEnergyRef.current;

      const nextBars = BAR_PROFILES.map((p, idx) => {
        let target = 0.12;

        if (isListening) {
          const wave =
            0.55 +
            0.28 * Math.sin(t * 7.8 * p.freqA + p.phase) +
            0.17 * Math.cos(t * 11.4 * p.freqB - p.phase * 0.6);
          target = 0.14 + energy * p.envelope * wave * 1.18;
        } else if (isSpeaking) {
          const cadence =
            0.54 +
            0.29 * Math.sin(t * 9.6 * p.freqA + p.phase) +
            0.17 * Math.cos(t * 14.5 * p.freqB + idx * 0.32);
          target = 0.16 + energy * p.envelope * cadence * 1.15;
        } else if (isBusy) {
          const ripple = 0.5 + 0.5 * Math.sin(t * 4.5 - idx * 0.4);
          target = 0.15 + ripple * 0.4 * p.envelope;
        } else {
          const idleBreath = 0.5 + 0.5 * Math.sin(t * 2 + idx * 0.3);
          target = 0.1 + idleBreath * 0.06 * p.envelope;
        }

        const prev = barsRef.current[idx] ?? 0.14;
        const nextVal = prev + (target - prev) * 0.4;
        return Math.max(0.1, Math.min(1, nextVal));
      });

      barsRef.current = nextBars;
      setBars(nextBars);
      rafRef.current = requestAnimationFrame(animate);
    };

    rafRef.current = requestAnimationFrame(animate);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isListening, isSpeaking, isBusy, speakerMuted, audioLevel]);

  const statusLabel = isSpeaking
    ? speakerMuted
      ? 'Muted'
      : 'Speaking'
    : isListening
    ? 'Listening'
    : isBusy
    ? 'Thinking'
    : 'Ready';

  const maxBarPx = variant === 'orb' ? 24 : 42;
  const activeLevelGlow = isSpeaking
    ? Math.max(0.35, ttsLevel)
    : isListening
    ? Math.max(0.2, audioLevel)
    : 0.15;

  return (
    <div
      role="img"
      aria-label={`Live audio waveform: ${statusLabel}`}
      className={`inline-flex items-center gap-2 rounded-full backdrop-blur-md border transition-all duration-200 ${
        variant === 'orb'
          ? 'px-3 py-1.5 bg-[#070E20]/88 border-[var(--urfi-accent)]/55 shadow-[0_6px_20px_rgba(7,14,32,0.7)]'
          : 'w-full justify-between px-4 py-2.5 bg-[var(--urfi-surface)] border-[var(--urfi-border)]'
      } ${className}`}
      style={{
        boxShadow:
          variant === 'orb' && (isListening || isSpeaking)
            ? `0 0 ${12 + Math.round(activeLevelGlow * 18)}px var(--urfi-accent-soft)`
            : undefined,
      }}
    >
      <span className="inline-flex items-center gap-1.5 shrink-0">
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            isSpeaking || isListening
              ? 'bg-[var(--urfi-accent)] animate-pulse'
              : 'bg-sky-400 animate-pulse'
          }`}
        />
        <span className="text-[10px] font-semibold tracking-wide uppercase text-white/90">
          {statusLabel}
        </span>
      </span>

      <div
        className={`flex items-center justify-center gap-[2.5px] ${
          variant === 'orb' ? 'h-6' : 'h-11 flex-1'
        }`}
      >
        {bars.map((val, idx) => {
          const dist = Math.abs(idx - CENTER_IDX) / CENTER_IDX;
          const barHeightPx = Math.max(3, Math.round(val * maxBarPx));
          return (
            <span
              key={idx}
              className="w-[2.5px] sm:w-[3px] rounded-full transition-[opacity] duration-150"
              style={{
                height: `${barHeightPx}px`,
                backgroundColor: isBusy ? 'rgba(147, 197, 253, 0.9)' : 'var(--urfi-accent)',
                opacity: Math.max(0.45, 1 - dist * 0.4),
              }}
            />
          );
        })}
      </div>
    </div>
  );
};

export default AudioWaveform;
