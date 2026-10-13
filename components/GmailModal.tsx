import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  X, 
  Search, 
  RefreshCw, 
  Mail, 
  Send, 
  Trash2, 
  Star, 
  Reply, 
  Sparkles, 
  AlertTriangle, 
  Check, 
  ExternalLink, 
  Inbox, 
  FileText, 
  Clock, 
  ArrowLeft,
  Paperclip,
  CheckCircle2,
  MailCheck,
  Eye,
  LogOut,
  ShieldCheck,
  ChevronRight
} from 'lucide-react';
import { User } from 'firebase/auth';
import { 
  googleSignIn, 
  googleSignOut, 
  getAccessToken, 
  initDriveAuth 
} from '../services/googleDriveService';
import { 
  listGmailMessages, 
  getGmailMessage, 
  sendGmailMessage, 
  trashGmailMessage, 
  deleteGmailMessage, 
  markGmailAsRead, 
  markGmailAsUnread, 
  toggleStarGmailMessage, 
  getGmailProfile,
  GmailMessageSummary,
  GmailMessageDetail,
  GmailProfile
} from '../services/gmailService';
import { askGemini } from '../services/geminiService';
import { UserProfile } from '../types';

interface GmailModalProps {
  isOpen: boolean;
  onClose: () => void;
  userProfile?: UserProfile;
  onAskUrfiAboutEmail?: (subject: string, snippet: string) => void;
}

