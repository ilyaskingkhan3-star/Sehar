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
  Activity
} from 'lucide-react';
import { UserProfile, ThemeMode, ChatScriptMode, PromptRefinerMode, UserLanguage, TTSEngineMode } from '../types';
import { THEMES, ThemeId } from '../services/theme';
import Logo from './Logo';
import { ScriptModeToggle } from './ScriptModeToggle';
import { ttsEngine } from '../services/ttsEngine';

interface SettingsScreenProps {
  profile: UserProfile;
  onSaveProfile: (profile: UserProfile) => void;
  onClearChatHistory: () => void;
  isDarkTheme: boolean;
  onToggleDarkTheme: () => void;
  onScriptModeChange?: (mode: ChatScriptMode) => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  profile,
  onSaveProfile,
  onClearChatHistory,
  isDarkTheme,
  onToggleDarkTheme,
  onScriptModeChange,
}) => {
  const [name, setName] = useState(profile.name || 'Ilyas');
  const [language, setLanguage] = useState<UserLanguage>(profile.language || 'ur');
  const [theme, setTheme] = useState<ThemeMode>(profile.theme || 'ilyas-cyber');
  const [voice, setVoice] = useState(profile.voice || 'Kore');
  const [speechRate, setSpeechRate] = useState(profile.speechRate || 1.0);
  const [voicePitch, setVoicePitch] = useState(profile.voicePitch ?? ttsEngine.getVoicePitch());
  const [autoSpeak, setAutoSpeak] = useState(profile.autoSpeak ?? true);
  const [ttsEngineMode, setTtsEngineMode] = useState<TTSEngineMode>(profile.ttsEngineMode || ttsEngine.getEngineMode());
  const [chatScriptMode, setChatScriptMode] = useState<ChatScriptMode>(profile.chatScriptMode || 'roman');
  const [promptRefinerMode, setPromptRefinerMode] = useState<PromptRefinerMode>(profile.promptRefinerMode || 'concise');
  const [favoriteTopics, setFavoriteTopics] = useState(profile.favoriteTopics.join(', '));
  
  const [isAuditioning, setIsAuditioning] = useState(false);
  const [ttsAudioLevel, setTtsAudioLevel] = useState(0);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  React.useEffect(() => {
    const unsub = ttsEngine.subscribe((st) => {
      setIsAuditioning(st.isSpeaking);
      setTtsAudioLevel(st.audioLevel);
    });
    return unsub;
  }, []);

  // Sync with profile changes
  React.useEffect(() => {
    if (profile.chatScriptMode && profile.chatScriptMode !== chatScriptMode) {
      setChatScriptMode(profile.chatScriptMode);
    }
  }, [profile.chatScriptMode]);

  const handleScriptModeChange = (mode: ChatScriptMode) => {
    setChatScriptMode(mode);
    try {
      localStorage.setItem('urfi_chat_script_mode', mode);
    } catch (_) {}
    if (onScriptModeChange) {
      onScriptModeChange(mode);
    }
    // Update parent profile immediately so real-time updates propagate across all screens
    onSaveProfile({
      ...profile,
      name: name.trim() || 'Ilyas',
      language,
      theme,
      voice,
      speechRate,
      voicePitch,
      autoSpeak,
      ttsEngineMode,
      chatScriptMode: mode,
      promptRefinerMode,
      favoriteTopics: favoriteTopics.split(',').map((s) => s.trim()).filter(Boolean),
    });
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
      favoriteTopics: favoriteTopics.split(',').map((s) => s.trim()).filter(Boolean),
    };

    ttsEngine.setVoice(voice);
    ttsEngine.setSpeechRate(speechRate);
    ttsEngine.setVoicePitch(voicePitch);
    ttsEngine.setEngineMode(ttsEngineMode);

    onSaveProfile(updated);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  return (
    <div className="min-h-screen flex flex-col max-w-3xl mx-auto w-full pb-28 pt-4 px-4 sm:px-6 relative">
      {/* Top Header */}
      <header className="flex items-center justify-between py-2 px-4 rounded-2xl bg-[#0B1020]/70 backdrop-blur-xl border border-[#00BFFF]/20 shadow-lg mb-6">
        <div className="flex items-center gap-2.5">
          <Logo size={32} />
          <div>
            <h1 className="text-sm sm:text-base font-bold text-white tracking-wider font-sans">
              SYSTEM <span className="text-[#00E5FF]">SETTINGS</span>
            </h1>
            <p className="text-[9px] text-[#9AA4B2] font-mono">
              Preferences • Identity • Cyber Theme
            </p>
          </div>
        </div>

        {/* Save button */}
        <button
          onClick={() => handleSave()}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-tr from-[#00BFFF] to-[#00E5FF] text-slate-950 font-bold text-xs shadow-[0_0_15px_rgba(0,191,255,0.4)] hover:scale-105 active:scale-95 transition-all"
        >
          {savedSuccess ? <Check className="w-3.5 h-3.5 text-emerald-950" /> : <Save className="w-3.5 h-3.5" />}
          <span>{savedSuccess ? 'Saved!' : 'Save'}</span>
        </button>
      </header>

      {/* Settings Form */}
      <form onSubmit={handleSave} className="space-y-6">
        {/* User Identity Section */}
        <section className="p-4 sm:p-5 rounded-2xl bg-[#0B1020]/80 backdrop-blur-xl border border-[#00BFFF]/20 shadow-lg space-y-4">
          <div className="flex items-center gap-2 border-b border-white/10 pb-3">
            <User className="w-4 h-4 text-[#00E5FF]" />
            <h2 className="text-xs font-mono font-bold text-white uppercase tracking-wider">
              USER IDENTITY & PROFILE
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
                Default Spoken Language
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
                <option value="en">English</option>
              </select>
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

        {/* Theme & Cyber Visuals */}
        <section className="p-4 sm:p-5 rounded-2xl bg-[#0B1020]/80 backdrop-blur-xl border border-[#00BFFF]/20 shadow-lg space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <Palette className="w-4 h-4 text-[#00E5FF]" />
              <h2 className="text-xs font-mono font-bold text-white uppercase tracking-wider">
                CYBER-TECH THEMES
              </h2>
            </div>
            {/* Quick Dark/Light toggle */}
            <button
              type="button"
              onClick={onToggleDarkTheme}
              className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono bg-white/[0.04] border border-white/10 hover:border-[#00E5FF]/40 text-[#9AA4B2] hover:text-white transition-all"
            >
              {isDarkTheme ? <Sun className="w-3.5 h-3.5 text-[#00E5FF]" /> : <Moon className="w-3.5 h-3.5 text-[#7C4DFF]" />}
              <span>{isDarkTheme ? 'Dark Mode' : 'Light Mode'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {[
              { id: 'ilyas-cyber', name: 'ILYAS AI Cyber', desc: '#050816 Deep Navy & Cyan Neon', colors: ['#00BFFF', '#00E5FF', '#7C4DFF', '#050816'] },
              { id: 'dynamic-mood', name: 'Dynamic Mood', desc: 'Emotion-adaptive neural matrix', colors: ['#10b981', '#f43f5e', '#a855f7', '#06b6d4'] },
              { id: 'dark', name: 'Deep Slate Dark', desc: 'Minimal night obsidian', colors: ['#38bdf8', '#64748b', '#0f172a', '#0b0f19'] },
              { id: 'light', name: 'Cyber Light', desc: 'Crisp high-contrast daylight', colors: ['#0284c7', '#38bdf8', '#e2e8f0', '#ffffff'] },
              { id: 'cyber-violet', name: 'Cyber Violet', desc: 'Deep purple & magenta aura', colors: ['#c084fc', '#a855f7', '#7e22ce', '#050816'] },
              { id: 'sunset-gold', name: 'Sunset Solar', desc: 'Warm amber & solar energy', colors: ['#fbbf24', '#f59e0b', '#b45309', '#140d07'] },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTheme(t.id as any)}
                className={`p-3 rounded-xl text-left border transition-all ${
                  theme === t.id
                    ? 'bg-[#00BFFF]/15 border-[#00E5FF] shadow-[0_0_15px_rgba(0,229,255,0.25)]'
                    : 'bg-white/[0.03] border-white/10 hover:border-white/20'
                }`}
              >
                <div className="flex items-center gap-1.5 mb-2">
                  {t.colors.map((c, i) => (
                    <span key={i} className="w-3 h-3 rounded-full border border-white/20" style={{ backgroundColor: c }} />
                  ))}
                </div>
                <p className="text-xs font-bold text-white truncate">{t.name}</p>
                <p className="text-[10px] text-[#9AA4B2] truncate mt-0.5">{t.desc}</p>
              </button>
            ))}
          </div>
        </section>

        {/* Dedicated Global Script Mode Toggle Switch */}
        <section>
          <ScriptModeToggle
            currentMode={chatScriptMode}
            onChange={handleScriptModeChange}
            showPreview={true}
          />
        </section>

        {/* Prompt Refiner & Response Length */}
        <section className="p-4 sm:p-5 rounded-2xl bg-[#0B1020]/80 backdrop-blur-xl border border-[#00BFFF]/20 shadow-lg space-y-4">
          <div className="flex items-center gap-2 border-b border-white/10 pb-3">
            <Sliders className="w-4 h-4 text-[#00E5FF]" />
            <h2 className="text-xs font-mono font-bold text-white uppercase tracking-wider">
              PROMPT RESPONSE LENGTH & STYLE
            </h2>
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
                  <Zap className="w-3 h-3 text-[#00E5FF]" /> Concise
                </p>
                <p className="text-[9px] text-[#9AA4B2]">Fast ~2-4 lines</p>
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
                  <BookOpen className="w-3 h-3 text-[#7C4DFF]" /> Detailed
                </p>
                <p className="text-[9px] text-[#9AA4B2]">Comprehensive</p>
              </button>
            </div>
          </div>
        </section>

        {/* Text-To-Speech (TTS) Engine & Voice Tuning */}
        <section className="p-4 sm:p-5 rounded-2xl bg-[#0B1020]/80 backdrop-blur-xl border border-[#00BFFF]/20 shadow-lg space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-[#00E5FF]" />
              <h2 className="text-xs font-mono font-bold text-white uppercase tracking-wider">
                TEXT-TO-SPEECH (TTS) ENGINE
              </h2>
            </div>
            {isAuditioning && (
              <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#00BFFF]/20 border border-[#00E5FF]/40 text-[10px] font-mono text-[#00E5FF] animate-pulse">
                <Activity className="w-3 h-3 animate-spin" />
                Playing through speakers
              </span>
            )}
          </div>

          {/* Engine Mode Selection */}
          <div>
            <label className="text-[10px] font-mono uppercase text-[#9AA4B2] font-bold block mb-1.5">
              Speech Synthesis Engine
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                { id: 'auto', title: 'Auto (Recommended)', desc: 'AI Natural with Offline Fallback' },
                { id: 'gemini', title: 'Gemini 3.8 TTS', desc: 'High-Fidelity AI Neural Voice' },
                { id: 'browser', title: 'Device Speech', desc: 'Local Web Speech API' },
              ].map((engine) => (
                <button
                  key={engine.id}
                  type="button"
                  onClick={() => {
                    const mode = engine.id as TTSEngineMode;
                    setTtsEngineMode(mode);
                    ttsEngine.setEngineMode(mode);
                  }}
                  className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                    ttsEngineMode === engine.id
                      ? 'bg-[#00BFFF]/20 border-[#00E5FF] text-white shadow-[0_0_12px_rgba(0,229,255,0.25)]'
                      : 'bg-white/[0.03] border-white/10 text-[#9AA4B2] hover:border-white/20'
                  }`}
                >
                  <p className="text-xs font-bold text-white flex items-center gap-1">
                    <Radio className={`w-3 h-3 ${ttsEngineMode === engine.id ? 'text-[#00E5FF]' : 'text-slate-500'}`} />
                    {engine.title}
                  </p>
                  <p className="text-[9px] text-[#9AA4B2] mt-0.5">{engine.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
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
                <option value="Kore">Kore (Firm & Articulate Female - Best for Urdu/English)</option>
                <option value="Aoede">Aoede (Soft, Breezy & Melodic Female)</option>
                <option value="Zephyr">Zephyr (Bright, Vibrant & Energetic Female)</option>
                <option value="Leda">Leda (Gentle, Soft-Spoken & Youthful)</option>
                <option value="Puck">Puck (Crisp & Cheerful Male)</option>
                <option value="Charon">Charon (Analytical & Calm Deep Male)</option>
              </select>
            </div>

            {/* Test TTS Button with live speaker feedback */}
            <div>
              <label className="text-[10px] font-mono uppercase text-[#9AA4B2] font-bold block mb-1">
                Audition & Speaker Check
              </label>
              <button
                type="button"
                onClick={async () => {
                  if (isAuditioning) {
                    ttsEngine.stop();
                  } else {
                    await ttsEngine.playAudition(voice, language);
                  }
                }}
                className={`w-full py-2 px-3 rounded-xl border flex items-center justify-center gap-2 font-mono text-xs font-bold transition-all cursor-pointer ${
                  isAuditioning
                    ? 'bg-rose-500/20 border-rose-500/50 text-rose-300 shadow-[0_0_12px_rgba(244,63,94,0.3)]'
                    : 'bg-[#00BFFF]/15 hover:bg-[#00BFFF]/25 border-[#00BFFF]/40 text-[#00E5FF] shadow-[0_0_10px_rgba(0,191,255,0.2)]'
                }`}
              >
                {isAuditioning ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>Stop Playback</span>
                    {/* Animated waveform bars */}
                    <span className="flex items-center gap-0.5 ml-1">
                      <span className="w-1 h-3 bg-rose-400 animate-pulse" />
                      <span className="w-1 h-4 bg-rose-400 animate-bounce" />
                      <span className="w-1 h-2 bg-rose-400 animate-pulse" />
                    </span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Awaaz Sunein (Test Sample)</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Speech Rate & Pitch sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[10px] font-mono uppercase text-[#9AA4B2] font-bold">
                  Speech Rate: {speechRate.toFixed(1)}x
                </label>
              </div>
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
                className="w-full accent-[#00E5FF]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[10px] font-mono uppercase text-[#9AA4B2] font-bold">
                  Voice Pitch: {voicePitch.toFixed(2)}x
                </label>
              </div>
              <input
                type="range"
                min="0.7"
                max="1.3"
                step="0.05"
                value={voicePitch}
                onChange={(e) => {
                  const p = parseFloat(e.target.value);
                  setVoicePitch(p);
                  ttsEngine.setVoicePitch(p);
                }}
                className="w-full accent-[#00E5FF]"
              />
            </div>
          </div>

          {/* Auto Speak Responses Toggle */}
          <div className="flex items-center justify-between pt-2 border-t border-white/5">
            <div>
              <p className="text-xs font-bold text-white flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 text-[#00E5FF]" />
                Auto-Speak Responses
              </p>
              <p className="text-[10px] text-[#9AA4B2]">
                Automatically convert text-based responses into natural speech and play through speakers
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
        </section>

        {/* Data & History Management */}
        <section className="p-4 sm:p-5 rounded-2xl bg-[#0B1020]/80 backdrop-blur-xl border border-rose-500/20 shadow-lg space-y-4">
          <div className="flex items-center gap-2 border-b border-white/10 pb-3">
            <Trash2 className="w-4 h-4 text-rose-400" />
            <h2 className="text-xs font-mono font-bold text-white uppercase tracking-wider">
              DATA & HISTORY MANAGEMENT
            </h2>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-white">Clear All Chat History</p>
              <p className="text-[10px] text-[#9AA4B2]">Permanently erase local conversation logs</p>
            </div>
            <button
              type="button"
              onClick={() => setShowClearConfirm(true)}
              className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 text-xs font-mono font-bold transition-all active:scale-95"
            >
              Clear Chat History
            </button>
          </div>
        </section>
      </form>

      {/* Confirmation Dialog */}
      {showClearConfirm && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0B1020] border border-rose-500/40 rounded-2xl p-6 max-w-sm w-full shadow-2xl space-y-4 text-center animate-in zoom-in-95">
            <div className="w-12 h-12 rounded-full bg-rose-500/20 text-rose-400 mx-auto flex items-center justify-center border border-rose-500/30">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Confirm Reset?</h3>
              <p className="text-xs text-[#9AA4B2] mt-1">
                Kya aap waqai tamam chat history delete karna chahte hain?
              </p>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={() => setShowClearConfirm(false)}
                className="flex-1 py-2.5 rounded-xl bg-white/[0.05] text-white text-xs font-mono"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  onClearChatHistory();
                  setShowClearConfirm(false);
                }}
                className="flex-1 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-mono font-bold"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
