import React, { useState } from 'react';
import { 
  User, 
  Palette, 
  Volume2, 
  Languages, 
  Trash2, 
  Save, 
  Check, 
  Moon, 
  Sun, 
  Sparkles, 
  Shield, 
  Download, 
  Upload, 
  Zap, 
  BookOpen,
  Sliders,
  Type,
  HelpCircle,
  VolumeX,
  Play,
  Square,
  Radio,
  Activity,
  Bot,
  Brain,
  ShieldCheck,
  Lock,
  Wrench,
  Clock,
  ArrowLeft,
  Headphones,
  Mic
} from 'lucide-react';
import { UserProfile, ThemeMode, ChatScriptMode, PromptRefinerMode, UserLanguage, TTSEngineMode, WakeWordConfig } from '../types';
import { THEMES, ThemeId, getTimeOfDayInfo } from '../services/theme';
import Logo from './Logo';
import { ScriptModeToggle } from './ScriptModeToggle';
import { ttsEngine } from '../services/ttsEngine';
import { GmailSettingsSection } from './GmailSettingsSection';
import { GoogleDriveSettingsSection } from './GoogleDriveSettingsSection';
import { isMemoryEnabled, setMemoryEnabled, clearMemories } from '../services/memoryService';
import { MemoryModal } from './MemoryModal';
import WakeWordSettingsSection from './WakeWordSettingsSection';
import { WakeWordStatus } from '../services/wakeWordService';

