import React from 'react';
import { 
  Mic, 
  Settings, 
  Volume2, 
  Sun, 
  Moon,
  Activity
} from 'lucide-react';
import { ConnectionStatus, ActiveView, UserProfile } from '../types';
import { AiOrb } from './AiOrb';
import Logo from './Logo';

interface HomeScreenProps {
  profile: UserProfile;
  status: ConnectionStatus;
  isListening: boolean;
  audioLevel?: number;
  onToggleVoice: () => void;
  onNavigate: (view: ActiveView) => void;
  onOpenImageGen: () => void;
  onOpenCamera: () => void;
  onToggleTheme: () => void;
  isDarkTheme: boolean;
  recentTranscript?: string;
  weatherSnapshot?: { city: string; temp: number; condition: string };
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  profile,
  status,
  isListening,
  audioLevel = 0,
  onToggleVoice,
  onNavigate,
  onToggleTheme,
  isDarkTheme,
  recentTranscript,
}) => {
  const isConnected = status === ConnectionStatus.CONNECTED;
  const isConnecting = status === ConnectionStatus.CONNECTING;

  // Status instruction text
  const getStatusText = () => {
    if (isConnecting) return 'Connecting to URFI ILYAS...';
    if (isConnected && audioLevel > 0.08) return 'Listening to your voice...';
    if (isConnected) return 'Voice link active — speak anytime';
    return 'Tap the mic and talk to URFI ILYAS';
  };

  return (
    <div className="h-[100dvh] max-h-[100dvh] flex flex-col justify-start px-4 sm:px-6 pt-3 pb-[calc(4.75rem+env(safe-area-inset-bottom))] max-w-md mx-auto w-full relative overflow-y-auto no-scrollbar select-none">
      {/* 1. Header - Exact Settings Header Visual Language */}
      <header className="flex items-center justify-between py-2 px-3.5 sm:px-4 rounded-2xl bg-[#0B1020]/70 backdrop-blur-xl border border-[#00BFFF]/20 shadow-lg shrink-0 mb-2.5 sm:mb-3">
        {/* Brand identity */}
        <div className="flex items-center gap-2.5">
          <Logo size={32} />
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-sm sm:text-base font-bold text-white tracking-wider font-sans">
                URFI <span className="text-[#00E5FF]">ILYAS</span>
              </h1>
              <span className="px-1.5 py-0.2 rounded text-[8.5px] font-mono font-bold bg-[#00BFFF]/15 text-[#00E5FF] border border-[#00BFFF]/30">
                PRO
              </span>
            </div>
            <p className="text-[9px] text-[#9AA4B2] font-mono tracking-wider">
              AI ASSISTANT
            </p>
          </div>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Subtle Online/Ready Pill */}
          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono border transition-colors ${
            isConnected 
              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' 
              : 'bg-white/[0.04] text-[#9AA4B2] border-white/10'
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'}`} />
            <span>{isConnected ? 'ONLINE' : 'READY'}</span>
          </div>

          {/* Theme Quick Toggle */}
          <button
            onClick={onToggleTheme}
            className="p-2 rounded-xl text-[#9AA4B2] hover:text-[#00E5FF] hover:bg-white/[0.05] border border-white/10 transition-all active:scale-95"
            title="Toggle Theme"
            aria-label="Toggle Theme"
          >
            {isDarkTheme ? <Sun className="w-4 h-4 text-[#00E5FF]" /> : <Moon className="w-4 h-4 text-[#7C4DFF]" />}
          </button>

          {/* Settings Button */}
          <button
            onClick={() => onNavigate('settings')}
            className="p-2 rounded-xl text-[#9AA4B2] hover:text-white hover:bg-white/[0.05] border border-white/10 transition-all active:scale-95"
            title="Settings"
            aria-label="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* 2. Compact Greeting Section with Clean Typography Hierarchy */}
      <section className="text-center space-y-0.5 mb-2 shrink-0">
        <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
          Assalamualaikum, {profile.name || 'Ilyas'} <span className="inline-block">👋</span>
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 font-normal">
          How can I help you today?
        </p>
        <p className="text-[11px] sm:text-xs text-[#00E5FF] font-mono tracking-wide">
          {profile.language === 'ur' ? 'آج میں آپ کی کیا مدد کر سکتی ہوں؟' : 'Aap ki kya madad kar sakti hoon?'}
        </p>
      </section>

      {/* 3. AI Neural Core (The Orb) - Controlled Glow, Rings & Razor Sharp Text */}
      <div className="flex items-center justify-center my-1 shrink-0">
        <AiOrb
          status={status}
          isListening={isListening}
          audioLevel={audioLevel}
          onToggleVoice={onToggleVoice}
          size={135}
        />
      </div>

      {/* 4. Mic Button - Styled using the Settings Primary Save Button Language */}
      <div className="flex flex-col items-center gap-1.5 my-1.5 shrink-0">
        <button
          id="main-home-mic-button"
          onClick={onToggleVoice}
          className="group relative w-13 h-13 sm:w-14 sm:h-14 rounded-full flex items-center justify-center bg-gradient-to-tr from-[#00BFFF] to-[#00E5FF] text-slate-950 font-bold shadow-[0_0_16px_rgba(0,191,255,0.45)] hover:shadow-[0_0_24px_rgba(0,229,255,0.65)] hover:scale-105 active:scale-95 transition-all cursor-pointer"
          title={isConnected ? 'Disconnect Voice' : 'Tap to talk to URFI ILYAS'}
          aria-label={isConnected ? 'Disconnect Voice' : 'Tap to talk to URFI ILYAS'}
        >
          {/* Subtle Outer Pulsing Wave */}
          {isConnected && (
            <div className="absolute inset-0 rounded-full border-2 border-[#00E5FF] animate-ping pointer-events-none" />
          )}

          {isConnected ? (
            <div className="flex items-center justify-center gap-1">
              {[8, 16, 22, 14, 8].map((h, i) => (
                <span
                  key={i}
                  className="w-0.5 bg-slate-950 rounded-full animate-pulse"
                  style={{
                    height: `${Math.max(6, audioLevel > 0 ? audioLevel * 24 : h)}px`,
                    animationDuration: `${0.6 + i * 0.15}s`,
                  }}
                />
              ))}
            </div>
          ) : (
            <Mic className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.2] transition-transform group-hover:scale-105" />
          )}
        </button>

        {/* Microphone Instruction */}
        <div className="flex items-center gap-1.5 mt-0.5">
          <span className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-[#00E5FF] animate-ping' : 'bg-[#00BFFF]'}`} />
          <p className="text-[11px] font-mono tracking-wide text-[#9AA4B2]">
            {getStatusText()}
          </p>
        </div>
      </div>

      {/* 5. Voice Status Card - Matched to USER IDENTITY & CYBER-TECH THEMES Cards */}
      <section className="w-full p-3.5 sm:p-4 rounded-2xl bg-[#0B1020]/80 backdrop-blur-xl border border-[#00BFFF]/20 shadow-lg space-y-2.5 mt-2 mb-1 shrink-0">
        {/* Card Header matching Settings Cards */}
        <div className="flex items-center justify-between border-b border-white/10 pb-2">
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-[#00E5FF]" />
            <h2 className="text-xs font-mono font-bold text-white uppercase tracking-wider">
              VOICE STATUS
            </h2>
          </div>
          <span className="text-[9px] font-mono text-[#9AA4B2] bg-white/[0.04] px-2.5 py-0.5 rounded-full border border-white/10 font-bold">
            Urdu & English
          </span>
        </div>

        {/* Card Body - Styled like Settings input containers */}
        <div className="p-2.5 rounded-xl bg-[#050816] border border-white/10 flex items-center justify-between gap-3">
          {recentTranscript ? (
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="p-1.5 rounded-lg bg-[#00BFFF]/15 border border-[#00BFFF]/30 text-[#00E5FF] shrink-0 mt-0.5">
                <Volume2 className="w-3.5 h-3.5 animate-pulse" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[9px] font-mono uppercase tracking-wider text-[#00E5FF] font-bold block">
                  Hearing Live
                </span>
                <p className="text-xs text-white font-sans mt-0.5 line-clamp-2 italic leading-snug">
                  &ldquo;{recentTranscript}&rdquo;
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="p-1.5 rounded-lg bg-[#00BFFF]/10 border border-[#00BFFF]/20 text-[#00E5FF] shrink-0">
                  <Activity className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-mono text-white font-semibold truncate">
                    URFI Neural Voice Link Ready
                  </p>
                  <p className="text-[10px] text-[#9AA4B2] font-mono truncate">
                    Listening in Urdu, Roman Urdu & English
                  </p>
                </div>
              </div>

              <button
                onClick={() => onNavigate('chat')}
                className="px-2.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-[#00BFFF]/10 border border-white/10 hover:border-[#00BFFF]/30 text-[10px] font-mono text-[#00E5FF] font-bold transition-all shrink-0 active:scale-95"
              >
                Open Chat →
              </button>
            </>
          )}
        </div>
      </section>
    </div>
  );
};

export default HomeScreen;
