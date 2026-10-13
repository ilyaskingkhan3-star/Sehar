import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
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
  Sparkles, 
  Paperclip,
  Image as ImageIcon,
  Square,
  RotateCcw,
  PanelLeft,
  Plus,
  X,
  Globe,
  Radio,
  ExternalLink,
  Code2,
  Lightbulb,
  Feather,
  Calendar,
  ArrowRightLeft,
  Bot,
  Brain,
  FileText,
  Edit2,
  ShieldAlert,
  Flame,
  CheckCircle2,
  Lock,
  SlidersHorizontal
} from 'lucide-react';
import { 
  Message, 
  UserProfile, 
  GroundingSource, 
  ChatScriptMode, 
  PromptRefinerMode, 
  ConnectionStatus,
  Conversation,
  AgentPlan,
  ApprovalRequest,
  AgentTask
} from '../types';
import { streamAskGemini, askGemini } from '../services/geminiService';
import { formatMessageForScriptMode, isUrduScript } from '../services/scriptConverter';
import { ttsEngine } from '../services/ttsEngine';
import { 
  getStoredConversations, 
  saveStoredConversations 
} from '../services/storage';
import { buildPlanFromGoal, executeAgentPlan } from '../services/agentService';
import { addAgentTask, updateAgentTask } from '../services/taskAgentService';
import { formatMemoriesForPrompt } from '../services/memoryService';
import Logo from './Logo';
import MarkdownRenderer from './MarkdownRenderer';
import ChatSidebar from './ChatSidebar';
import { AgentExecutionPanel } from './AgentExecutionPanel';
import { MemoryModal } from './MemoryModal';
import { MoreOptionsControlModal } from './MoreOptionsControlModal';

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
  onOpenTasks?: () => void;
  onUpdateProfile?: (profile: Partial<UserProfile>) => void;
}

