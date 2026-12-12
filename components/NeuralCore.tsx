import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ThemeId, THEMES } from '../services/theme';
import { UrfiMoodType } from '../types';

export type NeuralCoreMode = 'idle' | 'listening' | 'thinking' | 'speaking';

export interface MoodVisualEffect {
  primary: string;
  secondary: string;
  accent: string;
  glow: string;
  cssClass: string;
  label: string;
  romanUrdu: string;
  effectName: string;
  rippleColor: string;
  driftDurationSec: number;
  particleIntensity: number;
}

export const URFI_MOOD_EFFECTS: Record<UrfiMoodType, MoodVisualEffect> = {
  focused: {
    primary: '#3b82f6', // Calm Blue
    secondary: '#1d4ed8',
    accent: '#38bdf8',
    glow: 'rgba(59, 130, 246, 0.75)',
    cssClass: 'neural-mood-focused',
    label: 'Focused',
    romanUrdu: 'Pur-Azm',
    effectName: 'Calm Blue Shift',
    rippleColor: '#3b82f6',
    driftDurationSec: 18,
    particleIntensity: 0.72,
  },
  empathetic: {
    primary: '#f59e0b', // Warm Amber
    secondary: '#d97706',
    accent: '#fb7185',
    glow: 'rgba(245, 158, 11, 0.8)',
    cssClass: 'neural-mood-empathetic',
    label: 'Empathetic',
    romanUrdu: 'Hamdardana',
    effectName: 'Warm Amber Pulse',
    rippleColor: '#f59e0b',
    driftDurationSec: 16,
    particleIntensity: 0.82,
  },
  creative: {
    primary: '#f59e0b',
    secondary: '#ec4899',
    accent: '#a855f7',
    glow: 'rgba(245, 158, 11, 0.75)',
    cssClass: 'neural-mood-creative',
    label: 'Creative',
    romanUrdu: 'Takhleeqi',
    effectName: 'Golden Prismatic Flare',
    rippleColor: '#fbbf24',
    driftDurationSec: 11,
    particleIntensity: 0.95,
  },
  analytical: {
    primary: '#06b6d4', // Laser Cyan
    secondary: '#0284c7',
    accent: '#2dd4bf',
    glow: 'rgba(6, 182, 212, 0.75)',
    cssClass: 'neural-mood-analytical',
    label: 'Analytical',
    romanUrdu: 'Tajziyati',
    effectName: 'Precision Cyan Scan',
    rippleColor: '#06b6d4',
    driftDurationSec: 13,
    particleIntensity: 0.78,
  },
  cheerful: {
    primary: '#10b981', // Emerald
    secondary: '#059669',
    accent: '#34d399',
    glow: 'rgba(16, 185, 129, 0.75)',
    cssClass: 'neural-mood-cheerful',
    label: 'Cheerful',
    romanUrdu: 'Khush-Gawaar',
    effectName: 'Emerald Bloom',
    rippleColor: '#10b981',
    driftDurationSec: 12,
    particleIntensity: 0.92,
  },
  happy: {
    primary: '#10b981',
    secondary: '#059669',
    accent: '#6ee7b7',
    glow: 'rgba(16, 185, 129, 0.75)',
    cssClass: 'neural-mood-happy',
    label: 'Happy',
    romanUrdu: 'Khush',
    effectName: 'Emerald Bloom',
    rippleColor: '#10b981',
    driftDurationSec: 12,
    particleIntensity: 0.92,
  },
  serene: {
    primary: '#14b8a6', // Tranquil Teal
    secondary: '#0f766e',
    accent: '#5eead4',
    glow: 'rgba(20, 184, 166, 0.7)',
    cssClass: 'neural-mood-serene',
    label: 'Serene',
    romanUrdu: 'Pursukoon',
    effectName: 'Tranquil Teal Tide',
    rippleColor: '#14b8a6',
    driftDurationSec: 24,
    particleIntensity: 0.65,
  },
  concerned: {
    primary: '#f43f5e', // Rose
    secondary: '#be123c',
    accent: '#fb923c',
    glow: 'rgba(244, 63, 94, 0.75)',
    cssClass: 'neural-mood-concerned',
    label: 'Concerned',
    romanUrdu: 'Fikarmand',
    effectName: 'Protective Rose Pulse',
    rippleColor: '#f43f5e',
    driftDurationSec: 14,
    particleIntensity: 0.85,
  },
  neutral: {
    primary: '#0ea5e9', // Sky Blue
    secondary: '#6366f1',
    accent: '#22d3ee',
    glow: 'rgba(14, 165, 233, 0.65)',
    cssClass: 'neural-mood-neutral',
    label: 'Neutral',
    romanUrdu: 'Mutawazan',
    effectName: 'Harmonic Equilibrium',
    rippleColor: '#0ea5e9',
    driftDurationSec: 20,
    particleIntensity: 0.68,
  },
};

