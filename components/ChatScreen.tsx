import React, { useState, useRef, useEffect } from 'react';
import { 
  Send, 
  Mic, 
  Search, 
  Volume2, 
  VolumeX, 
  Copy, 
  Check, 
  Trash2, 
  Share2, 
  Camera, 
  Sparkles, 
  MapPin, 
  Paperclip,
  Image as ImageIcon,
  ChevronDown,
  ExternalLink,
  BookOpen,
  Zap,
  RotateCcw,
  ArrowRightLeft,
  Play,
  Pause,
  Square,
  Activity
} from 'lucide-react';
import { Message, UserProfile, GroundingSource, ChatScriptMode, PromptRefinerMode, ConnectionStatus } from '../types';
import { askGemini } from '../services/geminiService';
import { speakText, stopSpeaking, isSpeaking, subscribeToSpeakingStatus } from '../services/speechService';
import { formatMessageForScriptMode, isUrduScript } from '../services/scriptConverter';
import { ttsEngine } from '../services/ttsEngine';
import Logo from './Logo';

export interface ChatScreenProps {
  profile: UserProfile;
  messages: Message[];
  onMessagesChange: (messages: Message[]) => void;
  onClearChat: () => void;
  chatScriptMode: ChatScriptMode;
  onScriptModeChange: (mode: ChatScriptMode) => void;
  promptRefinerMode: PromptRefinerMode;
  onRefinerModeChange: (mode: PromptRefinerMode) => void;
  status: ConnectionStatus;
  audioLevel?: number;
  onToggleVoice: () => void;
  onOpenImageGen: () => void;
  onOpenCamera: () => void;
  onShareResponse?: (text: string) => void;
  onToggleAutoSpeak?: () => void;
  initialInput?: string;
  onClearInitialInput?: () => void;
  pendingAttachment?: { url: string; base64: string; mimeType: string } | null;
  onClearPendingAttachment?: () => void;
}