export const ChatScreen: React.FC<ChatScreenProps> = ({
  profile,
  messages: globalMessages,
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
  onOpenTasks,
  onUpdateProfile,
}) => {
  // Conversations State
  const [conversations, setConversations] = useState<Conversation[]>(() => {
    const stored = getStoredConversations();
    if (stored && stored.length > 0) return stored;
    if (globalMessages && globalMessages.length > 0) {
      const initConv: Conversation = {
        id: `conv-${Date.now()}`,
        title: globalMessages[0]?.text?.slice(0, 30) || 'Recent Chat',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        messages: globalMessages
      };
      return [initConv];
    }
    return [];
  });

  const [activeConvId, setActiveConvId] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem('urfi_active_conv_id');
      if (saved) return saved;
    } catch (_) {}
    return null;
  });

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMemoryOpen, setIsMemoryOpen] = useState(false);
  const [isMoreOptionsOpen, setIsMoreOptionsOpen] = useState(false);

  // Agent Mode State (Default ON)
  const [agentMode, setAgentMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('urfi_agent_mode');
      if (saved !== null) return saved === 'true';
    } catch (_) {}
    return profile.agentMode ?? true;
  });

  // Temporary / Incognito Chat mode
  const [isTemporaryChat, setIsTemporaryChat] = useState<boolean>(false);

  // Active Messages
  const currentMessages = useMemo(() => {
    if (!activeConvId) return [];
    const active = conversations.find(c => c.id === activeConvId);
    return active ? active.messages : [];
  }, [conversations, activeConvId]);

  // Sync to global messages for parent components
  useEffect(() => {
    onMessagesChange(currentMessages);
  }, [currentMessages, onMessagesChange]);

  // Input & Generation State
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [useSearch, setUseSearch] = useState(false);
  const [attachedFile, setAttachedFile] = useState<{ 
    url: string; 
    base64?: string; 
    mimeType: string; 
    name: string; 
    type: 'image' | 'file';
    textSnippet?: string;
  } | null>(null);
  const [isListeningSpeech, setIsListeningSpeech] = useState(false);

  // Active Agent Plan Panel
  const [activePlan, setActivePlan] = useState<AgentPlan | null>(null);

  // TTS & Interaction State
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [messageScriptOverrides, setMessageScriptOverrides] = useState<Record<string, 'roman' | 'nastaliq'>>({});

  // Refs
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const speechRecognitionRef = useRef<any>(null);

  // Auto-scroll to bottom of messages
  const scrollToBottom = useCallback((smooth = true) => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
    }
  }, []);

  useEffect(() => {
    scrollToBottom(true);
  }, [currentMessages, isLoading, isStreaming, activePlan, scrollToBottom]);

  // Auto resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
    }
  }, [input]);

  // Save conversations to storage unless in temporary chat mode
  const persistConversations = useCallback((updated: Conversation[]) => {
    setConversations(updated);
    if (!isTemporaryChat) {
      saveStoredConversations(updated);
    }
  }, [isTemporaryChat]);

  const handleToggleAgentMode = () => {
    const next = !agentMode;
    setAgentMode(next);
    try {
      localStorage.setItem('urfi_agent_mode', String(next));
    } catch (_) {}
  };

  // Set active conversation helper
  const handleSelectConversation = useCallback((id: string) => {
    setActiveConvId(id);
    try {
      localStorage.setItem('urfi_active_conv_id', id);
    } catch (_) {}
  }, []);

  // Start New Chat
  const handleNewChat = useCallback(() => {
    setActiveConvId(null);
    try {
      localStorage.removeItem('urfi_active_conv_id');
    } catch (_) {}
    setInput('');
    setAttachedFile(null);
    setActivePlan(null);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  }, []);

  // Toggle Pin Conversation
  const handleTogglePinConversation = useCallback((id: string) => {
    const updated = conversations.map(c => 
      c.id === id ? { ...c, pinned: !c.pinned, updatedAt: Date.now() } : c
    );
    persistConversations(updated);
  }, [conversations, persistConversations]);

  // Rename Conversation
  const handleRenameConversation = useCallback((id: string, newTitle: string) => {
    const updated = conversations.map(c => 
      c.id === id ? { ...c, title: newTitle, updatedAt: Date.now() } : c
    );
    persistConversations(updated);
  }, [conversations, persistConversations]);

  // Delete Conversation
  const handleDeleteConversation = useCallback((id: string) => {
    const updated = conversations.filter(c => c.id !== id);
    persistConversations(updated);
    if (activeConvId === id) {
      if (updated.length > 0) {
        handleSelectConversation(updated[0].id);
      } else {
        handleNewChat();
      }
    }
  }, [conversations, activeConvId, persistConversations, handleSelectConversation, handleNewChat]);

  // Clear All Conversations
  const handleClearAllConversations = useCallback(() => {
    persistConversations([]);
    handleNewChat();
    onClearChat();
  }, [persistConversations, handleNewChat, onClearChat]);

  // File & Document Upload Handling (Images, PDFs, Text, Code)
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isImg = file.type.startsWith('image/');
    const reader = new FileReader();

    if (isImg) {
      reader.onload = () => {
        const fullUrl = reader.result as string;
        const base64 = fullUrl.split(',')[1];
        setAttachedFile({
          url: fullUrl,
          base64,
          mimeType: file.type || 'image/jpeg',
          name: file.name,
          type: 'image',
        });
      };
      reader.readAsDataURL(file);
    } else {
      // Text or Document file
      reader.onload = () => {
        const textContent = String(reader.result || '');
        const preview = textContent.slice(0, 3000);
        setAttachedFile({
          url: '',
          mimeType: file.type || 'text/plain',
          name: file.name,
          type: 'file',
          textSnippet: preview,
        });
      };
      reader.readAsText(file);
    }
    e.target.value = '';
  };

  // Speech Recognition (Dictation)
  const toggleSpeechRecognition = () => {
    if (isListeningSpeech) {
      if (speechRecognitionRef.current) {
        speechRecognitionRef.current.stop();
      }
      setIsListeningSpeech(false);
      return;
    }

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      onToggleVoice();
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = profile.language === 'ur' ? 'ur-PK' : 'en-US';

      recognition.onstart = () => setIsListeningSpeech(true);
      recognition.onresult = (event: any) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        if (transcript.trim()) {
          setInput(prev => {
            const separator = prev.trim() ? ' ' : '';
            return prev + separator + transcript.trim();
          });
        }
      };
      recognition.onerror = () => setIsListeningSpeech(false);
      recognition.onend = () => setIsListeningSpeech(false);
      speechRecognitionRef.current = recognition;
      recognition.start();
    } catch (_) {
      onToggleVoice();
    }
  };

  // Stop Generation Handler
  const handleStopGenerating = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsLoading(false);
    setIsStreaming(false);
  };

  // Core Send Message Handler with Agent Planning and Streaming
  const handleSend = async (overridePrompt?: string, planOverride?: AgentPlan) => {
    const userText = (overridePrompt !== undefined ? overridePrompt : input).trim();
    const media = attachedFile;

    if ((!userText && !media) || isLoading) return;

    setInput('');
    setAttachedFile(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    // User Message
    const userMsg: Message = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}-u`,
      role: 'user',
      text: userText,
      timestamp: Date.now(),
      media: media ? { 
        url: media.url, 
        type: media.type, 
        name: media.name, 
        extractedText: media.textSnippet 
      } : undefined,
    };

    // If Agent Mode is active or plan was triggered, build execution plan
    let planToExecute: AgentPlan | null = null;
    if (agentMode || planOverride) {
      const { steps, category } = buildPlanFromGoal(userText);
      planToExecute = {
        id: `plan-${Date.now()}`,
        goal: userText,
        status: 'thinking',
        steps,
        currentStepIndex: 0,
        createdAt: Date.now(),
      };
      setActivePlan(planToExecute);

      // Register into Task Center
      addAgentTask({
        name: userText.slice(0, 42),
        goal: userText,
        status: 'running',
        progress: 15,
        category,
        steps,
      });
    }

    // Assistant Message Placeholder for Streaming
    const assistantMsgId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}-a`;
    const initialAssistantMsg: Message = {
      id: assistantMsgId,
      role: 'assistant',
      text: '',
      timestamp: Date.now(),
      script: chatScriptMode,
      refinerMode: promptRefinerMode,
      plan: planToExecute || undefined,
    };

    let targetConvId = activeConvId;
    let targetConversations = [...conversations];

    // If no active conversation, create one
    if (!targetConvId) {
      const newTitle = userText ? (userText.length > 32 ? `${userText.slice(0, 32)}...` : userText) : 'Agent Task';
      targetConvId = `conv-${Date.now()}`;
      const newConv: Conversation = {
        id: targetConvId,
        title: newTitle,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        messages: [userMsg, initialAssistantMsg],
        isTemporary: isTemporaryChat,
      };
      targetConversations = [newConv, ...targetConversations];
      setActiveConvId(targetConvId);
      try {
        localStorage.setItem('urfi_active_conv_id', targetConvId);
      } catch (_) {}
    } else {
      targetConversations = targetConversations.map(c => {
        if (c.id === targetConvId) {
          return {
            ...c,
            updatedAt: Date.now(),
            messages: [...c.messages, userMsg, initialAssistantMsg]
          };
        }
        return c;
      });
    }

    persistConversations(targetConversations);
    setIsLoading(true);
    setIsStreaming(true);

    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    // Execute step-by-step agent visual progress asynchronously if plan exists
    if (planToExecute) {
      executeAgentPlan(planToExecute, {
        profile,
        requireApproval: profile.requireApproval ?? true,
        callbacks: {
          onStepProgress: (updatedPlan) => {
            setActivePlan({ ...updatedPlan });
          },
          onApprovalRequested: (updatedPlan, approval) => {
            setActivePlan({ ...updatedPlan });
          },
          onPlanCompleted: (updatedPlan) => {
            setActivePlan({ ...updatedPlan });
          }
        }
      }).catch(console.warn);
    }

    // Construct enriched prompt with file text or memory if available
    let promptWithContext = userText;
    if (media?.textSnippet) {
      promptWithContext = `[ATTACHED FILE CONTENT (${media.name})]:\n${media.textSnippet}\n\nUSER REQUEST: ${userText}`;
    }
    const memoryDirective = formatMemoriesForPrompt();
    if (memoryDirective) {
      promptWithContext += `\n${memoryDirective}`;
    }

    try {
      const activeConv = targetConversations.find(c => c.id === targetConvId);
      const history = activeConv ? activeConv.messages.slice(0, -1) : [userMsg];

      let lastAccumulated = '';
      let receivedSources: GroundingSource[] | undefined = undefined;

      const res = await streamAskGemini({
        prompt: promptWithContext,
        conversationHistory: history,
        profile: {
          ...profile,
          chatScriptMode,
          promptRefinerMode,
        },
        useSearch,
        mediaBase64: media?.base64,
        mediaMimeType: media?.mimeType,
        signal: abortController.signal,
        onChunk: (accumulated) => {
          lastAccumulated = accumulated;
          setConversations(prev => prev.map(c => {
            if (c.id === targetConvId) {
              const updatedMsgs = c.messages.map(m => 
                m.id === assistantMsgId ? { ...m, text: accumulated } : m
              );
              return { ...c, messages: updatedMsgs };
            }
            return c;
          }));
        }
      });

      receivedSources = res.sources;

      // Finalize message with complete text and sources
      setConversations(prev => {
        const finalized = prev.map(c => {
          if (c.id === targetConvId) {
            const updatedMsgs = c.messages.map(m => 
              m.id === assistantMsgId 
                ? { ...m, text: res.text || lastAccumulated, sources: receivedSources } 
                : m
            );
            return { ...c, messages: updatedMsgs };
          }
          return c;
        });
        if (!isTemporaryChat) {
          saveStoredConversations(finalized);
        }
        return finalized;
      });

      // Auto speak aloud if enabled
      if (profile.autoSpeak && res.text) {
        setSpeakingMsgId(assistantMsgId);
        const langToSpeak = isUrduScript(res.text) || chatScriptMode === 'nastaliq' ? 'ur' : profile.language;
        ttsEngine.speak(res.text, {
          messageId: assistantMsgId,
          language: langToSpeak,
          voice: profile.voice,
          rate: profile.speechRate || 1.0,
          pitch: profile.voicePitch || 1.0,
          onEnd: () => setSpeakingMsgId(null)
        }).catch(console.warn);
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        console.error('Chat stream error:', err);
        const errorText = chatScriptMode === 'nastaliq'
          ? 'معذرت، رابطہ میں دشواری پیش آئی ہے۔ براہ کرم دوبارہ کوشش فرمائیں۔'
          : 'Maazrat, rabta qaaim karne mein dushwari hui. Barah-e-karam dobara koshish karein.';

        setConversations(prev => {
          const withErr = prev.map(c => {
            if (c.id === targetConvId) {
              const msgs = c.messages.map(m => 
                m.id === assistantMsgId ? { ...m, text: errorText } : m
              );
              return { ...c, messages: msgs };
            }
            return c;
          });
          if (!isTemporaryChat) saveStoredConversations(withErr);
          return withErr;
        });
      }
    } finally {
      setIsLoading(false);
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  };

  // Regenerate Response
  const handleRegenerate = async (assistantMsgIndex: number) => {
    if (isLoading) return;
    const active = conversations.find(c => c.id === activeConvId);
    if (!active || active.messages.length === 0) return;

    const prevUserMsg = active.messages
      .slice(0, assistantMsgIndex)
      .reverse()
      .find(m => m.role === 'user');

    if (!prevUserMsg) return;

    const trimmedMsgs = active.messages.slice(0, assistantMsgIndex);
    const updatedConv = conversations.map(c => 
      c.id === activeConvId ? { ...c, messages: trimmedMsgs } : c
    );
    persistConversations(updatedConv);
    handleSend(prevUserMsg.text);
  };

  // Edit User Message
  const handleEditUserMessage = (text: string) => {
    setInput(text);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  // Copy Message Text
  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Speak / Stop Audio
  const handleSpeak = (text: string, id: string) => {
    if (speakingMsgId === id && ttsEngine.getState().isSpeaking) {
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
        pitch: profile.voicePitch || 1.0,
        onEnd: () => setSpeakingMsgId(null)
      }).catch(console.warn);
    }
  };

  // Toggle Script Mode override
  const toggleMessageScript = (msgId: string, currentMode: 'roman' | 'nastaliq') => {
    setMessageScriptOverrides(prev => ({
      ...prev,
      [msgId]: currentMode === 'nastaliq' ? 'roman' : 'nastaliq'
    }));
  };

  // Quick Action Chips requested by user
  const QUICK_ACTION_CHIPS = [
    { label: 'Search Web', action: () => { setUseSearch(true); setInput('Search web for latest '); textareaRef.current?.focus(); } },
    { label: 'Create Plan', action: () => { setAgentMode(true); setInput('Mere liye kal ka complete plan aur timetable bana do'); textareaRef.current?.focus(); } },
    { label: 'Analyze Image', action: () => { fileInputRef.current?.click(); } },
    { label: 'Write', action: () => { setInput('Draft a professional email to '); textareaRef.current?.focus(); } },
    { label: 'Summarize', action: () => { setInput('Summarize this in clean Roman Urdu bullet points: '); textareaRef.current?.focus(); } },
    { label: 'Translate', action: () => { setInput('Translate this into clean conversational Pakistani Urdu: '); textareaRef.current?.focus(); } },
    { label: 'Make a Reminder', action: () => { setInput('Set a reminder for tomorrow at 10 AM to '); textareaRef.current?.focus(); } },
  ];

  return (
    <div className="flex h-screen w-full bg-[#050816] text-white overflow-hidden relative select-none">
      {/* Left Chat History Sidebar / Drawer */}
      <ChatSidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        conversations={conversations}
        activeConversationId={activeConvId}
        onSelectConversation={handleSelectConversation}
        onNewChat={handleNewChat}
        onRenameConversation={handleRenameConversation}
        onDeleteConversation={handleDeleteConversation}
        onTogglePinConversation={handleTogglePinConversation}
        onClearAllConversations={handleClearAllConversations}
      />

      {/* Main Chat Content Area */}
      <div className="flex-1 flex flex-col h-full min-w-0 relative">
        {/* Top Header Bar */}
        <header className="h-14 border-b border-white/10 px-3 sm:px-6 flex items-center justify-between bg-[#070D1E]/80 backdrop-blur-xl shrink-0 z-10">
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Sidebar Toggle Button */}
            <button
              onClick={() => setIsSidebarOpen(prev => !prev)}
              className="p-2 rounded-xl text-[#9AA4B2] hover:text-white hover:bg-white/[0.05] border border-white/5 transition-all cursor-pointer"
              title="Toggle Chat History"
            >
              <PanelLeft className="w-4 h-4 sm:w-5 sm:h-5 text-[#00E5FF]" />
            </button>

            {/* New Chat Button */}
            <button
              onClick={handleNewChat}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-[#00BFFF]/15 border border-white/10 hover:border-[#00BFFF]/30 text-xs font-mono text-[#00E5FF] transition-all cursor-pointer"
              title="Start a new chat"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">New Chat</span>
            </button>

            {/* Active Conversation Title */}
            <div className="flex items-center gap-1.5 pl-1 truncate">
              <span className="text-xs font-semibold text-white truncate max-w-[120px] sm:max-w-xs font-sans">
                {activeConvId 
                  ? (conversations.find(c => c.id === activeConvId)?.title || 'URFI ILYAS AI') 
                  : 'URFI ILYAS AI'}
              </span>
              {isTemporaryChat && (
                <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30 font-bold flex items-center gap-1">
                  <Lock className="w-2.5 h-2.5" />
                  Incognito
                </span>
              )}
            </div>
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Agent Mode Toggle */}
            <button
              onClick={handleToggleAgentMode}
              className={`px-2.5 py-1 rounded-xl text-xs font-mono font-bold border transition-all flex items-center gap-1.5 cursor-pointer ${
                agentMode
                  ? 'bg-gradient-to-r from-[#00BFFF]/20 to-[#00E5FF]/20 text-[#00E5FF] border-[#00E5FF]/40 shadow-[0_0_12px_rgba(0,191,255,0.3)]'
                  : 'bg-white/[0.03] text-slate-400 border-white/10 hover:text-white'
              }`}
              title={agentMode ? 'Agent Mode active (Autonomous planning)' : 'Agent Mode off (Standard response)'}
            >
              <Bot className="w-3.5 h-3.5" />
              <span className="text-[10px]">{agentMode ? 'AGENT ON' : 'AGENT OFF'}</span>
            </button>

            {/* Memory System Modal Button */}
            <button
              onClick={() => setIsMemoryOpen(true)}
              className="p-1.5 sm:px-2.5 sm:py-1 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 text-xs font-mono text-[#9AA4B2] hover:text-white transition-all flex items-center gap-1 cursor-pointer"
              title="View & Edit Memory Preferences"
            >
              <Brain className="w-3.5 h-3.5 text-[#00E5FF]" />
              <span className="hidden md:inline text-[10px]">Memory</span>
            </button>

            {/* Web Search Grounding Toggle */}
            <button
              onClick={() => setUseSearch(prev => !prev)}
              className={`p-1.5 sm:px-2.5 sm:py-1 rounded-xl text-xs font-mono border transition-all flex items-center gap-1.5 cursor-pointer ${
                useSearch
                  ? 'bg-[#00BFFF]/20 text-[#00E5FF] border-[#00BFFF]/40 shadow-[0_0_10px_rgba(0,191,255,0.3)]'
                  : 'bg-white/[0.03] text-[#9AA4B2] border-white/10 hover:text-white'
              }`}
              title={useSearch ? 'Web Search active' : 'Enable Web Search grounding'}
            >
              <Globe className="w-3.5 h-3.5" />
              <span className="hidden md:inline text-[10px]">Search</span>
            </button>

            {/* Urdu / Roman Script Toggle */}
            <button
              onClick={() => onScriptModeChange(chatScriptMode === 'nastaliq' ? 'roman' : 'nastaliq')}
              className="px-2 py-1 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 text-[10px] font-mono text-[#9AA4B2] hover:text-white transition-all flex items-center gap-1 cursor-pointer"
              title="Toggle Urdu script style"
            >
              <ArrowRightLeft className="w-3 h-3 text-[#00E5FF]" />
              <span>{chatScriptMode === 'nastaliq' ? 'اردو' : 'Roman'}</span>
            </button>

            {/* More Options & Controls Button */}
            <button
              onClick={() => setIsMoreOptionsOpen(true)}
              className="p-1.5 sm:px-2.5 sm:py-1 rounded-xl bg-[#00E5FF]/10 hover:bg-[#00E5FF]/20 border border-[#00E5FF]/35 text-xs font-mono text-[#00E5FF] transition-all flex items-center gap-1 cursor-pointer active:scale-95 shadow-[0_0_10px_rgba(0,229,255,0.2)]"
              title="More Options & Controls (AI Control Center)"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#00E5FF]" />
              <span className="hidden sm:inline text-[10px] font-bold">Controls</span>
            </button>
          </div>
        </header>

        {/* Messages Scroll Area */}
        <div className="flex-1 overflow-y-auto px-3 sm:px-6 md:px-8 py-4 sm:py-6 no-scrollbar">
          <div className="max-w-3xl mx-auto w-full space-y-6">
            
            {/* Live Agent Execution Panel if Active */}
            {activePlan && (
              <AgentExecutionPanel
                plan={activePlan}
                onApproveAction={() => {
                  setActivePlan(prev => prev ? { ...prev, status: 'completed' } : null);
                  handleSend('Action approved by user. Proceed and complete the task.');
                }}
                onCancelAction={() => {
                  setActivePlan(prev => prev ? { ...prev, status: 'failed' } : null);
                }}
                onClose={() => setActivePlan(null)}
              />
            )}

            {currentMessages.length === 0 ? (
              /* Empty State */
              <div className="py-8 sm:py-14 text-center space-y-6 animate-in fade-in duration-300">
                <div className="space-y-3">
                  <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-[#00BFFF]/20 to-[#00E5FF]/10 border border-[#00BFFF]/30 mx-auto flex items-center justify-center shadow-[0_0_25px_rgba(0,191,255,0.25)]">
                    <Logo size={42} />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-center gap-1.5 mb-1">
                      <span className="text-[10px] font-mono uppercase tracking-widest text-[#00E5FF] font-bold px-2.5 py-0.5 rounded-full bg-[#00BFFF]/10 border border-[#00BFFF]/20">
                        PERSONAL AI AGENT
                      </span>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight font-sans">
                      Assalamualaikum, {profile.name || 'Ilyas'} 👋
                    </h2>
                    <p className="text-sm sm:text-base text-slate-300 font-normal">
                      Autonomous planning, web search, analysis aur tasks ke liye tayyar hoon.
                    </p>
                  </div>
                </div>

                {/* Quick Action Chips Grid */}
                <div className="pt-2">
                  <div className="text-[10px] font-mono text-[#9AA4B2] uppercase tracking-wider mb-2 font-bold text-left">
                    Direct Capabilities:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_ACTION_CHIPS.map((chip, idx) => (
                      <button
                        key={idx}
                        onClick={chip.action}
                        className="px-3 py-1.5 rounded-xl bg-[#0B1020]/90 hover:bg-[#00BFFF]/15 border border-white/10 hover:border-[#00BFFF]/40 text-xs font-mono text-slate-200 hover:text-white transition-all shadow-md active:scale-95 cursor-pointer"
                      >
                        ⚡ {chip.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              /* Message Thread */
              currentMessages.map((msg, idx) => {
                const isUser = msg.role === 'user';
                const effectiveScript = messageScriptOverrides[msg.id] || msg.script || chatScriptMode;
                const formattedText = isUser ? msg.text : formatMessageForScriptMode(msg.text, effectiveScript);

                return (
                  <div
                    key={msg.id || idx}
                    className={`flex gap-3 sm:gap-4 ${isUser ? 'justify-end' : 'justify-start'} animate-in fade-in duration-200`}
                  >
                    {!isUser && (
                      <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#00BFFF]/25 to-[#00E5FF]/15 border border-[#00BFFF]/35 flex items-center justify-center shrink-0 mt-1 shadow-[0_0_10px_rgba(0,191,255,0.25)]">
                        <Logo size={20} />
                      </div>
                    )}

                    <div className={`space-y-1.5 max-w-[88%] sm:max-w-[82%] ${isUser ? 'items-end' : 'items-start'}`}>
                      {/* Attached Media */}
                      {msg.media && (
                        <div className="overflow-hidden rounded-xl border border-white/10 max-w-xs mb-1 bg-slate-950 p-2">
                          {msg.media.type === 'image' && msg.media.url ? (
                            <img src={msg.media.url} alt="Attached upload" className="max-h-48 object-cover rounded-lg" />
                          ) : (
                            <div className="flex items-center gap-2 text-xs font-mono text-[#00E5FF]">
                              <FileText className="w-4 h-4" />
                              <span className="truncate">{msg.media.name || 'Attached Document'}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Content Bubble */}
                      <div
                        className={`p-3.5 sm:p-4 rounded-2xl leading-relaxed text-sm ${
                          isUser
                            ? 'bg-[#0B1020] text-white border border-[#00BFFF]/30 shadow-md ml-auto'
                            : 'bg-[#070D1F]/50 text-slate-100 border border-white/5'
                        }`}
                      >
                        {isUser ? (
                          <div className="flex items-start justify-between gap-3">
                            <p className="whitespace-pre-wrap font-sans text-xs sm:text-sm select-text flex-1">
                              {msg.text}
                            </p>
                            <button
                              onClick={() => handleEditUserMessage(msg.text)}
                              className="p-1 text-slate-500 hover:text-[#00E5FF] transition-colors shrink-0"
                              title="Edit message"
                            >
                              <Edit2 className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <MarkdownRenderer 
                            content={formattedText} 
                            isStreaming={isStreaming && idx === currentMessages.length - 1}
                          />
                        )}
                      </div>

                      {/* Web Sources */}
                      {!isUser && msg.sources && msg.sources.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {msg.sources.map((source, sIdx) => (
                            <a
                              key={sIdx}
                              href={source.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.03] hover:bg-[#00BFFF]/10 border border-white/10 hover:border-[#00BFFF]/30 text-[10px] font-mono text-[#00E5FF] transition-all"
                            >
                              <ExternalLink className="w-2.5 h-2.5" />
                              <span className="truncate max-w-[150px]">{source.title || 'Source'}</span>
                            </a>
                          ))}
                        </div>
                      )}

                      {/* Actions Toolbar */}
                      {!isUser && formattedText && (
                        <div className="flex items-center gap-1 pt-1 text-[#9AA4B2] select-none">
                          <button
                            onClick={() => handleCopy(formattedText, msg.id)}
                            className="p-1.5 rounded-lg hover:text-white hover:bg-white/[0.05] transition-colors cursor-pointer"
                            title="Copy response"
                          >
                            {copiedId === msg.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>

                          <button
                            onClick={() => handleSpeak(formattedText, msg.id)}
                            className="p-1.5 rounded-lg hover:text-[#00E5FF] hover:bg-white/[0.05] transition-colors cursor-pointer"
                            title={speakingMsgId === msg.id ? 'Stop listening' : 'Listen to response'}
                          >
                            {speakingMsgId === msg.id ? (
                              <VolumeX className="w-3.5 h-3.5 text-rose-400 animate-pulse" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5" />
                            )}
                          </button>

                          <button
                            onClick={() => handleRegenerate(idx)}
                            disabled={isLoading}
                            className="p-1.5 rounded-lg hover:text-[#00E5FF] hover:bg-white/[0.05] transition-colors disabled:opacity-40 cursor-pointer"
                            title="Regenerate response"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => toggleMessageScript(msg.id, effectiveScript)}
                            className="px-2 py-0.5 rounded text-[9px] font-mono text-slate-400 hover:text-white hover:bg-white/[0.05] transition-colors cursor-pointer"
                            title="Switch Urdu / Roman Urdu format"
                          >
                            {effectiveScript === 'nastaliq' ? 'Roman' : 'اردو'}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {/* Thinking / Loading Indicator */}
            {isLoading && !isStreaming && (
              <div className="flex items-center gap-3 animate-in fade-in duration-200">
                <div className="w-8 h-8 rounded-xl bg-[#00BFFF]/20 border border-[#00BFFF]/35 flex items-center justify-center shrink-0">
                  <Logo size={20} />
                </div>
                <div className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-[#0B1020]/60 border border-white/5">
                  <Sparkles className="w-3.5 h-3.5 text-[#00E5FF] animate-spin" />
                  <span className="text-xs font-mono text-[#00E5FF]">URFI is synthesizing plan...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Floating Stop Generating Button */}
        {isLoading && (
          <div className="flex justify-center pb-2 z-20">
            <button
              onClick={handleStopGenerating}
              className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#0B1020]/90 backdrop-blur-xl border border-white/20 hover:border-[#00E5FF] text-xs font-mono text-white shadow-xl hover:scale-105 active:scale-95 transition-all cursor-pointer"
            >
              <Square className="w-3 h-3 fill-current text-rose-400" />
              <span>Stop generating</span>
            </button>
          </div>
        )}

        {/* Input Dock at Bottom */}
        <div className="p-3 sm:p-4 pb-4 sm:pb-6 bg-gradient-to-t from-[#050816] via-[#050816] to-transparent shrink-0">
          <div className="max-w-3xl mx-auto w-full space-y-2">
            
            {/* Quick Action Chips above input bar */}
            {currentMessages.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
                {QUICK_ACTION_CHIPS.map((chip, idx) => (
                  <button
                    key={idx}
                    onClick={chip.action}
                    className="px-2.5 py-1 rounded-xl bg-[#0B1020]/80 hover:bg-[#00BFFF]/15 border border-white/10 hover:border-[#00BFFF]/40 text-[11px] font-mono text-slate-300 hover:text-white transition-all shrink-0 cursor-pointer active:scale-95"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            )}

            {/* Attached File/Image Preview */}
            {attachedFile && (
              <div className="flex items-center gap-2 p-2 rounded-xl bg-[#0B1020] border border-[#00BFFF]/30 w-fit">
                {attachedFile.type === 'image' && attachedFile.url ? (
                  <img src={attachedFile.url} alt="Attachment" className="w-10 h-10 object-cover rounded-lg" />
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-[#00BFFF]/10 border border-[#00BFFF]/20 flex items-center justify-center text-[#00E5FF]">
                    <FileText className="w-5 h-5" />
                  </div>
                )}
                <div className="text-left pr-2">
                  <p className="text-[11px] text-white font-medium truncate max-w-[180px]">
                    {attachedFile.name}
                  </p>
                  <p className="text-[9px] text-[#9AA4B2] font-mono uppercase">Document Loaded</p>
                </div>
                <button
                  onClick={() => setAttachedFile(null)}
                  className="p-1 text-slate-400 hover:text-rose-400"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Input Box Card */}
            <div className="relative rounded-2xl bg-[#0B1020]/90 backdrop-blur-xl border border-[#00BFFF]/25 focus-within:border-[#00E5FF] focus-within:shadow-[0_0_20px_rgba(0,191,255,0.2)] transition-all flex flex-col p-2 sm:p-2.5">
              
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                rows={1}
                placeholder={
                  agentMode 
                    ? "Command URFI AGENT... (e.g. 'Mere liye kal ka complete plan bana do')" 
                    : "Ask URFI ILYAS AI anything... (Urdu, Roman Urdu or English)"
                }
                className="w-full bg-transparent text-white placeholder:text-slate-500 text-xs sm:text-sm px-2 py-1 outline-none resize-none font-sans max-h-40 overflow-y-auto"
              />

              {/* Action Toolbar */}
              <div className="flex items-center justify-between pt-2 px-1">
                <div className="flex items-center gap-1">
                  {/* File/Doc/Image Upload Button */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,.pdf,.txt,.md,.json,.csv,.js,.ts,.py"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="p-2 rounded-xl text-[#9AA4B2] hover:text-[#00E5FF] hover:bg-white/[0.05] transition-colors cursor-pointer"
                    title="Attach image, PDF, or text file"
                  >
                    <Paperclip className="w-4 h-4" />
                  </button>

                  {/* AI Image Generation Shortcut */}
                  <button
                    type="button"
                    onClick={onOpenImageGen}
                    className="p-2 rounded-xl text-[#9AA4B2] hover:text-[#00E5FF] hover:bg-white/[0.05] transition-colors cursor-pointer"
                    title="Generate AI Image"
                  >
                    <ImageIcon className="w-4 h-4" />
                  </button>

                  {/* Dictation */}
                  <button
                    type="button"
                    onClick={toggleSpeechRecognition}
                    className={`p-2 rounded-xl transition-all cursor-pointer ${
                      isListeningSpeech
                        ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40 animate-pulse'
                        : 'text-[#9AA4B2] hover:text-[#00E5FF] hover:bg-white/[0.05]'
                    }`}
                    title={isListeningSpeech ? 'Listening... click to stop' : 'Dictate voice into message'}
                  >
                    <Mic className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSend()}
                    disabled={(!input.trim() && !attachedFile) || isLoading}
                    className="p-2.5 rounded-xl bg-gradient-to-tr from-[#00BFFF] to-[#00E5FF] text-slate-950 font-bold shadow-[0_0_12px_rgba(0,191,255,0.3)] hover:scale-105 active:scale-95 transition-all disabled:opacity-30 disabled:scale-100 disabled:shadow-none cursor-pointer"
                    title="Send message (Enter)"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            <p className="text-[10px] text-center text-slate-500 font-mono">
              URFI ILYAS AI • Personal AI Agent with Permission & Action Verification
            </p>
          </div>
        </div>
      </div>

      {/* Memory System Modal */}
      <MemoryModal
        isOpen={isMemoryOpen}
        onClose={() => setIsMemoryOpen(false)}
      />

      {/* More Options & Controls Modal */}
      <MoreOptionsControlModal
        isOpen={isMoreOptionsOpen}
        onClose={() => setIsMoreOptionsOpen(false)}
        profile={profile}
        onUpdateProfile={onUpdateProfile}
        onOpenMemoryModal={() => setIsMemoryOpen(true)}
        onOpenImageGen={onOpenImageGen}
      />
    </div>
  );
};

export default ChatScreen;
