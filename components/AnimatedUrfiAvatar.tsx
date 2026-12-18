import React, { useEffect, useRef, useState } from 'react';
import { SmartVoiceState, UrfiMoodType } from '../types';
import { ttsEngine } from '../services/ttsEngine';

interface AnimatedUrfiAvatarProps {
  portraitUrl: string;
  voiceState: SmartVoiceState;
  micAudioLevel: number;
  micMuted?: boolean;
  speakerMuted?: boolean;
  mood?: UrfiMoodType;
  displayMode?: 'animated' | 'portrait';
}

export const AnimatedUrfiAvatar: React.FC<AnimatedUrfiAvatarProps> = ({
  portraitUrl,
  voiceState,
  micAudioLevel,
  micMuted = false,
  speakerMuted = false,
  mood = 'neutral',
  displayMode = 'animated',
}) => {
  const [ttsLevel, setTtsLevel] = useState(0);
  const [isBlinking, setIsBlinking] = useState(false);
  const [mouthPhase, setMouthPhase] = useState(0);
  const phaseFrameRef = useRef<number | null>(null);

  useEffect(() => {
    const unsub = ttsEngine.subscribe((st) => {
      setTtsLevel(st.isSpeaking ? st.audioLevel : 0);
    });
    return unsub;
  }, []);

  // Natural blinking loop (respects reduced motion)
  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    const scheduleBlink = () => {
      const delay = 2600 + Math.random() * 2800;
      timeoutId = setTimeout(() => {
        setIsBlinking(true);
        setTimeout(() => {
          setIsBlinking(false);
          scheduleBlink();
        }, 145);
      }, delay);
    };
    scheduleBlink();
    return () => {
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, []);

  const isSpeaking = voiceState === 'SPEAKING';
  const isListening = voiceState === 'LISTENING' && !micMuted;
  const isThinking = voiceState === 'THINKING' || voiceState === 'PROCESSING';

  // Smooth syllable cadence oscillator during speaking for realistic lip-sync
  useEffect(() => {
    if (!isSpeaking) {
      if (phaseFrameRef.current) {
        cancelAnimationFrame(phaseFrameRef.current);
        phaseFrameRef.current = null;
      }
      setMouthPhase(0);
      return;
    }

    const tick = () => {
      const now = performance.now();
      // Combine 2 frequencies so syllables open/close unevenly like natural Urdu speech
      const syllable =
        0.5 +
        0.3 * Math.sin(now / 72) +
        0.2 * Math.cos(now / 118);
      setMouthPhase(Math.max(0.15, Math.min(1, syllable)));
      phaseFrameRef.current = requestAnimationFrame(tick);
    };
    phaseFrameRef.current = requestAnimationFrame(tick);
    return () => {
      if (phaseFrameRef.current) {
        cancelAnimationFrame(phaseFrameRef.current);
        phaseFrameRef.current = null;
      }
    };
  }, [isSpeaking]);

  // Effective lip-sync amplitude (0..1)
  const speakIntensity = isSpeaking
    ? Math.max(0.18, Math.min(1, (ttsLevel > 0.05 ? ttsLevel : 0.45) * (0.65 + mouthPhase * 0.55)))
    : 0;

  const activeLevel = isSpeaking ? speakIntensity : isListening ? micAudioLevel : 0;
  const ringScale = 1 + Math.min(0.14, activeLevel * 0.14);

  const isWarmMood = mood === 'happy' || mood === 'cheerful';
  const isCaringMood = mood === 'concerned' || mood === 'empathetic';

  // Mouth path geometry
  const mouthOpenHeight = isSpeaking ? 2.5 + speakIntensity * 11.5 : 0;
  const mouthWidth = isSpeaking ? 13 + (1 - speakIntensity) * 4 : isWarmMood ? 17 : 14;
  const mouthY = 123;
  const smileCurve = isWarmMood ? 4.5 : isCaringMood ? 1 : 2.5;

  // Brow angle based on mood / state
  const leftBrowRotate = isCaringMood ? -6 : isThinking ? -4 : isWarmMood ? 3 : 0;
  const rightBrowRotate = isCaringMood ? 6 : isThinking ? 4 : isWarmMood ? -3 : 0;

  return (
    <div className="relative flex items-center justify-center w-48 h-48 sm:w-52 sm:h-52 select-none">
      {/* Outer reactive halo */}
      <div
        className="absolute inset-0 rounded-full transition-transform duration-150 pointer-events-none"
        style={{
          transform: `scale(${ringScale})`,
          border: `2px solid ${
            isSpeaking
              ? 'var(--urfi-accent)'
              : isListening
              ? 'var(--urfi-accent-hover, var(--urfi-accent))'
              : isThinking
              ? 'rgba(52, 211, 153, 0.55)'
              : 'var(--urfi-border)'
          }`,
          boxShadow:
            isSpeaking && !speakerMuted
              ? `0 0 ${20 + Math.round(speakIntensity * 28)}px var(--theme-glow-strong, rgba(16, 185, 129, 0.55))`
              : isListening
              ? `0 0 ${14 + Math.round(micAudioLevel * 22)}px var(--theme-glow, rgba(16, 185, 129, 0.35))`
              : 'none',
        }}
      />

      {/* Secondary subtle pulse ring while listening or speaking */}
      {(isSpeaking || isListening) && (
        <div
          className="absolute inset-2 rounded-full border border-[var(--urfi-accent)] opacity-35 pointer-events-none transition-transform duration-200"
          style={{
            transform: `scale(${1 + activeLevel * 0.09})`,
          }}
        />
      )}

      {displayMode === 'portrait' ? (
        <div className="relative w-40 h-40 sm:w-44 sm:h-44 rounded-full overflow-hidden border-2 border-[var(--urfi-accent)] shadow-xl bg-[#070E20]">
          <img
            src={portraitUrl}
            alt="URFI AI"
            className="w-full h-full object-cover object-[50%_18%] transition-transform duration-150"
            style={{
              transform: isSpeaking ? `scale(${1 + speakIntensity * 0.03})` : 'scale(1)',
            }}
          />
          {/* Subtle mouth/voice wave indicator on portrait */}
          {isSpeaking && (
            <div className="absolute inset-x-0 bottom-2 flex items-end justify-center gap-1 pointer-events-none">
              {[0.55, 0.95, 0.75, 1, 0.65].map((mult, i) => (
                <span
                  key={i}
                  className="w-1 rounded-full bg-[var(--urfi-accent)] transition-all duration-75"
                  style={{
                    height: `${Math.max(4, Math.round(6 + speakIntensity * 14 * mult))}px`,
                    opacity: 0.9,
                  }}
                />
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="relative w-40 h-40 sm:w-44 sm:h-44 rounded-full overflow-hidden border-2 border-[var(--urfi-accent)] shadow-xl bg-gradient-to-b from-[#131E3A] via-[#0B132B] to-[#070E20]">
          <svg
            viewBox="0 0 200 200"
            className="w-full h-full"
            aria-label="URFI Animated Female Companion Avatar"
          >
            <defs>
              <radialGradient id="urfiBackdrop" cx="50%" cy="38%" r="65%">
                <stop offset="0%" stopColor="#1D2D58" />
                <stop offset="100%" stopColor="#070E20" />
              </radialGradient>
              <linearGradient id="urfiSkin" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F8D8C2" />
                <stop offset="100%" stopColor="#ECC0A4" />
              </linearGradient>
              <linearGradient id="urfiHair" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#1E1518" />
                <stop offset="55%" stopColor="#2B1D20" />
                <stop offset="100%" stopColor="#140D10" />
              </linearGradient>
              <linearGradient id="urfiOutfit" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#162856" />
                <stop offset="100%" stopColor="#0A1432" />
              </linearGradient>
              <linearGradient id="urfiGoldTrim" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#B8860B" />
                <stop offset="50%" stopColor="#F2D272" />
                <stop offset="100%" stopColor="#D4AF37" />
              </linearGradient>
            </defs>

            {/* Studio Navy Backdrop */}
            <circle cx="100" cy="100" r="100" fill="url(#urfiBackdrop)" />

            {/* Soft back hair volume */}
            <path
              d="M44 102 C42 54, 65 28, 100 28 C135 28, 158 54, 156 102 C158 134, 152 158, 143 175 L57 175 C48 158, 42 134, 44 102 Z"
              fill="url(#urfiHair)"
            />

            {/* Royal Navy & Gold Shalwar/Suit & Dupatta Drape */}
            <path
              d="M28 200 C33 162, 60 150, 100 150 C140 150, 167 162, 172 200 Z"
              fill="url(#urfiOutfit)"
            />
            {/* Gold Embroidery Trim */}
            <path
              d="M72 153 Q100 171 128 153"
              fill="none"
              stroke="url(#urfiGoldTrim)"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            {/* Soft Dupatta fold over left shoulder */}
            <path
              d="M42 162 C55 150, 74 156, 78 198 L42 200 Z"
              fill="#112046"
              stroke="url(#urfiGoldTrim)"
              strokeWidth="1.4"
            />

            {/* Neck & Delicate Gold Pendant */}
            <path
              d="M87 132 L87 156 Q100 165 113 156 L113 132 Z"
              fill="#E5B79A"
            />
            <path
              d="M87 148 Q100 160 113 148"
              fill="none"
              stroke="url(#urfiGoldTrim)"
              strokeWidth="1.4"
            />
            <circle cx="100" cy="155" r="2.6" fill="url(#urfiGoldTrim)" />

            {/* Face Contour */}
            <path
              d="M62 84 C62 55, 78 44, 100 44 C122 44, 138 55, 138 84 C138 112, 122 138, 100 139 C78 138, 62 112, 62 84 Z"
              fill="url(#urfiSkin)"
            />

            {/* Subtle Pearl & Gold Jhumka Studs */}
            <circle cx="60" cy="101" r="3" fill="url(#urfiGoldTrim)" />
            <circle cx="140" cy="101" r="3" fill="url(#urfiGoldTrim)" />

            {/* Soft Blush */}
            <ellipse cx="75" cy="107" rx="8.5" ry="4.5" fill="#EA8D8D" opacity="0.24" />
            <ellipse cx="125" cy="107" rx="8.5" ry="4.5" fill="#EA8D8D" opacity="0.24" />

            {/* Eyebrows with mood angle */}
            <path
              d="M71 78 Q81 73 90 77"
              fill="none"
              stroke="#24171A"
              strokeWidth="2.4"
              strokeLinecap="round"
              transform={`rotate(${leftBrowRotate} 80 76)`}
            />
            <path
              d="M110 77 Q119 73 129 78"
              fill="none"
              stroke="#24171A"
              strokeWidth="2.4"
              strokeLinecap="round"
              transform={`rotate(${rightBrowRotate} 120 76)`}
            />

            {/* Eyes (open or blinking) */}
            {isBlinking ? (
              <g stroke="#24171A" strokeWidth="2.4" strokeLinecap="round" fill="none">
                <path d="M72 89 Q81 93 90 89" />
                <path d="M110 89 Q119 93 128 89" />
              </g>
            ) : (
              <g>
                {/* Sclera */}
                <ellipse cx="81" cy="89" rx="8.5" ry="5.6" fill="#FFFFFF" />
                <ellipse cx="119" cy="89" rx="8.5" ry="5.6" fill="#FFFFFF" />
                {/* Dark Espresso Irises */}
                <circle cx="81.5" cy="89" r="4.3" fill="#2A1B16" />
                <circle cx="118.5" cy="89" r="4.3" fill="#2A1B16" />
                {/* Pupils */}
                <circle cx="81.5" cy="89" r="2.1" fill="#0B090A" />
                <circle cx="118.5" cy="89" r="2.1" fill="#0B090A" />
                {/* Eye Catchlights */}
                <circle cx="83" cy="87.5" r="1.4" fill="#FFFFFF" />
                <circle cx="120" cy="87.5" r="1.4" fill="#FFFFFF" />
                {/* Eyelashes & Eyeliner */}
                <path
                  d="M71.5 87.5 Q81 81.5 90.5 87.5"
                  fill="none"
                  stroke="#1C1214"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                />
                <path
                  d="M109.5 87.5 Q119 81.5 128.5 87.5"
                  fill="none"
                  stroke="#1C1214"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                />
              </g>
            )}

            {/* Delicate Nose */}
            <path
              d="M100 91 L98.5 106 Q100 108.5 102.5 106.5"
              fill="none"
              stroke="#C99478"
              strokeWidth="1.6"
              strokeLinecap="round"
            />

            {/* Real-Time Lip-Sync Mouth */}
            {isSpeaking ? (
              <g>
                {/* Open mouth cavity */}
                <path
                  d={`M ${100 - mouthWidth / 2} ${mouthY} Q 100 ${mouthY - 2} ${100 + mouthWidth / 2} ${mouthY} Q 100 ${mouthY + mouthOpenHeight * 1.45} ${100 - mouthWidth / 2} ${mouthY} Z`}
                  fill="#6E2130"
                  stroke="#C45C6E"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                {/* Soft upper teeth hint when speaking wide */}
                {mouthOpenHeight > 5 && (
                  <path
                    d={`M ${100 - mouthWidth * 0.34} ${mouthY + 0.5} Q 100 ${mouthY + 2.5} ${100 + mouthWidth * 0.34} ${mouthY + 0.5} Z`}
                    fill="#FFF6F4"
                    opacity="0.92"
                  />
                )}
                {/* Soft tongue hint */}
                {mouthOpenHeight > 7 && (
                  <ellipse
                    cx="100"
                    cy={mouthY + mouthOpenHeight * 0.85}
                    rx={mouthWidth * 0.24}
                    ry={Math.max(1.5, mouthOpenHeight * 0.22)}
                    fill="#B94B60"
                  />
                )}
              </g>
            ) : (
              <g>
                {/* Gentle Natural Closed Smile */}
                <path
                  d={`M ${100 - mouthWidth / 2} ${mouthY} Q 100 ${mouthY + smileCurve + 2} ${100 + mouthWidth / 2} ${mouthY}`}
                  fill="none"
                  stroke="#B85668"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <path
                  d={`M ${100 - mouthWidth * 0.28} ${mouthY + smileCurve * 0.7} Q 100 ${mouthY + smileCurve + 3.4} ${100 + mouthWidth * 0.28} ${mouthY + smileCurve * 0.7}`}
                  fill="none"
                  stroke="#D97E8E"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  opacity="0.7"
                />
              </g>
            )}

            {/* Flowing Front Hair Parting & Side Waves */}
            <path
              d="M58 88 C58 49, 77 33, 104 34 C94 46, 75 59, 63 87 Z"
              fill="url(#urfiHair)"
            />
            <path
              d="M142 88 C142 49, 123 33, 98 34 C112 46, 127 59, 137 87 Z"
              fill="url(#urfiHair)"
            />
            {/* Delicate Gold Hair Clip Accent */}
            <rect
              x="126"
              y="55"
              width="10"
              height="3"
              rx="1.5"
              transform="rotate(28 126 55)"
              fill="url(#urfiGoldTrim)"
            />
          </svg>
        </div>
      )}
    </div>
  );
};

export default AnimatedUrfiAvatar;