interface NeuralCoreProps {
  isActive: boolean;
  status?: 'DISCONNECTED' | 'CONNECTING' | 'CONNECTED' | 'ERROR';
  audioLevel?: number;
  theme?: ThemeId;
  mode?: NeuralCoreMode;
  mood?: UrfiMoodType;
  className?: string;
}

const NeuralCore: React.FC<NeuralCoreProps> = ({ 
  isActive, 
  status = 'DISCONNECTED', 
  audioLevel = 0, 
  theme = 'neural-aurora',
  mode,
  mood = 'focused',
  className = '',
}) => {
  const themeConfig = THEMES[theme] || THEMES['neural-aurora'];
  const defaultPrimaryColor = themeConfig.primaryColor || '#00f0ff';
  const defaultSecondaryColor = themeConfig.secondaryColor || '#a855f7';

  // Mood shift animation state
  const [isMoodShifting, setIsMoodShifting] = useState(false);
  const [moodShiftKey, setMoodShiftKey] = useState(0);
  const prevMoodRef = useRef<UrfiMoodType | undefined>(undefined);

  const moodEffect = URFI_MOOD_EFFECTS[mood] || URFI_MOOD_EFFECTS.focused;
  const isCheerful = mood === 'cheerful' || mood === 'happy';
  const isConcerned = mood === 'concerned';
  const hasEmotionalFeedbackGlow = isCheerful || isConcerned;

  useEffect(() => {
    // Only trigger animation when mood actually transitions
    if (prevMoodRef.current !== undefined && prevMoodRef.current !== mood) {
      setIsMoodShifting(true);
      setMoodShiftKey(prev => prev + 1);
      const timer = setTimeout(() => {
        setIsMoodShifting(false);
      }, 2300);
      prevMoodRef.current = mood;
      return () => clearTimeout(timer);
    }
    prevMoodRef.current = mood;
  }, [mood]);

  // Blend theme and active mood color
  const useThemePortraitPalette = theme === 'crimson-amber' && !isMoodShifting && !hasEmotionalFeedbackGlow;
  const primaryColor = isMoodShifting 
    ? moodEffect.primary 
    : hasEmotionalFeedbackGlow 
    ? (isCheerful ? '#10b981' : '#f43f5e') 
    : useThemePortraitPalette
    ? defaultPrimaryColor
    : (mood ? moodEffect.primary : defaultPrimaryColor);
  const violetColor = isMoodShifting 
    ? moodEffect.secondary 
    : hasEmotionalFeedbackGlow
    ? (isCheerful ? '#059669' : '#be123c')
    : useThemePortraitPalette
    ? defaultSecondaryColor
    : (mood ? moodEffect.secondary : defaultSecondaryColor);
  const accentColor = useThemePortraitPalette
    ? (themeConfig.accentColor || defaultSecondaryColor)
    : (mood ? moodEffect.accent : defaultSecondaryColor);
  const glowColor = hasEmotionalFeedbackGlow 
    ? (isCheerful ? 'rgba(16, 185, 129, 0.75)' : 'rgba(244, 63, 94, 0.75)') 
    : useThemePortraitPalette
    ? (themeConfig.glowColor || 'rgba(245, 176, 65, 0.72)')
    : moodEffect.glow;

  // Determine current operating state
  const computedMode: NeuralCoreMode = mode || (() => {
    if (status === 'CONNECTING') return 'thinking';
    if (status === 'CONNECTED') {
      if (audioLevel > 0.06) return 'listening';
      return 'idle';
    }
    return 'idle';
  })();

  // Dynamic values based on mode & audioLevel (GPU-composited transform & opacity)
  const normalizedLevel = Math.min(Math.max(audioLevel, 0), 1);
  const isSpeakingMode = computedMode === 'speaking';
  const isListeningMode = computedMode === 'listening';
  const showVoiceWaves = isActive || isSpeakingMode || isListeningMode || normalizedLevel > 0.05;

  // Core & aura pulse amplify visibly when Urfi is speaking
  const coreScale = 1 + normalizedLevel * (isSpeakingMode ? 0.38 : isListeningMode ? 0.2 : 0.12);
  const auraScale = 1 + normalizedLevel * (isSpeakingMode ? 0.5 : isListeningMode ? 0.28 : 0.16);
  const nucleusScale = 1 + normalizedLevel * (isSpeakingMode ? 0.28 : 0.12);
  const vocalArcScale = 1 + normalizedLevel * (isSpeakingMode ? 0.34 : 0.16);

  // Mood-reactive drift pace accelerates gently when speaking or thinking
  const driftDuration = Math.max(
    6,
    moodEffect.driftDurationSec * (isSpeakingMode ? 0.65 : computedMode === 'thinking' ? 0.75 : 1)
  );

  // Precompute static orbital particle geometry once
  const orbitalParticles = useMemo(() => {
    const angles = [0, 45, 90, 135, 180, 225, 270, 315];
    const r = 90;
    return angles.map((angle, i) => {
      const rad = (angle * Math.PI) / 180;
      return {
        angle,
        cx: 120 + r * Math.cos(rad),
        cy: 120 + r * Math.sin(rad),
        isViolet: i % 2 === 1,
      };
    });
  }, []);

  // Precompute subtle ambient background particle constellation (deterministic layout)
  const ambientParticles = useMemo(() => {
    return Array.from({ length: 20 }, (_, i) => {
      const goldenAngle = i * 137.508;
      const rad = (goldenAngle * Math.PI) / 180;
      const radiusPct = 24 + ((i * 19) % 24); // 24%..47% from center
      const xPct = 50 + radiusPct * Math.cos(rad);
      const yPct = 50 + radiusPct * Math.sin(rad);
      const dx = Math.round(Math.cos(rad + 0.8) * (4 + (i % 4) * 2));
      const dy = Math.round(Math.sin(rad + 0.8) * (4 + ((i + 2) % 4) * 2));
      const sizePx = 2 + (i % 3) * 1.1;
      const toneIndex = i % 3; // 0: primary, 1: secondary, 2: accent
      return {
        id: i,
        left: `${xPct.toFixed(1)}%`,
        top: `${yPct.toFixed(1)}%`,
        sizePx,
        dx: `${dx}px`,
        dy: `${dy}px`,
        floatDur: `${(5.5 + (i % 5) * 1.4).toFixed(1)}s`,
        twinkleDur: `${(3.2 + (i % 4) * 1.1).toFixed(1)}s`,
        delay: `${-((i * 0.65) % 5).toFixed(2)}s`,
        toneIndex,
      };
    });
  }, []);

  return (
    <div 
      className={`relative w-56 h-56 sm:w-64 sm:h-64 md:w-80 md:h-80 flex items-center justify-center select-none ${isMoodShifting ? moodEffect.cssClass : ''} ${className}`}
      role="img"
      aria-label={`Urfi Neural Core: ${computedMode}, Mood: ${moodEffect.label}`}
      style={{
        transition: 'filter 0.7s ease, transform 0.6s ease',
        '--nc-audio': String(normalizedLevel),
        '--nc-drift-duration': `${driftDuration.toFixed(1)}s`,
        '--nc-counter-duration': `${(driftDuration * 1.4).toFixed(1)}s`,
      } as React.CSSProperties}
    >
      {/* Dynamic Holographic Mood Shift Badge */}
      {isMoodShifting && (
        <div 
          key={`holo-${moodShiftKey}-${mood}`}
          className="absolute -top-7 left-1/2 -translate-x-1/2 pointer-events-none z-30 neural-mood-holo-badge flex items-center gap-2 px-3 py-1 rounded-full text-[10px] sm:text-[11px] font-mono font-bold tracking-wider uppercase backdrop-blur-md shadow-2xl border"
          style={{
            backgroundColor: `${moodEffect.primary}22`,
            borderColor: `${moodEffect.primary}80`,
            color: '#ffffff',
            boxShadow: `0 0 24px ${glowColor}`
          }}
        >
          <span 
            className="w-2 h-2 rounded-full animate-ping shrink-0" 
            style={{ backgroundColor: moodEffect.primary }} 
          />
          <span className="font-semibold text-white drop-shadow-sm whitespace-nowrap">
            {moodEffect.romanUrdu} • {moodEffect.effectName}
          </span>
        </div>
      )}

      {/* Subtle Emotional Feedback Halo Glow for 'cheerful' and 'concerned' */}
      {hasEmotionalFeedbackGlow && (
        <>
          {/* Outer Breathing Soft Glow Ring */}
          <div 
            className={`absolute -inset-3 sm:-inset-5 rounded-full pointer-events-none transition-all duration-700 z-0 ${
              isCheerful ? 'neural-cheerful-glow-ring' : 'neural-concerned-glow-ring'
            }`}
            style={{
              border: `1.5px solid ${isCheerful ? 'rgba(16, 185, 129, 0.45)' : 'rgba(244, 63, 94, 0.45)'}`,
            }}
          />

          {/* Secondary Subtly Expanding Ambient Halo */}
          <div 
            className="absolute -inset-6 sm:-inset-10 rounded-full pointer-events-none transition-all duration-1000 z-0"
            style={{
              background: `radial-gradient(circle, ${isCheerful ? 'rgba(16, 185, 129, 0.18)' : 'rgba(244, 63, 94, 0.18)'} 0%, transparent 72%)`,
              filter: 'blur(16px)',
            }}
          />

          {/* Subtle Emotional Feedback Pill Badge */}
          <div 
            className="absolute -bottom-6 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full text-[10px] font-mono tracking-wider flex items-center gap-1.5 backdrop-blur-md border shadow-lg pointer-events-none z-20 transition-all duration-500 whitespace-nowrap"
            style={{
              backgroundColor: isCheerful ? 'rgba(6, 78, 59, 0.85)' : 'rgba(136, 19, 55, 0.85)',
              borderColor: isCheerful ? 'rgba(16, 185, 129, 0.55)' : 'rgba(244, 63, 94, 0.55)',
              color: isCheerful ? '#a7f3d0' : '#fecdd3',
              boxShadow: isCheerful ? '0 0 16px rgba(16, 185, 129, 0.35)' : '0 0 16px rgba(244, 63, 94, 0.35)'
            }}
          >
            <span 
              className="w-1.5 h-1.5 rounded-full animate-ping shrink-0" 
              style={{ backgroundColor: isCheerful ? '#10b981' : '#f43f5e' }} 
            />
            <span className="font-semibold uppercase tracking-wider text-[9px]">
              {isCheerful ? '😊 Cheerful Glow' : '❤️ Concerned Glow'}
            </span>
          </div>
        </>
      )}

      {/* Concentric Expanding Mood Shift Ripple Waves */}
      {isMoodShifting && (
        <>
          <div 
            key={`ripple-1-${moodShiftKey}`}
            className="absolute inset-2 rounded-full pointer-events-none neural-core-mood-ripple z-0"
            style={{
              border: `2px solid ${moodEffect.rippleColor}`,
              boxShadow: `0 0 28px ${glowColor}`,
              animationDuration: '2.0s'
            }}
          />
          <div 
            key={`ripple-2-${moodShiftKey}`}
            className="absolute inset-6 rounded-full pointer-events-none neural-core-mood-ripple z-0"
            style={{
              border: `1.5px solid ${moodEffect.primary}`,
              boxShadow: `0 0 20px ${glowColor}`,
              animationDuration: '2.4s',
              animationDelay: '0.35s'
            }}
          />
        </>
      )}

      {/* 0. Mood-Adaptive Color-Shifting Background Aurora Field */}
      <div
        className="absolute -inset-6 sm:-inset-8 rounded-full pointer-events-none overflow-hidden z-0"
        style={{
          maskImage: 'radial-gradient(circle, black 35%, transparent 74%)',
          WebkitMaskImage: 'radial-gradient(circle, black 35%, transparent 74%)',
          opacity: Math.min(0.95, 0.45 + moodEffect.particleIntensity * 0.25 + normalizedLevel * 0.3),
          transition: 'opacity 600ms ease',
        }}
      >
        <div
          className="absolute inset-0 rounded-full neural-aurora-drift"
          style={{
            background: `conic-gradient(from 0deg at 50% 50%, ${primaryColor}36, ${violetColor}2e, ${accentColor}38, ${primaryColor}36)`,
            filter: 'blur(26px)',
            transition: 'background 900ms ease',
          }}
        />
        <div
          className="absolute inset-4 rounded-full neural-aurora-counter-drift"
          style={{
            background: `radial-gradient(circle at 30% 35%, ${accentColor}30 0%, transparent 55%), radial-gradient(circle at 72% 68%, ${violetColor}2c 0%, transparent 58%)`,
            filter: 'blur(18px)',
            transition: 'background 900ms ease',
          }}
        />
      </div>

      {/* 0b. Subtle Mood-Responsive Background Particle Field */}
      <div
        className="absolute -inset-4 sm:-inset-6 rounded-full pointer-events-none z-0"
        style={{
          transform: `scale(${1 + normalizedLevel * 0.14})`,
          transition: 'transform 140ms cubic-bezier(0.16, 1, 0.3, 1)',
          willChange: 'transform',
        }}
      >
        {ambientParticles.map((p) => {
          const particleColor =
            p.toneIndex === 0 ? primaryColor : p.toneIndex === 1 ? violetColor : accentColor;
          const minOp = (0.14 + moodEffect.particleIntensity * 0.14).toFixed(2);
          const maxOp = Math.min(0.92, 0.42 + moodEffect.particleIntensity * 0.32 + normalizedLevel * 0.25).toFixed(2);
          return (
            <span
              key={p.id}
              className="absolute rounded-full neural-bg-particle"
              style={{
                left: p.left,
                top: p.top,
                width: `${p.sizePx}px`,
                height: `${p.sizePx}px`,
                backgroundColor: particleColor,
                boxShadow: `0 0 ${p.sizePx * 3.5}px ${particleColor}`,
                transition: 'background-color 750ms ease, box-shadow 750ms ease',
                animationDelay: p.delay,
                '--np-dx': p.dx,
                '--np-dy': p.dy,
                '--np-float-dur': p.floatDur,
                '--np-twinkle-dur': p.twinkleDur,
                '--np-min-op': minOp,
                '--np-max-op': maxOp,
              } as React.CSSProperties}
            />
          );
        })}
      </div>

      {/* 1. Deep Atmospheric Ambient Glow with Mood Color Adaptability (GPU transform/opacity only) */}
      <div 
        className="absolute inset-0 rounded-full pointer-events-none"
        style={{
          background: hasEmotionalFeedbackGlow
            ? `radial-gradient(circle, ${isCheerful ? 'rgba(16, 185, 129, 0.38)' : 'rgba(244, 63, 94, 0.38)'} 0%, ${isCheerful ? 'rgba(5, 150, 105, 0.22)' : 'rgba(190, 18, 60, 0.22)'} 45%, transparent 72%)`
            : `radial-gradient(circle, ${primaryColor}45 0%, ${violetColor}28 42%, transparent 72%)`,
          filter: 'blur(36px)',
          transform: `scale(${auraScale * (isListeningMode ? 1.18 : isSpeakingMode ? 1.14 : 1.0)})`,
          opacity: isSpeakingMode
            ? Math.min(1, 0.55 + normalizedLevel * 0.45)
            : isActive
            ? Math.min(0.95, 0.5 + normalizedLevel * 0.4)
            : hasEmotionalFeedbackGlow
            ? 0.65
            : 0.45,
          transition: 'transform 95ms cubic-bezier(0.16, 1, 0.3, 1), opacity 120ms ease-out, background 700ms ease, box-shadow 700ms ease',
          willChange: 'transform, opacity',
          boxShadow: isMoodShifting 
            ? `0 0 45px ${glowColor}` 
            : isCheerful
            ? '0 0 38px 6px rgba(16, 185, 129, 0.45)'
            : isConcerned
            ? '0 0 38px 6px rgba(244, 63, 94, 0.45)'
            : 'none'
        }}
      />

      {/* 2. Mode-Specific Outer Expanding Waves (Listening & Speaking) */}
      {isActive && isListeningMode && (
        <>
          <div 
            className="absolute inset-2 rounded-full border border-cyan-400/30 animate-ping duration-1000 pointer-events-none"
            style={{ animationDuration: '2.4s' }}
          />
          <div 
            className="absolute -inset-4 rounded-full border border-cyan-300/20 animate-ping duration-1000 pointer-events-none"
            style={{ animationDuration: '3.2s', animationDelay: '0.8s' }}
          />
        </>
      )}

      {showVoiceWaves && isSpeakingMode && (
        <div 
          className="absolute -inset-2 rounded-full border border-violet-400/35 pointer-events-none"
          style={{ 
            transform: `scale(${1 + normalizedLevel * 0.22})`,
            opacity: 0.28 + normalizedLevel * 0.55,
            transition: 'transform 90ms cubic-bezier(0.16, 1, 0.3, 1), opacity 100ms ease-out',
            willChange: 'transform, opacity',
          }}
        />
      )}

      {/* 3. High-Tech SVG Neural Intelligence Orb */}
      <svg 
        viewBox="0 0 240 240" 
        className="w-full h-full relative z-10 overflow-visible"
      >
        <defs>
          {/* Radial Gradient for the Core */}
          <radialGradient id="auroraCoreGradient" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="25%" stopColor={primaryColor} stopOpacity="0.9" style={{ transition: 'stop-color 700ms ease' }} />
            <stop offset="65%" stopColor={violetColor} stopOpacity="0.65" style={{ transition: 'stop-color 700ms ease' }} />
            <stop offset="100%" stopColor="transparent" stopOpacity="0" />
          </radialGradient>

          {/* Secondary Soft Ambient Gradient */}
          <radialGradient id="auroraVioletAura" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={violetColor} stopOpacity="0.45" style={{ transition: 'stop-color 700ms ease' }} />
            <stop offset="55%" stopColor={accentColor} stopOpacity="0.24" style={{ transition: 'stop-color 700ms ease' }} />
            <stop offset="100%" stopColor="transparent" stopOpacity="0" />
          </radialGradient>

          {/* Refined Soft Glow Filter */}
          <filter id="auroraGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="3.5" result="glow" />
            <feMerge>
              <feMergeNode in="glow" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* --- Outer Subtle Orbital Rings --- */}
        <g className="transition-all duration-1000" style={{ transformOrigin: '120px 120px' }}>
          {/* Ring 1: Very subtle dashed outer trajectory */}
          <circle
            cx="120"
            cy="120"
            r="104"
            fill="none"
            stroke={primaryColor}
            strokeWidth="0.75"
            strokeDasharray="3 9"
            className={`opacity-35 ${computedMode === 'thinking' ? 'animate-[spin_24s_linear_infinite]' : 'animate-[spin_60s_linear_infinite]'}`}
            style={{ transformOrigin: '120px 120px', transition: 'stroke 0.8s ease' }}
          />

          {/* Ring 2: Subtle counter-rotating ring */}
          <circle
            cx="120"
            cy="120"
            r="90"
            fill="none"
            stroke={violetColor}
            strokeWidth="0.75"
            strokeDasharray="16 28"
            className={`opacity-40 ${computedMode === 'thinking' ? 'animate-[spin_18s_linear_infinite_reverse]' : 'animate-[spin_45s_linear_infinite_reverse]'}`}
            style={{ transformOrigin: '120px 120px', transition: 'stroke 0.8s ease' }}
          />

          {/* Ring 3: Delicate inner halo */}
          <circle
            cx="120"
            cy="120"
            r="74"
            fill="none"
            stroke={primaryColor}
            strokeWidth="1"
            strokeDasharray={computedMode === 'speaking' ? '8 6' : '30 15'}
            className={`opacity-45 ${computedMode === 'speaking' ? 'animate-[spin_12s_linear_infinite]' : 'animate-[spin_35s_linear_infinite]'}`}
            style={{ transformOrigin: '120px 120px', transition: 'stroke 0.8s ease' }}
          />
        </g>

        {/* --- Subtle Rotating Neural Particles --- */}
        <g 
          className={`transition-opacity duration-700 ${computedMode === 'thinking' ? 'animate-[spin_15s_linear_infinite]' : 'animate-[spin_40s_linear_infinite]'}`}
          style={{ transformOrigin: '120px 120px', willChange: 'transform' }}
        >
          {orbitalParticles.map(({ angle, cx, cy, isViolet }) => (
            <g key={angle}>
              <circle
                cx={cx}
                cy={cy}
                r={computedMode === 'thinking' ? 1.8 : isSpeakingMode ? 1.6 : 1.2}
                fill={isViolet ? violetColor : primaryColor}
                className="opacity-75 transition-colors duration-700"
                filter="url(#auroraGlow)"
              />
              {/* Micro connecting neural filament */}
              {showVoiceWaves && (
                <line
                  x1="120"
                  y1="120"
                  x2={cx}
                  y2={cy}
                  stroke={isViolet ? violetColor : primaryColor}
                  strokeWidth={isSpeakingMode ? '0.55' : '0.4'}
                  strokeDasharray="2 6"
                  style={{
                    opacity: isSpeakingMode ? 0.18 + normalizedLevel * 0.35 : 0.22,
                    transition: 'opacity 120ms ease-out',
                  }}
                />
              )}
            </g>
          ))}
        </g>

        {/* --- Real-Time Audio-Reactive Harmonic Rings & Vocal Energy Arcs --- */}
        {showVoiceWaves && (
          <g style={{ transformOrigin: '120px 120px' }}>
            {/* 3 Concentric Harmonic Pulse Rings driven by GPU transform & opacity */}
            {[
              { r: 52, boost: 0.24, baseOp: 0.22, sw: 1.1 },
              { r: 66, boost: 0.32, baseOp: 0.17, sw: 0.9 },
              { r: 80, boost: 0.4, baseOp: 0.12, sw: 0.75 },
            ].map((ring, idx) => {
              const speakMultiplier = isSpeakingMode ? 1.0 : 0.55;
              const ringScale = 1 + normalizedLevel * ring.boost * speakMultiplier;
              const ringOpacity = Math.min(
                0.92,
                ring.baseOp + normalizedLevel * (isSpeakingMode ? 0.65 - idx * 0.1 : 0.32 - idx * 0.06)
              );
              return (
                <circle
                  key={ring.r}
                  cx="120"
                  cy="120"
                  r={ring.r}
                  fill="none"
                  stroke={idx % 2 === 1 ? violetColor : primaryColor}
                  strokeWidth={isSpeakingMode ? ring.sw + normalizedLevel * 0.6 : ring.sw}
                  style={{
                    transform: `scale(${ringScale})`,
                    transformOrigin: '120px 120px',
                    opacity: ringOpacity,
                    transition: 'transform 85ms cubic-bezier(0.16, 1, 0.3, 1), opacity 110ms ease-out',
                    willChange: 'transform, opacity',
                  }}
                />
              );
            })}

            {/* Continuous Speaking Outward Ripple (visible especially when Urfi is speaking) */}
            {isSpeakingMode && (
              <circle
                cx="120"
                cy="120"
                r="58"
                fill="none"
                stroke={primaryColor}
                strokeWidth={1.1 + normalizedLevel * 0.8}
                className="neural-core-speak-ripple"
                filter="url(#auroraGlow)"
              />
            )}

            {/* Subtle Rotating Vocal Resonance Arcs reacting to audioLevel */}
            <g
              className="neural-core-wave-spin"
              style={{
                opacity: isSpeakingMode ? 0.35 + normalizedLevel * 0.6 : 0.15 + normalizedLevel * 0.35,
                transition: 'opacity 120ms ease-out',
              }}
            >
              <g
                style={{
                  transform: `scale(${vocalArcScale})`,
                  transformOrigin: '120px 120px',
                  transition: 'transform 80ms cubic-bezier(0.16, 1, 0.3, 1)',
                  willChange: 'transform',
                }}
              >
                <path
                  d="M 88 74 A 56 56 0 0 1 152 74"
                  fill="none"
                  stroke={primaryColor}
                  strokeWidth="1.25"
                  strokeLinecap="round"
                />
                <path
                  d="M 166 88 A 56 56 0 0 1 166 152"
                  fill="none"
                  stroke={violetColor}
                  strokeWidth="1.1"
                  strokeLinecap="round"
                />
                <path
                  d="M 152 166 A 56 56 0 0 1 88 166"
                  fill="none"
                  stroke={primaryColor}
                  strokeWidth="1.25"
                  strokeLinecap="round"
                />
                <path
                  d="M 74 152 A 56 56 0 0 1 74 88"
                  fill="none"
                  stroke={violetColor}
                  strokeWidth="1.1"
                  strokeLinecap="round"
                />
              </g>
            </g>
          </g>
        )}

        {/* --- Central Living Neural Intelligence Orb (GPU-composited transform) --- */}
        <g 
          style={{ 
            transform: `scale(${coreScale})`, 
            transformOrigin: '120px 120px',
            transition: 'transform 80ms cubic-bezier(0.16, 1, 0.3, 1)',
            willChange: 'transform',
          }}
        >
          {/* Outer Atmospheric Aura */}
          <circle
            cx="120"
            cy="120"
            r="50"
            fill="url(#auroraVioletAura)"
            className={computedMode === 'idle' ? 'animate-pulse-slow' : undefined}
            style={{
              transform: `scale(${1 + normalizedLevel * (isSpeakingMode ? 0.22 : 0.1)})`,
              transformOrigin: '120px 120px',
              opacity: isSpeakingMode ? 0.72 + normalizedLevel * 0.28 : 0.65 + normalizedLevel * 0.25,
              transition: 'transform 90ms cubic-bezier(0.16, 1, 0.3, 1), opacity 110ms ease-out',
              willChange: 'transform, opacity',
            }}
          />

          {/* Speaking Resonance Bloom Ring around the core */}
          <circle
            cx="120"
            cy="120"
            r="36"
            fill="none"
            stroke={primaryColor}
            strokeWidth={isSpeakingMode ? 1.5 : 0.9}
            filter="url(#auroraGlow)"
            style={{
              transform: `scale(${1 + normalizedLevel * (isSpeakingMode ? 0.26 : 0.1)})`,
              transformOrigin: '120px 120px',
              opacity: isSpeakingMode ? 0.3 + normalizedLevel * 0.65 : normalizedLevel * 0.28,
              transition: 'transform 75ms cubic-bezier(0.16, 1, 0.3, 1), opacity 100ms ease-out',
              willChange: 'transform, opacity',
            }}
          />

          {/* Living Luminescent Core */}
          <circle
            cx="120"
            cy="120"
            r="32"
            fill="url(#auroraCoreGradient)"
            filter="url(#auroraGlow)"
            className={computedMode === 'idle' ? 'animate-pulse-slow' : undefined}
            style={{
              transform: `scale(${1 + normalizedLevel * (isSpeakingMode ? 0.16 : 0.08)})`,
              transformOrigin: '120px 120px',
              transition: 'transform 75ms cubic-bezier(0.16, 1, 0.3, 1)',
              willChange: 'transform',
            }}
          />

          {/* Subtle Organic Neural Nucleus Lines */}
          <g
            style={{
              transform: `scale(${nucleusScale})`,
              transformOrigin: '120px 120px',
              opacity: isSpeakingMode ? 0.8 + normalizedLevel * 0.2 : 0.75,
              transition: 'transform 75ms cubic-bezier(0.16, 1, 0.3, 1), opacity 100ms ease-out',
              willChange: 'transform, opacity',
            }}
          >
            {/* Center diamond ring */}
            <path
              d="M120 106 L134 120 L120 134 L106 120 Z"
              fill="none"
              stroke="#ffffff"
              strokeWidth="0.8"
              strokeDasharray="2 3"
              className="opacity-70"
            />
            {/* Core horizontal beacon */}
            <line
              x1="110"
              y1="120"
              x2="130"
              y2="120"
              stroke="#ffffff"
              strokeWidth={isSpeakingMode ? 1.2 + normalizedLevel * 0.6 : 1.2}
              strokeLinecap="round"
              className="opacity-90"
              filter="url(#auroraGlow)"
            />
            {/* Micro heart dot */}
            <circle
              cx="120"
              cy="120"
              r={isSpeakingMode ? 2.6 + normalizedLevel * 0.9 : 2.5}
              fill="#ffffff"
              filter="url(#auroraGlow)"
            />
          </g>
        </g>
      </svg>
    </div>
  );
};

export default React.memo(NeuralCore);

