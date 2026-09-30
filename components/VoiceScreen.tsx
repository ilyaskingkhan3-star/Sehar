import React, { useState } from 'react';
import { 
  Mic, 
  MicOff, 
  Volume2, 
  VolumeX, 
  Settings2, 
  Sparkles, 
  Languages, 
  Sliders,
  Globe,
  Radio
} from 'lucide-react';
import { ConnectionStatus, UserProfile } from '../types';
import { AiOrb } from './AiOrb';
import Logo from './Logo';
import { speakText, stopSpeaking, isSpeaking, subscribeToSpeakingStatus } from '../services/speechService';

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
}) => {
  const isConnected = status === ConnectionStatus.CONNECTED;
  const isConnecting = status === ConnectionStatus.CONNECTING;
  const [showVoiceSettings, setShowVoiceSettings] = useState(false);
  const [isSpeakingThis, setIsSpeakingThis] = useState(false);

  React.useEffect(() => {
    const unsub = subscribeToSpeakingStatus((speaking) => {
      setIsSpeakingThis(speaking);
    });
    return () => {
      unsub();
      stopSpeaking();
    };
  }, []);

  const voiceOptions = [
    { name: 'Kore', label: 'Kore (Urdu Natural)', tone: 'Warm & Natural' },
    { name: 'Aoede', label: 'Aoede (Melodic)', tone: 'Polite & Gentle' },
    { name: 'Fenrir', label: 'Fenrir (Deep Authority)', tone: 'Deep & Confident' },
    { name: 'Puck', label: 'Puck (Cheerful)', tone: 'Energetic & Crisp' },
    { name: 'Charon', label: 'Charon (Calm)', tone: 'Soft & Analytical' },
  ];

  return (
    <div className="min-h-screen flex flex-col justify-between max-w-3xl mx-auto w-full pb-24 pt-4 px-4 sm:px-6 relative text-center">
      {/* Top Header */}
      <header className="flex items-center justify-between py-2 px-4 rounded-2xl bg-[#0B1020]/70 backdrop-blur-xl border border-[#00BFFF]/20 shadow-lg">
        <div className="flex items-center gap-2">
          <Logo size={32} />
          <div className="text-left">
            <h1 className="text-sm sm:text-base font-bold text-white tracking-wider font-sans">
              VOICE <span className="text-[#00E5FF]">STUDIO</span>
            </h1>
            <p className="text-[9px] text-[#9AA4B2] font-mono">
              Live Neural Audio Link • Pakistani Urdu
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Active Voice Persona Tag */}
          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[#00BFFF]/15 text-[#00E5FF] border border-[#00BFFF]/30">
            Voice: {profile.voice || 'Kore'}
          </span>

          <button
            onClick={() => setShowVoiceSettings(!showVoiceSettings)}
            className={`p-2 rounded-xl border transition-all active:scale-95 ${
              showVoiceSettings
                ? 'bg-[#00BFFF]/20 text-[#00E5FF] border-[#00E5FF]/40'
                : 'text-[#9AA4B2] hover:text-white border-white/5 hover:bg-white/[0.05]'
            }`}
            title="Voice & Audio Settings"
          >
            <Sliders className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Voice Settings Drawer / Panel */}
      {showVoiceSettings && (
        <div className="my-3 p-4 rounded-2xl bg-[#0B1020]/90 backdrop-blur-2xl border border-[#00BFFF]/30 shadow-2xl text-left space-y-4 animate-in slide-in-from-top-3">
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <h2 className="text-xs font-mono font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-[#00E5FF]" /> Audio Configuration
            </h2>
            <button
              onClick={() => setShowVoiceSettings(false)}
              className="text-xs text-[#9AA4B2] hover:text-white"
            >
              Close
            </button>
          </div>

          {/* Language Selection */}
          <div>
            <label className="text-[10px] font-mono uppercase text-[#9AA4B2] font-bold block mb-1.5">
              Spoken Language Link
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'roman-ur', label: 'Roman Urdu', sub: 'Urdu in English' },
                { id: 'ur', label: 'Pakistani Urdu', sub: 'خالص اردو' },
                { id: 'en', label: 'English', sub: 'Concise UK/US' },
              ].map((lang) => (
                <button
                  key={lang.id}
                  onClick={() => onLanguageChange?.(lang.id as any)}
                  className={`p-2 rounded-xl text-left border transition-all ${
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

          {/* Voice Models */}
          <div>
            <label className="text-[10px] font-mono uppercase text-[#9AA4B2] font-bold block mb-1.5">
              Synthetic Voice Model
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {voiceOptions.map((v) => (
                <button
                  key={v.name}
                  onClick={() => onVoiceChange?.(v.name)}
                  className={`p-2 rounded-xl text-left border transition-all ${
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
      <main className="flex-1 flex flex-col items-center justify-center my-6 space-y-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-wide">
            {isConnected ? 'Neural Audio Connected' : 'Talk with URFI ILYAS'}
          </h2>
          <p className="text-xs sm:text-sm text-[#9AA4B2] font-mono mt-1">
            {isConnected
              ? 'Speak naturally in Urdu or English'
              : 'Tap the glowing orb or microphone to start voice session'}
          </p>
        </div>

        {/* Large Interactive AI Orb */}
        <div className="py-4">
          <AiOrb
            status={status}
            isListening={isListening}
            audioLevel={audioLevel}
            onToggleVoice={onToggleVoice}
            size={220}
          />
        </div>

        {/* Active Audio Waveform Bars */}
        <div className="h-10 flex items-center justify-center gap-1 sm:gap-1.5">
          {isConnected ? (
            [8, 14, 26, 38, 48, 30, 18, 12, 28, 40, 52, 34, 20, 10].map((h, i) => (
              <span
                key={i}
                className="w-1 sm:w-1.5 bg-gradient-to-t from-[#00BFFF] to-[#00E5FF] rounded-full shadow-[0_0_8px_#00E5FF]"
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
                  onClick={() => {
                    if (isSpeakingThis && isSpeaking()) {
                      stopSpeaking();
                      setIsSpeakingThis(false);
                    } else {
                      stopSpeaking();
                      setIsSpeakingThis(true);
                      speakText(recentAiResponse, profile.language, profile.voice, profile.speechRate || 1.0, () => {
                        setIsSpeakingThis(false);
                      });
                    }
                  }}
                  className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/[0.04] hover:bg-[#00BFFF]/15 border border-white/10 hover:border-[#00BFFF]/30 text-[10px] font-mono text-[#00E5FF] transition-all cursor-pointer"
                  title="Replay response aloud with Web Speech API"
                >
                  {isSpeakingThis ? <VolumeX className="w-3 h-3 text-rose-400" /> : <Volume2 className="w-3 h-3" />}
                  <span>{isSpeakingThis ? 'Stop' : 'Replay Voice'}</span>
                </button>
              </div>
              <p className="text-xs sm:text-sm text-slate-100 font-sans mt-0.5">{recentAiResponse}</p>
            </div>
          )}
        </div>
      </main>

      {/* Main Microphone Action Button */}
      <footer className="flex flex-col items-center gap-3">
        <button
          onClick={onToggleVoice}
          className={`w-18 h-18 sm:w-20 sm:h-20 rounded-full flex items-center justify-center transition-all duration-500 active:scale-90 ${
            isConnected
              ? 'bg-gradient-to-tr from-[#00BFFF] to-[#00E5FF] text-slate-950 shadow-[0_0_40px_rgba(0,229,255,0.8)] border-2 border-white'
              : 'bg-[#0B1020] border-2 border-[#00BFFF]/50 text-[#00E5FF] hover:border-[#00E5FF] shadow-[0_0_25px_rgba(0,191,255,0.4)]'
          }`}
          title={isConnected ? 'End Voice Link' : 'Start Voice Link'}
        >
          {isConnected ? <MicOff className="w-7 h-7" /> : <Mic className="w-7 h-7" />}
        </button>
        <span className="text-xs font-mono text-[#9AA4B2]">
          {isConnected ? 'Tap to end conversation' : 'Tap to start live voice link'}
        </span>
      </footer>
    </div>
  );
};
