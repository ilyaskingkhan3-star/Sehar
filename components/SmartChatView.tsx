import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  AudioLines,
  Check,
  Copy,
  Edit3,
  FileText,
  Globe,
  ImagePlus,
  MessageSquarePlus,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  X,
  Lock,
} from 'lucide-react';
import { Message, SmartVoiceState, UserProfile } from '../types';
import { MarkdownRenderer } from './MarkdownRenderer';
import { speakText } from '../services/speechService';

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
  onNewChat: () => void;
  onClearChat: () => void;
  onCopyMessage: (text: string) => void;
  onEditMessage: (messageId: string, newText: string, rerunAi: boolean) => void;
  onDeleteMessage: (messageId: string) => void;
  onRegenerateResponse: (assistantMessageId: string) => void;
  onQuickPrompt: (prompt: string) => void;
}

const CHAT_BG_STYLES: Record<string, React.CSSProperties> = {
  obsidian: {
    backgroundColor: 'var(--urfi-bg)',
  },
  'gold-glow': {
    backgroundColor: 'var(--urfi-bg)',
    backgroundImage:
      'radial-gradient(circle at 50% 0%, rgba(214, 183, 121, 0.12) 0%, transparent 62%)',
  },
  'olive-mist': {
    backgroundColor: 'var(--urfi-bg)',
    backgroundImage:
      'radial-gradient(circle at 80% 10%, rgba(38, 51, 38, 0.45) 0%, transparent 65%)',
  },
  'slate-minimal': {
    backgroundColor: 'var(--urfi-surface)',
  },
  'portrait-tint': {
    backgroundColor: 'var(--urfi-bg)',
    backgroundImage:
      'linear-gradient(180deg, rgba(214, 183, 121, 0.08) 0%, rgba(38, 51, 38, 0.12) 55%, transparent 100%)',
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
  onNewChat,
  onClearChat,
  onEditMessage,
  onDeleteMessage,
  onRegenerateResponse,
  onQuickPrompt,
}) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!searchQuery.trim()) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, streamingText, searchQuery]);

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

  const chatBgStyle = CHAT_BG_STYLES[profile.chatBackground || 'obsidian'] || CHAT_BG_STYLES.obsidian;

  return (
    <div
      className="flex-1 flex flex-col min-h-0 w-full transition-colors duration-300"
      style={chatBgStyle}
    >
      {/* Top Smart Chat Toolbar */}
      <div className="shrink-0 border-b border-[var(--urfi-border-subtle)] bg-[var(--urfi-header-bg)] px-3 sm:px-6 py-2.5">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={portraitUrl}
              alt="URFI"
              className="w-9 h-9 rounded-full object-cover object-[50%_15%] border border-[var(--urfi-gold)]/50 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-[var(--urfi-text)] truncate">
                  {conversationTitle || 'New Conversation'}
                </h2>
                {profile.temporaryChat && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-[var(--urfi-olive)] text-[#F5F0E8] shrink-0">
                    <Lock className="w-2.5 h-2.5" />
                    Private
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[var(--urfi-text-muted)] truncate">
                URFI • {profile.language === 'ur' ? 'Urdu' : profile.language === 'roman-ur' ? 'Roman Urdu' : profile.language === 'hi' ? 'Hindi' : profile.language === 'sd' ? 'Sindhi' : 'English'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                searchOpen
                  ? 'bg-[var(--urfi-gold)] text-[#111114]'
                  : 'text-[var(--urfi-text-muted)] hover:text-[var(--urfi-gold)] hover:bg-white/5'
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
                  ? 'bg-[var(--urfi-gold)] text-[#111114]'
                  : 'text-[var(--urfi-text-muted)] hover:text-[var(--urfi-gold)] hover:bg-white/5'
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
                  ? 'bg-[var(--urfi-olive)] text-[#F5F0E8] border border-[var(--urfi-gold)]/40'
                  : 'text-[var(--urfi-text-muted)] hover:text-[var(--urfi-gold)] hover:bg-white/5'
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
                  ? 'bg-[var(--urfi-olive)] text-[#F5F0E8]'
                  : 'text-[var(--urfi-text-muted)] hover:text-[var(--urfi-gold)] hover:bg-white/5'
              }`}
              title="Live Listen"
              aria-label="Live Listen"
            >
              <AudioLines className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onNewChat}
              className="min-h-[38px] px-2.5 flex items-center gap-1.5 rounded-xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)] text-xs font-medium text-[var(--urfi-text)] transition-colors cursor-pointer whitespace-nowrap"
              title="New Chat"
            >
              <MessageSquarePlus className="w-3.5 h-3.5 text-[var(--urfi-gold)]" />
              <span className="hidden sm:inline">New Chat</span>
            </button>

            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[var(--urfi-text-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                title="Clear Chat"
                aria-label="Clear Chat"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Search In Conversation Bar */}
        {searchOpen && (
          <div className="max-w-4xl mx-auto mt-2.5 flex items-center gap-2 bg-[var(--urfi-card)] border border-[var(--urfi-border)] rounded-xl px-3 py-2">
            <Search className="w-4 h-4 text-[var(--urfi-gold)] shrink-0" />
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
      <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4">
        <div className="max-w-3xl mx-auto space-y-4">
          {apiError && (
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[var(--urfi-card)] border border-rose-400/40 text-xs text-[var(--urfi-text)]">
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
              <div className="w-16 h-16 rounded-2xl overflow-hidden border border-[var(--urfi-gold)]/45 shadow-lg">
                <img
                  src={portraitUrl}
                  alt="URFI"
                  className="w-full h-full object-cover object-[50%_15%]"
                />
              </div>
              <div className="space-y-1.5 max-w-md">
                <h3
                  className="text-2xl font-semibold text-[var(--urfi-text)]"
                  style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                >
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
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-lg pt-2">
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
                      className="p-3 rounded-2xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)] text-left text-xs text-[var(--urfi-text)] transition-colors cursor-pointer"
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

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} group`}
                  >
                    <div
                      className={`max-w-[92%] sm:max-w-[84%] rounded-2xl px-4 py-3 border transition-colors ${
                        isUser
                          ? 'bg-[var(--urfi-olive)] text-[#F5F0E8] border-[var(--urfi-gold)]/30 rounded-br-sm'
                          : 'bg-[var(--urfi-card)] text-[var(--urfi-text)] border-[var(--urfi-border)] rounded-bl-sm'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4 mb-1.5">
                        <span
                          className={`text-[11px] font-semibold tracking-wide ${
                            isUser ? 'text-[#E9D19E]' : 'text-[var(--urfi-gold)]'
                          }`}
                        >
                          {isUser ? profile.name || 'Ilyas' : 'URFI'}
                        </span>
                        <span
                          className={`text-[10px] font-mono tabular-nums ${
                            isUser ? 'text-[#D6DFD6]' : 'text-[var(--urfi-text-muted)]'
                          }`}
                        >
                          {new Date(msg.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                          {msg.editedAt ? ' · edited' : ''}
                        </span>
                      </div>

                      {msg.media?.type === 'image' && msg.media.url && (
                        <div className="mb-2.5 rounded-xl overflow-hidden border border-white/10 max-w-xs">
                          <img
                            src={msg.media.url}
                            alt={msg.media.name || 'Attached image'}
                            className="w-full max-h-60 object-cover"
                          />
                        </div>
                      )}

                      {msg.media?.type === 'file' && (
                        <div className="mb-2 inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-black/25 border border-white/10 text-xs">
                          <FileText className="w-3.5 h-3.5 text-[var(--urfi-gold)] shrink-0" />
                          <span className="truncate max-w-[220px]">{msg.media.name || 'Document'}</span>
                        </div>
                      )}

                      {isEditingThis ? (
                        <div className="space-y-2.5 min-w-[240px] sm:min-w-[340px]">
                          <textarea
                            value={editingDraft}
                            onChange={(e) => setEditingDraft(e.target.value)}
                            rows={3}
                            className="w-full p-2.5 rounded-xl bg-black/30 border border-[var(--urfi-gold)]/45 text-sm text-[#F5F0E8] outline-none resize-y"
                          />
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="px-3 py-1.5 rounded-lg bg-white/10 text-xs text-[#F5F0E8] cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => submitEdit(false)}
                              className="px-3 py-1.5 rounded-lg bg-white/15 text-xs font-medium text-[#F5F0E8] cursor-pointer"
                            >
                              Save Only
                            </button>
                            <button
                              type="button"
                              onClick={() => submitEdit(true)}
                              className="px-3 py-1.5 rounded-lg bg-[#D6B779] text-xs font-semibold text-[#111114] cursor-pointer"
                            >
                              Save &amp; Resend
                            </button>
                          </div>
                        </div>
                      ) : isUser ? (
                        <p
                          className="whitespace-pre-wrap leading-relaxed"
                          style={{ fontSize: 'var(--urfi-chat-font-size, 15px)' }}
                        >
                          {msg.text}
                        </p>
                      ) : (
                        <MarkdownRenderer content={msg.text} highlightQuery={searchQuery} />
                      )}

                      {msg.sources && msg.sources.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-white/10 flex flex-wrap gap-1.5">
                          {msg.sources.map((src, i) => (
                            <a
                              key={i}
                              href={src.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-black/20 hover:bg-black/35 border border-[var(--urfi-border)] text-[11px] text-[var(--urfi-gold)] transition-colors"
                            >
                              <Globe className="w-3 h-3 shrink-0" />
                              <span className="truncate max-w-[180px]">{src.title}</span>
                            </a>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Message Action Bar (Copy / Edit / Regenerate / Speak / Delete) */}
                    {!isEditingThis && (
                      <div className="flex items-center gap-1 mt-1 px-1">
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.id, msg.text)}
                          className="p-1.5 rounded-lg text-[var(--urfi-text-muted)] hover:text-[var(--urfi-gold)] hover:bg-white/5 transition-colors cursor-pointer"
                          title="Copy message"
                          aria-label="Copy message"
                        >
                          {copiedId === msg.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>

                        {!isUser && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                speakText(
                                  msg.text,
                                  profile.language,
                                  profile.voice,
                                  profile.speechRate || 1.0,
                                  profile.voicePitch || 1.05
                                )
                              }
                              className="p-1.5 rounded-lg text-[var(--urfi-text-muted)] hover:text-[var(--urfi-gold)] hover:bg-white/5 transition-colors cursor-pointer"
                              title="Read aloud"
                              aria-label="Read aloud"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={isGenerating}
                              onClick={() => onRegenerateResponse(msg.id)}
                              className="p-1.5 rounded-lg text-[var(--urfi-text-muted)] hover:text-[var(--urfi-gold)] hover:bg-white/5 transition-colors cursor-pointer disabled:opacity-40"
                              title="Regenerate answer"
                              aria-label="Regenerate answer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}

                        {isUser && (
                          <button
                            type="button"
                            onClick={() => startEdit(msg)}
                            className="p-1.5 rounded-lg text-[var(--urfi-text-muted)] hover:text-[var(--urfi-gold)] hover:bg-white/5 transition-colors cursor-pointer"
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
                <div className="flex flex-col items-start">
                  <div className="max-w-[92%] sm:max-w-[84%] rounded-2xl rounded-bl-sm px-4 py-3 bg-[var(--urfi-card)] text-[var(--urfi-text)] border border-[var(--urfi-border)]">
                    <span className="block text-[11px] font-semibold tracking-wide mb-1.5 text-[var(--urfi-gold)]">
                      URFI
                    </span>
                    {streamingText ? (
                      <MarkdownRenderer content={streamingText} />
                    ) : (
                      <p className="text-sm text-[var(--urfi-text-muted)]">
                        Jawab tayyar kar rahi hoon...
                      </p>
                    )}
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </>
          )}
        </div>
      </div>

      {/* Bottom Composer */}
      <div className="shrink-0 border-t border-[var(--urfi-border-subtle)] bg-[var(--urfi-header-bg)] px-3 sm:px-6 py-3">
        <div className="max-w-3xl mx-auto space-y-2">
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
                  <div className="w-8 h-8 rounded-lg bg-[var(--urfi-olive)] flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4 text-[#D6B779]" />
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

          <div className="flex items-end gap-2 rounded-2xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] focus-within:border-[var(--urfi-gold)] p-1.5">
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              className="min-h-[44px] min-w-[42px] flex items-center justify-center rounded-xl text-[var(--urfi-text-muted)] hover:text-[var(--urfi-gold)] hover:bg-white/5 transition-colors cursor-pointer shrink-0"
              title="Attach Image"
              aria-label="Attach Image"
            >
              <ImagePlus className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => docInputRef.current?.click()}
              className="min-h-[44px] min-w-[42px] flex items-center justify-center rounded-xl text-[var(--urfi-text-muted)] hover:text-[var(--urfi-gold)] hover:bg-white/5 transition-colors cursor-pointer shrink-0"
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
                  onSendMessage();
                }
              }}
              placeholder={
                attachment
                  ? 'Is attachment ke baare mein poochein...'
                  : 'Message URFI...'
              }
              className="flex-1 bg-transparent py-2.5 px-1 text-sm text-[var(--urfi-text)] placeholder:text-[var(--urfi-text-muted)] outline-none resize-none max-h-32"
            />

            <button
              type="button"
              onClick={() => onSendMessage()}
              disabled={(!draftText.trim() && !attachment) || isGenerating}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[var(--urfi-gold)] text-[#111114] font-semibold transition-all disabled:opacity-35 active:scale-95 cursor-pointer shrink-0"
              title="Send Message"
              aria-label="Send Message"
            >
              <Send className="w-4 h-4" />
            </button>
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
                className="px-4 py-2 rounded-xl bg-white/10 text-xs font-medium text-[var(--urfi-text)] cursor-pointer"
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
    </div>
  );
};

export default SmartChatView;
