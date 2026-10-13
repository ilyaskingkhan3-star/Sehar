import React, { useState, useMemo } from 'react';
import { 
  Plus, 
  Search, 
  MessageSquare, 
  Trash2, 
  Edit3, 
  Check, 
  X, 
  Calendar, 
  PanelLeftClose, 
  Clock, 
  Sparkles,
  Settings,
  Pin
} from 'lucide-react';
import { Conversation } from '../types';
import Logo from './Logo';

interface ChatSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  conversations: Conversation[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onRenameConversation: (id: string, newTitle: string) => void;
  onDeleteConversation: (id: string) => void;
  onTogglePinConversation?: (id: string) => void;
  onClearAllConversations?: () => void;
}

export const ChatSidebar: React.FC<ChatSidebarProps> = ({
  isOpen,
  onClose,
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewChat,
  onRenameConversation,
  onDeleteConversation,
  onTogglePinConversation,
  onClearAllConversations
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Group conversations: Pinned first, then Today, Yesterday, Previous 7 Days, Older
  const groupedConversations = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfYesterday = startOfToday - 86400000;
    const startOf7DaysAgo = startOfToday - 7 * 86400000;

    const filtered = conversations.filter(c => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const titleMatch = c.title.toLowerCase().includes(q);
      const msgMatch = c.messages?.some(m => m.text.toLowerCase().includes(q));
      return titleMatch || msgMatch;
    });

    const groups: { [key: string]: Conversation[] } = {
      Pinned: [],
      Today: [],
      Yesterday: [],
      'Previous 7 Days': [],
      Older: []
    };

    filtered.forEach(c => {
      if (c.pinned) {
        groups.Pinned.push(c);
        return;
      }
      const time = c.updatedAt || c.createdAt || 0;
      if (time >= startOfToday) {
        groups.Today.push(c);
      } else if (time >= startOfYesterday) {
        groups.Yesterday.push(c);
      } else if (time >= startOf7DaysAgo) {
        groups['Previous 7 Days'].push(c);
      } else {
        groups.Older.push(c);
      }
    });

    return groups;
  }, [conversations, searchQuery]);

  const handleStartRename = (conv: Conversation, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(conv.id);
    setEditTitle(conv.title);
  };

  const handleSaveRename = (id: string, e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (editTitle.trim()) {
      onRenameConversation(id, editTitle.trim());
    }
    setEditingId(null);
  };

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isOpen && (
        <div 
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden animate-in fade-in duration-200"
          aria-hidden="true"
        />
      )}

      {/* Sidebar Panel */}
      <aside 
        className={`fixed top-0 bottom-0 left-0 z-40 w-72 sm:w-80 bg-[#070D1E]/95 backdrop-blur-2xl border-r border-[#00BFFF]/20 flex flex-col transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } select-none`}
      >
        {/* Top Header */}
        <div className="p-3.5 border-b border-white/10 flex items-center justify-between bg-[#0B1020]/60 shrink-0">
          <div className="flex items-center gap-2">
            <Logo size={26} />
            <span className="text-xs font-bold font-sans tracking-wider text-white">
              URFI <span className="text-[#00E5FF]">ILYAS AI</span>
            </span>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#9AA4B2] hover:text-white hover:bg-white/[0.05] transition-colors"
            title="Close sidebar"
            aria-label="Close sidebar"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        </div>

        {/* New Chat Primary Button */}
        <div className="p-3 shrink-0">
          <button
            onClick={() => {
              onNewChat();
              if (window.innerWidth < 1024) onClose();
            }}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#00BFFF] to-[#00E5FF] text-slate-950 font-bold text-xs shadow-[0_0_15px_rgba(0,191,255,0.35)] hover:shadow-[0_0_20px_rgba(0,229,255,0.5)] active:scale-98 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>New Chat</span>
          </button>
        </div>

        {/* Search Conversations Input */}
        <div className="px-3 pb-2 shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#9AA4B2] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search conversations..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#050816] border border-white/10 focus:border-[#00E5FF] text-xs text-white placeholder:text-slate-500 outline-none font-sans"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Grouped Conversations List */}
        <div className="flex-1 overflow-y-auto px-2 py-1 space-y-4 no-scrollbar">
          {conversations.length === 0 ? (
            <div className="py-12 text-center space-y-2 text-[#9AA4B2]">
              <MessageSquare className="w-6 h-6 mx-auto opacity-30 text-[#00E5FF]" />
              <p className="text-xs font-mono">No conversations yet</p>
              <p className="text-[10px] text-slate-500 font-sans">Start a new chat to see history</p>
            </div>
          ) : (
            (Object.entries(groupedConversations) as [string, Conversation[]][]).map(([groupName, groupItems]) => {
              if (groupItems.length === 0) return null;

              return (
                <div key={groupName} className="space-y-1">
                  {/* Category Header */}
                  <div className="px-2 py-1 flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[#9AA4B2] font-bold">
                    <Clock className="w-3 h-3 text-[#00E5FF]/70" />
                    <span>{groupName}</span>
                    <span className="text-slate-600 font-normal">({groupItems.length})</span>
                  </div>

                  {/* Conversation Items */}
                  <div className="space-y-0.5">
                    {groupItems.map(conv => {
                      const isActive = activeConversationId === conv.id;
                      const isEditing = editingId === conv.id;

                      return (
                        <div
                          key={conv.id}
                          onClick={() => {
                            if (!isEditing) {
                              onSelectConversation(conv.id);
                              if (window.innerWidth < 1024) onClose();
                            }
                          }}
                          className={`group relative flex items-center justify-between px-2.5 py-2 rounded-xl text-xs transition-all cursor-pointer ${
                            isActive
                              ? 'bg-[#00BFFF]/15 text-white border border-[#00BFFF]/35 shadow-[0_0_12px_rgba(0,191,255,0.2)] font-medium'
                              : 'text-slate-300 hover:text-white hover:bg-white/[0.04] border border-transparent'
                          }`}
                        >
                          {/* Title / Inline Edit */}
                          {isEditing ? (
                            <form 
                              onSubmit={(e) => handleSaveRename(conv.id, e)}
                              className="flex items-center gap-1 flex-1 min-w-0"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="text"
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                autoFocus
                                className="flex-1 px-1.5 py-0.5 text-xs bg-[#050816] border border-[#00E5FF] rounded text-white outline-none font-sans"
                              />
                              <button
                                type="submit"
                                className="p-1 text-emerald-400 hover:text-emerald-300"
                                title="Save"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="p-1 text-slate-400 hover:text-white"
                                title="Cancel"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </form>
                          ) : (
                            <>
                              <div className="flex items-center gap-2 min-w-0 flex-1 pr-1">
                                <MessageSquare className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#00E5FF]' : 'text-slate-500'}`} />
                                <span className="truncate font-sans text-xs">
                                  {conv.title || 'Conversation'}
                                </span>
                              </div>

                              {/* Hover Action Buttons */}
                              <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                                {onTogglePinConversation && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onTogglePinConversation(conv.id);
                                    }}
                                    className={`p-1 rounded transition-colors ${conv.pinned ? 'text-amber-400' : 'text-slate-400 hover:text-amber-300'}`}
                                    title={conv.pinned ? "Unpin chat" : "Pin chat"}
                                  >
                                    <Pin className="w-3 h-3" />
                                  </button>
                                )}
                                <button
                                  onClick={(e) => handleStartRename(conv, e)}
                                  className="p-1 rounded text-slate-400 hover:text-[#00E5FF] hover:bg-white/10 transition-colors"
                                  title="Rename conversation"
                                >
                                  <Edit3 className="w-3 h-3" />
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDeleteConfirmId(conv.id);
                                  }}
                                  className="p-1 rounded text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                                  title="Delete conversation"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Area */}
        <div className="p-3 border-t border-white/10 bg-[#0B1020]/60 shrink-0 flex items-center justify-between text-[11px] text-[#9AA4B2] font-mono">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>URFI Local Sync</span>
          </div>

          {conversations.length > 0 && onClearAllConversations && (
            <button
              onClick={() => {
                if (window.confirm('Are you sure you want to clear all chat history?')) {
                  onClearAllConversations();
                }
              }}
              className="text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
              title="Clear all conversations"
            >
              Clear all
            </button>
          )}
        </div>

        {/* Single Conversation Delete Confirmation Modal */}
        {deleteConfirmId && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-xs rounded-2xl bg-[#0B1020] border border-rose-500/30 p-4 space-y-3 shadow-2xl animate-in zoom-in-95">
              <h4 className="text-xs font-bold text-white font-mono uppercase tracking-wider">
                Delete Conversation?
              </h4>
              <p className="text-[11px] text-[#9AA4B2] font-sans">
                This will delete the conversation and its messages permanently from your device.
              </p>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  onClick={() => setDeleteConfirmId(null)}
                  className="px-2.5 py-1 rounded-lg text-xs text-[#9AA4B2] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    onDeleteConversation(deleteConfirmId);
                    setDeleteConfirmId(null);
                  }}
                  className="px-3 py-1 rounded-lg bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}
      </aside>
    </>
  );
};

export default ChatSidebar;
