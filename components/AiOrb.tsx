import React, { useMemo } from 'react';
import { ConnectionStatus } from '../types';

interface AiOrbProps {
  status: ConnectionStatus;
  isListening: boolean;
  audioLevel?: number;
  onToggleVoice: () => void;
  size?: number;
}

export const AiOrb: React.FC<AiOrbProps> = ({
  status,
  isListening,
  audioLevel = 0,
  onToggleVoice,
  size = 140,
}) => {
  const isConnected = status === ConnectionStatus.CONNECTED;
  const isConnecting = status === ConnectionStatus.CONNECTING;

  // Controlled reactive scale from audio level (subtle, non-distorting)
  const reactiveScale = useMemo(() => {
    if (!isConnected) return 1;
    return 1 + Math.min(0.08, audioLevel * 0.2);
  }, [isConnected, audioLevel]);

  return (
    <div 
      className="relative flex items-center justify-center cursor-pointer select-none group py-1" 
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
      {/* Controlled, soft ambient glow - matches Settings subtle cyan highlights */}
      <div 
        className={`absolute rounded-full pointer-events-none transition-all duration-700 ease-out ${
          isConnected 
            ? 'w-44 h-44 bg-[#00BFFF]/20 blur-xl animate-pulse'
            : isConnecting
            ? 'w-40 h-40 bg-[#00E5FF]/15 blur-lg animate-pulse'
            : 'w-36 h-36 bg-[#00BFFF]/10 blur-lg group-hover:bg-[#00BFFF]/15'
        }`}
      />

      {/* Multiple Subtle Concentric Rings */}
      {/* Outer Ring 1 with subtle orbiting satellite node */}
      <div 
        className={`absolute rounded-full pointer-events-none transition-all duration-700 ${
          isConnected 
            ? 'w-[174px] h-[174px] border border-[#00BFFF]/30 animate-[spin_24s_linear_infinite]' 
            : 'w-[170px] h-[170px] border border-[#00BFFF]/15 group-hover:border-[#00BFFF]/25 animate-[spin_45s_linear_infinite]'
        }`}
      >
        <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[#00E5FF] shadow-[0_0_6px_#00E5FF]" />
      </div>

      {/* Middle Ring 2 (counter-rotating dashed hairline) */}
      <div 
        className={`absolute rounded-full pointer-events-none transition-all duration-700 ${
          isConnected 
            ? 'w-[158px] h-[158px] border border-dashed border-[#00E5FF]/25 animate-[spin_30s_linear_infinite_reverse]' 
            : 'w-[155px] h-[155px] border border-dashed border-white/10 animate-[spin_55s_linear_infinite_reverse]'
        }`}
      />

      {/* Inner Ring 3 (dotted subtle guide) */}
      <div 
        className="absolute rounded-full pointer-events-none w-[144px] h-[144px] border border-dotted border-[#7C4DFF]/20"
      />

      {/* Main Core Orb Body */}
      <div 
        className="relative rounded-full flex items-center justify-center transition-all duration-300 border border-[#00BFFF]/30 overflow-hidden shadow-lg"
        style={{
          width: `${size}px`,
          height: `${size}px`,
          transform: `scale(${reactiveScale})`,
          background: 'radial-gradient(circle at 45% 36%, #0d223a 0%, #081324 55%, #040914 100%)',
          boxShadow: isConnected 
            ? '0 0 18px rgba(0, 229, 255, 0.35), inset 0 0 14px rgba(0, 229, 255, 0.18)'
            : '0 0 14px rgba(0, 191, 255, 0.18), inset 0 0 10px rgba(0, 191, 255, 0.1)',
        }}
      >
        {/* Subtle geometric grid backdrop */}
        <svg 
          viewBox="0 0 200 200" 
          className="absolute inset-0 w-full h-full opacity-25 pointer-events-none animate-[spin_60s_linear_infinite]"
        >
          <circle cx="100" cy="100" r="68" stroke="#00BFFF" strokeWidth="0.75" strokeDasharray="4 6" fill="none" />
          <circle cx="100" cy="100" r="46" stroke="#00E5FF" strokeWidth="0.75" strokeDasharray="2 4" fill="none" />
          <line x1="100" y1="12" x2="100" y2="188" stroke="#00BFFF" strokeWidth="0.5" strokeOpacity="0.3" />
          <line x1="12" y1="100" x2="188" y2="100" stroke="#00BFFF" strokeWidth="0.5" strokeOpacity="0.3" />
        </svg>

        {/* Dynamic Equalizer Waves when speaking or connected audio */}
        {isConnected && audioLevel > 0.05 ? (
          <div className="relative z-10 flex items-center justify-center gap-1.5 px-3">
            {[8, 18, 28, 38, 28, 18, 8].map((baseH, idx) => (
              <span
                key={idx}
                className="w-1 bg-gradient-to-t from-[#00BFFF] to-[#00E5FF] rounded-full transition-all duration-100 shadow-[0_0_6px_#00E5FF]"
                style={{
                  height: `${Math.max(6, baseH * (0.4 + audioLevel * 1.5))}px`,
                }}
              />
            ))}
          </div>
        ) : (
          /* Razor-sharp, high-contrast, crystal clear "ILYAS AI" & "NEURAL CORE" text */
          <div className="relative z-10 flex flex-col items-center justify-center gap-1 px-3 text-center">
            <div className="flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-[#00E5FF] shadow-[0_0_6px_#00E5FF] animate-ping' : 'bg-[#00BFFF]'}`} />
              <span className="text-[11px] sm:text-[12px] font-sans font-extrabold tracking-[0.22em] text-white uppercase antialiased drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
                ILYAS <span className="text-[#00E5FF] font-black">AI</span>
              </span>
            </div>
            
            {/* Minimal cyber divider hairline */}
            <div className="w-10 h-[1px] bg-gradient-to-r from-transparent via-[#00E5FF]/70 to-transparent" />
            
            <span className="text-[8px] font-mono tracking-[0.2em] text-[#00E5FF]/85 uppercase font-semibold">
              NEURAL CORE
            </span>
          </div>
        )}
      </div>
    </div>
  );
};


