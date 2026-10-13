import React, { useState, useEffect } from 'react';
import { 
  SlidersHorizontal, 
  Volume2, 
  VolumeX, 
  Languages, 
  Bot, 
  Brain, 
  ShieldCheck, 
  Globe, 
  Moon, 
  Sun, 
  Zap, 
  Sparkles, 
  X, 
  Play, 
  Square, 
  Check, 
  RotateCcw, 
  Lock, 
  FileText, 
  CheckSquare, 
  Mail, 
  HardDrive, 
  Image as ImageIcon, 
  Radio,
  ArrowRight,
  Cpu
} from 'lucide-react';
import { 
  UserProfile, 
  UserLanguage, 
  ChatScriptMode, 
  PromptRefinerMode, 
  ActiveView 
} from '../types';
import { ttsEngine } from '../services/ttsEngine';
import { isMemoryEnabled, setMemoryEnabled } from '../services/memoryService';

interface MoreOptionsControlModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  onUpdateProfile?: (updated: Partial<UserProfile>) => void;
  onNavigate?: (view: ActiveView) => void;
  onOpenMemoryModal?: () => void;
  onOpenImageGen?: () => void;
  onOpenGmail?: () => void;
  onOpenDrive?: () => void;
  onToggleTheme?: () => void;
  isDarkTheme?: boolean;
}