export const GmailModal: React.FC<GmailModalProps> = ({
  isOpen,
  onClose,
  userProfile,
  onAskUrfiAboutEmail
}) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [hasToken, setHasToken] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [gmailProfile, setGmailProfile] = useState<GmailProfile | null>(null);

  // Messages list state
  const [activeFolder, setActiveFolder] = useState<'INBOX' | 'STARRED' | 'SENT' | 'DRAFT' | 'TRASH'>('INBOX');
  const [messages, setMessages] = useState<GmailMessageSummary[]>([]);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMessage, setSelectedMessage] = useState<GmailMessageDetail | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  // Status & Feedback
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Compose State
  const [isComposing, setIsComposing] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isAiDrafting, setIsAiDrafting] = useState(false);

  // Destructive Delete Confirmation Modal (MANDATORY REQUIREMENT)
  const [messageToDelete, setMessageToDelete] = useState<GmailMessageSummary | GmailMessageDetail | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Check auth state
  useEffect(() => {
    const unsub = initDriveAuth(
      (user, token) => {
        setCurrentUser(user);
        setHasToken(!!token);
      },
      () => {
        setCurrentUser(null);
        setHasToken(false);
        setGmailProfile(null);
      }
    );
    return () => unsub();
  }, []);

  const showStatus = (type: 'success' | 'error', text: string) => {
    setStatusMsg({ type, text });
    setTimeout(() => setStatusMsg(null), 4000);
  };

  // Load Gmail messages
  const loadMessages = useCallback(async (folder = activeFolder, query = searchQuery) => {
    setIsLoadingMessages(true);
    try {
      let q = query.trim();
      const labelIds: string[] = [];

      if (folder === 'INBOX') {
        labelIds.push('INBOX');
      } else if (folder === 'STARRED') {
        labelIds.push('STARRED');
      } else if (folder === 'SENT') {
        labelIds.push('SENT');
      } else if (folder === 'DRAFT') {
        labelIds.push('DRAFT');
      } else if (folder === 'TRASH') {
        labelIds.push('TRASH');
      }

      const res = await listGmailMessages({
        q: q || undefined,
        labelIds: labelIds.length > 0 ? labelIds : undefined,
        maxResults: 20
      });

      setMessages(res.messages);

      // Load profile info if not loaded
      if (!gmailProfile) {
        try {
          const prof = await getGmailProfile();
          setGmailProfile(prof);
        } catch (_) {}
      }
    } catch (err: any) {
      console.error('Error loading Gmail messages:', err);
      showStatus('error', err.message || 'Failed to load emails');
    } finally {
      setIsLoadingMessages(false);
    }
  }, [activeFolder, searchQuery, gmailProfile]);

  useEffect(() => {
    if (isOpen && hasToken) {
      loadMessages();
    }
  }, [isOpen, hasToken, activeFolder, loadMessages]);

  const handleSignIn = async () => {
    setIsLoggingIn(true);
    try {
      const res = await googleSignIn();
      setCurrentUser(res.user);
      setHasToken(true);
      showStatus('success', 'Connected to Gmail!');
      loadMessages('INBOX', '');
    } catch (err: any) {
      showStatus('error', err.message || 'Google Sign-In failed');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await googleSignOut();
      setCurrentUser(null);
      setHasToken(false);
      setMessages([]);
      setSelectedMessage(null);
      showStatus('success', 'Disconnected from Gmail');
    } catch (err: any) {
      showStatus('error', err.message || 'Sign out failed');
    }
  };

  // Open full email detail
  const handleOpenMessage = async (summary: GmailMessageSummary) => {
    setIsLoadingDetail(true);
    try {
      const detail = await getGmailMessage(summary.id);
      setSelectedMessage(detail);

      // Mark as read in background if unread
      if (summary.isUnread) {
        markGmailAsRead(summary.id);
        setMessages(prev => prev.map(m => m.id === summary.id ? { ...m, isUnread: false } : m));
      }
    } catch (err: any) {
      showStatus('error', err.message || 'Failed to open message');
    } finally {
      setIsLoadingDetail(false);
    }
  };

  // Toggle Star
  const handleToggleStar = async (msg: GmailMessageSummary, e: React.MouseEvent) => {
    e.stopPropagation();
    const newStar = !msg.isStarred;
    setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, isStarred: newStar } : m));
    if (selectedMessage && selectedMessage.id === msg.id) {
      setSelectedMessage({ ...selectedMessage, isStarred: newStar });
    }
    try {
      await toggleStarGmailMessage(msg.id, msg.isStarred);
    } catch (err) {
      // Revert on error
      setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, isStarred: msg.isStarred } : m));
    }
  };

  // Send Email
  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeTo.trim()) {
      showStatus('error', 'Please specify a recipient email address.');
      return;
    }

    setIsSending(true);
    try {
      await sendGmailMessage({
        to: composeTo.trim(),
        subject: composeSubject.trim() || '(No Subject)',
        body: composeBody.trim()
      });

      showStatus('success', `Email sent successfully to ${composeTo}!`);
      setIsComposing(false);
      setComposeTo('');
      setComposeSubject('');
      setComposeBody('');
      // Reload sent or current folder
      loadMessages();
    } catch (err: any) {
      showStatus('error', err.message || 'Failed to send email');
    } finally {
      setIsSending(false);
    }
  };

  // AI Draft Assistance with URFI ILYAS
  const handleAiDraft = async () => {
    if (!composeSubject.trim() && !composeBody.trim() && !composeTo.trim()) {
      showStatus('error', 'Please enter a subject or recipient to guide URFI on what to draft.');
      return;
    }

    setIsAiDrafting(true);
    try {
      const prompt = `Please draft a polite, professional, and articulate email based on the following details:
Recipient: ${composeTo || 'Colleague / Friend'}
Subject: ${composeSubject || 'Important update'}
Current draft / notes: ${composeBody || 'Draft an appropriate warm message'}

Respond ONLY with the email body text. Do not include subject or placeholder greetings like "[Your Name]". Sign off naturally as "${userProfile?.name || 'Ilyas'}".`;

      const fallbackProfile: UserProfile = userProfile || {
        name: 'Ilyas',
        language: 'roman-ur',
        theme: 'ilyas-cyber',
        voice: 'Kore',
        speechRate: 1.0,
        voicePitch: 1.0,
        autoSpeak: false,
        favoriteTopics: ['General']
      };

      const aiResponse = await askGemini({
        prompt,
        profile: fallbackProfile,
        useSearch: false
      });

      if (aiResponse.text) {
        setComposeBody(aiResponse.text.trim());
        showStatus('success', 'URFI drafted your email message!');
      }
    } catch (err: any) {
      showStatus('error', err.message || 'AI drafting error');
    } finally {
      setIsAiDrafting(false);
    }
  };

  // AI Summarize Email
  const handleAiSummarize = () => {
    if (!selectedMessage) return;
    if (onAskUrfiAboutEmail) {
      onAskUrfiAboutEmail(selectedMessage.subject, selectedMessage.snippet || selectedMessage.bodyText);
      onClose();
    }
  };

  // Execute Destructive Delete / Trash
  const handleConfirmDelete = async () => {
    if (!messageToDelete) return;
    setIsDeleting(true);
    try {
      await trashGmailMessage(messageToDelete.id);
      showStatus('success', 'Email moved to Trash.');
      setMessages(prev => prev.filter(m => m.id !== messageToDelete.id));
      if (selectedMessage && selectedMessage.id === messageToDelete.id) {
        setSelectedMessage(null);
      }
      setMessageToDelete(null);
    } catch (err: any) {
      showStatus('error', err.message || 'Failed to trash email');
    } finally {
      setIsDeleting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 select-none animate-in fade-in duration-200">
      <div className="w-full max-w-4xl max-h-[90vh] rounded-3xl bg-[#0B1020]/95 backdrop-blur-2xl border border-[#00BFFF]/30 shadow-2xl flex flex-col overflow-hidden text-white">
        
        {/* Header - Master Design System Styled */}
        <div className="p-3.5 sm:p-4 border-b border-white/10 flex items-center justify-between bg-[#0B1020]/80 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-gradient-to-tr from-[#00BFFF]/20 to-[#00E5FF]/20 border border-[#00BFFF]/40 text-[#00E5FF] shadow-[0_0_12px_rgba(0,191,255,0.3)]">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm sm:text-base font-bold tracking-wider text-white uppercase font-sans">
                  GMAIL <span className="text-[#00E5FF]">WORKSPACE</span>
                </h2>
                <span className="px-1.5 py-0.2 rounded text-[8.5px] font-mono font-bold bg-[#00BFFF]/15 text-[#00E5FF] border border-[#00BFFF]/30">
                  OFFICIAL
                </span>
              </div>
              <p className="text-[10px] text-[#9AA4B2] font-mono">
                {currentUser?.email ? `${currentUser.email} • Connected` : 'Google Workspace Real-Time Integration'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {hasToken && (
              <button
                onClick={() => setIsComposing(true)}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-tr from-[#00BFFF] to-[#00E5FF] text-slate-950 font-bold text-xs shadow-[0_0_15px_rgba(0,191,255,0.4)] hover:scale-105 active:scale-95 transition-all"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Compose</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="p-2 rounded-xl text-[#9AA4B2] hover:text-white hover:bg-white/[0.05] border border-white/5 transition-all active:scale-95"
              title="Close Gmail"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Status Toast */}
        {statusMsg && (
          <div className={`px-4 py-2 text-xs font-mono flex items-center justify-between border-b ${
            statusMsg.type === 'success' 
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' 
              : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
          }`}>
            <span>{statusMsg.text}</span>
            <button onClick={() => setStatusMsg(null)} className="opacity-70 hover:opacity-100">✕</button>
          </div>
        )}

        {/* Body Area */}
        {!hasToken ? (
          /* Sign In Screen with Official Google Button */
          <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-[#00BFFF]/10 border border-[#00BFFF]/30 flex items-center justify-center text-[#00E5FF] shadow-[0_0_20px_rgba(0,191,255,0.25)]">
              <Mail className="w-8 h-8" />
            </div>

            <div className="max-w-md space-y-1">
              <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
                Connect your Google Account to access Gmail
              </h3>
              <p className="text-xs text-[#9AA4B2] font-sans leading-relaxed">
                View your emails, draft responses with URFI ILYAS, and send messages securely with your permission.
              </p>
            </div>

            {/* Official Style Sign In with Google Button as mandated by SKILL.md */}
            <button
              onClick={handleSignIn}
              disabled={isLoggingIn}
              className="flex items-center gap-3 px-5 py-2.5 rounded-xl bg-white text-slate-900 font-medium text-xs sm:text-sm hover:bg-slate-100 active:scale-95 transition-all shadow-lg hover:shadow-xl cursor-pointer disabled:opacity-50"
            >
              <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-5 h-5">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                <path fill="none" d="M0 0h48v48H0z"></path>
              </svg>
              <span>{isLoggingIn ? 'Connecting to Google...' : 'Sign in with Google'}</span>
            </button>
          </div>
        ) : (
          /* Main Gmail Client Interface */
          <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
            {/* Sidebar navigation */}
            <div className="w-full md:w-56 p-3 border-b md:border-b-0 md:border-r border-white/10 bg-[#070d1e]/60 flex md:flex-col justify-between shrink-0 overflow-x-auto md:overflow-y-auto">
              <div className="space-y-1 w-full flex md:flex-col gap-1 md:gap-0">
                <button
                  onClick={() => setIsComposing(true)}
                  className="sm:hidden flex items-center justify-center p-2 rounded-xl bg-gradient-to-tr from-[#00BFFF] to-[#00E5FF] text-slate-950 font-bold text-xs shrink-0"
                  title="Compose"
                >
                  <Send className="w-4 h-4" />
                </button>

                {[
                  { id: 'INBOX', label: 'Inbox', icon: Inbox },
                  { id: 'STARRED', label: 'Starred', icon: Star },
                  { id: 'SENT', label: 'Sent', icon: Send },
                  { id: 'DRAFT', label: 'Drafts', icon: FileText },
                  { id: 'TRASH', label: 'Trash', icon: Trash2 },
                ].map(item => {
                  const Icon = item.icon;
                  const isActive = activeFolder === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setActiveFolder(item.id as any);
                        setSelectedMessage(null);
                      }}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-mono transition-all w-full text-left shrink-0 ${
                        isActive
                          ? 'bg-[#00BFFF]/15 text-[#00E5FF] border border-[#00BFFF]/30 shadow-[0_0_12px_rgba(0,191,255,0.2)] font-bold'
                          : 'text-[#9AA4B2] hover:text-white hover:bg-white/[0.04] border border-transparent'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="hidden md:flex items-center justify-between pt-3 border-t border-white/10 mt-auto">
                <div className="flex items-center gap-1.5 text-[10px] text-[#9AA4B2] font-mono truncate max-w-[130px]">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="truncate">{currentUser?.email}</span>
                </div>
                <button
                  onClick={handleSignOut}
                  className="p-1.5 rounded-lg text-[#9AA4B2] hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                  title="Sign Out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Main Email Pane */}
            <div className="flex-1 flex flex-col min-h-0 bg-[#050816]/70">
              {/* Search & Actions Bar */}
              <div className="p-3 border-b border-white/10 flex items-center gap-2 bg-[#0B1020]/40">
                <div className="flex-1 relative">
                  <Search className="w-3.5 h-3.5 text-[#9AA4B2] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && loadMessages()}
                    placeholder="Search messages by sender, subject, keywords..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#050816] border border-white/10 focus:border-[#00E5FF] text-xs text-white outline-none font-sans"
                  />
                </div>

                <button
                  onClick={() => loadMessages()}
                  disabled={isLoadingMessages}
                  className="p-2 rounded-xl text-[#9AA4B2] hover:text-white hover:bg-white/[0.05] border border-white/10 transition-all active:scale-95 disabled:opacity-50"
                  title="Refresh"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingMessages ? 'animate-spin text-[#00E5FF]' : ''}`} />
                </button>
              </div>

              {/* Message List or Detail View */}
              <div className="flex-1 overflow-y-auto no-scrollbar p-3">
                {selectedMessage ? (
                  /* Detailed Email View */
                  <div className="space-y-4 animate-in fade-in duration-200">
                    <div className="flex items-center justify-between pb-3 border-b border-white/10">
                      <button
                        onClick={() => setSelectedMessage(null)}
                        className="flex items-center gap-1.5 text-xs font-mono text-[#00E5FF] hover:text-white transition-colors"
                      >
                        <ArrowLeft className="w-4 h-4" />
                        <span>Back to list</span>
                      </button>

                      <div className="flex items-center gap-2">
                        {/* Ask URFI Button */}
                        <button
                          onClick={handleAiSummarize}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#00BFFF]/10 hover:bg-[#00BFFF]/20 border border-[#00BFFF]/30 text-[10px] font-mono text-[#00E5FF] font-semibold transition-all"
                          title="Ask URFI to summarize this email"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>Summarize with URFI</span>
                        </button>

                        {/* Reply Button */}
                        <button
                          onClick={() => {
                            setComposeTo(selectedMessage.from);
                            setComposeSubject(`Re: ${selectedMessage.subject.replace(/^Re:\s*/i, '')}`);
                            setIsComposing(true);
                          }}
                          className="p-1.5 rounded-lg text-[#9AA4B2] hover:text-white hover:bg-white/10 transition-colors"
                          title="Reply"
                        >
                          <Reply className="w-4 h-4" />
                        </button>

                        {/* Delete Button */}
                        <button
                          onClick={() => setMessageToDelete(selectedMessage)}
                          className="p-1.5 rounded-lg text-[#9AA4B2] hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                          title="Move to Trash"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
                        {selectedMessage.subject}
                      </h3>

                      <div className="flex items-center justify-between text-xs text-[#9AA4B2] font-mono pb-2 border-b border-white/5">
                        <div>
                          <span className="text-white font-medium">From:</span> {selectedMessage.from}
                        </div>
                        <span className="text-[10px]">{selectedMessage.date}</span>
                      </div>
                    </div>

                    {/* Email Body */}
                    <div className="p-4 rounded-2xl bg-[#0B1020]/90 border border-white/10 text-xs sm:text-sm text-slate-200 font-sans whitespace-pre-wrap leading-relaxed select-text">
                      {selectedMessage.bodyText || selectedMessage.snippet}
                    </div>
                  </div>
                ) : isLoadingMessages ? (
                  <div className="py-16 text-center space-y-2">
                    <RefreshCw className="w-6 h-6 text-[#00E5FF] animate-spin mx-auto" />
                    <p className="text-xs text-[#9AA4B2] font-mono">Loading emails...</p>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="py-16 text-center space-y-2 text-[#9AA4B2]">
                    <Mail className="w-8 h-8 mx-auto opacity-40 text-[#00E5FF]" />
                    <p className="text-xs font-mono">No messages found in {activeFolder.toLowerCase()}.</p>
                  </div>
                ) : (
                  /* Messages List */
                  <div className="space-y-1.5">
                    {messages.map(msg => (
                      <div
                        key={msg.id}
                        onClick={() => handleOpenMessage(msg)}
                        className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 group ${
                          msg.isUnread
                            ? 'bg-[#0B1020]/95 border-[#00BFFF]/40 shadow-[0_2px_12px_rgba(0,191,255,0.15)]'
                            : 'bg-[#0B1020]/60 border-white/5 hover:border-white/20'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <button
                            onClick={(e) => handleToggleStar(msg, e)}
                            className="mt-0.5 text-[#9AA4B2] hover:text-amber-400 transition-colors shrink-0"
                          >
                            <Star className={`w-3.5 h-3.5 ${msg.isStarred ? 'fill-amber-400 text-amber-400' : ''}`} />
                          </button>

                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center justify-between gap-2">
                              <h4 className={`text-xs truncate ${msg.isUnread ? 'font-bold text-white' : 'text-slate-300 font-medium'}`}>
                                {msg.from.replace(/<.*?>/, '').trim()}
                              </h4>
                              <span className="text-[10px] text-[#9AA4B2] font-mono shrink-0">
                                {msg.date ? new Date(msg.timestamp).toLocaleDateString() : ''}
                              </span>
                            </div>

                            <p className={`text-xs truncate ${msg.isUnread ? 'text-[#00E5FF] font-semibold' : 'text-slate-400'}`}>
                              {msg.subject}
                            </p>

                            <p className="text-[11px] text-[#9AA4B2] truncate font-sans">
                              {msg.snippet}
                            </p>
                          </div>
                        </div>

                        <ChevronRight className="w-4 h-4 text-[#9AA4B2] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Compose Email Modal */}
        {isComposing && (
          <div className="fixed inset-0 z-60 bg-black/80 backdrop-blur-md flex items-center justify-center p-3">
            <div className="w-full max-w-lg rounded-2xl bg-[#0B1020] border border-[#00BFFF]/30 shadow-2xl p-4 sm:p-5 space-y-3.5 animate-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                <div className="flex items-center gap-2">
                  <Send className="w-4 h-4 text-[#00E5FF]" />
                  <h3 className="text-xs font-mono font-bold text-white uppercase tracking-wider">
                    NEW EMAIL MESSAGE
                  </h3>
                </div>
                <button
                  onClick={() => setIsComposing(false)}
                  className="p-1 rounded-lg text-[#9AA4B2] hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSend} className="space-y-3">
                <div>
                  <label className="text-[10px] font-mono uppercase text-[#9AA4B2] font-bold block mb-1">
                    To (Recipient Email)
                  </label>
                  <input
                    type="email"
                    value={composeTo}
                    onChange={(e) => setComposeTo(e.target.value)}
                    placeholder="name@example.com"
                    required
                    className="w-full px-3 py-2 rounded-xl bg-[#050816] border border-white/10 focus:border-[#00E5FF] text-xs text-white outline-none font-sans"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-mono uppercase text-[#9AA4B2] font-bold block mb-1">
                    Subject
                  </label>
                  <input
                    type="text"
                    value={composeSubject}
                    onChange={(e) => setComposeSubject(e.target.value)}
                    placeholder="Email subject..."
                    className="w-full px-3 py-2 rounded-xl bg-[#050816] border border-white/10 focus:border-[#00E5FF] text-xs text-white outline-none font-sans"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[10px] font-mono uppercase text-[#9AA4B2] font-bold">
                      Message Body
                    </label>
                    <button
                      type="button"
                      onClick={handleAiDraft}
                      disabled={isAiDrafting}
                      className="flex items-center gap-1 text-[10px] font-mono text-[#00E5FF] hover:text-white font-semibold transition-colors disabled:opacity-50"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{isAiDrafting ? 'Drafting...' : 'AI Draft with URFI'}</span>
                    </button>
                  </div>
                  <textarea
                    value={composeBody}
                    onChange={(e) => setComposeBody(e.target.value)}
                    rows={6}
                    placeholder="Write your email message here or click 'AI Draft with URFI'..."
                    required
                    className="w-full px-3 py-2 rounded-xl bg-[#050816] border border-white/10 focus:border-[#00E5FF] text-xs text-white outline-none font-sans resize-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => setIsComposing(false)}
                    className="px-3 py-1.5 rounded-xl border border-white/10 text-xs text-[#9AA4B2] hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSending}
                    className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-gradient-to-tr from-[#00BFFF] to-[#00E5FF] text-slate-950 font-bold text-xs shadow-[0_0_15px_rgba(0,191,255,0.4)] hover:scale-105 active:scale-95 transition-all disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isSending ? 'Sending...' : 'Send Email'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Destructive Action Confirmation Dialog (MANDATORY REQUIREMENT PER WORKSPACE SKILL) */}
        {messageToDelete && (
          <div className="fixed inset-0 z-70 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#0B1020] border border-rose-500/40 p-4 space-y-3 shadow-2xl animate-in zoom-in-95 duration-150">
              <div className="flex items-center gap-2 text-rose-400">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <h3 className="text-sm font-bold tracking-wide">Move Email to Trash?</h3>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Are you sure you want to move <span className="font-semibold text-white">&ldquo;{messageToDelete.subject}&rdquo;</span> to Trash? You can recover it from the Trash folder later.
              </p>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  onClick={() => setMessageToDelete(null)}
                  disabled={isDeleting}
                  className="px-3 py-1.5 rounded-xl border border-white/10 text-xs text-[#9AA4B2] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmDelete}
                  disabled={isDeleting}
                  className="px-3.5 py-1.5 rounded-xl bg-rose-500 text-white font-bold text-xs hover:bg-rose-600 transition-all disabled:opacity-50"
                >
                  {isDeleting ? 'Moving...' : 'Move to Trash'}
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default GmailModal;
