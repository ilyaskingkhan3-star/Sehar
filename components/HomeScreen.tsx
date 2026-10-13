import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Mic, 
  Settings, 
  Sun, 
  Moon, 
  Mail, 
  MessageSquare, 
  Search, 
  FilePlus, 
  Image as ImageIcon, 
  Sparkles, 
  Bot, 
  CheckCircle2, 
  Clock, 
  ArrowRight,
  Radio,
  FileText,
  Languages,
  Calendar,
  Zap,
  Activity,
  Layers,
  Cpu,
  Volume2,
  VolumeX,
  Play,
  Square,
  RotateCcw,
  SlidersHorizontal
} from 'lucide-react';
import { ConnectionStatus, ActiveView, UserProfile, AgentTask } from '../types';
import { AiOrb, AiOrbState } from './AiOrb';
import Logo from './Logo';
import { getTimeOfDayInfo } from '../services/theme';
import { getAgentTasks } from '../services/taskAgentService';
import { ttsEngine } from '../services/ttsEngine';
import { MoreOptionsControlModal } from './MoreOptionsControlModal';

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
  onOpenGmail?: () => void;
  onOpenDrive?: () => void;
  onOpenMemoryModal?: () => void;
  onTriggerQuickPlan?: () => void;
  onUpdateProfile?: (updated: Partial<UserProfile>) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  profile,
  status,
  isListening,
  audioLevel = 0,
  onToggleVoice,
  onNavigate,
  onOpenImageGen,
  onOpenCamera,
  onToggleTheme,
  isDarkTheme,
  recentTranscript,
  onOpenGmail,
  onOpenDrive,
  onOpenMemoryModal,
  onTriggerQuickPlan,
  onUpdateProfile,
}) => {
  const isConnected = status === ConnectionStatus.CONNECTED;
  const isConnecting = status === ConnectionStatus.CONNECTING;

  const [currentTime, setCurrentTime] = useState(new Date());
  const [recentTasks, setRecentTasks] = useState<AgentTask[]>([]);
  const [activeAgentStep, setActiveAgentStep] = useState<number>(0);
  const [isAgentDemoActive, setIsAgentDemoActive] = useState<boolean>(false);
  const [isMoreOptionsOpen, setIsMoreOptionsOpen] = useState<boolean>(false);

  useEffect(() => {
    setRecentTasks(getAgentTasks().slice(0, 3));
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const timeInfo = getTimeOfDayInfo(currentTime);

  // Dynamic AI Status Determination: READY, LISTENING, THINKING, WORKING, COMPLETED
  const aiStatus: {
    label: 'READY' | 'LISTENING' | 'THINKING' | 'WORKING' | 'COMPLETED';
    color: string;
    glow: string;
    dotColor: string;
  } = useMemo(() => {
    if (isListening || (isConnected && audioLevel > 0.08)) {
      return { 
        label: 'LISTENING', 
        color: 'text-[#00E5FF]', 
        glow: 'shadow-[0_0_12px_rgba(0,229,255,0.45)]', 
        dotColor: 'bg-[#00E5FF] animate-ping' 
      };
    }
    if (isConnecting) {
      return { 
        label: 'THINKING', 
        color: 'text-amber-300', 
        glow: 'shadow-[0_0_12px_rgba(251,191,36,0.4)]', 
        dotColor: 'bg-amber-400 animate-pulse' 
      };
    }
    if (isAgentDemoActive) {
      return { 
        label: 'WORKING', 
        color: 'text-cyan-300', 
        glow: 'shadow-[0_0_12px_rgba(6,182,212,0.45)]', 
        dotColor: 'bg-cyan-400 animate-pulse' 
      };
    }
    if (isConnected) {
      return { 
        label: 'WORKING', 
        color: 'text-emerald-400', 
        glow: 'shadow-[0_0_12px_rgba(16,185,129,0.45)]', 
        dotColor: 'bg-emerald-400 animate-pulse' 
      };
    }
    return { 
      label: 'READY', 
      color: 'text-[#00E5FF]', 
      glow: 'shadow-[0_0_10px_rgba(0,191,255,0.3)]', 
      dotColor: 'bg-[#00E5FF]' 
    };
  }, [isListening, isConnected, audioLevel, isConnecting, isAgentDemoActive]);

  // Orb State
  const orbState: AiOrbState = useMemo(() => {
    if (aiStatus.label === 'LISTENING') return 'LISTENING';
    if (aiStatus.label === 'THINKING') return 'THINKING';
    if (aiStatus.label === 'WORKING') return 'SPEAKING';
    return 'IDLE';
  }, [aiStatus.label]);

  // Interactive Agent Pipeline Demo Simulation
  const handleStartAgentTask = () => {
    if (isAgentDemoActive) {
      onNavigate('tasks');
      return;
    }
    setIsAgentDemoActive(true);
    setActiveAgentStep(0); // UNDERSTANDING

    setTimeout(() => setActiveAgentStep(1), 1000); // PLANNING
    setTimeout(() => setActiveAgentStep(2), 2200); // EXECUTING
    setTimeout(() => {
      setActiveAgentStep(3); // COMPLETED
      setTimeout(() => {
        setIsAgentDemoActive(false);
      }, 3500);
    }, 3600);
  };

  const agentSteps = ['UNDERSTANDING', 'PLANNING', 'EXECUTING', 'COMPLETED'];

  // Text to Speech 💬 State & Controls
  const ttsSectionRef = useRef<HTMLDivElement>(null);
  const [ttsText, setTtsText] = useState('Hello! Main URFI hoon, aapki personal AI assistant. Aap ki kya madad kar sakti hoon?');
  const [isTtsSpeaking, setIsTtsSpeaking] = useState(false);
  const [ttsAudioLevel, setTtsAudioLevel] = useState(0);
  const [ttsSpeed, setTtsSpeed] = useState<number>(1.0);

  useEffect(() => {
    const unsub = ttsEngine.subscribe((state) => {
      setIsTtsSpeaking(state.isSpeaking);
      setTtsAudioLevel(state.audioLevel);
    });
    return () => {
      unsub();
    };
  }, []);

  const handleSpeak = (textToSpeak?: string) => {
    const text = (textToSpeak || ttsText).trim();
    if (!text) return;
    if (isTtsSpeaking) {
      ttsEngine.stop();
    }
    ttsEngine.speak(text, {
      language: 'roman-ur',
      rate: ttsSpeed,
      onStart: () => setIsTtsSpeaking(true),
      onEnd: () => setIsTtsSpeaking(false),
      onError: () => setIsTtsSpeaking(false),
    });
  };

  const handleStopSpeak = () => {
    ttsEngine.stop();
    setIsTtsSpeaking(false);
  };

  const handleToggleTtsSpeed = () => {
    setTtsSpeed(prev => {
      if (prev === 1.0) return 1.25;
      if (prev === 1.25) return 0.85;
      return 1.0;
    });
  };

  const scrollToTTS = () => {
    ttsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const TTS_PRESETS = [
    "Hello! Main URFI hoon, aapki personal AI assistant.",
    "Aap ki kya madad kar sakti hoon?",
    "Aaj ka schedule aur tasks tayyar hain.",
    "Kuch bhi poochna ho to be-jhijhak bolein!",
  ];

  return (
    <div className="h-[100dvh] max-h-[100dvh] flex flex-col justify-start px-3.5 sm:px-6 pt-3 pb-[calc(5.5rem+env(safe-area-inset-bottom))] max-w-xl mx-auto w-full relative overflow-y-auto no-scrollbar select-none">
      
      {/* Subtle Ambient Background Mesh Lights */}
      <div className="absolute top-12 left-1/2 -translate-x-1/2 w-80 h-80 bg-[#00BFFF]/[0.07] rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-72 right-4 w-60 h-60 bg-purple-500/[0.04] rounded-full blur-3xl pointer-events-none" />

      {/* 1. HEADER: Premium Glass Navigation Bar */}
      <header className="flex items-center justify-between py-2 px-3.5 sm:px-4 rounded-2xl bg-[#060B18]/80 backdrop-blur-2xl border border-white/[0.08] shadow-[0_4px_24px_rgba(0,0,0,0.4)] shrink-0 mb-3.5 z-20">
        <div className="flex items-center gap-2.5">
          <Logo size={32} />
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-sm sm:text-base font-extrabold text-white tracking-wider font-sans">
                URFI <span className="text-[#00E5FF]">ILYAS</span>
              </h1>
              <span className="px-1.5 py-0.2 rounded text-[8.5px] font-mono font-bold bg-[#00BFFF]/15 text-[#00E5FF] border border-[#00BFFF]/30">
                PRO
              </span>
            </div>
            <p className="text-[8.5px] font-mono text-slate-300 tracking-wider uppercase font-medium flex items-center gap-1">
              <Sparkles className="w-2.5 h-2.5 text-[#00E5FF]" />
              AI ASSISTANT
            </p>
          </div>
        </div>

        {/* AI Status Indicator with animated status glow */}
        <div className="flex items-center gap-2">
          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold bg-[#0B1224]/90 border border-white/10 ${aiStatus.glow} transition-all duration-300`}>
            <span className={`w-1.5 h-1.5 rounded-full ${aiStatus.dotColor}`} />
            <span className={aiStatus.color}>{aiStatus.label}</span>
          </div>

          {/* More Options / Controls Button */}
          <button
            onClick={() => setIsMoreOptionsOpen(true)}
            className="p-2 sm:px-2.5 sm:py-1.5 rounded-xl text-[#00E5FF] hover:text-white bg-[#00E5FF]/10 hover:bg-[#00E5FF]/20 border border-[#00E5FF]/35 hover:border-[#00E5FF]/60 transition-all active:scale-95 cursor-pointer shadow-[0_0_12px_rgba(0,229,255,0.2)] flex items-center gap-1.5"
            title="More Options & Controls (AI Control Center)"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#00E5FF]" />
            <span className="hidden sm:inline text-[10px] font-mono font-bold tracking-wider">CONTROLS</span>
          </button>

          {/* Quick Theme Toggle */}
          <button
            onClick={onToggleTheme}
            className="p-2 rounded-xl text-slate-400 hover:text-[#00E5FF] hover:bg-white/[0.05] border border-white/10 transition-all active:scale-95 cursor-pointer"
            title="Toggle Circadian / Dark Theme"
          >
            {isDarkTheme ? <Sun className="w-4 h-4 text-[#00E5FF]" /> : <Moon className="w-4 h-4 text-amber-400" />}
          </button>

          {/* Settings Shortcut */}
          <button
            onClick={() => onNavigate('settings')}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.05] border border-white/10 transition-all active:scale-95 cursor-pointer"
            title="System Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* 2. HERO SECTION */}
      <section className="text-center pt-2 pb-1 shrink-0 space-y-1.5 relative z-10">
        <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight font-sans">
          How can I help you today?
        </h2>
        <p className="text-xs sm:text-sm text-[#00E5FF]/90 font-mono italic">
          “Aap ki kya madad kar sakti hoon?”
        </p>

        {/* Central Neural-Core Orb */}
        <div className="relative flex items-center justify-center my-2">
          <AiOrb
            status={status}
            isListening={isListening}
            audioLevel={audioLevel}
            onToggleVoice={onToggleVoice}
            size={135}
            state={orbState}
          />
        </div>

        {/* 3. VOICE BUTTON: Floating AI Control with Cyan Glow & Waveform */}
        <div className="flex flex-col items-center justify-center gap-1.5 pt-0.5">
          <div className="relative flex items-center justify-center">
            {/* Soft Cyan Ripple when activated */}
            {isConnected && (
              <div className="absolute inset-0 rounded-full border-2 border-[#00E5FF]/60 animate-ping pointer-events-none" />
            )}

            {/* Main Floating Voice Mic Button */}
            <button
              id="main-home-voice-btn"
              onClick={onToggleVoice}
              className={`relative z-10 w-14 h-14 rounded-full flex items-center justify-center transition-all duration-300 active:scale-90 cursor-pointer shadow-xl ${
                isConnected
                  ? 'bg-gradient-to-tr from-[#00BFFF] to-[#00E5FF] text-slate-950 shadow-[0_0_25px_rgba(0,229,255,0.65)] border-2 border-white'
                  : 'bg-[#0B1428] border-2 border-[#00BFFF]/40 text-[#00E5FF] hover:border-[#00E5FF] shadow-[0_0_18px_rgba(0,191,255,0.3)] hover:scale-105'
              }`}
              title={isConnected ? 'Disconnect Voice Link' : 'Tap to talk to URFI ILYAS'}
            >
              {isConnected ? (
                <div className="flex items-center justify-center gap-1">
                  {[10, 18, 24, 16, 10].map((h, i) => (
                    <span
                      key={i}
                      className="w-0.5 bg-slate-950 rounded-full animate-pulse"
                      style={{
                        height: `${Math.max(6, audioLevel > 0 ? audioLevel * 24 : h)}px`,
                        animationDuration: `${0.6 + i * 0.1}s`,
                      }}
                    />
                  ))}
                </div>
              ) : (
                <Mic className="w-5 h-5 stroke-[2.2]" />
              )}
            </button>
          </div>

          <p className="text-[10px] font-mono text-slate-400 tracking-wide">
            {isConnected ? 'Voice Link Connected • Speak anytime' : 'Tap microphone to speak'}
          </p>
        </div>
      </section>

      {/* 4. VOICE STATUS: Futuristic Live Status Panel */}
      <section className="mt-3 mb-3 p-3.5 rounded-2xl bg-[#060B18]/75 backdrop-blur-xl border border-white/[0.08] shadow-lg shrink-0 flex items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-[#00E5FF]">
              VOICE LINK
            </span>
            <span className="flex items-center gap-1 text-[9.5px] font-mono text-emerald-400 font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              {isConnected ? 'ONLINE' : 'STANDBY'}
            </span>
          </div>
          <p className="text-[11px] text-slate-300 font-sans truncate">
            Listening in Urdu • Roman Urdu • English
          </p>
        </div>

        {/* Small Animated Waveform */}
        <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/[0.03] border border-white/5 shrink-0">
          {[8, 14, 20, 26, 18, 12, 6].map((baseH, idx) => (
            <span
              key={idx}
              className={`w-0.5 rounded-full transition-all duration-100 ${
                isConnected ? 'bg-[#00E5FF] shadow-[0_0_6px_#00E5FF]' : 'bg-slate-600'
              }`}
              style={{
                height: `${isConnected ? Math.max(5, audioLevel > 0 ? audioLevel * 28 : baseH) : 6}px`,
              }}
            />
          ))}
        </div>
      </section>

      {/* 5. TEXT TO SPEECH 💬: Interactive TTS Section */}
      <section 
        ref={ttsSectionRef}
        id="tts-section" 
        className="mb-3.5 p-4 rounded-2xl bg-gradient-to-br from-[#060B18]/90 via-[#0B1428]/80 to-[#060B18]/90 backdrop-blur-2xl border border-[#00BFFF]/30 shadow-[0_4px_24px_rgba(0,191,255,0.12)] shrink-0 space-y-3"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-2.5">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-[#00BFFF] to-[#00E5FF] flex items-center justify-center text-slate-950 font-bold shadow-[0_0_12px_rgba(0,191,255,0.4)]">
              <Volume2 className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="text-xs font-mono font-bold text-white uppercase tracking-wider">
                  TEXT TO SPEECH
                </h3>
                <span className="text-xs">💬</span>
              </div>
              <p className="text-[10px] text-slate-300 font-sans">
                Natural Pakistani Urdu, Roman Urdu & English voice
              </p>
            </div>
          </div>

          {/* Live TTS Speaking Status Badge */}
          <div className="flex items-center gap-1.5">
            <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-bold flex items-center gap-1 transition-all ${
              isTtsSpeaking 
                ? 'bg-[#00E5FF]/20 text-[#00E5FF] border border-[#00E5FF]/40 shadow-[0_0_10px_rgba(0,229,255,0.3)] animate-pulse'
                : 'bg-white/[0.04] text-slate-400 border border-white/5'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${isTtsSpeaking ? 'bg-[#00E5FF] animate-ping' : 'bg-slate-500'}`} />
              {isTtsSpeaking ? 'SPEAKING' : 'READY'}
            </span>
          </div>
        </div>

        {/* Input box */}
        <div className="relative">
          <textarea
            value={ttsText}
            onChange={(e) => setTtsText(e.target.value)}
            rows={2}
            placeholder="Type text in Urdu, Roman Urdu or English to speak out loud... (e.g. Aap kaisi hain?)"
            className="w-full px-3 py-2 text-xs font-sans rounded-xl bg-white/[0.03] text-slate-100 placeholder-slate-500 border border-white/10 focus:border-[#00E5FF] focus:outline-none focus:ring-1 focus:ring-[#00E5FF]/40 resize-none transition-all"
          />
          {ttsText && (
            <button
              onClick={() => setTtsText('')}
              className="absolute top-2 right-2 text-slate-400 hover:text-white text-[10px] px-1.5 py-0.5 rounded-md bg-white/[0.04] hover:bg-white/10 cursor-pointer"
              title="Clear text"
            >
              Clear
            </button>
          )}
        </div>

        {/* Speech Controls & Audio Waveform */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-2">
            <button
              onClick={() => isTtsSpeaking ? handleStopSpeak() : handleSpeak()}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl font-mono text-xs font-bold transition-all cursor-pointer active:scale-95 shadow-md ${
                isTtsSpeaking
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30'
                  : 'bg-gradient-to-r from-[#00BFFF] to-[#00E5FF] text-slate-950 hover:brightness-110 shadow-[0_0_15px_rgba(0,229,255,0.4)]'
              }`}
            >
              {isTtsSpeaking ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Stop ⏹</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Bolen 💬</span>
                </>
              )}
            </button>

            {/* Speed Toggle */}
            <button
              onClick={handleToggleTtsSpeed}
              className="px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-[10px] font-mono text-slate-300 hover:text-[#00E5FF] transition-all cursor-pointer"
              title="Voice Speed"
            >
              {ttsSpeed}x
            </button>
          </div>

          {/* Real-time audio waveform bars when speaking */}
          <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/[0.03] border border-white/5">
            {[10, 18, 24, 16, 12, 8].map((baseH, idx) => (
              <span
                key={idx}
                className={`w-0.5 rounded-full transition-all duration-100 ${
                  isTtsSpeaking ? 'bg-[#00E5FF] shadow-[0_0_8px_#00E5FF]' : 'bg-slate-700'
                }`}
                style={{
                  height: `${isTtsSpeaking ? Math.max(5, ttsAudioLevel > 0 ? ttsAudioLevel * 26 : baseH) : 5}px`,
                }}
              />
            ))}
          </div>
        </div>

        {/* Quick Voice Phrases / Presets */}
        <div className="space-y-1.5 pt-0.5">
          <p className="text-[9.5px] font-mono text-slate-400 uppercase tracking-wider flex items-center gap-1">
            <Sparkles className="w-2.5 h-2.5 text-[#00E5FF]" />
            Quick Voice Phrases 💬
          </p>
          <div className="flex flex-wrap gap-1.5">
            {TTS_PRESETS.map((phrase, idx) => (
              <button
                key={idx}
                onClick={() => {
                  setTtsText(phrase);
                  handleSpeak(phrase);
                }}
                className="px-2.5 py-1 rounded-lg bg-white/[0.03] hover:bg-[#00BFFF]/15 border border-white/5 hover:border-[#00BFFF]/30 text-[10px] text-slate-300 hover:text-white font-sans transition-all text-left flex items-center gap-1 cursor-pointer active:scale-95"
              >
                <span className="text-[#00E5FF]">💬</span>
                <span className="truncate max-w-[220px] sm:max-w-xs">{phrase}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 6. QUICK ACTIONS: Horizontal / Scrollable Section */}
      <section className="mb-3.5 shrink-0">
        <div className="flex items-center justify-between mb-2 px-1">
          <span className="text-[10.5px] font-mono uppercase tracking-wider text-slate-400 font-bold flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-[#00E5FF]" />
            QUICK ACTIONS
          </span>
          <span className="text-[9px] font-mono text-[#00E5FF]">Instant Access</span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
          {[
            { id: 'more-options', label: '🎛️ More Options', action: () => setIsMoreOptionsOpen(true), icon: SlidersHorizontal, color: 'text-[#00E5FF]' },
            { id: 'tts', label: '💬 Text to Speech', action: scrollToTTS, icon: Volume2, color: 'text-fuchsia-400' },
            { id: 'new-chat', label: '+ New Chat', action: () => onNavigate('chat'), icon: MessageSquare, color: 'text-[#00E5FF]' },
            { id: 'voice', label: '🎙 Voice', action: () => onNavigate('voice'), icon: Mic, color: 'text-emerald-400' },
            { id: 'search', label: '🔎 Search', action: () => onNavigate('search'), icon: Search, color: 'text-amber-400' },
            { id: 'agent', label: '🤖 Agent', action: () => onNavigate('tasks'), icon: Bot, color: 'text-cyan-300' },
            { id: 'create', label: '✨ Create', action: onOpenImageGen, icon: FilePlus, color: 'text-purple-400' },
            { id: 'files', label: '📁 Files', action: () => onNavigate('chat'), icon: FileText, color: 'text-rose-400' },
          ].map(act => (
            <button
              key={act.id}
              onClick={act.action}
              className="px-3.5 py-2.5 rounded-2xl bg-[#060B18]/85 hover:bg-[#00BFFF]/15 border border-white/[0.08] hover:border-[#00BFFF]/40 text-xs font-mono font-bold text-slate-200 hover:text-white transition-all shrink-0 cursor-pointer active:scale-95 shadow-md flex items-center gap-2"
            >
              <span>{act.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* 6. AGENT FEATURE: Premium "AI AGENT" Card */}
      <section className="mb-3.5 p-4 rounded-2xl bg-gradient-to-br from-[#060B18]/90 via-[#0B1428]/85 to-[#060B18]/90 backdrop-blur-2xl border border-[#00BFFF]/30 shadow-[0_8px_30px_rgba(0,191,255,0.12)] shrink-0 space-y-3">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-2.5">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-[#00BFFF] to-[#00E5FF] flex items-center justify-center text-slate-950 font-bold shadow-[0_0_12px_rgba(0,191,255,0.4)]">
              <Bot className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-mono font-bold text-white uppercase tracking-wider">
                URFI AGENT
              </h3>
              <p className="text-[10px] text-slate-300 font-sans">
                Ready to work for you
              </p>
            </div>
          </div>

          <button
            onClick={handleStartAgentTask}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#00BFFF]/20 hover:bg-[#00BFFF]/30 text-[#00E5FF] border border-[#00BFFF]/40 text-[11px] font-mono font-bold transition-all cursor-pointer active:scale-95 shadow-sm"
          >
            <span>{isAgentDemoActive ? 'Running...' : 'Start Task →'}</span>
          </button>
        </div>

        {/* Clean Progress Pipeline: UNDERSTANDING → PLANNING → EXECUTING → COMPLETED */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[9px] font-mono text-slate-400">
            <span>Autonomous Execution Engine</span>
            <span className="text-[#00E5FF]">
              {isAgentDemoActive ? agentSteps[activeAgentStep] : 'STANDBY READY'}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5 pt-0.5">
            {agentSteps.map((step, idx) => {
              const isDone = isAgentDemoActive && activeAgentStep >= idx;
              const isCurrent = isAgentDemoActive && activeAgentStep === idx;

              return (
                <div
                  key={step}
                  className={`p-1.5 rounded-xl border text-center transition-all ${
                    isCurrent
                      ? 'bg-[#00E5FF]/20 border-[#00E5FF] text-[#00E5FF] shadow-[0_0_10px_rgba(0,229,255,0.25)] font-bold'
                      : isDone
                      ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                      : 'bg-white/[0.02] border-white/5 text-slate-500'
                  }`}
                >
                  <p className="text-[8px] font-mono uppercase tracking-wider truncate">
                    {step}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. AI CAPABILITIES: “WHAT I CAN DO” Section */}
      <section className="mb-3.5 shrink-0">
        <div className="flex items-center justify-between mb-2.5 px-1">
          <span className="text-[10.5px] font-mono uppercase tracking-wider text-slate-400 font-bold flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[#00E5FF]" />
            WHAT I CAN DO
          </span>
          <span className="text-[9px] font-mono text-slate-400">Core Intelligence</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { id: 'chat', label: 'Chat', desc: 'Bilingual dialogue', icon: MessageSquare, action: () => onNavigate('chat'), color: 'text-[#00E5FF]' },
            { id: 'tts', label: 'TTS 💬', desc: 'Text to speech audio', icon: Volume2, action: scrollToTTS, color: 'text-fuchsia-400' },
            { id: 'voice', label: 'Voice', desc: 'Real-time audio link', icon: Mic, action: () => onNavigate('voice'), color: 'text-emerald-400' },
            { id: 'search', label: 'Search', desc: 'Live web grounding', icon: Search, action: () => onNavigate('search'), color: 'text-amber-400' },
            { id: 'agent', label: 'Agent', desc: 'Goal decomposition', icon: Bot, action: () => onNavigate('tasks'), color: 'text-cyan-300' },
            { id: 'create', label: 'Create', desc: 'Briefs & documents', icon: FilePlus, action: onOpenImageGen, color: 'text-purple-400' },
            { id: 'analyze', label: 'Analyze', desc: 'Vision & file context', icon: Cpu, action: () => onNavigate('chat'), color: 'text-rose-400' },
            { id: 'plan', label: 'Plan', desc: 'Study & work schedules', icon: Calendar, action: () => onNavigate('chat'), color: 'text-sky-300' },
            { id: 'translate', label: 'Translate', desc: 'Urdu & Roman Urdu', icon: Languages, action: () => onNavigate('chat'), color: 'text-indigo-400' },
          ].map(cap => {
            const Icon = cap.icon;
            return (
              <button
                key={cap.id}
                onClick={cap.action}
                className="p-3 rounded-2xl bg-[#060B18]/75 hover:bg-white/[0.06] border border-white/[0.08] hover:border-[#00BFFF]/35 transition-all text-left group cursor-pointer active:scale-95 shadow-md space-y-1"
              >
                <div className="flex items-center justify-between">
                  <div className="p-1.5 rounded-xl bg-white/[0.03] group-hover:bg-white/[0.08] transition-colors">
                    <Icon className={`w-4 h-4 ${cap.color}`} />
                  </div>
                  <ArrowRight className="w-3 h-3 text-slate-600 group-hover:text-white transition-colors" />
                </div>
                <h4 className="text-xs font-bold text-white font-sans group-hover:text-[#00E5FF] transition-colors">
                  {cap.label}
                </h4>
                <p className="text-[10px] text-slate-400 font-sans truncate">
                  {cap.desc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 8. RECENT TASKS / ACTIVITY */}
      <section className="p-3.5 rounded-2xl bg-[#060B18]/75 backdrop-blur-xl border border-white/[0.08] shadow-lg shrink-0 space-y-2 mb-2">
        <div className="flex items-center justify-between border-b border-white/5 pb-2">
          <div className="flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-[#00E5FF]" />
            <h3 className="text-xs font-mono font-bold text-white uppercase tracking-wider">
              RECENT ACTIVITY
            </h3>
          </div>
          <button
            onClick={() => onNavigate('tasks')}
            className="text-[10px] font-mono text-[#00E5FF] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>View All</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="space-y-1.5">
          {recentTasks.length === 0 ? (
            <p className="text-xs text-slate-400 font-mono py-1.5 text-center">
              No recent agent tasks recorded.
            </p>
          ) : (
            recentTasks.map(task => (
              <div
                key={task.id}
                onClick={() => onNavigate('tasks')}
                className="p-2 rounded-xl bg-white/[0.02] hover:bg-white/[0.05] border border-white/5 flex items-center justify-between gap-2 transition-all cursor-pointer"
              >
                <div className="min-w-0 flex items-center gap-2">
                  {task.status === 'completed' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  )}
                  <span className="text-xs text-slate-200 truncate font-sans">
                    {task.name}
                  </span>
                </div>
                <span className="text-[9px] font-mono uppercase text-slate-400 shrink-0">
                  {task.status}
                </span>
              </div>
            ))
          )}
        </div>
      </section>

      {/* 8. MORE OPTIONS & QUICK CONTROLS MODAL */}
      <MoreOptionsControlModal
        isOpen={isMoreOptionsOpen}
        onClose={() => setIsMoreOptionsOpen(false)}
        profile={profile}
        onUpdateProfile={onUpdateProfile}
        onNavigate={onNavigate}
        onOpenMemoryModal={onOpenMemoryModal}
        onOpenImageGen={onOpenImageGen}
        onOpenGmail={onOpenGmail}
        onOpenDrive={onOpenDrive}
        onToggleTheme={onToggleTheme}
        isDarkTheme={isDarkTheme}
      />
    </div>
  );
};

export default HomeScreen;