export const ChatScreen: React.FC<ChatScreenProps> = ({
  profile,
  messages,
  onMessagesChange,
  onClearChat,
  chatScriptMode,
  onScriptModeChange,
  promptRefinerMode,
  onRefinerModeChange,
  status,
  audioLevel = 0,
  onToggleVoice,
  onOpenImageGen,
  onOpenCamera,
  onShareResponse,
  onToggleAutoSpeak,
  initialInput,
  onClearInitialInput,
  pendingAttachment,
  onClearPendingAttachment,
}) => {
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [useSearch, setUseSearch] = useState(false);
  const [useLocation, setUseLocation] = useState(false);
  const [attachedImage, setAttachedImage] = useState<{ url: string; base64: string; mimeType: string } | null>(null);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [isAnySpeaking, setIsAnySpeaking] = useState(false);
  const [ttsState, setTtsState] = useState(ttsEngine.getState());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [messageScriptOverrides, setMessageScriptOverrides] = useState<Record<string, 'roman' | 'nastaliq'>>({});

  useEffect(() => {
    if (initialInput && initialInput.trim()) {
      setInput(initialInput);
      onClearInitialInput?.();
    }
  }, [initialInput, onClearInitialInput]);

  useEffect(() => {
    if (pendingAttachment) {
      setAttachedImage(pendingAttachment);
      onClearPendingAttachment?.();
    }
  }, [pendingAttachment, onClearPendingAttachment]);

  useEffect(() => {
    const unsub = ttsEngine.subscribe((st) => {
      setTtsState(st);
      setIsAnySpeaking(st.isSpeaking);
      if (st.activeMessageId) {
        setSpeakingMsgId(st.activeMessageId);
      } else if (!st.isSpeaking) {
        setSpeakingMsgId(null);
      }
    });
    return () => {
      unsub();
      ttsEngine.stop();
    };
  }, []);

  const toggleMessageScript = (msgId: string, currentMode: 'roman' | 'nastaliq') => {
    setMessageScriptOverrides((prev) => ({
      ...prev,
      [msgId]: currentMode === 'nastaliq' ? 'roman' : 'nastaliq',
    }));
  };

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isConnected = status === ConnectionStatus.CONNECTED;

  // Auto-scroll to bottom of messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const fullUrl = reader.result as string;
      const base64 = fullUrl.split(',')[1];
      setAttachedImage({
        url: fullUrl,
        base64,
        mimeType: file.type || 'image/jpeg',
      });
    };
    reader.readAsDataURL(file);
  };

  const handleSend = async () => {
    if ((!input.trim() && !attachedImage) || isLoading) return;

    const userText = input.trim();
    const currentMedia = attachedImage;
    setInput('');
    setAttachedImage(null);

    const userMsg: Message = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}-u`,
      role: 'user',
      text: userText,
      timestamp: Date.now(),
      media: currentMedia ? { url: currentMedia.url, type: 'image' } : undefined,
    };

    const updated = [...messages, userMsg];
    onMessagesChange(updated);
    setIsLoading(true);

    try {
      let promptQuery = userText;
      if (useLocation) {
        promptQuery += `\n[Context: User location context: Pakistan, coordinates: 33.6844° N, 73.0479° E Islamabad]`;
      }

      const res = await askGemini({
        prompt: promptQuery,
        conversationHistory: updated,
        profile: {
          ...profile,
          chatScriptMode,
          promptRefinerMode,
        },
        useSearch,
        mediaBase64: currentMedia?.base64,
        mediaMimeType: currentMedia?.mimeType,
      });

      const assistantMsg: Message = {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}-a`,
        role: 'assistant',
        text: res.text,
        timestamp: Date.now(),
        sources: res.sources,
        script: chatScriptMode,
        refinerMode: promptRefinerMode,
      };

      onMessagesChange([...updated, assistantMsg]);

      // Auto speak response aloud using Text-To-Speech (TTS) Engine through device speakers
      if (profile.autoSpeak !== false) {
        setSpeakingMsgId(assistantMsg.id);
        const langToSpeak = isUrduScript(res.text) || chatScriptMode === 'nastaliq' ? 'ur' : profile.language;
        ttsEngine.speak(res.text, {
          messageId: assistantMsg.id,
          language: langToSpeak,
          voice: profile.voice,
          rate: profile.speechRate || 1.0,
          pitch: profile.voicePitch || 1.05,
          engineMode: profile.ttsEngineMode || 'auto',
          onEnd: () => {
            setSpeakingMsgId((current) => (current === assistantMsg.id ? null : current));
          }
        }).catch(console.warn);
      }
    } catch (err: any) {
      console.error('Chat error:', err);
      const rawErr = String(err?.message || '');
      const isKeyIssue = rawErr.includes('GEMINI_API_KEY') || rawErr.includes('API_KEY_INVALID') || rawErr.includes('PERMISSION_DENIED') || rawErr.includes('Settings > Secrets');
      const isQuotaIssue = rawErr.includes('RESOURCE_EXHAUSTED') || rawErr.includes('429');
      const romanText = isKeyIssue
        ? 'Server par GEMINI_API_KEY configure nahi hai ya invalid hai. Barah-e-karam Settings > Secrets check karein.'
        : isQuotaIssue
          ? 'API quota limit abhi poori ho gayi hai. Thori der baad dobara koshish karein ya Settings > Secrets mein apna plan check karein.'
          : 'Maazrat, rabta qaaim karne mein dushwari hui hai. Barah-e-karam dobara koshish karein.';
      const nastaliqText = isKeyIssue
        ? 'سرور پر GEMINI_API_KEY سیٹ نہیں ہے یا غلط ہے۔ براہ کرم Settings > Secrets چیک کریں۔'
        : isQuotaIssue
          ? 'API کوٹہ حد پوری ہو گئی ہے۔ تھوڑی دیر بعد دوبارہ کوشش کریں یا Settings > Secrets چیک کریں۔'
          : 'معذرت، رابطہ قائم کرنے میں دشواری پیش آئی ہے۔ براہ کرم دوبارہ کوشش کریں۔';

      const errorMsg: Message = {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}-err`,
        role: 'assistant',
        text: chatScriptMode === 'nastaliq' ? nastaliqText : romanText,
        timestamp: Date.now(),
      };
      onMessagesChange([...updated, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSpeak = (text: string, id: string) => {
    if (speakingMsgId === id && ttsState.isSpeaking) {
      ttsEngine.stop();
      setSpeakingMsgId(null);
    } else {
      setSpeakingMsgId(id);
      const langToSpeak = isUrduScript(text) || chatScriptMode === 'nastaliq' ? 'ur' : profile.language;
      ttsEngine.speak(text, {
        messageId: id,
        language: langToSpeak,
        voice: profile.voice,
        rate: profile.speechRate || 1.0,
        pitch: profile.voicePitch || 1.05,
        engineMode: profile.ttsEngineMode || 'auto',
        onEnd: () => {
          setSpeakingMsgId((current) => (current === id ? null : current));
        }
      }).catch(console.warn);
    }
  };

  const handleShare = (text: string) => {
    if (navigator.share) {
      navigator.share({
        title: 'URFI ILYAS Response',
        text: text,
      }).catch(() => {});
    } else if (onShareResponse) {
      onShareResponse(text);
    } else {
      navigator.clipboard?.writeText(text).catch(() => {});
      setShareToast('Response copied to clipboard!');
      setTimeout(() => setShareToast(null), 2400);
    }
  };

  return (
    <div className="flex flex-col h-screen max-w-4xl mx-auto w-full pb-20 pt-2 px-3 sm:px-6 relative">
      {/* Top Chat Header */}
      <header className="flex items-center justify-between py-2 px-3 sm:px-4 rounded-2xl bg-[#0B1020]/80 backdrop-blur-xl border border-[#00BFFF]/20 shadow-[0_4px_20px_rgba(5,8,22,0.6)] mb-2 shrink-0">
        <div className="flex items-center gap-2.5">
          <Logo size={32} />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm sm:text-base font-bold text-white tracking-wider font-sans">
                URFI <span className="text-[#00E5FF]">ILYAS</span>
              </h1>
              <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-[#00BFFF]/15 text-[#00E5FF] border border-[#00BFFF]/30">
                CHAT
              </span>
            </div>
            <p className="text-[9px] text-[#9AA4B2] font-mono tracking-wide">
              {profile.language === 'ur' ? 'پاکستانی اردو اور انگریزی' : 'Pakistani Urdu & English'}
            </p>
          </div>
        </div>

        {/* Controls Toolbar */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Script Switcher (Roman Urdu / Nastaliq) */}
          <button
            onClick={() => onScriptModeChange(chatScriptMode === 'roman' ? 'nastaliq' : 'roman')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-mono transition-all active:scale-95 border ${
              chatScriptMode === 'nastaliq'
                ? 'bg-[#7C4DFF]/20 text-purple-200 border-[#7C4DFF]/40 shadow-[0_0_10px_rgba(124,77,255,0.3)]'
                : 'bg-[#00BFFF]/10 text-[#00E5FF] border-[#00BFFF]/30'
            }`}
            title={chatScriptMode === 'nastaliq' ? 'Active: Nastaliq Urdu Script. Click to switch to Roman Urdu.' : 'Active: Roman Urdu. Click to switch to Nastaliq Urdu.'}
          >
            <span className={chatScriptMode === 'nastaliq' ? 'font-nastaliq font-bold' : 'font-bold'}>
              {chatScriptMode === 'nastaliq' ? 'نستعلیق' : 'Roman'}
            </span>
          </button>

          {/* Refiner Mode (Concise / Detailed) */}
          <button
            onClick={() => onRefinerModeChange(promptRefinerMode === 'concise' ? 'detailed' : 'concise')}
            className={`hidden sm:flex items-center gap-1 px-2 py-1 rounded-xl text-[11px] font-mono transition-all active:scale-95 border ${
              promptRefinerMode === 'detailed'
                ? 'bg-[#7C4DFF]/20 text-purple-200 border-[#7C4DFF]/40'
                : 'bg-white/[0.04] text-[#9AA4B2] border-white/10 hover:text-white'
            }`}
            title="Toggle Concise / Detailed responses"
          >
            {promptRefinerMode === 'concise' ? <Zap className="w-3 h-3 text-[#00E5FF]" /> : <BookOpen className="w-3 h-3 text-[#7C4DFF]" />}
            <span>{promptRefinerMode === 'concise' ? 'Concise' : 'Detailed'}</span>
          </button>

          {/* Text-to-Speech Output Quick Toggle */}
          {onToggleAutoSpeak && (
            <button
              onClick={onToggleAutoSpeak}
              className={`flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-xl text-[11px] font-mono transition-all active:scale-95 border ${
                profile.autoSpeak !== false
                  ? 'bg-[#00BFFF]/20 text-[#00E5FF] border-[#00BFFF]/40 shadow-[0_0_10px_rgba(0,191,255,0.25)]'
                  : 'bg-white/[0.04] text-[#9AA4B2] border-white/10 hover:text-white'
              }`}
              title={profile.autoSpeak !== false ? 'Text-to-Speech Active: URFI speaks responses aloud. Click to mute.' : 'Text-to-Speech Muted. Click to enable spoken responses.'}
            >
              {profile.autoSpeak !== false ? (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-[#00E5FF] animate-pulse" />
                  <span className="font-bold text-[10px] hidden sm:inline">Voice TTS</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5" />
                  <span className="text-[10px] hidden sm:inline">Muted</span>
                </>
              )}
            </button>
          )}

          {/* Clear Chat Button */}
          <button
            onClick={() => setShowClearConfirm(true)}
            className="p-1.5 sm:p-2 rounded-xl text-[#9AA4B2] hover:text-rose-400 hover:bg-rose-500/10 border border-white/5 transition-colors active:scale-95"
            title="Clear Chat History"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </header>

      {shareToast && (
        <div className="mb-2 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs font-mono text-center shrink-0">
          {shareToast}
        </div>
      )}

      {/* Active Web Speech Synthesis Banner */}
      {isAnySpeaking && (
        <div className="flex items-center justify-between px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#00BFFF]/20 via-[#00E5FF]/20 to-[#7C4DFF]/20 backdrop-blur-xl border border-[#00E5FF]/40 mb-2 shadow-[0_0_20px_rgba(0,229,255,0.3)] animate-in fade-in shrink-0">
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-[#00E5FF] animate-bounce" />
            <span className="text-xs font-mono font-bold text-white tracking-wide">
              URFI ILYAS is speaking response aloud...
            </span>
            <div className="hidden sm:flex items-center gap-0.5 ml-1">
              {[8, 14, 20, 12, 18, 10].map((h, i) => (
                <span
                  key={i}
                  className="w-0.5 bg-[#00E5FF] rounded-full animate-pulse"
                  style={{ height: `${h}px`, animationDuration: `${0.4 + (i % 3) * 0.2}s` }}
                />
              ))}
            </div>
          </div>
          <button
            onClick={() => {
              stopSpeaking();
              setSpeakingMsgId(null);
            }}
            className="px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30 transition-all active:scale-95 cursor-pointer flex items-center gap-1"
          >
            <VolumeX className="w-3 h-3" /> Stop Speech
          </button>
        </div>
      )}

      {/* Voice Waveform Banner (Active during voice link) */}
      {isConnected && (
        <div className="flex items-center justify-between px-4 py-2 rounded-xl bg-gradient-to-r from-[#00BFFF]/20 via-[#00E5FF]/20 to-[#7C4DFF]/20 backdrop-blur-xl border border-[#00E5FF]/40 mb-2 shadow-[0_0_20px_rgba(0,229,255,0.25)] animate-in fade-in shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#00E5FF] animate-ping" />
            <span className="text-xs font-mono font-bold text-white tracking-wider">
              VOICE LINK ACTIVE
            </span>
          </div>

          {/* Animated Waveform Visualizer */}
          <div className="flex items-center gap-1">
            {[8, 16, 24, 12, 28, 18, 10, 22, 14, 8].map((h, i) => (
              <span
                key={i}
                className="w-1 bg-[#00E5FF] rounded-full animate-pulse shadow-[0_0_6px_#00E5FF]"
                style={{
                  height: `${Math.max(6, audioLevel > 0 ? audioLevel * 32 : h)}px`,
                  animationDuration: `${0.5 + (i % 3) * 0.2}s`,
                }}
              />
            ))}
          </div>

          <button
            onClick={onToggleVoice}
            className="px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30 transition-all active:scale-95"
          >
            Disconnect
          </button>
        </div>
      )}

      {/* Message List */}
      <main className="flex-1 overflow-y-auto space-y-4 px-1 py-2 no-scrollbar">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-4">
            <div className="w-16 h-16 rounded-full bg-[#00BFFF]/10 border border-[#00BFFF]/30 flex items-center justify-center shadow-[0_0_25px_rgba(0,191,255,0.3)]">
              <Logo size={40} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white tracking-wide">
                Start a conversation with URFI ILYAS
              </h2>
              <p className="text-xs sm:text-sm text-[#9AA4B2] mt-1 max-w-sm font-sans">
                Aap Roman Urdu, Pakistani Urdu ya English mein sawal pooch sakte hain.
              </p>
            </div>

            {/* Quick Starter Suggestions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-md w-full pt-2">
              {[
                { title: 'Greeting & Help', query: 'Assalamualaikum! Aap meri kis tarah madad kar sakti hain?' },
                { title: 'Tech & Programming', query: 'Explain modern AI models and write a Python example' },
                { title: 'Islamic & Ethics', query: 'Ramadan ki fazilat aur roze ke aadaab mukhtasar batayein' },
                { title: 'Creative Writing', query: 'Write a beautiful Urdu poetry sher about hope and wisdom' },
              ].map((starter, i) => (
                <button
                  key={i}
                  onClick={() => setInput(starter.query)}
                  className="p-2.5 rounded-xl bg-[#0B1020]/60 hover:bg-[#00BFFF]/10 border border-[#00BFFF]/20 hover:border-[#00E5FF]/40 text-left transition-all text-xs text-[#9AA4B2] hover:text-white"
                >
                  <p className="font-bold text-white text-[11px] mb-0.5">{starter.title}</p>
                  <p className="truncate text-[10px] text-[#00E5FF]/80">&ldquo;{starter.query}&rdquo;</p>
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg, index) => {
            const isAI = msg.role === 'assistant' || msg.role === 'jarvis';
            // Determine effective script for this message:
            // Follows global chatScriptMode by default, with per-message override option
            const effectiveScript: 'roman' | 'nastaliq' = messageScriptOverrides[msg.id] || chatScriptMode;
            const isNastaliq = effectiveScript === 'nastaliq';
            const displayedText = formatMessageForScriptMode(msg.text, effectiveScript);

            return (
              <div
                key={msg.id ? `${msg.id}-${index}` : `chat-${index}`}
                className={`flex flex-col ${isAI ? 'items-start' : 'items-end'} animate-in fade-in duration-300`}
              >
                {/* Message Header */}
                <div className={`flex items-center gap-1.5 mb-1 px-1 ${isAI ? 'flex-row' : 'flex-row-reverse'}`}>
                  {isAI && (
                    <div className="w-4 h-4 rounded-full bg-[#00BFFF]/20 flex items-center justify-center shadow-[0_0_8px_#00E5FF]">
                      <Logo size={14} />
                    </div>
                  )}
                  <span className={`text-[10px] font-mono font-bold tracking-wider ${isAI ? 'text-[#00E5FF]' : 'text-[#9AA4B2]'}`}>
                    {isAI ? 'URFI ILYAS' : (profile.name || 'YOU')}
                  </span>

                  {/* Interactive Real-Time Script Mode Pill */}
                  <button
                    onClick={() => toggleMessageScript(msg.id, effectiveScript)}
                    className={`text-[8px] font-mono px-1.5 py-0.5 rounded border transition-all cursor-pointer flex items-center gap-1 ${
                      isNastaliq
                        ? 'bg-[#7C4DFF]/20 text-[#A78BFA] border-[#7C4DFF]/40 font-nastaliq hover:bg-[#7C4DFF]/30'
                        : 'bg-[#00BFFF]/15 text-cyan-300 border-[#00BFFF]/30 hover:bg-[#00BFFF]/25'
                    }`}
                    title={isNastaliq ? 'Click to view in Roman Urdu' : 'Click to view in Nastaliq Urdu'}
                  >
                    <span>{isNastaliq ? 'نستعلیق' : 'Roman'}</span>
                    <ArrowRightLeft className="w-2 h-2 opacity-70" />
                  </button>

                  <span className="text-[9px] text-[#9AA4B2]/70 font-mono">
                    {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>

                {/* Message Bubble */}
                <div className="relative group max-w-[88%] sm:max-w-[80%]">
                  {/* Attached Media */}
                  {msg.media?.url && (
                    <div className="mb-2 rounded-xl overflow-hidden border border-[#00BFFF]/30 shadow-lg">
                      {msg.media.type === 'image' ? (
                        <img src={msg.media.url} alt="Attached" className="max-h-64 object-cover rounded-xl w-full" />
                      ) : (
                        <div className="p-3 bg-[#0B1020] text-xs font-mono text-[#00E5FF]">
                          Attached file: {msg.media.name || 'Document'}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Bubble Content with real-time script typography & glowing borders */}
                  <div
                    dir={isNastaliq ? 'rtl' : 'ltr'}
                    className={`p-3.5 sm:p-4 rounded-2xl shadow-xl transition-all duration-300 leading-relaxed ${
                      isAI
                        ? isNastaliq
                          ? 'bg-[#0B1020]/90 backdrop-blur-xl border border-[#7C4DFF]/35 text-purple-50 rounded-tl-sm shadow-[0_4px_25px_rgba(124,77,255,0.18)]'
                          : 'bg-[#0B1020]/80 backdrop-blur-xl border border-[#00BFFF]/25 text-white rounded-tl-sm shadow-[0_4px_20px_rgba(5,8,22,0.6)]'
                        : isNastaliq
                          ? 'bg-gradient-to-r from-[#7C4DFF]/30 to-[#9d4edd]/25 backdrop-blur-xl border border-[#7C4DFF]/50 text-white rounded-tr-sm shadow-[0_4px_25px_rgba(124,77,255,0.22)]'
                          : 'bg-gradient-to-r from-[#00BFFF]/25 to-[#00E5FF]/20 backdrop-blur-xl border border-[#00E5FF]/45 text-white rounded-tr-sm shadow-[0_4px_20px_rgba(0,191,255,0.2)]'
                    } ${
                      isNastaliq
                        ? 'font-nastaliq text-base sm:text-lg leading-[2.2]'
                        : 'font-sans text-xs sm:text-sm tracking-wide'
                    }`}
                  >
                    <div className="whitespace-pre-wrap">{displayedText}</div>

                    {/* Grounding Web Sources if available */}
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-white/10 space-y-1">
                        <div className="flex items-center gap-1 text-[10px] font-mono text-[#00E5FF] font-bold">
                          <Search className="w-3 h-3" />
                          <span>Sources Verified ({msg.sources.length})</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {msg.sources.slice(0, 3).map((s, idx) => (
                            <a
                              key={idx}
                              href={s.uri}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.04] hover:bg-[#00BFFF]/15 border border-white/10 text-[10px] font-mono text-cyan-300 hover:text-white transition-colors"
                            >
                              <span className="truncate max-w-[150px]">{s.title || s.uri}</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* AI Message Action Toolbar */}
                  {isAI && (
                    <div className="flex items-center gap-1.5 mt-1.5 px-1">
                      {/* Copy */}
                      <button
                        onClick={() => handleCopy(displayedText, msg.id)}
                        className="p-1 rounded-lg text-[#9AA4B2] hover:text-[#00E5FF] hover:bg-white/[0.05] transition-colors cursor-pointer"
                        title="Copy Response"
                      >
                        {copiedId === msg.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>

                      {/* Read Aloud with live soundwave animation */}
                      <button
                        onClick={() => handleSpeak(displayedText, msg.id)}
                        className={`p-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 text-[10px] font-mono ${
                          speakingMsgId === msg.id && isAnySpeaking
                            ? 'text-[#00E5FF] bg-[#00BFFF]/20 border border-[#00BFFF]/50 shadow-[0_0_10px_rgba(0,191,255,0.4)]'
                            : 'text-[#9AA4B2] hover:text-white hover:bg-white/[0.05]'
                        }`}
                        title={speakingMsgId === msg.id && isAnySpeaking ? 'Stop Reading' : 'Convert text to natural speech & play through speakers'}
                      >
                        {speakingMsgId === msg.id && isAnySpeaking ? (
                          <>
                            <span className="flex items-center gap-0.5 h-3">
                              <span className="w-0.5 h-2 bg-[#00E5FF] animate-pulse" />
                              <span className="w-0.5 h-3 bg-[#00E5FF] animate-bounce" />
                              <span className="w-0.5 h-1.5 bg-[#00E5FF] animate-pulse" />
                            </span>
                            <span className="text-[#00E5FF] font-bold">Speaking</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Listen</span>
                          </>
                        )}
                      </button>

                      {/* Script Mode Quick Flip per message */}
                      <button
                        onClick={() => toggleMessageScript(msg.id, effectiveScript)}
                        className="p-1 rounded-lg text-[#9AA4B2] hover:text-[#00E5FF] hover:bg-white/[0.05] transition-colors cursor-pointer flex items-center gap-0.5 text-[10px] font-mono"
                        title={isNastaliq ? 'Flip to Roman Urdu' : 'Flip to Nastaliq Urdu'}
                      >
                        <ArrowRightLeft className="w-3.5 h-3.5" />
                        <span className="text-[9px] hidden sm:inline">{isNastaliq ? 'Roman' : 'نستعلیق'}</span>
                      </button>

                      {/* Share */}
                      <button
                        onClick={() => handleShare(displayedText)}
                        className="p-1 rounded-lg text-[#9AA4B2] hover:text-[#7C4DFF] hover:bg-white/[0.05] transition-colors cursor-pointer"
                        title="Share Response"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}

        {/* Typing Animation while AI is responding */}
        {isLoading && (
          <div className="flex items-start gap-2.5 animate-in fade-in duration-300">
            <div className="w-5 h-5 rounded-full bg-[#00BFFF]/20 flex items-center justify-center shadow-[0_0_10px_#00E5FF] mt-1 shrink-0">
              <Logo size={16} />
            </div>
            <div className="p-3.5 rounded-2xl rounded-tl-sm bg-[#0B1020]/80 backdrop-blur-xl border border-[#00BFFF]/30 shadow-lg flex items-center gap-2">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#00BFFF] animate-bounce shadow-[0_0_8px_#00BFFF]" style={{ animationDelay: '0ms' }} />
                <span className="w-2 h-2 rounded-full bg-[#00E5FF] animate-bounce shadow-[0_0_8px_#00E5FF]" style={{ animationDelay: '150ms' }} />
                <span className="w-2 h-2 rounded-full bg-[#7C4DFF] animate-bounce shadow-[0_0_8px_#7C4DFF]" style={{ animationDelay: '300ms' }} />
              </div>
              <span className="text-[11px] font-mono text-[#9AA4B2] ml-1">
                ILYAS AI is generating...
              </span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </main>

      {/* Media Attachment Preview Bar */}
      {attachedImage && (
        <div className="flex items-center justify-between p-2 px-3 rounded-xl bg-[#0B1020]/90 border border-[#00BFFF]/30 mb-2 shrink-0 animate-in slide-in-from-bottom-2">
          <div className="flex items-center gap-2.5">
            <img src={attachedImage.url} alt="Upload Preview" className="w-10 h-10 rounded-lg object-cover border border-[#00E5FF]/40" />
            <span className="text-xs font-mono text-white">Image attached for understanding</span>
          </div>
          <button
            onClick={() => setAttachedImage(null)}
            className="text-xs text-[#9AA4B2] hover:text-rose-400 font-mono"
          >
            Remove
          </button>
        </div>
      )}

      {/* Floating Modern Glassmorphism Input Bar */}
      <footer className="mt-2 shrink-0">
        {/* Quick Toggles Row */}
        <div className="flex items-center gap-1.5 mb-2 px-1">
          {/* Web Search Grounding Toggle */}
          <button
            onClick={() => setUseSearch(!useSearch)}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-mono transition-all active:scale-95 border ${
              useSearch
                ? 'bg-[#00BFFF]/20 text-[#00E5FF] border-[#00E5FF]/50 shadow-[0_0_10px_rgba(0,229,255,0.3)]'
                : 'bg-white/[0.03] text-[#9AA4B2] border-white/10 hover:text-white'
            }`}
            title="Toggle Live Web Search Grounding"
          >
            <Search className="w-3 h-3" />
            <span>Search Grounding</span>
          </button>

          {/* Location Context Toggle */}
          <button
            onClick={() => setUseLocation(!useLocation)}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-mono transition-all active:scale-95 border ${
              useLocation
                ? 'bg-[#7C4DFF]/20 text-purple-300 border-[#7C4DFF]/50 shadow-[0_0_10px_rgba(124,77,255,0.3)]'
                : 'bg-white/[0.03] text-[#9AA4B2] border-white/10 hover:text-white'
            }`}
            title="Toggle Location Context"
          >
            <MapPin className="w-3 h-3" />
            <span>Location</span>
          </button>

          {/* AI Image Generation Prompt Shortcut */}
          <button
            onClick={onOpenImageGen}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-mono bg-white/[0.03] text-[#9AA4B2] hover:text-[#00E5FF] border border-white/10 transition-all active:scale-95"
            title="Generate AI Image"
          >
            <Sparkles className="w-3 h-3 text-[#00E5FF]" />
            <span className="hidden sm:inline">AI Image Gen</span>
          </button>
        </div>

        {/* Active Speech Playback Floating Bar */}
        {isAnySpeaking && (
          <div className="flex items-center justify-between p-2 sm:p-2.5 rounded-xl bg-[#0B1020]/95 backdrop-blur-2xl border border-[#00E5FF]/40 shadow-[0_0_20px_rgba(0,229,255,0.2)] animate-in fade-in slide-in-from-bottom-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-[#00BFFF]/20 border border-[#00E5FF]/40 flex items-center justify-center text-[#00E5FF] shrink-0">
                <Volume2 className="w-4 h-4 animate-pulse" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-white flex items-center gap-1.5 truncate">
                  <span>URFI Voice Active</span>
                  <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-cyan-950/80 text-cyan-300 border border-cyan-800/80">
                    {ttsState.engineMode === 'gemini' ? 'Gemini 3.8 AI' : 'Natural TTS'}
                  </span>
                </p>
                <p className="text-[9px] text-[#9AA4B2] truncate font-mono">
                  Voice: {ttsState.voice || profile.voice || 'Kore'} • Speakers Online
                </p>
              </div>
            </div>

            {/* Live Audio Visualizer Bars & Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <span className="flex items-center gap-0.5 h-4 px-1">
                <span className="w-0.5 h-2 bg-[#00E5FF] animate-pulse" />
                <span className="w-0.5 h-4 bg-[#00E5FF] animate-bounce" />
                <span className="w-0.5 h-3 bg-[#00E5FF] animate-pulse" />
                <span className="w-0.5 h-1.5 bg-[#00E5FF] animate-bounce" />
              </span>

              {ttsState.isPaused ? (
                <button
                  type="button"
                  onClick={() => ttsEngine.resume()}
                  className="p-1.5 rounded-lg bg-[#00E5FF]/20 text-[#00E5FF] hover:bg-[#00E5FF]/30 transition-colors cursor-pointer"
                  title="Resume Speech"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => ttsEngine.pause()}
                  className="p-1.5 rounded-lg bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
                  title="Pause Speech"
                >
                  <Pause className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  ttsEngine.stop();
                  setSpeakingMsgId(null);
                }}
                className="p-1.5 rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 transition-colors cursor-pointer"
                title="Stop Speech"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </button>
            </div>
          </div>
        )}

        {/* Glassmorphic Input Shell */}
        <div className="flex items-center gap-2 p-1.5 sm:p-2 rounded-2xl bg-[#0B1020]/80 backdrop-blur-2xl border border-[#00BFFF]/30 shadow-[0_8px_32px_rgba(5,8,22,0.8)] focus-within:border-[#00E5FF] transition-all">
          {/* Camera / Image Upload Attachment */}
          <button
            onClick={() => fileInputRef.current?.click()}
            className="p-2 rounded-xl text-[#9AA4B2] hover:text-[#00E5FF] hover:bg-white/[0.05] transition-colors"
            title="Attach image or photo"
          >
            <Paperclip className="w-4 h-4" />
          </button>
          <input
            type="file"
            ref={fileInputRef}
            hidden
            accept="image/*"
            onChange={handleFileUpload}
          />

          {/* Camera Lens */}
          <button
            onClick={onOpenCamera}
            className="p-2 rounded-xl text-[#9AA4B2] hover:text-[#00E5FF] hover:bg-white/[0.05] transition-colors"
            title="Open camera scanner"
          >
            <Camera className="w-4 h-4" />
          </button>

          {/* Text Input */}
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder={
              chatScriptMode === 'nastaliq'
                ? 'عرفی الیاس سے پوچھیں (اردو / رومن / انگریزی)...'
                : 'Ask URFI ILYAS (Urdu, Roman or English)...'
            }
            dir={isUrduScript(input) ? 'rtl' : 'ltr'}
            className={`flex-1 bg-transparent border-none outline-none text-xs sm:text-sm text-white placeholder:text-[#9AA4B2]/70 px-2 ${
              isUrduScript(input) ? 'font-nastaliq text-right' : 'font-sans'
            }`}
          />

          {/* Microphone Quick Voice Toggle */}
          <button
            onClick={onToggleVoice}
            className={`p-2 sm:p-2.5 rounded-xl transition-all active:scale-95 ${
              isConnected
                ? 'bg-[#00E5FF] text-slate-950 shadow-[0_0_15px_#00E5FF]'
                : 'text-[#00E5FF] hover:bg-[#00BFFF]/15'
            }`}
            title="Voice Conversation"
          >
            <Mic className="w-4 h-4" />
          </button>

          {/* Send Button */}
          <button
            onClick={handleSend}
            disabled={(!input.trim() && !attachedImage) || isLoading}
            className="p-2 sm:p-2.5 rounded-xl bg-gradient-to-tr from-[#00BFFF] to-[#00E5FF] text-slate-950 font-bold shadow-[0_0_15px_rgba(0,191,255,0.4)] disabled:opacity-30 disabled:cursor-not-allowed hover:scale-105 active:scale-95 transition-all"
            title="Send Message"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </footer>

      {/* Clear Chat Confirmation Modal */}
      {showClearConfirm && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0B1020] border border-[#00BFFF]/40 rounded-2xl p-6 max-w-sm w-full shadow-2xl space-y-4 text-center animate-in zoom-in-95">
            <div className="w-12 h-12 rounded-full bg-rose-500/20 text-rose-400 mx-auto flex items-center justify-center border border-rose-500/30">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Clear Conversation?</h3>
              <p className="text-xs text-[#9AA4B2] mt-1">
                Kya aap tamam chat history saaf karna chahte hain? Yeh amal wapis nahi liya ja sakta.
              </p>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={() => setShowClearConfirm(false)}
                className="flex-1 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-white text-xs font-mono transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  onClearChat();
                  setShowClearConfirm(false);
                }}
                className="flex-1 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-mono font-bold shadow-[0_0_15px_rgba(244,63,94,0.4)] transition-all"
              >
                Clear Now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
