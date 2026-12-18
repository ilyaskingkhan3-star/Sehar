import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  AudioLines,
  Check,
  Copy,
  Download,
  Edit3,
  FileDown,
  FileText,
  Globe,
  ImagePlus,
  Loader2,
  Lock,
  MessageSquarePlus,
  Mic,
  MicOff,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Square,
  Star,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { FavoriteAnswer, Message, SmartVoiceState, UrfiMoodType, UserProfile } from '../types';
import { MarkdownRenderer } from './MarkdownRenderer';
import { MoodPresetChips } from './MoodPresetChips';
import { getMoodDisplayLabel, MoodPresetId } from '../services/moodPresets';
import { createSpeechRecognizer } from '../services/speechService';
import { ttsEngine } from '../services/ttsEngine';
import {
  buildLocalSummaryFallback,
  exportChatAsPdf,
  exportChatAsTextFile,
  generateChatSummary,
} from '../services/exportService';

export interface SmartChatAttachment {
  kind: 'image' | 'document';
  name: string;
  mimeType: string;
  dataUrl?: string;
  base64?: string;
  textContent?: string;
}

interface SmartChatViewProps {
  profile: UserProfile;
  portraitUrl: string;
  conversationTitle: string;
  messages: Message[];
  streamingText: string;
  isGenerating: boolean;
  apiError: string | null;
  onDismissError: () => void;
  draftText: string;
  onDraftTextChange: (value: string) => void;
  attachment: SmartChatAttachment | null;
  onAttachmentChange: (att: SmartChatAttachment | null) => void;
  useSearch: boolean;
  onToggleSearch: () => void;
  isThinkingMode: boolean;
  onToggleThinking: () => void;
  voiceState: SmartVoiceState;
  onOpenLiveListen: () => void;
  onSendMessage: (overrideText?: string) => void;
  onStopGenerating: () => void;
  onNewChat: () => void;
  onClearChat: () => void;
  onCopyMessage: (text: string) => void;
  onEditMessage: (messageId: string, newText: string, rerunAi: boolean) => void;
  onDeleteMessage: (messageId: string) => void;
  onRegenerateResponse: (assistantMessageId: string) => void;
  favorites: FavoriteAnswer[];
  onToggleFavorite: (msg: Message) => void;
  onQuickPrompt: (prompt: string) => void;
  activeMood?: UrfiMoodType;
  onSelectMoodPreset?: (presetId: MoodPresetId) => void;
}

const CHAT_BG_STYLES: Record<string, React.CSSProperties> = {
  'chatgpt-clean': {
    backgroundColor: 'var(--urfi-bg)',
  },
  obsidian: {
    backgroundColor: 'var(--urfi-bg)',
  },
  'gold-glow': {
    backgroundColor: 'var(--urfi-bg)',
    backgroundImage:
      'radial-gradient(circle at 50% 0%, rgba(212, 175, 55, 0.1) 0%, transparent 60%)',
  },
  'olive-mist': {
    backgroundColor: 'var(--urfi-bg)',
    backgroundImage:
      'radial-gradient(circle at 80% 10%, rgba(212, 175, 55, 0.12) 0%, transparent 65%)',
  },
  'slate-minimal': {
    backgroundColor: 'var(--urfi-surface)',
  },
  'portrait-tint': {
    backgroundColor: 'var(--urfi-bg)',
    backgroundImage:
      'linear-gradient(180deg, rgba(212, 175, 55, 0.06) 0%, transparent 65%)',
  },
};

