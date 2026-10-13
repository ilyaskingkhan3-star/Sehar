import React, { useState, useEffect } from 'react';
import { 
  Mic, 
  MicOff, 
  Volume2, 
  VolumeX, 
  Sliders,
  Sparkles, 
  Radio,
  Square,
  Bot,
  Zap,
  SlidersHorizontal
} from 'lucide-react';
import { ConnectionStatus, UserProfile } from '../types';
import { AiOrb } from './AiOrb';
import Logo from './Logo';
import { speakText, stopSpeaking, isSpeaking, subscribeToSpeakingStatus } from '../services/speechService';
import { ttsEngine } from '../services/ttsEngine';
import { MoreOptionsControlModal } from './MoreOptionsControlModal';

interface VoiceScreenProps {
  profile: UserProfile;
  status: ConnectionStatus;
  isListening: boolean;
  audioLevel?: number;
  onToggleVoice: () => void;
  recentTranscript?: string;
  recentAiResponse?: string;
  onLanguageChange?: (lang: 'ur' | 'roman-ur' | 'en') => void;
  onVoiceChange?: (voiceName: string) => void;
  onUpdateProfile?: (updated: Partial<UserProfile>) => void;
}

export const VoiceScreen: React.FC<VoiceScreenProps> = ({
  profile,
  status,
  isListening,
  audioLevel = 0,
  onToggleVoice,
  recentTranscript,
  recentAiResponse,
  onLanguageChange,
  onVoiceChange,
  onUpdateProfile,
}) => {
  const isConnected = status === ConnectionStatus.CONNECTED;
  const isConnecting = status === ConnectionStatus.CONNECTING;
  const [showVoiceSettings, setShowVoiceSettings] = useState(false);
  const [isMoreOptionsOpen, setIsMoreOptionsOpen] = useState(false);
  const [isSpeakingAudio, setIsSpeakingAudio] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  useEffect(() => {
    const unsub = subscribeToSpeakingStatus((speaking) => {
      setIsSpeakingAudio(speaking);
    });
    return () => {
      unsub();
      stopSpeaking();
    };
  }, []);

  // Determine explicit Voice Agent State: IDLE, LISTENING, THINKING, SPEAKING
  const voiceAgentState: 'IDLE' | 'LISTENING' | 'THINKING' | 'SPEAKING' = (() => {
    if (isSpeakingAudio) return 'SPEAKING';
    if (isConnecting) return 'THINKING';
    if (isConnected) {
      if (isListening || audioLevel > 0.05) return 'LISTENING';
      return 'IDLE';
    }
    return 'IDLE';
  })();

  const stateConfig = {
    IDLE: { label: 'IDLE', color: 'text-slate-400', badge: 'bg-slate-500/10 border-slate-500/30' },
    LISTENING: { label: 'LISTENING', color: 'text-[#00E5FF]', badge: 'bg-[#00E5FF]/15 border-[#00E5FF]/40 animate-pulse' },
    THINKING: { label: 'THINKING', color: 'text-amber-400', badge: 'bg-amber-500/15 border-amber-500/30 animate-spin' },
    SPEAKING: { label: 'SPEAKING', color: 'text-emerald-400', badge: 'bg-emerald-500/15 border-emerald-500/40 shadow-[0_0_12px_rgba(16,185,129,0.3)]' },
  }[voiceAgentState];

  const voiceOptions = [
    { name: 'Kore', label: 'Kore (Urdu Natural)', tone: 'Warm & Natural' },
    { name: 'Aoede', label: 'Aoede (Melodic)', tone: 'Polite & Gentle' },
    { name: 'Fenrir', label: 'Fenrir (Deep Authority)', tone: 'Deep & Confident' },
    { name: 'Puck', label: 'Puck (Cheerful)', tone: 'Energetic & Crisp' },
    { name: 'Charon', label: 'Charon (Calm)', tone: 'Soft & Analytical' },
  ];

  const handleStopSpeaking = () => {
    stopSpeaking();
    ttsEngine.stop();
    setIsSpeakingAudio(false);
  };

  return (
    <div className="min-h-screen flex flex-col justify-between max-w-3xl mx-auto w-full pb-24 pt-4 px-4 sm:px-6 relative text-center select-none">
      {/* Top Header */}
      <header className="flex items-center justify-between py-2 px-4 rounded-2xl bg-[#0B1020]/70 backdrop-blur-xl border border-[#00BFFF]/20 shadow-lg">
        <div className="flex items-center gap-2.5">
          <Logo size={32} />
          <div className="text-left">
            <div className="flex items-center gap-1.5">
              <h1 className="text-sm sm:text-base font-bold text-white tracking-wider font-sans">
                VOICE <span className="text-[#00E5FF]">AGENT</span>
              </h1>
              <span className="px-1.5 py-0.2 rounded text-[8px] font-mono font-bold bg-[#00BFFF]/15 text-[#00E5FF] border border-[#00BFFF]/30">
                LIVE
              </span>
            </div>
            <p className="text-[9px] text-[#9AA4B2] font-mono">
              Urdu • Roman Urdu • English Recognition
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Visual State Indicator */}
          <span className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold border ${stateConfig.badge} ${stateConfig.color}`}>
            {voiceAgentState}
          </span>

          <button
            onClick={() => setShowVoiceSettings(!showVoiceSettings)}
            className={`p-2 rounded-xl border transition-all active:scale-95 cursor-pointer ${
              showVoiceSettings
                ? 'bg-[#00BFFF]/20 text-[#00E5FF] border-[#00E5FF]/40'
                : 'text-[#9AA4B2] hover:text-white border-white/5 hover:bg-white/[0.05]'
            }`}
            title="Voice & Audio Settings"
          >
            <Sliders className="w-4 h-4" />
          </button>

          {/* More Options / Controls Button */}
          <button
            onClick={() => setIsMoreOptionsOpen(true)}
            className="p-2 sm:px-2.5 sm:py-1.5 rounded-xl border border-[#00E5FF]/30 bg-[#00E5FF]/10 hover:bg-[#00E5FF]/20 text-[#00E5FF] transition-all active:scale-95 cursor-pointer flex items-center gap-1.5 shadow-[0_0_10px_rgba(0,229,255,0.2)]"
            title="More Options & Controls (AI Control Center)"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#00E5FF]" />
            <span className="hidden sm:inline text-[10px] font-mono font-bold">Options</span>
          </button>
        </div>
      </header>

      {/* Voice Settings Drawer */}
      {showVoiceSettings && (
        <div className="my-3 p-4 rounded-2xl bg-[#0B1020]/90 backdrop-blur-2xl border border-[#00BFFF]/30 shadow-2xl text-left space-y-4 animate-in slide-in-from-top-3">
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <h2 className="text-xs font-mono font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-[#00E5FF]" /> Audio Link Configuration
            </h2>
            <button
              onClick={() => setShowVoiceSettings(false)}
              className="text-xs text-[#9AA4B2] hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>

          <div>
            <label className="text-[10px] font-mono uppercase text-[#9AA4B2] font-bold block mb-1.5">
              Spoken Language Recognition
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'roman-ur', label: 'Roman Urdu', sub: 'Urdu in English' },
                { id: 'ur', label: 'Pakistani Urdu', sub: 'خالص اردو' },
                { id: 'en', label: 'English', sub: 'Concise Global' },
              ].map((lang) => (
                <button
                  key={lang.id}
                  onClick={() => onLanguageChange?.(lang.id as any)}
                  className={`p-2 rounded-xl text-left border transition-all cursor-pointer ${
                    profile.language === lang.id
                      ? 'bg-[#00BFFF]/20 border-[#00E5FF] text-white shadow-[0_0_10px_rgba(0,229,255,0.3)]'
                      : 'bg-white/[0.03] border-white/10 text-[#9AA4B2] hover:text-white'
                  }`}
                >
                  <p className="text-xs font-bold">{lang.label}</p>
                  <p className="text-[9px] opacity-70">{lang.sub}</p>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[10px] font-mono uppercase text-[#9AA4B2] font-bold block mb-1.5">
              Synthetic Voice Model
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {voiceOptions.map((v) => (
                <button
                  key={v.name}
                  onClick={() => onVoiceChange?.(v.name)}
                  className={`p-2 rounded-xl text-left border transition-all cursor-pointer ${
                    profile.voice === v.name
                      ? 'bg-[#7C4DFF]/25 border-[#7C4DFF] text-white shadow-[0_0_10px_rgba(124,77,255,0.3)]'
                      : 'bg-white/[0.03] border-white/10 text-[#9AA4B2] hover:text-white'
                  }`}
                >
                  <p className="text-xs font-bold text-white">{v.name}</p>
                  <p className="text-[9px] text-[#00E5FF]">{v.tone}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main Orb Centerpiece */}
      <main className="flex-1 flex flex-col items-center justify-center my-6 space-y-5">
        <div>
          <div className="flex items-center justify-center gap-1.5 mb-1">
            <span className="text-[10px] font-mono uppercase tracking-widest text-[#00E5FF] font-bold">
              VOICE AGENT • {voiceAgentState}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-wide font-sans">
            {isConnected ? 'Neural Audio Link Connected' : 'Talk with URFI ILYAS AI'}
          </h2>
          <p className="text-xs sm:text-sm text-[#9AA4B2] font-mono mt-1 max-w-sm mx-auto">
            {isConnected
              ? 'Bolti rahiye — URFI foran samajh kar jawab degi.'
              : 'Tap the glowing orb or microphone to start voice session.'}
          </p>
        </div>

        {/* Large Interactive AI Orb that reacts to current state */}
        <div className="py-2 relative">
          <AiOrb
            status={status}
            isListening={voiceAgentState === 'LISTENING'}
            audioLevel={audioLevel}
            onToggleVoice={onToggleVoice}
            size={200}
          />

          {voiceAgentState === 'SPEAKING' && (
            <div className="absolute inset-0 rounded-full border-2 border-emerald-400/40 animate-ping pointer-events-none" />
          )}
        </div>

        {/* Active Audio Waveform Bars */}
        <div className="h-10 flex items-center justify-center gap-1 sm:gap-1.5">
          {isConnected ? (
            [8, 14, 26, 38, 48, 30, 18, 12, 28, 40, 52, 34, 20, 10].map((h, i) => (
              <span
                key={i}
                className={`w-1 sm:w-1.5 rounded-full transition-all ${
                  voiceAgentState === 'SPEAKING' 
                    ? 'bg-gradient-to-t from-emerald-400 to-[#00E5FF] shadow-[0_0_8px_#10b981]' 
                    : 'bg-gradient-to-t from-[#00BFFF] to-[#00E5FF] shadow-[0_0_8px_#00E5FF]'
                }`}
                style={{
                  height: `${Math.max(8, audioLevel > 0 ? audioLevel * 50 : h * 0.7)}px`,
                  animation: 'pulse 0.8s infinite alternate',
                  animationDelay: `${i * 0.08}s`,
                }}
              />
            ))
          ) : (
            <div className="flex items-center gap-2 text-xs font-mono text-[#9AA4B2]">
              <span className="w-2 h-2 rounded-full bg-slate-600" />
              <span>Standby — Ready for activation</span>
            </div>
          )}
        </div>

        {/* Real-time Transcription Stream */}
        <div className="w-full max-w-lg space-y-2 text-left">
          {recentTranscript && (
            <div className="p-3 rounded-xl bg-[#00BFFF]/10 border border-[#00BFFF]/30 shadow-md">
              <span className="text-[10px] font-mono font-bold text-[#00E5FF] uppercase block">You said:</span>
              <p className="text-xs sm:text-sm text-white font-sans mt-0.5">&ldquo;{recentTranscript}&rdquo;</p>
            </div>
          )}

          {recentAiResponse && (
            <div className="p-3 rounded-xl bg-[#0B1020]/80 border border-white/10 shadow-md">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-mono font-bold text-[#7C4DFF] uppercase block">URFI ILYAS replied:</span>
                <button
                  type="button"
                  onClick={handleStopSpeaking}
                  className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/[0.04] hover:bg-rose-500/15 border border-white/10 text-[10px] font-mono text-rose-300 transition-all cursor-pointer"
                  title="Stop Audio Speech"
                >
                  <Square className="w-3 h-3 text-rose-400" />
                  <span>Stop Speaking</span>
                </button>
              </div>
              <p className="text-xs sm:text-sm text-slate-100 font-sans mt-0.5">{recentAiResponse}</p>
            </div>
          )}
        </div>
      </main>

      {/* Main Microphone & Mute Controls */}
      <footer className="flex flex-col items-center gap-3">
        <div className="flex items-center gap-3">
          {isConnected && (
            <button
              onClick={() => setIsMuted(!isMuted)}
              className={`p-3.5 rounded-full border transition-all active:scale-95 cursor-pointer ${
                isMuted
                  ? 'bg-rose-500/20 border-rose-500 text-rose-400'
                  : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
              }`}
              title={isMuted ? 'Unmute microphone' : 'Mute microphone'}
            >
              {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>
          )}

          <button
            onClick={onToggleVoice}
            className={`w-16 h-16 sm:w-18 sm:h-18 rounded-full flex items-center justify-center transition-all duration-500 active:scale-90 cursor-pointer ${
              isConnected
                ? 'bg-gradient-to-tr from-[#00BFFF] to-[#00E5FF] text-slate-950 shadow-[0_0_35px_rgba(0,229,255,0.7)] border-2 border-white'
                : 'bg-[#0B1020] border-2 border-[#00BFFF]/50 text-[#00E5FF] hover:border-[#00E5FF] shadow-[0_0_20px_rgba(0,191,255,0.4)]'
            }`}
            title={isConnected ? 'End Voice Link' : 'Start Voice Link'}
          >
            {isConnected ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
          </button>

          {isSpeakingAudio && (
            <button
              onClick={handleStopSpeaking}
              className="p-3.5 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-300 hover:bg-rose-500/30 transition-all active:scale-95 cursor-pointer"
              title="Stop Audio Output"
            >
              <VolumeX className="w-5 h-5" />
            </button>
          )}
        </div>

        <span className="text-xs font-mono text-[#9AA4B2]">
          {isConnected ? 'Tap to end conversation' : 'Tap to start live voice link'}
        </span>
      </footer>

      {/* More Options & Controls Modal */}
      <MoreOptionsControlModal
        isOpen={isMoreOptionsOpen}
        onClose={() => setIsMoreOptionsOpen(false)}
        profile={profile}
        onUpdateProfile={onUpdateProfile}
      />
    </div>
  );
};

export default VoiceScreen;
