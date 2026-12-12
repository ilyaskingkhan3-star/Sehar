import React, { useState, useMemo } from 'react';
import {
  Check,
  Edit3,
  MessageSquare,
  MessageSquarePlus,
  Pin,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { Conversation } from '../types';

interface HistoryViewProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onRenameConversation: (id: string, newTitle: string) => void;
  onDeleteConversation: (id: string) => void;
  onTogglePinConversation: (id: string) => void;
  onClearAllHistory: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewChat,
  onRenameConversation,
  onDeleteConversation,
  onTogglePinConversation,
  onClearAllHistory,
}) => {
  const [query, setQuery] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...conversations].sort((a, b) => {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      return b.updatedAt - a.updatedAt;
    });
    if (!q) return sorted;
    return sorted.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.text.toLowerCase().includes(q))
    );
  }, [conversations, query]);

  const grouped = useMemo(() => {
    const now = Date.now();
    const oneDay = 24 * 60 * 60 * 1000;
    const sevenDays = 7 * oneDay;

    const pinned: Conversation[] = [];
    const today: Conversation[] = [];
    const recent: Conversation[] = [];
    const older: Conversation[] = [];

    for (const c of filtered) {
      if (c.pinned) {
        pinned.push(c);
      } else if (now - c.updatedAt < oneDay) {
        today.push(c);
      } else if (now - c.updatedAt < sevenDays) {
        recent.push(c);
      } else {
        older.push(c);
      }
    }

    return [
      { label: 'Pinned', items: pinned },
      { label: 'Today', items: today },
      { label: 'Last 7 Days', items: recent },
      { label: 'Older', items: older },
    ].filter((g) => g.items.length > 0);
  }, [filtered]);

  const startRename = (conv: Conversation) => {
    setRenamingId(conv.id);
    setRenameDraft(conv.title);
  };

  const commitRename = () => {
    if (renamingId && renameDraft.trim()) {
      onRenameConversation(renamingId, renameDraft.trim());
    }
    setRenamingId(null);
    setRenameDraft('');
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1
              className="text-2xl sm:text-3xl font-semibold text-[var(--urfi-text)]"
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
            >
              Chat History
            </h1>
            <p className="text-xs sm:text-sm text-[var(--urfi-text-muted)]">
              Apni purani baatcheet search, rename, pin ya continue karein.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {conversations.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="min-h-[42px] px-3.5 rounded-xl bg-[var(--urfi-card)] hover:bg-rose-500/15 border border-[var(--urfi-border)] text-xs font-medium text-[var(--urfi-text-muted)] hover:text-rose-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                Clear All
              </button>
            )}
            <button
              type="button"
              onClick={onNewChat}
              className="min-h-[42px] px-4 rounded-xl bg-[var(--urfi-gold)] text-[#111114] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <MessageSquarePlus className="w-4 h-4" />
              <span>New Chat</span>
            </button>
          </div>
        </div>

        {/* Search Input */}
        <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] focus-within:border-[var(--urfi-gold)]">
          <Search className="w-4 h-4 text-[var(--urfi-gold)] shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search conversations or messages..."
            className="flex-1 bg-transparent text-sm text-[var(--urfi-text)] placeholder:text-[var(--urfi-text-muted)] outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1 text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Conversation Groups */}
        {grouped.length === 0 ? (
          <div className="rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-10 text-center space-y-3">
            <MessageSquare className="w-8 h-8 mx-auto text-[var(--urfi-gold)] opacity-75" />
            <h3 className="text-base font-semibold text-[var(--urfi-text)]">
              {query ? 'Koi conversation match nahi hui' : 'Abhi koi saved chat nahi hai'}
            </h3>
            <p className="text-xs text-[var(--urfi-text-muted)] max-w-sm mx-auto">
              Jab aap URFI ke saath naya chat shuru karenge to aapki guftagu yahan khud-ba-khud mehfooz ho jayegi.
            </p>
            <button
              type="button"
              onClick={onNewChat}
              className="px-5 py-2.5 rounded-xl bg-[var(--urfi-gold)] text-[#111114] text-xs font-semibold cursor-pointer"
            >
              Start a Conversation
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {grouped.map((group) => (
              <section key={group.label} className="space-y-2.5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--urfi-gold)] px-1">
                  {group.label}
                </h2>
                <div className="space-y-2">
                  {group.items.map((conv) => {
                    const isActive = conv.id === activeConversationId;
                    const lastMsg = conv.messages[conv.messages.length - 1];
                    const isRenaming = renamingId === conv.id;

                    return (
                      <div
                        key={conv.id}
                        className={`rounded-2xl p-3.5 sm:p-4 bg-[var(--urfi-card)] border transition-colors flex items-start justify-between gap-3 ${
                          isActive
                            ? 'border-[var(--urfi-gold)]'
                            : 'border-[var(--urfi-border-subtle)] hover:border-[var(--urfi-border)]'
                        }`}
                      >
                        <div className="flex-1 min-w-0">
                          {isRenaming ? (
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={renameDraft}
                                onChange={(e) => setRenameDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') commitRename();
                                  if (e.key === 'Escape') setRenamingId(null);
                                }}
                                autoFocus
                                className="flex-1 px-2.5 py-1.5 rounded-lg bg-black/25 border border-[var(--urfi-gold)] text-sm text-[var(--urfi-text)] outline-none"
                              />
                              <button
                                type="button"
                                onClick={commitRename}
                                className="p-2 rounded-lg bg-[var(--urfi-gold)] text-[#111114] cursor-pointer"
                                aria-label="Save title"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setRenamingId(null)}
                                className="p-2 rounded-lg bg-white/10 text-[var(--urfi-text)] cursor-pointer"
                                aria-label="Cancel rename"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onSelectConversation(conv.id)}
                              className="w-full text-left space-y-1 cursor-pointer"
                            >
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-[var(--urfi-text)] truncate">
                                  {conv.title || 'Untitled Chat'}
                                </span>
                                {isActive && (
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[var(--urfi-olive)] text-[#F5F0E8] shrink-0">
                                    Active
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[var(--urfi-text-muted)] line-clamp-1">
                                {lastMsg ? lastMsg.text : 'No messages yet'}
                              </p>
                              <p className="text-[11px] font-mono text-[var(--urfi-text-muted)] tabular-nums">
                                {conv.messages.length} messages ·{' '}
                                {new Date(conv.updatedAt).toLocaleDateString([], {
                                  month: 'short',
                                  day: 'numeric',
                                })}
                              </p>
                            </button>
                          )}
                        </div>

                        {!isRenaming && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onTogglePinConversation(conv.id)}
                              className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                                conv.pinned
                                  ? 'text-[var(--urfi-gold)] bg-[var(--urfi-olive)]'
                                  : 'text-[var(--urfi-text-muted)] hover:text-[var(--urfi-gold)] hover:bg-white/5'
                              }`}
                              title={conv.pinned ? 'Unpin' : 'Pin conversation'}
                              aria-label={conv.pinned ? 'Unpin' : 'Pin conversation'}
                            >
                              <Pin className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => startRename(conv)}
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[var(--urfi-text-muted)] hover:text-[var(--urfi-gold)] hover:bg-white/5 transition-colors cursor-pointer"
                              title="Rename conversation"
                              aria-label="Rename conversation"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteConversation(conv.id)}
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[var(--urfi-text-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                              title="Delete conversation"
                              aria-label="Delete conversation"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      {/* Clear All Confirmation Modal */}
      {confirmClearAll && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-5 space-y-4 shadow-2xl">
            <h3 className="text-base font-semibold text-[var(--urfi-text)]">
              Clear All Chat History?
            </h3>
            <p className="text-xs text-[var(--urfi-text-muted)] leading-relaxed">
              Is se aap ki tamam saved conversations hamesha ke liye delete ho jayengi.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="px-4 py-2 rounded-xl bg-white/10 text-xs font-medium text-[var(--urfi-text)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearAllHistory();
                  setConfirmClearAll(false);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 text-xs font-semibold text-white cursor-pointer"
              >
                Delete All
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HistoryView;
