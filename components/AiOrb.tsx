import React, { useMemo } from 'react';
import { ConnectionStatus } from '../types';

export type AiOrbState = 'IDLE' | 'LISTENING' | 'THINKING' | 'SPEAKING' | 'WORKING' | 'COMPLETED';

interface AiOrbProps {
  status: ConnectionStatus;
  isListening: boolean;
  audioLevel?: number;
  onToggleVoice: () => void;
  size?: number;
  state?: AiOrbState;
}

export const AiOrb: React.FC<AiOrbProps> = ({
  status,
  isListening,
  audioLevel = 0,
  onToggleVoice,
  size = 140,
  state: explicitState,
}) => {
  const isConnected = status === ConnectionStatus.CONNECTED;
  const isConnecting = status === ConnectionStatus.CONNECTING;

  // Derive Orb State
  const currentState: AiOrbState = useMemo(() => {
    if (explicitState) return explicitState;
    if (isConnecting) return 'THINKING';
    if (isConnected) {
      if (audioLevel > 0.15) return 'SPEAKING';
      if (isListening || audioLevel > 0.04) return 'LISTENING';
      return 'IDLE';
    }
    return 'IDLE';
  }, [explicitState, isConnecting, isConnected, audioLevel, isListening]);

  // Audio level dynamic scaling
  const reactiveScale = useMemo(() => {
    if (currentState === 'SPEAKING') return 1 + Math.min(0.12, audioLevel * 0.35);
    if (currentState === 'LISTENING') return 1 + Math.min(0.08, audioLevel * 0.25);
    if (currentState === 'THINKING') return 1.02;
    return 1;
  }, [currentState, audioLevel]);

  return (
    <div 
      className="relative flex items-center justify-center cursor-pointer select-none group py-2" 
      onClick={onToggleVoice}
      role="button"
      tabIndex={0}
      aria-label={isConnected ? "Disconnect voice assistant" : "Connect voice assistant"}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onToggleVoice();
        }
      }}
    >
      {/* 1. Deep Layer Ambient Glow (reacts to state) */}
      <div 
        className={`absolute rounded-full pointer-events-none transition-all duration-700 ease-out ${
          currentState === 'SPEAKING'
            ? 'w-56 h-56 bg-cyan-400/25 blur-2xl animate-pulse'
            : currentState === 'LISTENING'
            ? 'w-48 h-48 bg-[#00E5FF]/20 blur-xl animate-pulse'
            : currentState === 'THINKING'
            ? 'w-48 h-48 bg-amber-400/15 blur-xl'
            : isConnected
            ? 'w-44 h-44 bg-[#00BFFF]/15 blur-lg'
            : 'w-36 h-36 bg-[#00BFFF]/10 blur-md group-hover:bg-[#00BFFF]/15'
        }`}
      />

      {/* 2. Concentric Ring 1: Outer Celestial Orbit with satellite node */}
      <div 
        className={`absolute rounded-full pointer-events-none transition-all duration-700 ${
          currentState === 'THINKING'
            ? 'w-[190px] h-[190px] border border-[#00E5FF]/40 animate-[spin_8s_linear_infinite]'
            : currentState === 'SPEAKING'
            ? 'w-[185px] h-[185px] border border-cyan-400/35 animate-[spin_14s_linear_infinite]'
            : currentState === 'LISTENING'
            ? 'w-[180px] h-[180px] border border-[#00BFFF]/30 animate-[spin_18s_linear_infinite]'
            : 'w-[172px] h-[172px] border border-white/10 group-hover:border-[#00BFFF]/20 animate-[spin_40s_linear_infinite]'
        }`}
      >
        <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[#00E5FF] shadow-[0_0_8px_#00E5FF]" />
        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#7C4DFF] opacity-60" />
      </div>

      {/* 3. Concentric Ring 2: Counter-rotating Dashed Precision Ring */}
      <div 
        className={`absolute rounded-full pointer-events-none transition-all duration-700 ${
          currentState === 'THINKING'
            ? 'w-[165px] h-[165px] border border-dashed border-amber-400/40 animate-[spin_10s_linear_infinite_reverse]'
            : currentState === 'SPEAKING'
            ? 'w-[162px] h-[162px] border border-dashed border-cyan-400/30 animate-[spin_16s_linear_infinite_reverse]'
            : currentState === 'LISTENING'
            ? 'w-[160px] h-[160px] border border-dashed border-[#00E5FF]/25 animate-[spin_20s_linear_infinite_reverse]'
            : 'w-[155px] h-[155px] border border-dashed border-white/[0.08] animate-[spin_50s_linear_infinite_reverse]'
        }`}
      />

      {/* 4. Concentric Ring 3: Fine Inner Hairline Ring */}
      <div 
        className={`absolute rounded-full pointer-events-none transition-all duration-500 ${
          currentState === 'SPEAKING'
            ? 'w-[146px] h-[146px] border border-cyan-300/30 animate-pulse'
            : currentState === 'THINKING'
            ? 'w-[144px] h-[144px] border border-amber-300/30 animate-spin'
            : 'w-[142px] h-[142px] border border-white/[0.06]'
        }`}
      />

      {/* 5. Main Neural Core Sphere */}
      <div 
        className="relative rounded-full flex items-center justify-center transition-all duration-300 overflow-hidden shadow-2xl"
        style={{
          width: `${size}px`,
          height: `${size}px`,
          transform: `scale(${reactiveScale})`,
          background: 'radial-gradient(circle at 45% 36%, #0b1a2e 0%, #060e1c 55%, #02050d 100%)',
          border: currentState === 'SPEAKING' 
            ? '1px solid rgba(0, 229, 255, 0.6)'
            : currentState === 'THINKING'
            ? '1px solid rgba(251, 191, 36, 0.5)'
            : '1px solid rgba(0, 191, 255, 0.25)',
          boxShadow: currentState === 'SPEAKING'
            ? '0 0 28px rgba(0, 229, 255, 0.45), inset 0 0 20px rgba(0, 229, 255, 0.25)'
            : currentState === 'LISTENING'
            ? '0 0 22px rgba(0, 229, 255, 0.35), inset 0 0 16px rgba(0, 191, 255, 0.2)'
            : currentState === 'THINKING'
            ? '0 0 20px rgba(251, 191, 36, 0.3), inset 0 0 14px rgba(251, 191, 36, 0.15)'
            : '0 0 16px rgba(0, 191, 255, 0.18), inset 0 0 12px rgba(0, 191, 255, 0.1)',
        }}
      >
        {/* Subtle geometric radar matrix */}
        <svg 
          viewBox="0 0 200 200" 
          className={`absolute inset-0 w-full h-full pointer-events-none transition-opacity duration-500 ${
            currentState === 'THINKING' ? 'opacity-40 animate-[spin_12s_linear_infinite]' : 'opacity-20 animate-[spin_70s_linear_infinite]'
          }`}
        >
          <circle cx="100" cy="100" r="70" stroke="#00BFFF" strokeWidth="0.75" strokeDasharray="3 5" fill="none" />
          <circle cx="100" cy="100" r="48" stroke="#00E5FF" strokeWidth="0.75" strokeDasharray="2 4" fill="none" />
          <line x1="100" y1="14" x2="100" y2="186" stroke="#00BFFF" strokeWidth="0.5" strokeOpacity="0.35" />
          <line x1="14" y1="100" x2="186" y2="100" stroke="#00BFFF" strokeWidth="0.5" strokeOpacity="0.35" />
        </svg>

        {/* Dynamic Waveform State (LISTENING or SPEAKING) */}
        {(currentState === 'LISTENING' || currentState === 'SPEAKING') ? (
          <div className="relative z-10 flex items-center justify-center gap-1.5 px-3">
            {[10, 22, 34, 46, 34, 22, 10].map((baseH, idx) => (
              <span
                key={idx}
                className="w-1 bg-gradient-to-t from-[#00BFFF] via-[#00E5FF] to-white rounded-full transition-all duration-75 shadow-[0_0_8px_#00E5FF]"
                style={{
                  height: `${Math.max(6, baseH * (0.35 + audioLevel * 1.6))}px`,
                }}
              />
            ))}
          </div>
        ) : currentState === 'THINKING' ? (
          /* Rotating Thinking Spinner Core */
          <div className="relative z-10 flex flex-col items-center justify-center gap-1.5">
            <div className="w-8 h-8 rounded-full border-2 border-amber-400/30 border-t-amber-400 animate-spin" />
            <span className="text-[8.5px] font-mono tracking-[0.2em] text-amber-300 uppercase font-semibold">
              SYNTHESIZING
            </span>
          </div>
        ) : (
          /* IDLE / CALM STATE: Crystal Typography */
          <div className="relative z-10 flex flex-col items-center justify-center gap-1 px-3 text-center">
            <div className="flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-[#00E5FF] shadow-[0_0_8px_#00E5FF] animate-ping' : 'bg-[#00BFFF]/80'}`} />
              <span className="text-[11.5px] sm:text-[12.5px] font-sans font-extrabold tracking-[0.24em] text-white uppercase antialiased drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                URFI <span className="text-[#00E5FF] font-black">AI</span>
              </span>
            </div>
            
            <div className="w-8 h-[1px] bg-gradient-to-r from-transparent via-[#00E5FF]/60 to-transparent" />
            
            <span className="text-[7.5px] font-mono tracking-[0.22em] text-[#00E5FF]/85 uppercase font-medium">
              NEURAL CORE
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export default AiOrb;