export const MoreOptionsControlModal: React.FC<MoreOptionsControlModalProps> = ({
  isOpen,
  onClose,
  profile,
  onUpdateProfile,
  onNavigate,
  onOpenMemoryModal,
  onOpenImageGen,
  onOpenGmail,
  onOpenDrive,
  onToggleTheme,
  isDarkTheme = true,
}) => {
  const [activeTab, setActiveTab] = useState<'voice' | 'ai' | 'language' | 'tools'>('voice');
  
  // Local control states synced from profile or storage
  const [voiceName, setVoiceName] = useState(profile.voice || 'Kore');
  const [speechRate, setSpeechRate] = useState(profile.speechRate ?? 1.0);
  const [voicePitch, setVoicePitch] = useState(profile.voicePitch ?? 1.0);
  const [autoSpeak, setAutoSpeak] = useState(profile.autoSpeak ?? true);
  const [language, setLanguage] = useState<UserLanguage>(profile.language || 'roman-ur');
  const [chatScript, setChatScript] = useState<ChatScriptMode>(profile.chatScriptMode || 'roman');
  const [promptRefiner, setPromptRefiner] = useState<PromptRefinerMode>(profile.promptRefinerMode || 'concise');
  const [agentMode, setAgentMode] = useState<boolean>(profile.agentMode ?? true);
  const [requireApproval, setRequireApproval] = useState<boolean>(profile.requireApproval ?? true);
  const [memoryActive, setMemoryActive] = useState<boolean>(() => isMemoryEnabled());
  const [isTestingVoice, setIsTestingVoice] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setVoiceName(profile.voice || 'Kore');
      setSpeechRate(profile.speechRate ?? 1.0);
      setVoicePitch(profile.voicePitch ?? 1.0);
      setAutoSpeak(profile.autoSpeak ?? true);
      setLanguage(profile.language || 'roman-ur');
      setChatScript(profile.chatScriptMode || 'roman');
      setPromptRefiner(profile.promptRefinerMode || 'concise');
      setAgentMode(profile.agentMode ?? true);
      setRequireApproval(profile.requireApproval ?? true);
      setMemoryActive(isMemoryEnabled());
    }
  }, [isOpen, profile]);

  if (!isOpen) return null;

  const handleVoiceChange = (v: string) => {
    setVoiceName(v);
    try { localStorage.setItem('urfi_selected_voice', v); } catch (_) {}
    onUpdateProfile?.({ voice: v });
  };

  const handleSpeechRateChange = (val: number) => {
    setSpeechRate(val);
    try { localStorage.setItem('urfi_speech_rate', String(val)); } catch (_) {}
    onUpdateProfile?.({ speechRate: val });
  };

  const handleVoicePitchChange = (val: number) => {
    setVoicePitch(val);
    try { localStorage.setItem('urfi_voice_pitch', String(val)); } catch (_) {}
    ttsEngine.setVoicePitch(val);
    onUpdateProfile?.({ voicePitch: val });
  };

  const handleAutoSpeakToggle = () => {
    const next = !autoSpeak;
    setAutoSpeak(next);
    try { localStorage.setItem('urfi_auto_speak', String(next)); } catch (_) {}
    onUpdateProfile?.({ autoSpeak: next });
  };

  const handleLanguageChange = (lang: UserLanguage) => {
    setLanguage(lang);
    try { localStorage.setItem('urfi_language', lang); } catch (_) {}
    onUpdateProfile?.({ language: lang });
  };

  const handleScriptChange = (mode: ChatScriptMode) => {
    setChatScript(mode);
    try { localStorage.setItem('urfi_chat_script_mode', mode); } catch (_) {}
    onUpdateProfile?.({ chatScriptMode: mode });
  };

  const handlePromptRefinerToggle = (mode: PromptRefinerMode) => {
    setPromptRefiner(mode);
    try { localStorage.setItem('urfi_prompt_refiner_mode', mode); } catch (_) {}
    onUpdateProfile?.({ promptRefinerMode: mode });
  };

  const handleAgentToggle = () => {
    const next = !agentMode;
    setAgentMode(next);
    try { localStorage.setItem('urfi_agent_mode', String(next)); } catch (_) {}
    onUpdateProfile?.({ agentMode: next });
  };

  const handleApprovalToggle = () => {
    const next = !requireApproval;
    setRequireApproval(next);
    try { localStorage.setItem('urfi_require_approval', String(next)); } catch (_) {}
    onUpdateProfile?.({ requireApproval: next });
  };

  const handleMemoryToggle = () => {
    const next = !memoryActive;
    setMemoryActive(next);
    setMemoryEnabled(next);
    onUpdateProfile?.({ memoryEnabled: next });
  };

  const testUrfiVoice = () => {
    if (isTestingVoice) {
      ttsEngine.stop();
      setIsTestingVoice(false);
      return;
    }

    setIsTestingVoice(true);
    const testSample = language === 'ur'
      ? 'السلام علیکم! میں عُرفی ہوں، آپ کی ذاتی اور ذہین آواز کی ساتھی۔'
      : 'Hello! Main URFI hoon, aapki personal AI assistant. Main bilkul natural aur saaf Urdu bolti hoon.';

    ttsEngine.speak(testSample, {
      language: language === 'ur' ? 'ur' : 'roman-ur',
      voice: voiceName,
      rate: speechRate,
      pitch: voicePitch,
      onEnd: () => setIsTestingVoice(false),
    }).catch(() => setIsTestingVoice(false));
  };

  return (
    <div 
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div 
        className="w-full max-w-xl max-h-[90vh] bg-gradient-to-b from-[#091228] via-[#050B1A] to-[#040814] rounded-3xl border border-[#00E5FF]/30 shadow-[0_0_50px_rgba(0,229,255,0.18)] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200 text-white select-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between bg-[#0B1530]/80">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-gradient-to-br from-[#00BFFF]/20 to-[#00E5FF]/20 border border-[#00E5FF]/40 text-[#00E5FF] shadow-[0_0_15px_rgba(0,229,255,0.3)]">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-extrabold text-white tracking-wider font-sans">
                  MORE OPTIONS & CONTROLS
                </h2>
                <span className="px-1.5 py-0.2 rounded text-[8.5px] font-mono font-bold bg-[#00E5FF]/15 text-[#00E5FF] border border-[#00E5FF]/30">
                  CONTROL CENTER
                </span>
              </div>
              <p className="text-[10px] text-slate-300 font-mono">
                Aap ke tamam zaroori controls aur settings yahan foran dastiyab hain
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 border border-white/5 transition-all cursor-pointer active:scale-95"
            title="Close Controls"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Futuristic Navigation Tabs */}
        <div className="flex items-center px-4 pt-3 pb-1 border-b border-white/5 bg-[#050B1A]/90 gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          {[
            { id: 'voice', label: 'Voice & Audio', icon: Volume2 },
            { id: 'ai', label: 'AI Agent & Logic', icon: Bot },
            { id: 'language', label: 'Language & Script', icon: Languages },
            { id: 'tools', label: 'Quick Tools', icon: Zap },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[#00E5FF]/15 text-[#00E5FF] border border-[#00E5FF]/40 shadow-[0_0_12px_rgba(0,229,255,0.25)]'
                    : 'text-slate-400 hover:text-white hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 no-scrollbar">
          {/* TAB 1: VOICE & AUDIO CONTROLS */}
          {activeTab === 'voice' && (
            <div className="space-y-4">
              {/* Voice Model Selector */}
              <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                    <Radio className="w-3.5 h-3.5 text-[#00E5FF]" /> AI Voice Persona
                  </span>
                  <span className="text-[10px] font-mono text-[#00E5FF]">Active: {voiceName}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    { name: 'Kore', label: 'Kore', tone: 'Urdu Natural (Female)', desc: 'Soft & human-like' },
                    { name: 'Aoede', label: 'Aoede', tone: 'Melodic & Polite', desc: 'Gentle cadence' },
                    { name: 'Fenrir', label: 'Fenrir', tone: 'Deep Authority', desc: 'Confident tone' },
                    { name: 'Puck', label: 'Puck', tone: 'Energetic & Crisp', desc: 'Vibrant pace' },
                    { name: 'Charon', label: 'Charon', tone: 'Calm & Analytical', desc: 'Clear clarity' },
                  ].map((v) => (
                    <button
                      key={v.name}
                      onClick={() => handleVoiceChange(v.name)}
                      className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                        voiceName === v.name
                          ? 'bg-gradient-to-br from-[#00E5FF]/20 to-[#00BFFF]/10 border-[#00E5FF] text-white shadow-[0_0_12px_rgba(0,229,255,0.25)]'
                          : 'bg-black/30 border-white/5 text-slate-400 hover:text-white hover:border-white/15'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-bold text-white font-sans">{v.label}</p>
                        {voiceName === v.name && <Check className="w-3.5 h-3.5 text-[#00E5FF]" />}
                      </div>
                      <p className="text-[9px] text-[#00E5FF] mt-0.5">{v.tone}</p>
                      <p className="text-[8.5px] text-slate-400 opacity-80">{v.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Speech Rate & Pitch Controls */}
              <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3.5">
                {/* Speed Slider */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-[10.5px] font-mono uppercase text-slate-300 font-bold flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-amber-400" /> Speech Speed (Raftaar)
                    </label>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-[#00E5FF]/10 text-[#00E5FF] border border-[#00E5FF]/30">
                      {speechRate.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.7"
                    max="1.5"
                    step="0.05"
                    value={speechRate}
                    onChange={(e) => handleSpeechRateChange(parseFloat(e.target.value))}
                    className="w-full accent-[#00E5FF] h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                  />
                  <div className="flex justify-between text-[8.5px] font-mono text-slate-500 mt-1">
                    <span>0.7x (Aahista)</span>
                    <span>1.0x (Normal)</span>
                    <span>1.5x (Tez)</span>
                  </div>
                </div>

                {/* Pitch Slider */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-[10.5px] font-mono uppercase text-slate-300 font-bold flex items-center gap-1.5">
                      <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> Voice Pitch (Sur / Leja)
                    </label>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-emerald-400/10 text-emerald-400 border border-emerald-400/30">
                      {voicePitch.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.8"
                    max="1.3"
                    step="0.05"
                    value={voicePitch}
                    onChange={(e) => handleVoicePitchChange(parseFloat(e.target.value))}
                    className="w-full accent-emerald-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                  />
                  <div className="flex justify-between text-[8.5px] font-mono text-slate-500 mt-1">
                    <span>0.8x (Bhaari)</span>
                    <span>1.0x (Qudrati Aurat)</span>
                    <span>1.3x (Barik)</span>
                  </div>
                </div>
              </div>

              {/* Auto Speak Toggle & Test Voice */}
              <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Volume2 className="w-4 h-4 text-[#00E5FF]" /> Auto-Speak Voice Responses
                  </p>
                  <p className="text-[9.5px] text-slate-400 font-mono mt-0.5">
                    AI jawabaat ko foran qudrati awaz mein bol kar sunaye
                  </p>
                </div>
                <button
                  onClick={handleAutoSpeakToggle}
                  className={`w-12 h-6 rounded-full transition-all relative cursor-pointer border ${
                    autoSpeak
                      ? 'bg-[#00E5FF] border-[#00E5FF] shadow-[0_0_10px_rgba(0,229,255,0.4)]'
                      : 'bg-slate-800 border-white/10'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-5 h-5 rounded-full bg-slate-950 transition-transform ${
                      autoSpeak ? 'left-6.5' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>

              {/* Test Voice Button */}
              <button
                onClick={testUrfiVoice}
                className={`w-full py-2.5 px-4 rounded-xl text-xs font-mono font-bold flex items-center justify-center gap-2 border transition-all cursor-pointer ${
                  isTestingVoice
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 shadow-[0_0_12px_rgba(244,63,94,0.3)] animate-pulse'
                    : 'bg-gradient-to-r from-[#00BFFF]/20 to-[#00E5FF]/20 hover:from-[#00BFFF]/30 hover:to-[#00E5FF]/30 text-[#00E5FF] border-[#00E5FF]/40 shadow-[0_0_12px_rgba(0,229,255,0.2)]'
                }`}
              >
                {isTestingVoice ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isTestingVoice ? 'Stop Audio Sample' : 'Test URFI Female Voice Sample (Sun Kar Dekhein)'}</span>
              </button>
            </div>
          )}

          {/* TAB 2: AI AGENT & LOGIC */}
          {activeTab === 'ai' && (
            <div className="space-y-4">
              {/* Agent Mode Toggle */}
              <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5">
                    <Bot className="w-4 h-4 text-[#00E5FF]" />
                    <p className="text-xs font-bold text-white">Autonomous AI Agent Mode</p>
                    <span className="px-1.5 py-0.2 rounded text-[8.5px] font-mono font-bold bg-[#00E5FF]/20 text-[#00E5FF]">
                      2027-2030
                    </span>
                  </div>
                  <p className="text-[9.5px] text-slate-400 font-mono mt-0.5">
                    Tafseeli tasks ke liye auto-planning aur execution steps banaye
                  </p>
                </div>
                <button
                  onClick={handleAgentToggle}
                  className={`w-12 h-6 rounded-full transition-all relative cursor-pointer border ${
                    agentMode
                      ? 'bg-[#00E5FF] border-[#00E5FF] shadow-[0_0_10px_rgba(0,229,255,0.4)]'
                      : 'bg-slate-800 border-white/10'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-5 h-5 rounded-full bg-slate-950 transition-transform ${
                      agentMode ? 'left-6.5' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>

              {/* Require Approval Toggle */}
              <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-white flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" /> Require Action Confirmation
                  </p>
                  <p className="text-[9.5px] text-slate-400 font-mono mt-0.5">
                    Hasaas kamo (email bhejna, data clear karna) se pehle aap se ijazat maangay
                  </p>
                </div>
                <button
                  onClick={handleApprovalToggle}
                  className={`w-12 h-6 rounded-full transition-all relative cursor-pointer border ${
                    requireApproval
                      ? 'bg-emerald-400 border-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.4)]'
                      : 'bg-slate-800 border-white/10'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-5 h-5 rounded-full bg-slate-950 transition-transform ${
                      requireApproval ? 'left-6.5' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>

              {/* Prompt Refiner Style */}
              <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2">
                <span className="text-[10.5px] font-mono font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-purple-400" /> Response Depth (Jawabat Ka Andaaz)
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handlePromptRefinerToggle('concise')}
                    className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                      promptRefiner === 'concise'
                        ? 'bg-purple-500/20 border-purple-400 text-white shadow-[0_0_10px_rgba(168,85,247,0.3)]'
                        : 'bg-black/30 border-white/5 text-slate-400 hover:text-white'
                    }`}
                  >
                    <p className="text-xs font-bold">Mukhtasar & Direct</p>
                    <p className="text-[9px] text-purple-300 mt-0.5">Fast, to-the-point answers</p>
                  </button>

                  <button
                    onClick={() => handlePromptRefinerToggle('detailed')}
                    className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                      promptRefiner === 'detailed'
                        ? 'bg-purple-500/20 border-purple-400 text-white shadow-[0_0_10px_rgba(168,85,247,0.3)]'
                        : 'bg-black/30 border-white/5 text-slate-400 hover:text-white'
                    }`}
                  >
                    <p className="text-xs font-bold">Tafseeli & Comprehensive</p>
                    <p className="text-[9px] text-purple-300 mt-0.5">In-depth explanations with steps</p>
                  </button>
                </div>
              </div>

              {/* Memory System Integration */}
              <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Brain className="w-4 h-4 text-[#00E5FF]" /> Long-Term AI Memory
                  </p>
                  <p className="text-[9.5px] text-slate-400 font-mono mt-0.5">
                    Aap ki zaroori baatein aur pasand agle sessions mein yaad rakhein
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      onClose();
                      onOpenMemoryModal?.();
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-mono text-[#00E5FF] cursor-pointer"
                  >
                    Manage
                  </button>
                  <button
                    onClick={handleMemoryToggle}
                    className={`w-12 h-6 rounded-full transition-all relative cursor-pointer border ${
                      memoryActive
                        ? 'bg-[#00E5FF] border-[#00E5FF] shadow-[0_0_10px_rgba(0,229,255,0.4)]'
                        : 'bg-slate-800 border-white/10'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 w-5 h-5 rounded-full bg-slate-950 transition-transform ${
                        memoryActive ? 'left-6.5' : 'left-0.5'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: LANGUAGE & SCRIPT */}
          {activeTab === 'language' && (
            <div className="space-y-4">
              {/* Primary Language */}
              <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2">
                <span className="text-[10.5px] font-mono font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Languages className="w-3.5 h-3.5 text-[#00E5FF]" /> Primary Language (Boli Aur Samajh)
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'roman-ur', label: 'Roman Urdu', sub: 'Urdu in English alphabet' },
                    { id: 'ur', label: 'Pakistani Urdu', sub: 'خالص اردو' },
                    { id: 'en', label: 'English', sub: 'Global English' },
                  ].map((l) => (
                    <button
                      key={l.id}
                      onClick={() => handleLanguageChange(l.id as any)}
                      className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                        language === l.id
                          ? 'bg-[#00E5FF]/20 border-[#00E5FF] text-white shadow-[0_0_10px_rgba(0,229,255,0.25)]'
                          : 'bg-black/30 border-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      <p className="text-xs font-bold text-white">{l.label}</p>
                      <p className="text-[9px] text-[#00E5FF] mt-0.5">{l.sub}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Chat Script Mode */}
              <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2">
                <span className="text-[10.5px] font-mono font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-cyan-300" /> Chat Script Display (Tehreeri Andaz)
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleScriptChange('roman')}
                    className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                      chatScript === 'roman'
                        ? 'bg-[#00E5FF]/20 border-[#00E5FF] text-white shadow-[0_0_10px_rgba(0,229,255,0.25)]'
                        : 'bg-black/30 border-white/5 text-slate-400 hover:text-white'
                    }`}
                  >
                    <p className="text-xs font-bold">Roman Urdu (English Huroof)</p>
                    <p className="text-[9px] text-slate-400 mt-0.5">Asaan Roman Urdu jaise "Aap kaise hain?"</p>
                  </button>

                  <button
                    onClick={() => handleScriptChange('nastaliq')}
                    className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                      chatScript === 'nastaliq'
                        ? 'bg-[#00E5FF]/20 border-[#00E5FF] text-white shadow-[0_0_10px_rgba(0,229,255,0.25)]'
                        : 'bg-black/30 border-white/5 text-slate-400 hover:text-white'
                    }`}
                  >
                    <p className="text-xs font-bold">Khaalis Urdu (Nastaliq)</p>
                    <p className="text-[9px] text-slate-400 mt-0.5">روایتی اردو خط جیسے ”آپ کیسے ہیں؟“</p>
                  </button>
                </div>
              </div>

              {/* Theme Fast Toggle */}
              <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-white flex items-center gap-1.5">
                    {isDarkTheme ? <Moon className="w-4 h-4 text-[#00E5FF]" /> : <Sun className="w-4 h-4 text-amber-400" />}
                    Display Mode (Cyber Dark / Daylight)
                  </p>
                  <p className="text-[9.5px] text-slate-400 font-mono mt-0.5">
                    {isDarkTheme ? 'Deep Midnight Cyber Navy active' : 'Circadian Daylight active'}
                  </p>
                </div>
                <button
                  onClick={onToggleTheme}
                  className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-mono font-bold text-[#00E5FF] transition-all cursor-pointer flex items-center gap-1.5"
                >
                  {isDarkTheme ? <Sun className="w-3.5 h-3.5 text-amber-300" /> : <Moon className="w-3.5 h-3.5 text-[#00E5FF]" />}
                  <span>{isDarkTheme ? 'Day Mode' : 'Cyber Dark'}</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 4: QUICK TOOLS */}
          {activeTab === 'tools' && (
            <div className="space-y-3">
              <p className="text-[10px] font-mono uppercase text-slate-400 font-bold px-1">
                Direct Workspace Access
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  {
                    label: 'Chat Workspace',
                    desc: 'Bilingual conversation',
                    icon: Bot,
                    action: () => { onClose(); onNavigate?.('chat'); },
                    color: 'text-[#00E5FF]',
                  },
                  {
                    label: 'Live Voice Link',
                    desc: 'Real-time conversational link',
                    icon: Radio,
                    action: () => { onClose(); onNavigate?.('voice'); },
                    color: 'text-emerald-400',
                  },
                  {
                    label: 'AI Image Studio',
                    desc: 'Generate futuristic cyber art',
                    icon: ImageIcon,
                    action: () => { onClose(); onOpenImageGen?.(); },
                    color: 'text-purple-400',
                  },
                  {
                    label: 'Tasks & Planning',
                    desc: 'To-do management center',
                    icon: CheckSquare,
                    action: () => { onClose(); onNavigate?.('tasks'); },
                    color: 'text-amber-400',
                  },
                  {
                    label: 'Google Drive Files',
                    desc: 'Access documents & cloud data',
                    icon: HardDrive,
                    action: () => { onClose(); onOpenDrive?.(); },
                    color: 'text-blue-400',
                  },
                  {
                    label: 'Gmail Inbox Link',
                    desc: 'Email summary & drafting',
                    icon: Mail,
                    action: () => { onClose(); onOpenGmail?.(); },
                    color: 'text-rose-400',
                  },
                ].map((tool, idx) => {
                  const ToolIcon = tool.icon;
                  return (
                    <button
                      key={idx}
                      onClick={tool.action}
                      className="p-3 rounded-2xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/10 hover:border-[#00E5FF]/40 text-left transition-all active:scale-95 cursor-pointer flex flex-col justify-between group"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <ToolIcon className={`w-4 h-4 ${tool.color}`} />
                        <ArrowRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-white font-sans">{tool.label}</p>
                        <p className="text-[9px] text-slate-400 mt-0.5">{tool.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Memory Modal Shortcut */}
              <button
                onClick={() => {
                  onClose();
                  onOpenMemoryModal?.();
                }}
                className="w-full mt-2 p-3 rounded-2xl bg-gradient-to-r from-purple-500/15 via-[#00BFFF]/10 to-[#00E5FF]/15 border border-purple-500/30 text-left transition-all cursor-pointer flex items-center justify-between"
              >
                <div className="flex items-center gap-2.5">
                  <Brain className="w-5 h-5 text-[#00E5FF]" />
                  <div>
                    <p className="text-xs font-bold text-white">URFI Memory Vault</p>
                    <p className="text-[9.5px] text-slate-300 font-mono">View or delete memories that URFI has saved about you</p>
                  </div>
                </div>
                <span className="text-xs font-mono text-[#00E5FF] font-bold">Open →</span>
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 sm:p-4 border-t border-white/10 bg-[#040814]/90 flex items-center justify-between text-xs font-mono">
          <div className="flex items-center gap-2 text-slate-400 text-[10px]">
            <Cpu className="w-3.5 h-3.5 text-[#00E5FF]" />
            <span>URFI ILYAS AI • ENGINE v2030</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#00BFFF] to-[#00E5FF] text-slate-950 font-bold text-xs hover:opacity-95 transition-all cursor-pointer shadow-[0_0_12px_rgba(0,229,255,0.4)]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