interface SettingsScreenProps {
  profile: UserProfile;
  onSaveProfile: (profile: UserProfile) => void;
  onClearChatHistory: () => void;
  isDarkTheme: boolean;
  onToggleDarkTheme: () => void;
  onScriptModeChange?: (mode: ChatScriptMode) => void;
  onOpenGmailModal?: () => void;
  onOpenDriveModal?: () => void;
  onBackToHome?: () => void;
  wakeWordConfig?: WakeWordConfig;
  onChangeWakeWordConfig?: (newConfig: WakeWordConfig) => void;
  wakeWordStatus?: WakeWordStatus;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  profile,
  onSaveProfile,
  onClearChatHistory,
  isDarkTheme,
  onToggleDarkTheme,
  onScriptModeChange,
  onOpenGmailModal = () => {},
  onOpenDriveModal = () => {},
  onBackToHome,
  wakeWordConfig,
  onChangeWakeWordConfig,
  wakeWordStatus,
}) => {
  // State variables for all settings
  const [name, setName] = useState(profile.name || 'Ilyas');
  const [language, setLanguage] = useState<UserLanguage>(profile.language || 'ur');
  const [theme, setTheme] = useState<ThemeMode>(profile.theme || 'time-of-day');
  const [voice, setVoice] = useState(profile.voice || 'Kore');
  const [speechRate, setSpeechRate] = useState(profile.speechRate || 1.0);
  const [voicePitch, setVoicePitch] = useState(profile.voicePitch ?? ttsEngine.getVoicePitch());
  const [autoSpeak, setAutoSpeak] = useState(profile.autoSpeak ?? true);
  const [ttsEngineMode, setTtsEngineMode] = useState<TTSEngineMode>(profile.ttsEngineMode || ttsEngine.getEngineMode());
  const [chatScriptMode, setChatScriptMode] = useState<ChatScriptMode>(profile.chatScriptMode || 'roman');
  const [promptRefinerMode, setPromptRefinerMode] = useState<PromptRefinerMode>(profile.promptRefinerMode || 'concise');
  const [favoriteTopics, setFavoriteTopics] = useState(profile.favoriteTopics.join(', '));
  
  // Agent Operations State
  const [agentMode, setAgentMode] = useState<boolean>(profile.agentMode ?? true);
  const [requireApproval, setRequireApproval] = useState<boolean>(profile.requireApproval ?? true);
  const [memoryActive, setMemoryActive] = useState<boolean>(isMemoryEnabled());
  const [temporaryChat, setTemporaryChat] = useState<boolean>(profile.temporaryChat ?? false);
  const [isMemoryModalOpen, setIsMemoryModalOpen] = useState(false);

  // Tool permissions toggles (persisted)
  const [toolPermissions, setToolPermissions] = useState<{ search: boolean; notes: boolean; email: boolean; calc: boolean }>(() => {
    try {
      const saved = localStorage.getItem('urfi_tool_permissions');
      if (saved) return { search: true, notes: true, email: true, calc: true, ...JSON.parse(saved) };
    } catch (_) {}
    return { search: true, notes: true, email: true, calc: true };
  });
  const toolSearch = toolPermissions.search;
  const toolNotes = toolPermissions.notes;
  const toolEmail = toolPermissions.email;
  const toolCalc = toolPermissions.calc;
  const setToolSearch = (v: boolean) => setToolPermissions(p => ({ ...p, search: v }));
  const setToolNotes = (v: boolean) => setToolPermissions(p => ({ ...p, notes: v }));
  const setToolEmail = (v: boolean) => setToolPermissions(p => ({ ...p, email: v }));
  const setToolCalc = (v: boolean) => setToolPermissions(p => ({ ...p, calc: v }));

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const timeOfDayInfo = getTimeOfDayInfo();

  const handleScriptModeChange = (mode: ChatScriptMode) => {
    setChatScriptMode(mode);
    try {
      localStorage.setItem('urfi_chat_script_mode', mode);
    } catch (_) {}
    if (onScriptModeChange) onScriptModeChange(mode);
  };

  const handleSave = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const updated: UserProfile = {
      ...profile,
      name: name.trim() || 'Ilyas',
      language,
      theme,
      voice,
      speechRate,
      voicePitch,
      autoSpeak,
      ttsEngineMode,
      chatScriptMode,
      promptRefinerMode,
      agentMode,
      requireApproval,
      memoryEnabled: memoryActive,
      temporaryChat,
      favoriteTopics: favoriteTopics.split(',').map((s) => s.trim()).filter(Boolean),
    };

    setMemoryEnabled(memoryActive);
    try {
      localStorage.setItem('urfi_tool_permissions', JSON.stringify(toolPermissions));
    } catch (_) {}
    ttsEngine.setVoice(voice);
    ttsEngine.setSpeechRate(speechRate);
    ttsEngine.setVoicePitch(voicePitch);
    ttsEngine.setEngineMode(ttsEngineMode);

    onSaveProfile(updated);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  return (
    <div className="min-h-screen flex flex-col max-w-3xl mx-auto w-full pb-28 pt-3 px-4 sm:px-6 relative select-none">
      {/* Top Header */}
      <header className="flex items-center justify-between py-2.5 px-4 rounded-2xl bg-[#041a12]/90 backdrop-blur-xl border border-[#d4af37]/30 shadow-[0_4px_20px_rgba(0,0,0,0.5)] mb-6">
        <div className="flex items-center gap-2.5">
          {onBackToHome && (
            <button
              type="button"
              onClick={onBackToHome}
              className="p-2 rounded-xl bg-[#020c08] hover:bg-[#062c1f] border border-[#d4af37]/35 text-[#ffd700] hover:text-white transition-all cursor-pointer mr-1 active:scale-95 shadow-sm"
              title="Home par wapis jayein"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <Logo size={32} />
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-sm sm:text-base font-bold text-white tracking-wider font-sans">
                URFI ILYAS <span className="text-[#ffd700]">SETTINGS</span>
              </h1>
              <span className="px-1.5 py-0.2 rounded text-[8.5px] font-mono font-bold bg-[#d4af37]/15 text-[#ffd700] border border-[#d4af37]/35">
                PRO AGENT
              </span>
            </div>
            <p className="text-[9px] text-[#ffd700]/70 font-mono">
              Voice • Speech Speed • Mic • Languages • Agent • Privacy
            </p>
          </div>
        </div>

        <button
          onClick={() => handleSave()}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-tr from-[#d4af37] to-[#ffd700] text-slate-950 font-bold text-xs shadow-[0_0_15px_rgba(212,175,55,0.4)] hover:scale-105 active:scale-95 transition-all cursor-pointer"
        >
          {savedSuccess ? <Check className="w-3.5 h-3.5 text-emerald-950" /> : <Save className="w-3.5 h-3.5" />}
          <span>{savedSuccess ? 'Saved!' : 'Save'}</span>
        </button>
      </header>

      {/* Settings Form */}
      <form onSubmit={handleSave} className="space-y-6">
        
        {/* 1. APPEARANCE SECTION */}
        <section className="p-4 sm:p-5 rounded-2xl bg-[#0B1020]/80 backdrop-blur-xl border border-[#00BFFF]/20 shadow-lg space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <Palette className="w-4 h-4 text-[#00E5FF]" />
              <h2 className="text-xs font-mono font-bold text-white uppercase tracking-wider">
                1. APPEARANCE & THEMES
              </h2>
            </div>
            <button
              type="button"
              onClick={onToggleDarkTheme}
              className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono bg-white/[0.04] border border-white/10 hover:border-[#00E5FF]/40 text-[#9AA4B2] hover:text-white transition-all cursor-pointer"
            >
              {isDarkTheme ? <Sun className="w-3.5 h-3.5 text-[#00E5FF]" /> : <Moon className="w-3.5 h-3.5 text-amber-400" />}
              <span>{isDarkTheme ? 'Dark Mode' : 'Light Mode'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {[
              { 
                id: 'time-of-day', 
                name: 'Time-of-Day (Auto)', 
                desc: timeOfDayInfo.phase === 'evening' ? 'Evening: Sunset Gold Active' : 'Daytime: Neural Aurora Active', 
                colors: ['#00f0ff', '#a855f7', '#fbbf24', '#f59e0b'],
                badge: 'CIRCADIAN'
              },
              { id: 'sunset-gold', name: 'Sunset Gold', desc: 'Solar amber & warm dusk glow', colors: ['#fbbf24', '#f59e0b', '#b45309', '#140d07'] },
              { id: 'neural-aurora', name: 'Neural Aurora', desc: 'Neon cyan & electric violet', colors: ['#00f0ff', '#a855f7', '#c084fc', '#030611'] },
              { id: 'ilyas-cyber', name: 'ILYAS Cyber', desc: 'Deep navy & electric blue', colors: ['#00BFFF', '#00E5FF', '#7C4DFF', '#050816'] },
              { id: 'dynamic-mood', name: 'Dynamic Mood', desc: 'Emotion-adaptive neural matrix', colors: ['#10b981', '#f43f5e', '#a855f7', '#06b6d4'] },
              { id: 'cyber-violet', name: 'Cyber Violet', desc: 'Psionic amethyst pulse', colors: ['#c084fc', '#a855f7', '#7e22ce', '#050816'] },
              { id: 'dark', name: 'Deep Slate Dark', desc: 'Minimal nocturnal obsidian', colors: ['#38bdf8', '#64748b', '#0f172a', '#0b0f19'] },
              { id: 'light', name: 'Cyber Light', desc: 'Crisp high-contrast daylight', colors: ['#0284c7', '#38bdf8', '#e2e8f0', '#ffffff'] },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTheme(t.id as any)}
                className={`p-3 rounded-xl text-left border transition-all cursor-pointer ${
                  theme === t.id
                    ? 'bg-[#00BFFF]/15 border-[#00E5FF] shadow-[0_0_15px_rgba(0,229,255,0.25)]'
                    : 'bg-white/[0.03] border-white/10 hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-2">
                  <div className="flex items-center gap-1.5">
                    {t.colors.map((c, i) => (
                      <span key={i} className="w-3 h-3 rounded-full border border-white/20" style={{ backgroundColor: c }} />
                    ))}
                  </div>
                  {t.badge && (
                    <span className="text-[8px] font-mono px-1.5 py-0.2 rounded-full bg-[#00BFFF]/15 text-[#00E5FF] border border-[#00BFFF]/30">
                      {t.badge}
                    </span>
                  )}
                </div>
                <p className="text-xs font-bold text-white truncate">{t.name}</p>
                <p className="text-[10px] text-[#9AA4B2] truncate mt-0.5">{t.desc}</p>
              </button>
            ))}
          </div>

          <ScriptModeToggle
            currentMode={chatScriptMode}
            onChange={handleScriptModeChange}
            showPreview={true}
          />
        </section>

        {/* 2. ASSISTANT SECTION */}
        <section className="p-4 sm:p-5 rounded-2xl bg-[#0B1020]/80 backdrop-blur-xl border border-[#00BFFF]/20 shadow-lg space-y-4">
          <div className="flex items-center gap-2 border-b border-white/10 pb-3">
            <User className="w-4 h-4 text-[#00E5FF]" />
            <h2 className="text-xs font-mono font-bold text-white uppercase tracking-wider">
              2. ASSISTANT PERSONALITY & LANGUAGE
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-mono uppercase text-[#9AA4B2] font-bold block mb-1">
                Your Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ilyas"
                className="w-full px-3 py-2 rounded-xl bg-[#050816] border border-white/10 focus:border-[#00E5FF] text-xs text-white outline-none font-sans"
              />
            </div>

            <div>
              <label className="text-[10px] font-mono uppercase text-[#9AA4B2] font-bold block mb-1">
                Primary Spoken Language
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl bg-[#050816] border border-white/10 focus:border-[#00E5FF] text-xs text-white outline-none font-mono"
              >
                <option value="roman-ur">Roman Urdu (Urdu in English)</option>
                <option value="ur">Pakistani Urdu (خالص اردو)</option>
                <option value="roman-ps">Roman Pashto (پښتو په انګلیسي تورو کې)</option>
                <option value="ps">Clean Pashto (خالصه پښتو - پښتونولي)</option>
                <option value="en">English (UK/US)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-[10px] font-mono uppercase text-[#9AA4B2] font-bold block mb-1">
              Response Length Preference
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPromptRefinerMode('concise')}
                className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                  promptRefinerMode === 'concise'
                    ? 'bg-[#00BFFF]/20 border-[#00E5FF] text-white shadow-[0_0_10px_rgba(0,229,255,0.2)]'
                    : 'bg-white/[0.03] border-white/10 text-[#9AA4B2]'
                }`}
              >
                <p className="text-xs font-bold flex items-center gap-1">
                  <Zap className="w-3 h-3 text-[#00E5FF]" /> Concise Mode
                </p>
                <p className="text-[9px] text-[#9AA4B2]">Fast ~2-4 lines, direct answers</p>
              </button>

              <button
                type="button"
                onClick={() => setPromptRefinerMode('detailed')}
                className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                  promptRefinerMode === 'detailed'
                    ? 'bg-[#7C4DFF]/20 border-[#7C4DFF] text-white shadow-[0_0_10px_rgba(124,77,255,0.3)]'
                    : 'bg-white/[0.03] border-white/10 text-[#9AA4B2]'
                }`}
              >
                <p className="text-xs font-bold flex items-center gap-1">
                  <BookOpen className="w-3 h-3 text-[#7C4DFF]" /> Detailed Mode
                </p>
                <p className="text-[9px] text-[#9AA4B2]">Deep structured explanations</p>
              </button>
            </div>
          </div>

          <div>
            <label className="text-[10px] font-mono uppercase text-[#9AA4B2] font-bold block mb-1">
              Briefing Interests & Topics
            </label>
            <input
              type="text"
              value={favoriteTopics}
              onChange={(e) => setFavoriteTopics(e.target.value)}
              placeholder="Technology, AI Research, Cricket, Global News"
              className="w-full px-3 py-2 rounded-xl bg-[#050816] border border-white/10 focus:border-[#00E5FF] text-xs text-white outline-none font-sans"
            />
          </div>
        </section>

        {/* 3. VOICE SECTION */}
        <section className="p-4 sm:p-5 rounded-2xl bg-[#0B1020]/80 backdrop-blur-xl border border-[#00BFFF]/20 shadow-lg space-y-4">
          <div className="flex items-center gap-2 border-b border-white/10 pb-3">
            <Volume2 className="w-4 h-4 text-[#00E5FF]" />
            <h2 className="text-xs font-mono font-bold text-white uppercase tracking-wider">
              3. VOICE AGENT CONFIGURATION
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-mono uppercase text-[#9AA4B2] font-bold block mb-1">
                Natural Voice Persona
              </label>
              <select
                value={voice}
                onChange={(e) => {
                  const newVoice = e.target.value;
                  setVoice(newVoice);
                  ttsEngine.setVoice(newVoice);
                }}
                className="w-full px-3 py-2 rounded-xl bg-[#050816] border border-white/10 focus:border-[#00E5FF] text-xs text-white outline-none font-mono"
              >
                <option value="Kore">Kore (Articulate Female - Best for Urdu/English)</option>
                <option value="Aoede">Aoede (Soft & Melodic Female)</option>
                <option value="Zephyr">Zephyr (Energetic & Bright Female)</option>
                <option value="Leda">Leda (Gentle & Youthful Female)</option>
                <option value="Puck">Puck (Cheerful & Crisp Male)</option>
              </select>
            </div>

            <div>
              <label className="text-[10px] font-mono uppercase text-[#9AA4B2] font-bold block mb-1">
                Speech Rate: {speechRate.toFixed(1)}x
              </label>
              <input
                type="range"
                min="0.7"
                max="1.4"
                step="0.1"
                value={speechRate}
                onChange={(e) => {
                  const rate = parseFloat(e.target.value);
                  setSpeechRate(rate);
                  ttsEngine.setSpeechRate(rate);
                }}
                className="w-full accent-[#00E5FF] mt-2"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/5">
            <div>
              <p className="text-xs font-bold text-white flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 text-[#00E5FF]" />
                Auto-Speak Responses Aloud
              </p>
              <p className="text-[10px] text-[#9AA4B2]">
                Automatically read AI messages using natural neural speech synthesis
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAutoSpeak(!autoSpeak)}
              className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer ${autoSpeak ? 'bg-[#00E5FF]' : 'bg-white/10'}`}
            >
              <span className={`w-4 h-4 rounded-full bg-slate-950 absolute top-1 transition-transform ${autoSpeak ? 'left-6' : 'left-1'}`} />
            </button>
          </div>

          <div className="pt-2 border-t border-white/5">
            <label className="text-[10px] font-mono uppercase text-[#9AA4B2] font-bold block mb-1.5">
              Voice Synthesis Engine
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'auto', label: 'Auto (Recommended)' },
                { id: 'gemini', label: 'Gemini AI TTS' },
                { id: 'browser', label: 'Device Speech' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    const mode = m.id as TTSEngineMode;
                    setTtsEngineMode(mode);
                    ttsEngine.setEngineMode(mode);
                  }}
                  className={`py-2 px-2.5 rounded-xl text-[11px] font-mono border transition-all cursor-pointer ${
                    ttsEngineMode === m.id
                      ? 'bg-[#00BFFF]/20 border-[#00E5FF] text-white'
                      : 'bg-white/[0.03] border-white/10 text-[#9AA4B2] hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {wakeWordConfig && onChangeWakeWordConfig && (
            <WakeWordSettingsSection
              config={wakeWordConfig}
              onChangeConfig={onChangeWakeWordConfig}
              isListeningNow={wakeWordStatus === 'listening'}
              language={language === 'ur' ? 'ur' : 'roman-ur'}
            />
          )}
        </section>

        {/* 4. AGENT OPERATIONS & PERMISSIONS */}
        <section className="p-4 sm:p-5 rounded-2xl bg-[#0B1020]/80 backdrop-blur-xl border border-[#00BFFF]/20 shadow-lg space-y-4">
          <div className="flex items-center gap-2 border-b border-white/10 pb-3">
            <Bot className="w-4 h-4 text-[#00E5FF]" />
            <h2 className="text-xs font-mono font-bold text-white uppercase tracking-wider">
              4. AGENT OPERATIONS & TOOL PERMISSIONS
            </h2>
          </div>

          <div className="space-y-3">
            {/* Agent Mode Toggle */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/5">
              <div>
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Bot className="w-3.5 h-3.5 text-[#00E5FF]" />
                  Autonomous Agent Mode
                </p>
                <p className="text-[10px] text-[#9AA4B2]">
                  Allows URFI to break complex goals into tasks, generate schedules, and execute step-by-step
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAgentMode(!agentMode)}
                className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer ${agentMode ? 'bg-[#00E5FF]' : 'bg-white/10'}`}
              >
                <span className={`w-4 h-4 rounded-full bg-slate-950 absolute top-1 transition-transform ${agentMode ? 'left-6' : 'left-1'}`} />
              </button>
            </div>

            {/* Confirmation before sensitive actions */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/5">
              <div>
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  Confirmation Before Sensitive Actions
                </p>
                <p className="text-[10px] text-[#9AA4B2]">
                  Requires user confirmation before sending emails, deleting data, or dispatching external actions
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRequireApproval(!requireApproval)}
                className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer ${requireApproval ? 'bg-emerald-400' : 'bg-white/10'}`}
              >
                <span className={`w-4 h-4 rounded-full bg-slate-950 absolute top-1 transition-transform ${requireApproval ? 'left-6' : 'left-1'}`} />
              </button>
            </div>

            {/* Tool Permissions Grid */}
            <div className="pt-2">
              <label className="text-[10px] font-mono uppercase text-[#9AA4B2] font-bold block mb-2">
                Connected Agent Tools:
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { name: 'Web Search', state: toolSearch, setter: setToolSearch },
                  { name: 'Notes Vault', state: toolNotes, setter: setToolNotes },
                  { name: 'Gmail Action', state: toolEmail, setter: setToolEmail },
                  { name: 'Calculator', state: toolCalc, setter: setToolCalc },
                ].map((t, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => t.setter(!t.state)}
                    className={`p-2 rounded-xl text-left border transition-all text-xs font-mono flex items-center justify-between cursor-pointer ${
                      t.state
                        ? 'bg-[#00BFFF]/10 border-[#00BFFF]/30 text-white'
                        : 'bg-white/[0.02] border-white/5 text-slate-500'
                    }`}
                  >
                    <span>{t.name}</span>
                    <span className={`w-2 h-2 rounded-full ${t.state ? 'bg-[#00E5FF]' : 'bg-slate-600'}`} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 5. PRIVACY & MEMORY */}
        <section className="p-4 sm:p-5 rounded-2xl bg-[#0B1020]/80 backdrop-blur-xl border border-[#00BFFF]/20 shadow-lg space-y-4">
          <div className="flex items-center gap-2 border-b border-white/10 pb-3">
            <Brain className="w-4 h-4 text-[#00E5FF]" />
            <h2 className="text-xs font-mono font-bold text-white uppercase tracking-wider">
              5. PRIVACY, MEMORY & STORAGE
            </h2>
          </div>

          <div className="space-y-3">
            {/* Memory System Toggle & Manager */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/5">
              <div>
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Brain className="w-3.5 h-3.5 text-[#00E5FF]" />
                  User Preference Memory
                </p>
                <p className="text-[10px] text-[#9AA4B2]">
                  Allows URFI to remember non-sensitive habits, tone preferences, and context across sessions
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsMemoryModalOpen(true)}
                  className="px-2.5 py-1 rounded-lg bg-[#00BFFF]/15 hover:bg-[#00BFFF]/25 text-[#00E5FF] text-[10px] font-mono font-bold border border-[#00BFFF]/30 transition-all cursor-pointer"
                >
                  View Memory
                </button>
                <button
                  type="button"
                  onClick={() => setMemoryActive(!memoryActive)}
                  className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer ${memoryActive ? 'bg-[#00E5FF]' : 'bg-white/10'}`}
                >
                  <span className={`w-4 h-4 rounded-full bg-slate-950 absolute top-1 transition-transform ${memoryActive ? 'left-6' : 'left-1'}`} />
                </button>
              </div>
            </div>

            {/* Temporary / Incognito Chat mode */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/5">
              <div>
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-purple-400" />
                  Temporary Chat (Incognito)
                </p>
                <p className="text-[10px] text-[#9AA4B2]">
                  Do not persist chat messages or memories to local storage
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTemporaryChat(!temporaryChat)}
                className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer ${temporaryChat ? 'bg-purple-500' : 'bg-white/10'}`}
              >
                <span className={`w-4 h-4 rounded-full bg-slate-950 absolute top-1 transition-transform ${temporaryChat ? 'left-6' : 'left-1'}`} />
              </button>
            </div>

            {/* Clear All Data */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-rose-500/5 border border-rose-500/20">
              <div>
                <p className="text-xs font-bold text-rose-300">Clear All Conversation History</p>
                <p className="text-[10px] text-[#9AA4B2]">Permanently erase local conversation logs</p>
              </div>
              <button
                type="button"
                onClick={() => setShowClearConfirm(true)}
                className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 text-xs font-mono font-bold transition-all cursor-pointer active:scale-95"
              >
                Clear History
              </button>
            </div>
          </div>
        </section>

        {/* Google Workspace Integrations */}
        <GmailSettingsSection
          onOpenGmailModal={onOpenGmailModal}
          currentTheme={theme}
        />

        <GoogleDriveSettingsSection
          onOpenDriveModal={onOpenDriveModal}
          currentTheme={theme}
        />
      </form>

      {/* Confirmation Dialog */}
      {showClearConfirm && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <div className="p-5 rounded-2xl bg-[#0B1020] border border-rose-500/40 max-w-sm w-full space-y-3">
            <h3 className="text-sm font-bold text-white">Clear Conversation History?</h3>
            <p className="text-xs text-slate-300">
              This will remove all stored conversation threads from local storage.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowClearConfirm(false)}
                className="px-3 py-1.5 text-xs text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  onClearChatHistory();
                  setShowClearConfirm(false);
                }}
                className="px-3 py-1.5 rounded-xl bg-rose-500 text-white font-bold text-xs"
              >
                Confirm Erase
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Memory Modal */}
      <MemoryModal
        isOpen={isMemoryModalOpen}
        onClose={() => setIsMemoryModalOpen(false)}
      />
    </div>
  );
};

export default SettingsScreen;