export const SmartChatView: React.FC<SmartChatViewProps> = ({
  profile,
  portraitUrl,
  conversationTitle,
  messages,
  streamingText,
  isGenerating,
  apiError,
  onDismissError,
  draftText,
  onDraftTextChange,
  attachment,
  onAttachmentChange,
  useSearch,
  onToggleSearch,
  isThinkingMode,
  onToggleThinking,
  voiceState,
  onOpenLiveListen,
  onSendMessage,
  onStopGenerating,
  onNewChat,
  onClearChat,
  onEditMessage,
  onDeleteMessage,
  onRegenerateResponse,
  favorites,
  onToggleFavorite,
  onQuickPrompt,
  activeMood,
  onSelectMoodPreset,
}) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [includeAiSummary, setIncludeAiSummary] = useState(true);
  const [includeTranscript, setIncludeTranscript] = useState(true);
  const [summaryPreview, setSummaryPreview] = useState('');
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [isDictating, setIsDictating] = useState(false);
  const [micDictateError, setMicDictateError] = useState<string | null>(null);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const recognizerRef = useRef<any>(null);
  const draftBeforeDictationRef = useRef<string>('');

  const favoriteMsgIds = useMemo(
    () => new Set(favorites.map((f) => f.messageId)),
    [favorites]
  );

  useEffect(() => {
    const unsub = ttsEngine.subscribe((st) => {
      setSpeakingMessageId(st.isSpeaking ? st.activeMessageId || null : null);
    });
    return () => {
      unsub();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (recognizerRef.current) {
        try {
          recognizerRef.current.stop();
        } catch {}
        recognizerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!searchQuery.trim()) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, streamingText, isGenerating, searchQuery]);

  const filteredMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter((m) => m.text.toLowerCase().includes(q));
  }, [messages, searchQuery]);

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
      onAttachmentChange({
        kind: 'image',
        name: file.name,
        mimeType: file.type || 'image/jpeg',
        dataUrl,
        base64,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleDocumentPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const textContent = String(reader.result || '').slice(0, 60000);
      onAttachmentChange({
        kind: 'document',
        name: file.name,
        mimeType: file.type || 'text/plain',
        textContent,
      });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  const startEdit = (msg: Message) => {
    setEditingId(msg.id);
    setEditingDraft(msg.text);
  };

  const submitEdit = (rerunAi: boolean) => {
    if (!editingId || !editingDraft.trim()) return;
    onEditMessage(editingId, editingDraft.trim(), rerunAi);
    setEditingId(null);
    setEditingDraft('');
  };

  const stopDictation = () => {
    if (recognizerRef.current) {
      try {
        recognizerRef.current.stop();
      } catch {}
      recognizerRef.current = null;
    }
    setIsDictating(false);
  };

  const handleToggleDictation = () => {
    setMicDictateError(null);
    if (isDictating) {
      stopDictation();
      return;
    }
    draftBeforeDictationRef.current = draftText.trim();
    const rec = createSpeechRecognizer(
      profile.language,
      (transcript) => {
        const prefix = draftBeforeDictationRef.current;
        const combined = prefix ? `${prefix} ${transcript.trim()}` : transcript.trim();
        onDraftTextChange(combined);
      },
      (err) => {
        setIsDictating(false);
        recognizerRef.current = null;
        if (err === 'not-allowed' || err === 'service-not-allowed') {
          setMicDictateError('Microphone permission allow karein ya Live Listen mein Direct Clip use karein.');
        } else if (err !== 'aborted' && err !== 'no-speech') {
          setMicDictateError('Voice dictation ruk gayi. Dobara try karein.');
        }
      },
      () => {
        setIsDictating(false);
        recognizerRef.current = null;
      }
    );
    if (!rec) {
      setMicDictateError('Is browser mein inline voice typing support nahi hai — Live Listen use karein.');
      return;
    }
    try {
      recognizerRef.current = rec;
      rec.start();
      setIsDictating(true);
    } catch {
      recognizerRef.current = null;
      setIsDictating(false);
      setMicDictateError('Microphone start nahi ho saka. Permission check karein.');
    }
  };

  const handleReadAloud = (msg: Message) => {
    ttsEngine.unlockAudio();
    if (speakingMessageId === msg.id) {
      ttsEngine.stop();
      return;
    }
    void ttsEngine.speak(msg.text, {
      messageId: msg.id,
      language: profile.language,
      voice: profile.voice || 'Kore',
      rate: profile.speechRate || 1.0,
      pitch: profile.voicePitch || 1.05,
    });
  };

  const openExportModal = () => {
    setExportStatus(null);
    setSummaryPreview(
      buildLocalSummaryFallback(messages, conversationTitle || 'New Conversation', profile.name || 'Ilyas')
    );
    setExportOpen(true);
  };

  const handleGeneratePreviewSummary = async () => {
    if (isSummarizing || messages.length === 0) return;
    setIsSummarizing(true);
    try {
      const summary = await generateChatSummary(
        messages,
        profile,
        conversationTitle || 'New Conversation'
      );
      setSummaryPreview(summary);
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleRunExport = async (kind: 'pdf' | 'txt' | 'md') => {
    if (messages.length === 0 || isSummarizing) return;
    setExportStatus(null);
    let finalSummary = summaryPreview.trim();
    const localDefault = buildLocalSummaryFallback(
      messages,
      conversationTitle || 'New Conversation',
      profile.name || 'Ilyas'
    );

    if (includeAiSummary && (!finalSummary || finalSummary === localDefault)) {
      setIsSummarizing(true);
      try {
        finalSummary = await generateChatSummary(
          messages,
          profile,
          conversationTitle || 'New Conversation'
        );
        setSummaryPreview(finalSummary);
      } finally {
        setIsSummarizing(false);
      }
    }

    if (!finalSummary) {
      finalSummary = localDefault;
    }

    const title = conversationTitle || 'New Conversation';
    const ownerName = profile.name || 'Ilyas';
    const savedName =
      kind === 'pdf'
        ? exportChatAsPdf({
            title,
            messages,
            ownerName,
            summaryText: finalSummary,
            includeTranscript,
          })
        : exportChatAsTextFile({
            title,
            messages,
            ownerName,
            summaryText: finalSummary,
            includeTranscript,
            extension: kind,
          });

    setExportStatus(`Saved: ${savedName}`);
  };

  const chatBgStyle =
    CHAT_BG_STYLES[profile.chatBackground || 'chatgpt-clean'] || CHAT_BG_STYLES['chatgpt-clean'];

  return (
    <div
      className="flex-1 flex flex-col min-h-0 w-full transition-colors duration-200"
      style={chatBgStyle}
    >
      {/* Top Chat Toolbar */}
      <div className="shrink-0 border-b border-[var(--urfi-border-subtle)] bg-[var(--urfi-header-bg)] px-3 sm:px-6 py-2">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={portraitUrl}
              alt="URFI"
              className="w-8 h-8 rounded-full object-cover object-[50%_18%] border border-[var(--urfi-border)] shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-[var(--urfi-text)] truncate">
                  {conversationTitle || 'New Chat'}
                </h2>
                {profile.temporaryChat && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-[var(--urfi-accent-soft)] text-[var(--urfi-accent)] shrink-0">
                    <Lock className="w-2.5 h-2.5" />
                    Private
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[var(--urfi-text-muted)] truncate">
                URFI AI · {profile.language === 'ur' ? 'Urdu' : profile.language === 'roman-ur' ? 'Roman Urdu' : profile.language === 'hi' ? 'Hindi' : profile.language === 'sd' ? 'Sindhi' : profile.language === 'ps' ? 'Pashto' : 'English'}
                {activeMood && activeMood !== 'neutral'
                  ? ` · ${getMoodDisplayLabel(activeMood)}`
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                searchOpen
                  ? 'bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)]'
                  : 'text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)]'
              }`}
              title="Search in conversation"
              aria-label="Search in conversation"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onToggleSearch}
              className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                useSearch
                  ? 'bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)]'
                  : 'text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)]'
              }`}
              title="Web Search Grounding"
              aria-label="Web Search Grounding"
            >
              <Globe className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onToggleThinking}
              className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                isThinkingMode
                  ? 'bg-[var(--urfi-accent-soft)] text-[var(--urfi-accent)] border border-[var(--urfi-accent)]/40'
                  : 'text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)]'
              }`}
              title="Deep Reasoning"
              aria-label="Deep Reasoning"
            >
              <Sparkles className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onOpenLiveListen}
              className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                voiceState === 'LISTENING' || voiceState === 'SPEAKING'
                  ? 'bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)]'
                  : 'text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)]'
              }`}
              title="Voice Call / Live Listen"
              aria-label="Voice Call / Live Listen"
            >
              <AudioLines className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onNewChat}
              className="min-h-[38px] px-2.5 flex items-center gap-1.5 rounded-xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)] text-xs font-medium text-[var(--urfi-text)] transition-colors cursor-pointer whitespace-nowrap"
              title="New Chat"
            >
              <MessageSquarePlus className="w-3.5 h-3.5 text-[var(--urfi-accent)]" />
              <span className="hidden sm:inline">New Chat</span>
            </button>

            {messages.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={openExportModal}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)] transition-colors cursor-pointer"
                  title="Export Chat (PDF / Text Summary)"
                  aria-label="Export Chat"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearOpen(true)}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[var(--urfi-text-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                  title="Clear Chat"
                  aria-label="Clear Chat"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Search In Conversation Bar */}
        {searchOpen && (
          <div className="max-w-4xl mx-auto mt-2 flex items-center gap-2 bg-[var(--urfi-input)] border border-[var(--urfi-border)] rounded-xl px-3 py-2">
            <Search className="w-4 h-4 text-[var(--urfi-accent)] shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search messages in this chat..."
              autoFocus
              className="flex-1 bg-transparent text-xs sm:text-sm text-[var(--urfi-text)] placeholder:text-[var(--urfi-text-muted)] outline-none"
            />
            {searchQuery && (
              <span className="text-[11px] font-mono text-[var(--urfi-text-muted)] shrink-0">
                {filteredMessages.length} found
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSearchOpen(false);
              }}
              className="p-1 text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] cursor-pointer"
              aria-label="Close search"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Scrollable Conversation Thread */}
      <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-5">
        <div className="max-w-3xl mx-auto space-y-5">
          {apiError && (
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[var(--urfi-card)] border border-rose-500/45 text-xs text-[var(--urfi-text)]">
              <span>{apiError}</span>
              <button
                type="button"
                onClick={onDismissError}
                className="p-1 text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {filteredMessages.length === 0 && !streamingText && !isGenerating ? (
            <div className="py-10 flex flex-col items-center justify-center text-center space-y-5">
              <div className="w-16 h-16 rounded-2xl overflow-hidden border border-[var(--urfi-border)] shadow-sm">
                <img
                  src={portraitUrl}
                  alt="URFI"
                  className="w-full h-full object-cover object-[50%_18%]"
                />
              </div>
              <div className="space-y-1.5 max-w-md">
                <h3 className="text-xl sm:text-2xl font-semibold text-[var(--urfi-text)]">
                  {searchQuery
                    ? 'Koi matching message nahi mila'
                    : `Assalamualaikum ${profile.name || 'Ilyas'}, main URFI hoon.`}
                </h3>
                <p className="text-xs sm:text-sm text-[var(--urfi-text-muted)] leading-relaxed">
                  {searchQuery
                    ? 'Search keyword tabdeel karke dekh sakte hain.'
                    : 'Aap Urdu, Roman Urdu, English, Hindi ya Sindhi mein sawal pooch sakte hain, image ya document attach kar sakte hain.'}
                </p>
              </div>
              {!searchQuery && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-lg pt-1">
                  {[
                    'Aaj ke din ko behtar plan karne mein meri madad karein.',
                    'Is English paragraph ko natural Urdu mein translate karein.',
                    'Mujhe Python ya TypeScript ka aik clean example samjhayein.',
                    'Ek polite aur professional email draft likh dein.',
                  ].map((prompt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => onQuickPrompt(prompt)}
                      className="p-3.5 rounded-2xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)] text-left text-xs text-[var(--urfi-text)] transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              {filteredMessages.map((msg) => {
                const isUser = msg.role === 'user';
                const isEditingThis = editingId === msg.id;
                const isFav = !isUser && favoriteMsgIds.has(msg.id);

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} group`}
                  >
                    {isUser ? (
                      <div className="max-w-[90%] sm:max-w-[78%] rounded-2xl rounded-br-sm px-4 py-3 bg-[var(--urfi-card)] border border-[var(--urfi-border)] text-[var(--urfi-text)]">
                        {msg.media?.type === 'image' && msg.media.url && (
                          <div className="mb-2.5 rounded-xl overflow-hidden border border-[var(--urfi-border)] max-w-xs">
                            <img
                              src={msg.media.url}
                              alt={msg.media.name || 'Attached image'}
                              className="w-full max-h-60 object-cover"
                            />
                          </div>
                        )}

                        {msg.media?.type === 'file' && (
                          <div className="mb-2 inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--urfi-surface)] border border-[var(--urfi-border)] text-xs">
                            <FileText className="w-3.5 h-3.5 text-[var(--urfi-accent)] shrink-0" />
                            <span className="truncate max-w-[220px]">{msg.media.name || 'Document'}</span>
                          </div>
                        )}

                        {isEditingThis ? (
                          <div className="space-y-2.5 min-w-[230px] sm:min-w-[340px]">
                            <textarea
                              value={editingDraft}
                              onChange={(e) => setEditingDraft(e.target.value)}
                              rows={3}
                              className="w-full p-2.5 rounded-xl bg-[var(--urfi-surface)] border border-[var(--urfi-accent)] text-sm text-[var(--urfi-text)] outline-none resize-y"
                            />
                            <div className="flex flex-wrap items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="px-3 py-1.5 rounded-lg bg-[var(--urfi-surface)] text-xs text-[var(--urfi-text)] cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => submitEdit(false)}
                                className="px-3 py-1.5 rounded-lg border border-[var(--urfi-border)] text-xs font-medium text-[var(--urfi-text)] cursor-pointer"
                              >
                                Save Only
                              </button>
                              <button
                                type="button"
                                onClick={() => submitEdit(true)}
                                className="px-3 py-1.5 rounded-lg bg-[var(--urfi-accent)] text-xs font-semibold text-[var(--urfi-accent-contrast)] cursor-pointer"
                              >
                                Save &amp; Resend
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p
                            className="whitespace-pre-wrap leading-relaxed"
                            style={{ fontSize: 'var(--urfi-chat-font-size, 15px)' }}
                          >
                            {msg.text}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="w-full flex items-start gap-3">
                        <img
                          src={portraitUrl}
                          alt="URFI"
                          className="w-7 h-7 rounded-full object-cover object-[50%_18%] border border-[var(--urfi-border)] shrink-0 mt-0.5"
                        />
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-[var(--urfi-text)]">
                              URFI
                            </span>
                            <span className="text-[10px] font-mono tabular-nums text-[var(--urfi-text-muted)]">
                              {new Date(msg.timestamp).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <div className="text-[var(--urfi-text)]">
                            <MarkdownRenderer content={msg.text} highlightQuery={searchQuery} />
                          </div>
                          {msg.sources && msg.sources.length > 0 && (
                            <div className="mt-2 pt-2 border-t border-[var(--urfi-border-subtle)] flex flex-wrap gap-1.5">
                              {msg.sources.map((src, i) => (
                                <a
                                  key={i}
                                  href={src.uri}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)] text-[11px] text-[var(--urfi-accent)] transition-colors"
                                >
                                  <Globe className="w-3 h-3 shrink-0" />
                                  <span className="truncate max-w-[180px]">{src.title}</span>
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Message Action Bar */}
                    {!isEditingThis && (
                      <div
                        className={`flex items-center gap-1 mt-1.5 ${
                          isUser ? 'px-1' : 'pl-10'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.id, msg.text)}
                          className="p-1.5 rounded-lg text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)] transition-colors cursor-pointer"
                          title="Copy message"
                          aria-label="Copy message"
                        >
                          {copiedId === msg.id ? (
                            <Check className="w-3.5 h-3.5 text-[var(--urfi-accent)]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>

                        {!isUser && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleReadAloud(msg)}
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                speakingMessageId === msg.id
                                  ? 'text-[var(--urfi-accent)] bg-[var(--urfi-accent-soft)]'
                                  : 'text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)]'
                              }`}
                              title={speakingMessageId === msg.id ? 'Stop reading' : 'Read aloud (Female Voice)'}
                              aria-label={speakingMessageId === msg.id ? 'Stop reading' : 'Read aloud'}
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onToggleFavorite(msg)}
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                isFav
                                  ? 'text-[var(--urfi-accent)] bg-[var(--urfi-accent-soft)]'
                                  : 'text-[var(--urfi-text-muted)] hover:text-[var(--urfi-accent)] hover:bg-[var(--urfi-card)]'
                              }`}
                              title={isFav ? 'Remove from Favorites' : 'Save to Favorites'}
                              aria-label={isFav ? 'Remove from Favorites' : 'Save to Favorites'}
                            >
                              <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                            </button>
                            <button
                              type="button"
                              disabled={isGenerating}
                              onClick={() => onRegenerateResponse(msg.id)}
                              className="p-1.5 rounded-lg text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)] transition-colors cursor-pointer disabled:opacity-40"
                              title="Regenerate response"
                              aria-label="Regenerate response"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}

                        {isUser && (
                          <button
                            type="button"
                            onClick={() => startEdit(msg)}
                            className="p-1.5 rounded-lg text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)] transition-colors cursor-pointer"
                            title="Edit message"
                            aria-label="Edit message"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onDeleteMessage(msg.id)}
                          className="p-1.5 rounded-lg text-[var(--urfi-text-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                          title="Delete message"
                          aria-label="Delete message"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}

              {(streamingText || isGenerating) && (
                <div className="w-full flex items-start gap-3">
                  <img
                    src={portraitUrl}
                    alt="URFI"
                    className="w-7 h-7 rounded-full object-cover object-[50%_18%] border border-[var(--urfi-border)] shrink-0 mt-0.5"
                  />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <span className="block text-xs font-semibold text-[var(--urfi-text)]">
                      URFI
                    </span>
                    {streamingText ? (
                      <MarkdownRenderer content={streamingText} />
                    ) : (
                      <div className="inline-flex items-center gap-1.5 py-2" aria-label="URFI is typing">
                        <span className="w-2 h-2 rounded-full bg-[var(--urfi-accent)] urfi-typing-dot" />
                        <span className="w-2 h-2 rounded-full bg-[var(--urfi-accent)] urfi-typing-dot" />
                        <span className="w-2 h-2 rounded-full bg-[var(--urfi-accent)] urfi-typing-dot" />
                      </div>
                    )}
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </>
          )}
        </div>
      </div>

      {/* Fixed Bottom Composer */}
      <div className="shrink-0 bg-[var(--urfi-bg)] px-3 sm:px-6 pt-2 pb-3 pb-safe border-t border-[var(--urfi-border-subtle)]">
        <div className="max-w-3xl mx-auto space-y-2">
          {micDictateError && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--urfi-card)] border border-rose-500/40 text-xs text-rose-400">
              <span>{micDictateError}</span>
              <button
                type="button"
                onClick={() => setMicDictateError(null)}
                className="p-0.5 text-[var(--urfi-text-muted)] cursor-pointer"
                aria-label="Dismiss microphone notice"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          {attachment && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--urfi-card)] border border-[var(--urfi-border)]">
              <div className="flex items-center gap-2.5 min-w-0">
                {attachment.kind === 'image' && attachment.dataUrl ? (
                  <img
                    src={attachment.dataUrl}
                    alt={attachment.name}
                    className="w-8 h-8 rounded-lg object-cover border border-[var(--urfi-border)] shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-lg bg-[var(--urfi-accent-soft)] flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4 text-[var(--urfi-accent)]" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[var(--urfi-text)] truncate">
                    {attachment.name}
                  </p>
                  <p className="text-[10px] text-[var(--urfi-text-muted)]">
                    {attachment.kind === 'image' ? 'Image attached' : 'Document ready for analysis'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onAttachmentChange(null)}
                className="p-1.5 rounded-lg text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] cursor-pointer"
                aria-label="Remove attachment"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={handleImagePick}
          />
          <input
            ref={docInputRef}
            type="file"
            accept=".txt,.md,.csv,.json,.log,.pdf,.doc,.docx"
            hidden
            onChange={handleDocumentPick}
          />

          {onSelectMoodPreset && (
            <MoodPresetChips
              pinnedMood={profile.pinnedMood}
              activeMood={activeMood || 'neutral'}
              onSelectPreset={onSelectMoodPreset}
              variant="themed"
              testIdPrefix="chat-mood-chip"
            />
          )}

          <div className="flex items-end gap-1.5 rounded-2xl bg-[var(--urfi-input)] border border-[var(--urfi-border)] focus-within:border-[var(--urfi-accent)] p-1.5 shadow-sm">
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              className="min-h-[42px] min-w-[40px] flex items-center justify-center rounded-xl text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-black/10 transition-colors cursor-pointer shrink-0"
              title="Attach Image"
              aria-label="Attach Image"
            >
              <ImagePlus className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => docInputRef.current?.click()}
              className="min-h-[42px] min-w-[40px] flex items-center justify-center rounded-xl text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-black/10 transition-colors cursor-pointer shrink-0"
              title="Attach Document"
              aria-label="Attach Document"
            >
              <FileText className="w-5 h-5" />
            </button>

            <textarea
              ref={inputRef}
              rows={1}
              value={draftText}
              onChange={(e) => onDraftTextChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  if (isDictating) stopDictation();
                  if (!isGenerating) onSendMessage();
                }
              }}
              placeholder={
                isDictating
                  ? 'Bol kar likhein… (Listening)'
                  : attachment
                  ? 'Is attachment ke baare mein poochein...'
                  : 'Message URFI...'
              }
              className="flex-1 bg-transparent py-2.5 px-1.5 text-sm text-[var(--urfi-text)] placeholder:text-[var(--urfi-text-muted)] outline-none resize-none max-h-36"
            />

            <button
              type="button"
              onClick={handleToggleDictation}
              className={`min-h-[42px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors cursor-pointer shrink-0 ${
                isDictating
                  ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                  : 'text-[var(--urfi-text-muted)] hover:text-[var(--urfi-accent)] hover:bg-black/10'
              }`}
              title={isDictating ? 'Stop voice typing' : 'Voice to text'}
              aria-label={isDictating ? 'Stop voice typing' : 'Voice to text'}
            >
              {isDictating ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>

            {isGenerating ? (
              <button
                type="button"
                onClick={onStopGenerating}
                className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-[var(--urfi-text)] text-[var(--urfi-bg)] font-semibold transition-all active:scale-95 cursor-pointer shrink-0"
                title="Stop generating"
                aria-label="Stop generating"
              >
                <Square className="w-4 h-4 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (isDictating) stopDictation();
                  onSendMessage();
                }}
                disabled={!draftText.trim() && !attachment}
                className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-[var(--urfi-accent)] hover:bg-[var(--urfi-accent-hover)] text-[var(--urfi-accent-contrast)] font-semibold transition-all disabled:opacity-35 active:scale-95 cursor-pointer shrink-0"
                title="Send Message"
                aria-label="Send Message"
              >
                <Send className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Clear Chat Confirmation Modal */}
      {confirmClearOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-5 space-y-4 shadow-2xl">
            <h3 className="text-base font-semibold text-[var(--urfi-text)]">
              Clear Current Chat?
            </h3>
            <p className="text-xs text-[var(--urfi-text-muted)] leading-relaxed">
              Kya aap is conversation ke messages clear karna chahte hain?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="px-4 py-2 rounded-xl bg-[var(--urfi-surface)] text-xs font-medium text-[var(--urfi-text)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearChat();
                  setConfirmClearOpen(false);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 text-xs font-semibold text-white cursor-pointer"
              >
                Clear Chat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Export Chat (PDF / Text Summary) Modal */}
      {exportOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-5 space-y-4 shadow-2xl max-h-[90dvh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-[var(--urfi-text)]">
                  Export Conversation
                </h3>
                <p className="text-xs text-[var(--urfi-text-muted)] mt-0.5">
                  Clean PDF ya Text Summary file download karein ({messages.length} messages)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExportOpen(false)}
                className="p-1.5 rounded-lg text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] cursor-pointer"
                aria-label="Close export modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] cursor-pointer">
                <div>
                  <span className="text-xs font-semibold text-[var(--urfi-text)] block">
                    Include AI Summary
                  </span>
                  <span className="text-[11px] text-[var(--urfi-text-muted)]">
                    Key points aur overview shamil karein
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={includeAiSummary}
                  onChange={(e) => setIncludeAiSummary(e.target.checked)}
                  className="w-4 h-4 accent-[var(--urfi-accent)]"
                />
              </label>

              <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] cursor-pointer">
                <div>
                  <span className="text-xs font-semibold text-[var(--urfi-text)] block">
                    Include Full Transcript
                  </span>
                  <span className="text-[11px] text-[var(--urfi-text-muted)]">
                    Mukammal sawal aur jawab bhi file mein shamil karein
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={includeTranscript}
                  onChange={(e) => setIncludeTranscript(e.target.checked)}
                  className="w-4 h-4 accent-[var(--urfi-accent)]"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--urfi-text-muted)]">
                  Summary Preview
                </span>
                <button
                  type="button"
                  disabled={isSummarizing}
                  onClick={handleGeneratePreviewSummary}
                  className="text-[11px] font-medium text-[var(--urfi-accent)] hover:underline inline-flex items-center gap-1 disabled:opacity-45 cursor-pointer"
                >
                  {isSummarizing ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>Generating…</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3 h-3" />
                      <span>Generate AI Summary</span>
                    </>
                  )}
                </button>
              </div>
              <textarea
                rows={4}
                value={summaryPreview}
                onChange={(e) => setSummaryPreview(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] text-xs text-[var(--urfi-text)] outline-none focus:border-[var(--urfi-accent)] resize-y leading-relaxed"
              />
            </div>

            {exportStatus && (
              <div className="px-3 py-2 rounded-xl bg-[var(--urfi-accent-soft)] border border-[var(--urfi-accent)]/40 text-xs font-medium text-[var(--urfi-text)] flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-[var(--urfi-accent)] shrink-0" />
                <span className="truncate">{exportStatus}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                disabled={isSummarizing}
                onClick={() => handleRunExport('pdf')}
                className="min-h-[44px] px-3 rounded-xl bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-45 cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                <span>PDF File</span>
              </button>

              <button
                type="button"
                disabled={isSummarizing}
                onClick={() => handleRunExport('txt')}
                className="min-h-[44px] px-3 rounded-xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] text-[var(--urfi-text)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-45 cursor-pointer"
              >
                <FileText className="w-4 h-4 text-[var(--urfi-accent)]" />
                <span>Text (.txt)</span>
              </button>

              <button
                type="button"
                disabled={isSummarizing}
                onClick={() => handleRunExport('md')}
                className="min-h-[44px] px-3 rounded-xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] text-[var(--urfi-text)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-45 cursor-pointer"
              >
                <Download className="w-4 h-4 text-[var(--urfi-accent)]" />
                <span>Markdown</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SmartChatView;
