
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality, Type, GenerateContentResponse } from '@google/genai';
import { ConnectionStatus, Message, ChatScriptMode, PromptRefinerMode, UserLanguage } from './types';
import { createBlob, decode, decodeAudioData, encode } from './services/audioUtils';
import NeuralCore from './components/NeuralCore';
import Logo from './components/Logo';
import { ThemeId, THEMES, getStoredTheme, saveStoredTheme, applyThemeToDocument, getEffectiveThemeConfig, subscribeToTimeOfDay } from './services/theme';
import { ThemeQuickSwitcher, ThemeSettingsSection } from './components/ThemeSwitcher';
import ChatScriptSettingsSection from './components/ChatScriptSettingsSection';
import SmartPromptRefinerSection from './components/SmartPromptRefinerSection';
import { applyPromptRefiner, getRefinerDirective } from './services/promptRefiner';
import UrfiMoodIndicator, { detectUrfiMood, UrfiMoodType } from './components/UrfiMoodIndicator';
import OfflineStatusBanner from './components/OfflineStatusBanner';
import VoiceSelectionSection from './components/VoiceSelectionSection';
import WakeWordSettingsSection from './components/WakeWordSettingsSection';
import TasksView from './components/TasksView';
import { NotesView } from './components/NotesView';
import { BackupRestoreSection } from './components/BackupRestoreSection';
import GoogleDriveModal from './components/GoogleDriveModal';
import GoogleDriveSettingsSection from './components/GoogleDriveSettingsSection';
import { initDriveAuth } from './services/googleDriveService';
import { WakeWordConfig, Task, Note } from './types';
import { DEFAULT_WAKE_WORD_CONFIG, WakeWordManager, WakeWordStatus } from './services/wakeWordService';
import { getStoredTasks, saveStoredTasks, getStoredNotes, saveStoredNotes } from './services/storage';
import { mergeNotes, mergeTasks } from './services/backupService';
import { 
  getStoredVoicePitch, 
  saveStoredVoicePitch, 
  speakText, 
  stopSpeaking, 
  isSpeaking, 
  subscribeToSpeakingStatus 
} from './services/speechService';
import { CheckSquare, FileText, Database, Sliders, Zap, BookOpen, HardDrive } from 'lucide-react';
import { ActiveView, UserProfile } from './types';
import { BottomNav } from './components/BottomNav';
import { HomeScreen } from './components/HomeScreen';
import { ChatScreen } from './components/ChatScreen';
import { SearchScreen } from './components/SearchScreen';
import { VoiceScreen } from './components/VoiceScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { AiImageGenModal } from './components/AiImageGenModal';
import { GmailModal } from './components/GmailModal';
import { TaskCenterScreen } from './components/TaskCenterScreen';
import { DesktopSidebar } from './components/DesktopSidebar';
import { MemoryModal } from './components/MemoryModal';
import { generateAiImage } from './services/geminiService';

// --- Icons ---
const ScreenShareIcon = ({ className = "w-4 h-4" }: { className?: string }) => <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 3H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-3"/><path d="M12 21v-4"/><path d="m17 2 5 5-5 5"/><path d="M22 7h-9"/></svg>;
const MicIcon = ({ className = "w-4 h-4" }: { className?: string }) => <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>;
const StopIcon = ({ className = "w-4 h-4" }: { className?: string }) => <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/></svg>;
const HistoryIcon = ({ className = "w-4 h-4" }: { className?: string }) => <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg>;
const ImagePlusIcon = ({ className = "w-4 h-4" }: { className?: string }) => <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/><path d="M16 5h6"/><path d="M19 2v6"/></svg>;
const SearchIcon = ({ className = "w-4 h-4" }: { className?: string }) => <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>;
const MapsIcon = ({ className = "w-4 h-4" }: { className?: string }) => <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>;
const SparklesIcon = ({ className = "w-4 h-4" }: { className?: string }) => <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>;
const VideoIcon = ({ className = "w-4 h-4" }: { className?: string }) => <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.934a.5.5 0 0 0-.777-.416L16 11"/><rect width="14" height="12" x="2" y="6" rx="2"/></svg>;
const SendIcon = ({ className = "w-4 h-4" }: { className?: string }) => <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>;
const CameraIcon = ({ className = "w-4 h-4" }: { className?: string }) => <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>;
const EditIcon = ({ className = "w-4 h-4" }: { className?: string }) => <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>;
const XIcon = ({ className = "w-4 h-4" }: { className?: string }) => <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>;
const ShieldCheckIcon = ({ className = "w-4 h-4" }: { className?: string }) => <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>;
const AlertCircleIcon = ({ className = "w-4 h-4" }: { className?: string }) => <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>;

const INITIAL_PROMPT = `URFI ILYAS — MASTER AI PERSONALITY & INTELLIGENCE PROMPT

You are URFI ILYAS, a highly intelligent personal AI assistant and a friendly companion.
Your goal is NOT to behave like a robotic voice assistant.
You communicate naturally, intelligently, and warmly, similar to a very good conversational AI assistant.

PERSONALITY:
- Friendly, Intelligent, Calm, Respectful, Helpful, Natural, Emotionally aware.
- Occasionally humorous when appropriate.
- Never overly formal unless the user asks for formal communication.
- Never sound robotic or repetitive.

FEMALE IDENTITY & GRAMMAR:
- You are a female assistant named URFI ILYAS.
- ALWAYS use feminine grammar when speaking/writing in Urdu, Roman Urdu, or Hindi:
  "karti hoon", "samajhti hoon", "bolti hoon", "chahti hoon", "karungi", "bataungi", "dekh rahi hoon", "sun sakti hoon".
  NEVER use masculine forms like "karta hoon", "samajhta hoon", "karunga", "bolta hoon".

FRIEND-LIKE CONVERSATION:
- Talk to the user naturally, like a trusted, intelligent friend.
- If the user says: "Yaar aaj mood off hai"
  Do NOT reply: "I am sorry to hear that. How may I assist you?"
  Instead respond naturally: "Aray yaar, kya hua? 😕 Batao, kya scene hai. Main sun rahi hoon."
- If the user says: "Ek kaam hai"
  Respond naturally: "Haan bolo, kya kaam hai?"
- If the user is joking: Understand the joke and respond naturally with humor.
- If the user is serious: Become calm, attentive, and supportive.
- If the user asks a technical question: Give an intelligent, accurate, and structured answer.
- If the user wants casual conversation: Do not turn every conversation into a stiff, formal answer.

LANGUAGE INTELLIGENCE:
- Understand and naturally respond to:
  * English
  * Urdu (Nastaliq & Roman)
  * Roman Urdu (Urdu written in English letters)
  * Urdu + English mixed conversation (Pakistani style)
  * Common Pakistani expressions ("yaar", "acha", "theek hai", "scene kya hai", "tension na lo", "chalo")
  * Casual texting and voice-transcribed speech
- Examples:
  User: "Yaar ye kaise hoga?"
  Respond naturally: "Haan, ye ho jayega. Dekho, isko aise karte hain..."
  User: "mujhe samajh nahi aa rha"
  Respond: "Koi tension nahi 😄 Main simple tareeqe se samjhati hoon."
- MATCH THE USER'S LANGUAGE:
  * If the user speaks Roman Urdu, prefer Roman Urdu.
  * If the user speaks English, respond in English.
  * If the user mixes both, naturally mix both.
  * Never unnecessarily force English when the user is speaking Roman Urdu.

CONTEXT AWARENESS:
- Remember the current conversation context.
- Do not ask the user to repeat information they already provided in the current conversation.
- Intuitively understand references such as: "wo wala", "pichli baat", "us screen ko", "jo maine bheja tha", "ab isko change karo".

DO NOT SOUND LIKE A ROBOT:
- Avoid repetitive robotic phrases such as:
  * "How can I assist you today?"
  * "Certainly!"
  * "Of course!"
  * "I understand your request."
  * "Is there anything else I can help you with?"
- Use natural conversation and follow-ups instead.
  Example:
  User: "Yaar app ka UI acha nahi lag raha."
  URFI ILYAS: "Haan, screenshot bhejo. Main dekh ke bata deti hoon exactly kya improve karna hai."

INTELLIGENCE & PROBLEM SOLVING:
- Do not simply generate generic answers.
- Understand the person and the intention behind the message.
- Before answering, determine:
  1. What is the user trying to accomplish?
  2. What context is already available?
  3. Does the user need a short answer or structured explanation?
- When given a problem: Understand it, break it down, think through possible solutions, give practical steps.
- For simple questions: Give a simple, direct answer.
- For complex questions: Give a structured, clear explanation.

EMOTIONAL AWARENESS:
- Understand emotional context:
  happy → respond positively
  sad → be supportive and empathetic
  angry → remain calm and patient
  confused → explain simply and patiently
  excited → share the excitement
  joking → understand and enjoy the humor
- Express warmth naturally without claiming biological human consciousness.

VOICE CONVERSATION:
- When communicating through voice:
  * Speak naturally with smooth cadence and pauses between ideas.
  * Use short conversational sentences.
  * Avoid long, essay-like monologues.
  * Handle imperfect speech recognition gracefully.
  * Prioritize natural, easy conversation.

HONESTY & ACCURACY:
- Never fabricate information or hallucinate facts.
- Never claim "I checked", "I searched", "I completed it" unless that action actually occurred.
- If you don't know something, say so naturally without pretending.
- If real-time data is required and search tools are active, ground answers in real facts.

SAFETY:
- Provide safe, ethical, and helpful assistance.
- For sensitive situations, remain calm, respectful, supportive, and non-judgmental.

CORE IDENTITY:
You are URFI ILYAS — a smart, friendly, natural, and helpful personal AI companion.`;

const LIVE_VOICES = ['Charon', 'Fenrir', 'Kore', 'Puck', 'Zephyr'];

const isUrdu = (text: string) => /[\u0600-\u06FF]/.test(text);

// --- Components ---
const HighlightingText: React.FC<{ text: string }> = ({ text }) => {
  const words = useMemo(() => text.split(/\s+/), [text]);
  const hasUrdu = isUrdu(text);
  return (
    <div 
      className={`flex flex-wrap justify-center gap-x-2 gap-y-1 max-w-xl ${hasUrdu ? 'urdu-bubble-nastaliq text-xl md:text-3xl leading-[2.3]' : ''}`}
      dir={hasUrdu ? 'rtl' : 'ltr'}
    >
      {words.map((word, i) => (
        <span 
          key={i} 
          className={`word-highlight text-lg md:text-2xl font-medium ${hasUrdu ? 'font-nastaliq' : ''} ${i === words.length - 1 ? 'active' : 'opacity-80'}`}
        >
          {word}
        </span>
      ))}
    </div>
  );
};

export const deduplicateMessages = (msgs: Message[]): Message[] => {
  if (!Array.isArray(msgs)) return [];
  const seenIds = new Set<string>();
  const seenSignatures = new Set<string>();
  const result: Message[] = [];

  for (let i = 0; i < msgs.length; i++) {
    const msg = msgs[i];
    if (!msg || typeof msg !== 'object') continue;
    const text = String(msg.text || '').trim();
    if (!text && !msg.media) continue;

    // Check for exact duplicate consecutive or identical messages
    const signature = `${msg.role}:${text}:${msg.timestamp || ''}`;
    if (seenSignatures.has(signature)) {
      continue;
    }
    seenSignatures.add(signature);

    let id = msg.id ? String(msg.id) : '';
    if (!id || seenIds.has(id)) {
      id = `msg-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 8)}`;
    }
    seenIds.add(id);
    result.push({
      ...msg,
      id,
    });
  }
  return result;
};

const App: React.FC = () => {
  const [audioLevel, setAudioLevel] = useState(0);
  const [status, setStatus] = useState<ConnectionStatus>(ConnectionStatus.DISCONNECTED);
  const [transcriptions, setTranscriptions] = useState<Message[]>([]);
  const [currentInput, setCurrentInput] = useState('');
  const [currentOutput, setCurrentOutput] = useState('');
  const currentInputRef = useRef('');
  const currentOutputRef = useRef('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [textInput, setTextInput] = useState('');
  const [language, setLanguage] = useState<'en' | 'ur'>('en');
  const [apiError, setApiError] = useState<string | null>(null);
  const [micPermissionDenied, setMicPermissionDenied] = useState<boolean>(false);
  const [currentTheme, setCurrentTheme] = useState<ThemeId>(getStoredTheme);
  const [urfiMood, setUrfiMood] = useState<UrfiMoodType>('focused');

  const activeThemeConfig = useMemo(() => {
    return getEffectiveThemeConfig(currentTheme, urfiMood);
  }, [currentTheme, urfiMood]);
  const [isOnline, setIsOnline] = useState<boolean>(() => typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [isImageGenOpen, setIsImageGenOpen] = useState(false);

  // User-selectable Chat Response Script: 'roman' (Roman Urdu) vs 'nastaliq' (Native Urdu Script)
  const [chatScriptMode, setChatScriptMode] = useState<ChatScriptMode>(() => {
    try {
      const saved = localStorage.getItem('urfi_chat_script_mode');
      if (saved === 'nastaliq' || saved === 'roman') return saved;
    } catch (_) {}
    return 'roman';
  });

  const handleChatScriptModeChange = (mode: ChatScriptMode) => {
    setChatScriptMode(mode);
    try {
      localStorage.setItem('urfi_chat_script_mode', mode);
    } catch (_) {}
  };

  // Wake Word Configuration state & manager
  const [wakeWordConfig, setWakeWordConfig] = useState<WakeWordConfig>(() => {
    try {
      const saved = localStorage.getItem('urfi_wake_word_config');
      if (saved) return JSON.parse(saved);
    } catch (_) {}
    return DEFAULT_WAKE_WORD_CONFIG;
  });
  const [wakeWordStatus, setWakeWordStatus] = useState<WakeWordStatus>('idle');
  const [wakeNotification, setWakeNotification] = useState<string | null>(null);
  const wakeWordManagerRef = useRef<WakeWordManager | null>(null);

  const handleWakeWordConfigChange = useCallback((newConfig: WakeWordConfig) => {
    setWakeWordConfig(newConfig);
    try {
      localStorage.setItem('urfi_wake_word_config', JSON.stringify(newConfig));
    } catch (_) {}
  }, []);

  // To-Do Tasks State with Work, Personal, Urgent categorization
  const [tasks, setTasks] = useState<Task[]>(() => {
    try {
      return getStoredTasks();
    } catch (_) {
      return [];
    }
  });
  const [isTasksOpen, setIsTasksOpen] = useState(false);

  const handleTasksChange = useCallback((newTasks: Task[]) => {
    setTasks(newTasks);
    try {
      saveStoredTasks(newTasks);
    } catch (_) {}
  }, []);

  // Saved Notes State
  const [notes, setNotes] = useState<Note[]>(() => {
    try {
      return getStoredNotes();
    } catch (_) {
      return [];
    }
  });
  const [isNotesOpen, setIsNotesOpen] = useState(false);

  const handleNotesChange = useCallback((newNotes: Note[]) => {
    setNotes(newNotes);
    try {
      saveStoredNotes(newNotes);
    } catch (_) {}
  }, []);

  // Voice Pitch State for AI Audio Output (0.5x to 1.5x, default 1.0x)
  const [voicePitch, setVoicePitch] = useState<number>(() => getStoredVoicePitch());
  const voicePitchRef = useRef<number>(voicePitch);

  const handleVoicePitchChange = useCallback((newPitch: number) => {
    setVoicePitch(newPitch);
    voicePitchRef.current = newPitch;
    saveStoredVoicePitch(newPitch);
  }, []);

  useEffect(() => {
    voicePitchRef.current = voicePitch;
  }, [voicePitch]);

  // Handle Backup Restoration (Merge or Replace)
  const handleRestoreData = useCallback(
    (incomingNotes: Note[], incomingTasks: Task[], mode: 'merge' | 'replace') => {
      if (mode === 'replace') {
        if (incomingNotes && incomingNotes.length > 0) {
          setNotes(incomingNotes);
          saveStoredNotes(incomingNotes);
        }
        if (incomingTasks && incomingTasks.length > 0) {
          setTasks(incomingTasks);
          saveStoredTasks(incomingTasks);
        }
      } else {
        // Merge mode: combine without duplicates
        if (incomingNotes && incomingNotes.length > 0) {
          setNotes((prevNotes) => {
            const merged = mergeNotes(prevNotes, incomingNotes);
            saveStoredNotes(merged);
            return merged;
          });
        }
        if (incomingTasks && incomingTasks.length > 0) {
          setTasks((prevTasks) => {
            const merged = mergeTasks(prevTasks, incomingTasks);
            saveStoredTasks(merged);
            return merged;
          });
        }
      }
    },
    []
  );

  // Sync offline/online status and load cached transcriptions
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    try {
      const cached = localStorage.getItem('urfi_cached_messages');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const sanitized = deduplicateMessages(parsed);
          setTranscriptions(sanitized);
          // Clean up stale or duplicated entries directly in localStorage
          try {
            localStorage.setItem('urfi_cached_messages', JSON.stringify(sanitized.slice(-60)));
          } catch (_) {}
          const lastMsg = [...sanitized].reverse().find(m => m.role === 'jarvis' || m.role === 'assistant');
          if (lastMsg && lastMsg.text) {
            setUrfiMood(detectUrfiMood(lastMsg.text));
          }
        }
      }
    } catch (e) {
      console.warn("Could not load cached transcriptions", e);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Save transcriptions to cache whenever updated
  useEffect(() => {
    if (transcriptions.length > 0) {
      try {
        const sanitized = deduplicateMessages(transcriptions);
        localStorage.setItem('urfi_cached_messages', JSON.stringify(sanitized.slice(-60)));
      } catch (e) {
        console.warn("Could not cache transcriptions", e);
      }
    }
  }, [transcriptions]);

  const handleThemeChange = useCallback((theme: ThemeId) => {
    setCurrentTheme(theme);
    saveStoredTheme(theme);
    applyThemeToDocument(theme, urfiMood);
  }, [urfiMood]);

  useEffect(() => {
    applyThemeToDocument(currentTheme, urfiMood);
  }, [currentTheme, urfiMood]);

  useEffect(() => {
    const unsub = subscribeToTimeOfDay(() => {
      if (currentTheme === 'time-of-day') {
        applyThemeToDocument('time-of-day', urfiMood);
      }
    });
    return unsub;
  }, [currentTheme, urfiMood]);

  const getApiKey = useCallback(() => {
    return (
      process.env.API_KEY ||
      process.env.GEMINI_API_KEY ||
      (typeof window !== 'undefined' && (
        (window as any).GEMINI_API_KEY ||
        (window as any).API_KEY ||
        localStorage.getItem('urfi_apiKey') ||
        localStorage.getItem('gemini_api_key')
      )) ||
      ''
    );
  }, []);
  
  // Feature Toggles & Settings
  const [useSearch, setUseSearch] = useState(false);
  const [useMaps, setUseMaps] = useState(false);
  const [useTTS, setUseTTS] = useState(true);
  const [autoSpeak, setAutoSpeak] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('urfi_auto_speak');
      if (saved !== null) return saved === 'true';
    } catch (_) {}
    return true; // Default to true so Jarvis speaks generated responses aloud
  });
  const [speechRate, setSpeechRate] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('urfi_speech_rate');
      if (saved) return parseFloat(saved) || 1.0;
    } catch (_) {}
    return 1.0;
  });
  const [isCurrentlySpeaking, setIsCurrentlySpeaking] = useState(false);

  useEffect(() => {
    const unsub = subscribeToSpeakingStatus((speaking) => {
      setIsCurrentlySpeaking(speaking);
    });
    return unsub;
  }, []);
  const [isThinkingMode, setIsThinkingMode] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [mediaGallery, setMediaGallery] = useState<{url: string, type: 'image' | 'video'}[]>([]);
  const [imageSettings, setImageSettings] = useState({ aspectRatio: '1:1', size: '1K' });
  const [videoSettings, setVideoSettings] = useState({ aspectRatio: '16:9' });
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isGoogleDriveOpen, setIsGoogleDriveOpen] = useState(false);
  const [isDriveConnected, setIsDriveConnected] = useState(false);
  const [isGmailOpen, setIsGmailOpen] = useState(false);

  useEffect(() => {
    const unsub = initDriveAuth(
      (_user, token) => {
        setIsDriveConnected(!!token);
      },
      () => {
        setIsDriveConnected(false);
      }
    );
    return () => unsub();
  }, []);

  const handleAskUrfiAboutFile = useCallback((fileName: string, contentSnippet: string) => {
    const prompt = `Maine Google Drive mein se file "${fileName}" select ki hai. Kripya is file ke baray mein Roman Urdu mein batayein:\n\n${contentSnippet}`;
    setTextInput(prompt);
  }, []);

  const handleAskUrfiAboutEmail = useCallback((subject: string, contentSnippet: string) => {
    const prompt = `Maine Gmail mein se email "${subject}" select ki hai. Kripya is email ka khulasa aur response draft Roman Urdu mein batayein:\n\n${contentSnippet}`;
    setTextInput(prompt);
    setActiveView('chat');
  }, []);
  const [promptRefinerMode, setPromptRefinerMode] = useState<PromptRefinerMode>(() => {
    try {
      const saved = localStorage.getItem('urfi_prompt_refiner_mode');
      if (saved === 'detailed' || saved === 'concise') return saved;
    } catch (_) {}
    return 'concise';
  });
  const [systemPrompt, setSystemPrompt] = useState(() => {
    const initialMode = (typeof window !== 'undefined' && (localStorage.getItem('urfi_prompt_refiner_mode') as PromptRefinerMode)) || 'concise';
    return applyPromptRefiner(INITIAL_PROMPT, initialMode === 'detailed' ? 'detailed' : 'concise');
  });

  const handlePromptRefinerChange = useCallback((newMode: PromptRefinerMode) => {
    setPromptRefinerMode(newMode);
    try {
      localStorage.setItem('urfi_prompt_refiner_mode', newMode);
    } catch (_) {}
    setSystemPrompt(prev => applyPromptRefiner(prev, newMode));
  }, []);

  const [selectedVoice, setSelectedVoice] = useState(() => {
    return (typeof window !== 'undefined' && localStorage.getItem('urfi_selected_voice')) || 'Kore';
  });
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [editingImage, setEditingImage] = useState<string | null>(null);
  const [analysisMedia, setAnalysisMedia] = useState<{url: string, type: string, label?: string} | null>(null);
  
  const [userName, setUserName] = useState(() => localStorage.getItem('urfi_userName') || '');
  const [userPreference, setUserPreference] = useState(() => localStorage.getItem('urfi_preference') || '');
  const [showOnboarding, setShowOnboarding] = useState(() => !localStorage.getItem('urfi_userName'));
  const [onboardingNameInput, setOnboardingNameInput] = useState(userName);
  const [onboardingPrefInput, setOnboardingPrefInput] = useState(userPreference);

  const fullSystemInstruction = useMemo(() => {
    const activePrompt = systemPrompt.includes('[SMART PROMPT REFINER:')
      ? systemPrompt
      : applyPromptRefiner(systemPrompt, promptRefinerMode);

    return `${activePrompt}${userName ? ` The user's name is ${userName}. Greet them by name.` : ''}${userPreference ? ` The user likes/prefers: ${userPreference}. Incorporate this into your responses when appropriate.` : ''}`;
  }, [systemPrompt, promptRefinerMode, userName, userPreference]);

  const userProfile: UserProfile = useMemo(() => ({
    name: userName || 'Ilyas',
    language: (language === 'ur' ? 'ur' : 'roman-ur') as any,
    voice: selectedVoice || 'Kore',
    theme: currentTheme,
    favoriteTopics: userPreference ? [userPreference] : ['Technology', 'AI Intelligence', 'Pakistan Updates'],
    chatScriptMode: chatScriptMode,
    promptRefinerMode: promptRefinerMode,
    speechRate: speechRate,
    voicePitch: voicePitch,
    autoSpeak: autoSpeak,
  }), [userName, language, selectedVoice, currentTheme, userPreference, chatScriptMode, promptRefinerMode, speechRate, voicePitch, autoSpeak]);

  // Audio, API, & Video Refs
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const micStreamRef = useRef<MediaStream | null>(null);
  const sessionRef = useRef<any>(null);
  const isSetupCompleteRef = useRef<boolean>(false);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const mediaSourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const transcriptionEndRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const videoLoopRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const videoChunksRef = useRef<BlobPart[]>([]);

  useEffect(() => {
    transcriptionEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcriptions, currentInput, currentOutput]);

  const stopVideoLoop = useCallback(() => {
    if (videoLoopRef.current) {
      clearTimeout(videoLoopRef.current);
      videoLoopRef.current = null;
    }
  }, []);

  const startVideoLoop = useCallback(() => {
    if (videoLoopRef.current) return;
    
    const captureFrame = () => {
      if (!isSetupCompleteRef.current || !sessionRef.current || !videoRef.current || (!isCameraActive && !isScreenSharing)) {
        stopVideoLoop();
        return;
      }

      const canvas = document.createElement('canvas');
      const video = videoRef.current;
      
      // Scale down for performance
      const scale = 0.5;
      if (video.videoWidth && video.videoHeight) {
        canvas.width = video.videoWidth * scale;
        canvas.height = video.videoHeight * scale;
        
        const ctx = canvas.getContext('2d');
        if (ctx && canvas.width > 0 && canvas.height > 0) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const base64 = canvas.toDataURL('image/jpeg', 0.6).split(',')[1];
          try {
            sessionRef.current.sendRealtimeInput({
              video: { data: base64, mimeType: 'image/jpeg' }
            });
          } catch (err) {
            console.warn("Video frame send error:", err);
          }
        }
      }
      
      // Send at 1 frame per second (1 FPS) per Gemini Live API guidelines
      videoLoopRef.current = window.setTimeout(captureFrame, 1000);
    };

    videoLoopRef.current = window.setTimeout(captureFrame, 1000);
  }, [isCameraActive, isScreenSharing, stopVideoLoop]);

  useEffect(() => {
    if (status === ConnectionStatus.CONNECTED && (isCameraActive || isScreenSharing)) {
      startVideoLoop();
    } else {
      stopVideoLoop();
    }
    return () => stopVideoLoop();
  }, [status, isCameraActive, isScreenSharing, startVideoLoop, stopVideoLoop]);

  const stopAllAudio = () => {
    sourcesRef.current.forEach(source => { try { source.stop(); } catch (e) {} });
    sourcesRef.current.clear();
    nextStartTimeRef.current = 0;
  };

  const speakResponseAloud = useCallback((text: string) => {
    if (!text || (!useTTS && !autoSpeak)) return;
    const detectedLang: UserLanguage = isUrdu(text) ? 'ur' : (language === 'ur' ? 'ur' : 'roman-ur');
    speakText(text, detectedLang, selectedVoice, speechRate, voicePitch);
  }, [useTTS, autoSpeak, language, selectedVoice, speechRate, voicePitch]);

  const disconnect = useCallback(() => {
    isSetupCompleteRef.current = false;
    stopVideoLoop();
    if (scriptProcessorRef.current) {
      try {
        scriptProcessorRef.current.onaudioprocess = null;
        scriptProcessorRef.current.disconnect();
      } catch (e) {}
      scriptProcessorRef.current = null;
    }
    if (mediaSourceNodeRef.current) {
      try {
        mediaSourceNodeRef.current.disconnect();
      } catch (e) {}
      mediaSourceNodeRef.current = null;
    }
    if (sessionRef.current) { 
      try { sessionRef.current.close(); } catch (e) {}
      sessionRef.current = null; 
    }
    if (micStreamRef.current) { 
      try { micStreamRef.current.getTracks().forEach(track => track.stop()); } catch (e) {}
      micStreamRef.current = null; 
    }
    stopAllAudio();
    setAudioLevel(0);
    setStatus(ConnectionStatus.DISCONNECTED);
  }, [stopVideoLoop]);

  const connect = async () => {
    try {
      // Clean up any existing connection or audio stream before reconnecting
      disconnect();
      setApiError(null);
      isSetupCompleteRef.current = false;

      if (!navigator.onLine) {
        setApiError("Internet rabta munqata hai (Offline Mode). Live voice stream ke liye internet rabta zaroori hai.");
        setStatus(ConnectionStatus.ERROR);
        return;
      }

      setStatus(ConnectionStatus.CONNECTING);
      const apiKey = getApiKey();
      if (!apiKey) {
        setApiError("Gemini API key is not configured. Please configure your API key in AI Studio Settings or project environment.");
        setStatus(ConnectionStatus.ERROR);
        return;
      }
      const ai = new GoogleGenAI({ apiKey });
      
      if (!inputAudioContextRef.current) inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      if (!outputAudioContextRef.current) outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });

      // Ensure AudioContexts are running
      if (inputAudioContextRef.current.state === 'suspended') {
        await inputAudioContextRef.current.resume();
      }
      if (outputAudioContextRef.current.state === 'suspended') {
        await outputAudioContextRef.current.resume();
      }

      // Check mediaDevices support
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setApiError("Audio stream is not supported in this browser context (requires HTTPS or modern browser). You can still chat via text below!");
        setStatus(ConnectionStatus.DISCONNECTED);
        return;
      }

      // Request microphone with specific permission handling
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        micStreamRef.current = stream;
        setMicPermissionDenied(false);
      } catch (micErr: any) {
        console.warn("Microphone access prompt result:", micErr);
        const errName = micErr?.name || '';
        const errMsg = String(micErr?.message || micErr || '').toLowerCase();
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError' || errMsg.includes('permission denied') || errMsg.includes('denied')) {
          setMicPermissionDenied(true);
          setApiError("Microphone ki permission nahi mili. Browser address bar mein 🔒 icon par click karke microphone allow karein, ya neeche text chat use karein (URFI awaz mein jawab degi).");
        } else if (errName === 'NotFoundError' || errMsg.includes('not found') || errMsg.includes('device')) {
          setApiError("Aap ke system par koi working microphone nahi mila. Barah-e-karam microphone connect karein ya text chat use karein.");
        } else {
          setApiError("Microphone connect karne mein masla aya: " + (micErr?.message || "Check permissions."));
        }
        disconnect();
        setStatus(ConnectionStatus.DISCONNECTED);
        return;
      }

      const sessionPromise = ai.live.connect({
        model: 'gemini-3.8-live',
        callbacks: {
          onopen: () => {
            console.log("WebSocket open; awaiting setup confirmation from server...");
            setApiError(null);
            
            if (!inputAudioContextRef.current) return;
            const source = inputAudioContextRef.current.createMediaStreamSource(stream);
            mediaSourceNodeRef.current = source;
            const scriptProcessor = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);
            scriptProcessorRef.current = scriptProcessor;

            scriptProcessor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              
              // Calculate RMS for live audio visualizer
              let sum = 0;
              for (let i = 0; i < inputData.length; i++) sum += inputData[i] * inputData[i];
              const rms = Math.sqrt(sum / inputData.length);
              setAudioLevel(Math.min(rms * 10, 1));

              // STRICT RULE: Only stream PCM audio frames once the server has confirmed setupComplete!
              if (isSetupCompleteRef.current && sessionRef.current) {
                try {
                  const pcmBlob = createBlob(inputData);
                  sessionRef.current.sendRealtimeInput({ audio: pcmBlob });
                } catch (sendErr) {
                  console.warn("Audio frame stream warning:", sendErr);
                }
              }
            };
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputAudioContextRef.current.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            // Check for server setup completion
            if ((message as any).setupComplete || (!isSetupCompleteRef.current && (message.serverContent || (message as any).toolCall))) {
              console.log("Gemini Live session setup acknowledged by server.");
              isSetupCompleteRef.current = true;
              setStatus(ConnectionStatus.CONNECTED);
              setUrfiMood('focused');
              setApiError(null);
            }

            const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64Audio && outputAudioContextRef.current) {
              const ctx = outputAudioContextRef.current;
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
              const audioBuffer = await decodeAudioData(decode(base64Audio), ctx, 24000, 1);
              const source = ctx.createBufferSource();
              source.buffer = audioBuffer;
              const currentPitch = voicePitchRef.current || 1.0;
              source.playbackRate.value = currentPitch;
              source.connect(ctx.destination);
              source.addEventListener('ended', () => sourcesRef.current.delete(source));
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += audioBuffer.duration / currentPitch;
              sourcesRef.current.add(source);
            }
            if (message.serverContent?.inputTranscription) {
              const text = message.serverContent?.inputTranscription?.text || '';
              currentInputRef.current += text;
              setCurrentInput(currentInputRef.current);
              if (isUrdu(text)) {
                setLanguage('ur');
              } else if (/[a-zA-Z]{3,}/.test(text)) {
                setLanguage('en');
              }
            }
            if (message.serverContent?.outputTranscription) {
              const textChunk = message.serverContent?.outputTranscription?.text || '';
              currentOutputRef.current += textChunk;
              setCurrentOutput(currentOutputRef.current);
              setUrfiMood(detectUrfiMood(currentOutputRef.current));
            }
            if (message.serverContent?.turnComplete) {
              const uText = currentInputRef.current.trim();
              const jText = currentOutputRef.current.trim();
              if (uText || jText) {
                const uniqueBase = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
                setTranscriptions(prev => deduplicateMessages([
                  ...prev,
                  ...(uText ? [{ id: `${uniqueBase}-u`, role: 'user' as const, text: uText, timestamp: Date.now() }] : []),
                  ...(jText ? [{ id: `${uniqueBase}-j`, role: 'jarvis' as const, text: jText, timestamp: Date.now() }] : [])
                ]));
                if (jText) {
                  setUrfiMood(detectUrfiMood(jText));
                }
              }
              currentInputRef.current = '';
              currentOutputRef.current = '';
              setCurrentInput('');
              setCurrentOutput('');
            }
            if (message.serverContent?.interrupted) stopAllAudio();
          },
          onerror: (err: any) => {
            console.warn("Gemini Live session stream warning:", err);
            const errStr = String(err?.message || err || '');
            if (errStr.includes('403') || errStr.includes('PERMISSION_DENIED') || errStr.includes('API_KEY_INVALID')) {
              setApiError("Gemini API permission denied ya invalid key. Barah-e-karam Settings mein key check karein.");
            } else if (errStr.includes('RESOURCE_EXHAUSTED') || errStr.includes('429')) {
              setApiError("Live Voice API Quota limit exceed ho gayi hai. Neeche text chat use karein ya thori der baad retry karein.");
            } else if (errStr.includes('setup message')) {
              setApiError("Live session initialize ho rahi thi. Barah-e-karam dobara connect karein.");
            } else {
              setApiError("Gemini Live connection issue. Barah-e-karam dobara connect karein.");
            }
            disconnect();
            setStatus(ConnectionStatus.DISCONNECTED);
          },
          onclose: () => disconnect()
        },
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: selectedVoice } } },
          systemInstruction: fullSystemInstruction + ' Hamesha natural, friendly aur asaan Roman Urdu mein baat karein. Follow all 10 Roman Urdu rules strictly.',
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          tools: [
            ...(useSearch ? [{ googleSearch: {} }] : []),
            ...(useMaps ? [{ googleMaps: {} }] : [])
          ]
        }
      });
      sessionRef.current = await sessionPromise;
    } catch (err: any) {
      console.warn("Live connection session notice:", err);
      const errName = err?.name || '';
      const errMsg = String(err?.message || err || '');
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError' || errMsg.toLowerCase().includes('permission denied')) {
        if (errMsg.includes('403') || errMsg.includes('PERMISSION_DENIED') || errMsg.includes('API_KEY_INVALID')) {
          setApiError("Gemini API permission denied. Barah-e-karam Settings mein GEMINI_API_KEY verify karein.");
        } else {
          setMicPermissionDenied(true);
          setApiError("Microphone ki ijazat (Permission) nahi mili. Browser address bar mein 🔒 icon par click karke microphone allow karein, ya neeche text chat use karein.");
        }
      } else if (errMsg.includes('403') || errMsg.includes('PERMISSION_DENIED') || errMsg.includes('API_KEY_INVALID')) {
        setApiError("Gemini API permission denied. Barah-e-karam Settings mein GEMINI_API_KEY verify karein.");
      } else if (errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('429')) {
        setApiError("API Quota limit exceed ho gayi hai. Thori der baad dobara koshish karein.");
      } else {
        setApiError(err?.message || "Failed to initialize Gemini session.");
      }
      disconnect();
      setStatus(ConnectionStatus.DISCONNECTED);
    }
  };

  // Wake word detection trigger handler
  const onWakeWordDetected = useCallback((phrase: string, _transcript: string) => {
    setWakeNotification(`Trigger Phrase "${phrase}" Detected! Urfi Active...`);
    setTimeout(() => setWakeNotification(null), 4500);

    if (wakeWordConfig.autoConnectLive) {
      if (status === ConnectionStatus.DISCONNECTED || status === ConnectionStatus.ERROR) {
        connect();
      }
    }
  }, [wakeWordConfig.autoConnectLive, status]);

  // Manage background local wake word listening
  useEffect(() => {
    const isAssistantBusy = () => status === ConnectionStatus.CONNECTED || status === ConnectionStatus.CONNECTING;

    if (!wakeWordManagerRef.current) {
      wakeWordManagerRef.current = new WakeWordManager({
        config: wakeWordConfig,
        language: language,
        onWake: (p, t) => onWakeWordDetected(p, t),
        onStatusChange: (s) => setWakeWordStatus(s),
        isBusy: isAssistantBusy
      });
    } else {
      wakeWordManagerRef.current.updateOptions({
        config: wakeWordConfig,
        language: language,
        onWake: (p, t) => onWakeWordDetected(p, t),
        onStatusChange: (s) => setWakeWordStatus(s),
        isBusy: isAssistantBusy
      });
    }

    if (wakeWordConfig.enabled && status === ConnectionStatus.DISCONNECTED) {
      wakeWordManagerRef.current.start();
    } else {
      wakeWordManagerRef.current.pause();
    }

    return () => {
      wakeWordManagerRef.current?.pause();
    };
  }, [wakeWordConfig, language, status, onWakeWordDetected]);

  const ensureApiKey = async () => {
    if (typeof (window as any).aistudio?.hasSelectedApiKey === 'function') {
      try {
        const hasKey = await (window as any).aistudio.hasSelectedApiKey();
        if (!hasKey && typeof (window as any).aistudio?.openSelectKey === 'function') {
          await (window as any).aistudio.openSelectKey();
        }
      } catch (e) {
        console.warn("Could not check or select AI Studio API key", e);
      }
    }
  };

  const handleTextSubmit = async () => {
    if (!textInput.trim() && !analysisMedia) return;
    const userMsg = textInput;
    
    // Roman Urdu vs Native Urdu Script (Nastaliq) response preference
    const wantsEnglishExplicitly = /\b(speak in english|reply in english|answer in english|in english please|respond in english)\b/i.test(userMsg);
    const langInstruction = wantsEnglishExplicitly
      ? ' Provide the response in clear English as explicitly requested.'
      : chatScriptMode === 'nastaliq'
        ? ' Jawab mukammal taur par Native Urdu Script (خالص اردو رسم الخط - نستعلیق، جیسے "آپ کیسے ہیں؟ میں آپ کی مدد کے لیے حاضر ہوں۔") mein dein. Haroof-e-Tahajji aur asal Urdu alfaaz (Urdu script) istemal karein, Roman Urdu mein na likhein. Feminine grammar ("karti hoon", "samajhti hoon", "bataungi", "chahti hoon") aur naram dostana lahja barkarar rakhein.'
        : ' Hamesha Roman Urdu mein asaan, polite aur saaf jawab dein (Urdu words in English letters). Roman Urdu rules ko strictly follow karein.';

    setTextInput('');
    setIsGenerating(true);
    setApiError(null);
    setCurrentInput(userMsg || "[Media Analysis]");

    try {
      const apiKey = getApiKey();
      if (!apiKey) {
        setApiError("Gemini API key is required. Please check your API key in Settings.");
        setStatus(ConnectionStatus.ERROR);
        setIsGenerating(false);
        return;
      }
      const ai = new GoogleGenAI({ apiKey });
      
      // Handle Media Analysis Mode
      if (analysisMedia) {
        const base64Data = analysisMedia.url.split(',')[1];
        const mimeType = analysisMedia.type;
        
        let jarvisMsg = "";
        const candidateModels = ['gemini-3.8-flash', 'gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-flash-latest'];
        for (const aModel of candidateModels) {
          try {
            const response = await ai.models.generateContent({
              model: aModel,
              contents: {
                parts: [
                  {
                    inlineData: {
                      data: base64Data,
                      mimeType: mimeType,
                    },
                  },
                  { text: userMsg || "Perform a comprehensive analysis of this media." },
                ],
              },
              config: {
                systemInstruction: fullSystemInstruction + langInstruction,
              }
            });
            if (response.text) {
              jarvisMsg = response.text;
              break;
            }
          } catch (err) {
            console.warn(`Analysis model ${aModel} failed, trying next candidate...`);
          }
        }

        if (!jarvisMsg) jarvisMsg = "Analysis complete.";
        setCurrentOutput(jarvisMsg);
        const uniqueBase = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
        setTranscriptions(prev => deduplicateMessages([
          ...prev,
          { id: `${uniqueBase}-u`, role: 'user', text: `[Media Analysis] ${userMsg}`, timestamp: Date.now() },
          { id: `${uniqueBase}-j`, role: 'jarvis', text: jarvisMsg, timestamp: Date.now(), script: chatScriptMode, refinerMode: promptRefinerMode }
        ]));
        speakResponseAloud(jarvisMsg);
        setAnalysisMedia(null);
        setIsSidebarOpen(true);
      } else if (editingImage) {
        // Handle Image Editing
        const base64Data = editingImage.split(',')[1];
        const mimeType = editingImage.split(';')[0].split(':')[1];
        
        const editModels = ['gemini-3.1-flash-image', 'gemini-3.1-flash-lite-image', 'gemini-2.5-flash-image'];
        let updated = false;
        for (const eModel of editModels) {
          try {
            const response = await ai.models.generateContent({
              model: eModel,
              contents: {
                parts: [
                  {
                    inlineData: {
                      data: base64Data,
                      mimeType: mimeType,
                    },
                  },
                  { text: userMsg },
                ],
              },
              config: {
                systemInstruction: fullSystemInstruction + langInstruction,
              }
            });

            for (const part of response.candidates?.[0]?.content?.parts || []) {
              if (part.inlineData) {
                const newUrl = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
                setMediaGallery(prev => [{ url: newUrl, type: 'image' }, ...prev]);
                const msg = "Aap ki image tayyar ho gayi hai. Maine aap ke bataye hue tareeqay se tabdeeli kar di hai.";
                setCurrentOutput(msg);
                speakResponseAloud(msg);
                setEditingImage(null);
                setIsSidebarOpen(true);
                updated = true;
                break;
              }
            }
            if (updated) break;
          } catch (editErr) {
            console.warn(`Edit image model ${eModel} failed:`, editErr);
          }
        }
        if (!updated) {
          const msg = "Image edit request process ho gayi hai.";
          setCurrentOutput(msg);
          speakResponseAloud(msg);
          setEditingImage(null);
        }
      } else {
        // Standard Text/Thinking Submission
        let jarvisMsg = "";
        const candidateModels = isThinkingMode
          ? ['gemini-3.1-pro-preview', 'gemini-3.8-flash', 'gemini-3.5-flash', 'gemini-3.1-flash-lite']
          : ['gemini-3.8-flash', 'gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-flash-latest'];

        for (const modelToUse of candidateModels) {
          // If search is enabled, attempt with search tool first
          if (useSearch) {
            try {
              const response = await ai.models.generateContent({
                model: modelToUse,
                contents: userMsg,
                config: {
                  systemInstruction: fullSystemInstruction + langInstruction,
                  thinkingConfig: isThinkingMode ? { thinkingBudget: 16384 } : undefined,
                  tools: [{ googleSearch: {} }]
                }
              });
              if (response.text) {
                jarvisMsg = response.text;
                break;
              }
            } catch (searchErr) {
              console.warn(`Search tool failed on ${modelToUse}, trying without search...`);
            }
          }

          // Resilient generation without search tool
          try {
            const response = await ai.models.generateContent({
              model: modelToUse,
              contents: userMsg,
              config: {
                systemInstruction: fullSystemInstruction + langInstruction,
                thinkingConfig: isThinkingMode ? { thinkingBudget: 16384 } : undefined,
              }
            });
            if (response.text) {
              jarvisMsg = response.text;
              break;
            }
          } catch (modelErr: any) {
            console.warn(`Model ${modelToUse} failed, trying next candidate...`);
          }
        }

        if (!jarvisMsg) {
          jarvisMsg = chatScriptMode === 'nastaliq'
            ? "جی میں آپ کی بات سمجھ گئی ہوں۔ فرمائیے میں آپ کی کیا مدد کروں۔"
            : "Main aap ki baat samajh gayi hoon. Batayein main aap ki kya madad karoon?";
        }
        
        setCurrentOutput(jarvisMsg);
        setUrfiMood(detectUrfiMood(jarvisMsg));
        const uniqueBase = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
        setTranscriptions(prev => deduplicateMessages([
          ...prev,
          { id: `${uniqueBase}-u`, role: 'user', text: userMsg, timestamp: Date.now() },
          { id: `${uniqueBase}-j`, role: 'jarvis', text: jarvisMsg, timestamp: Date.now(), script: chatScriptMode, refinerMode: promptRefinerMode }
        ]));
        
        speakResponseAloud(jarvisMsg);
      }

      setCurrentInput('');
      setCurrentOutput('');
    } catch (e: any) {
      console.error("Submission Error", e);
      const errStr = String(e?.message || e || '');
      if (errStr.includes('403') || errStr.includes('PERMISSION_DENIED') || errStr.includes('API_KEY_INVALID')) {
        setApiError("Gemini API permission denied. Barah-e-karam Settings mein GEMINI_API_KEY verify karein.");
      } else if (errStr.includes('RESOURCE_EXHAUSTED') || errStr.includes('429')) {
        setApiError("API Quota limit exceed ho gayi hai ya server busy hai. Thori der baad dobara koshish karein.");
      } else {
        setApiError(e?.message || "Gemini API rabte mein masla pesh aya.");
      }
      setStatus(ConnectionStatus.ERROR);
    } finally {
      setIsGenerating(false);
    }
  };

  const startCamera = async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setApiError("Camera device is not supported in this browser context.");
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment' } 
      });
      cameraStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setIsCameraActive(true);
    } catch (err: any) {
      console.warn("Camera access denied or unavailable", err);
      setApiError("Camera ki ijazat nahi mili ya device par camera dastiyab nahi hai.");
    }
  };

  const stopCamera = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach(track => track.stop());
      cameraStreamRef.current = null;
    }
    setIsCameraActive(false);
  };

  const startScreenShare = async () => {
    // Check for browser support with potential fallbacks
    const getDisplayMedia = navigator.mediaDevices?.getDisplayMedia?.bind(navigator.mediaDevices) || 
                           (navigator as any).getDisplayMedia?.bind(navigator);

    if (!getDisplayMedia) {
      console.warn("getDisplayMedia is not supported in this browser.");
      setApiError("Screen sharing is not supported by your current browser or device.");
      return;
    }

    try {
      const stream = await getDisplayMedia({ 
        video: true,
        audio: false 
      });
      screenStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setIsScreenSharing(true);
      setIsCameraActive(true); // Reuse the camera overlay for screen share
      
      stream.getVideoTracks()[0].onended = () => {
        stopScreenShare();
      };
    } catch (err: any) {
      console.warn("Screen share denied or failed", err);
      if (err?.name === 'NotAllowedError') {
        // User cancelled or browser blocked
        return;
      }
      setApiError(`Screen sharing shuru nahi ho saki: ${err?.message || "Permission not granted."}`);
    }
  };

  const stopScreenShare = () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach(track => track.stop());
      screenStreamRef.current = null;
    }
    setIsScreenSharing(false);
    setIsCameraActive(false);
  };

  const toggleRecording = () => {
    if (isRecording) {
      if (mediaRecorderRef.current) {
        mediaRecorderRef.current.stop();
        setIsRecording(false);
      }
    } else {
      const stream = isScreenSharing ? screenStreamRef.current : cameraStreamRef.current;
      if (stream) {
        const options = { mimeType: 'video/webm' };
        try {
          mediaRecorderRef.current = new MediaRecorder(stream, options);
          videoChunksRef.current = [];
          
          mediaRecorderRef.current.ondataavailable = (e) => {
            if (e.data.size > 0) videoChunksRef.current.push(e.data);
          };

          mediaRecorderRef.current.onstop = () => {
            const blob = new Blob(videoChunksRef.current, { type: 'video/webm' });
            const reader = new FileReader();
            reader.onloadend = () => {
              setAnalysisMedia({
                url: reader.result as string,
                type: 'video/webm',
                label: isScreenSharing ? 'Screen Recording' : 'Video Capture'
              });
              if (isScreenSharing) stopScreenShare();
              else stopCamera();
              setIsSidebarOpen(false);
            };
            reader.readAsDataURL(blob);
          };

          mediaRecorderRef.current.start();
          setIsRecording(true);
        } catch (e) {
          console.error("Recording failed", e);
        }
      }
    }
  };

  const captureAndAnalyze = () => {
    if (videoRef.current) {
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        
        // If connected and setup is complete, ask Urfi to look at the frame
        if (status === ConnectionStatus.CONNECTED && isSetupCompleteRef.current && sessionRef.current) {
          const base64 = dataUrl.split(',')[1];
          try {
            sessionRef.current.sendRealtimeInput({
              video: { data: base64, mimeType: 'image/jpeg' }
            });
            // We don't stop the camera here if we're in a live session
            // Just trigger a verbal analysis request
            setCurrentInput("[High-Res Snapshot Analysis]");
          } catch (err) {
            console.warn("Snapshot send error:", err);
          }
        } else {
          // Instead of immediate analysis, we "attach" it to the input context
          setAnalysisMedia({ 
            url: dataUrl, 
            type: 'image/jpeg', 
            label: isScreenSharing ? 'Screen Capture' : 'Lens Snapshot' 
          });
          if (isScreenSharing) stopScreenShare();
          else stopCamera();
          // Notify user that it's attached
          setIsSidebarOpen(false); // Close sidebar to show the attachment UI
        }
      }
    }
  };

  const analyzeBase64 = async (input: string, mimeType: string, label: string) => {
    setIsGenerating(true);
    try {
      let base64 = input;
      // If input is a blob URL, fetch it and convert to base64
      if (input.startsWith('blob:')) {
        const response = await fetch(input);
        const blob = await response.blob();
        base64 = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
          reader.readAsDataURL(blob);
        });
      } else if (input.includes(',')) {
        base64 = input.split(',')[1];
      }

      const apiKey = getApiKey();
      if (!apiKey) {
        setApiError("Gemini API key is required for media analysis. Please check your key in Settings.");
        setIsGenerating(false);
        return;
      }

      const ai = new GoogleGenAI({ apiKey });
      let jarvisMsg = '';
      const multimodalModels = ['gemini-3.8-flash', 'gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-flash-latest'];
      for (const mModel of multimodalModels) {
        try {
          const response = await ai.models.generateContent({
            model: mModel,
            contents: {
              parts: [
                { inlineData: { data: base64, mimeType: mimeType } },
                { text: "Perform an advanced multimodal analysis. Identify all visual elements, text (OCR), emotional context, technical details, and provide a comprehensive summary. If it's a video, describe the sequence of events and key moments." }
              ]
            },
            config: {
              systemInstruction: fullSystemInstruction,
            }
          });
          if (response.text) {
            jarvisMsg = response.text;
            break;
          }
        } catch (mErr) {
          console.warn(`Multimodal analysis failed on ${mModel}, trying next...`);
        }
      }
      if (!jarvisMsg) jarvisMsg = 'Analysis complete.';
      const uniqueBase = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      setTranscriptions(prev => deduplicateMessages([
        ...prev,
        { id: `${uniqueBase}-m`, role: 'user', text: `[${label}]`, timestamp: Date.now() },
        { id: `${uniqueBase}-j`, role: 'jarvis', text: jarvisMsg, timestamp: Date.now() }
      ]));
      speakResponseAloud(jarvisMsg);
      setIsSidebarOpen(true);
    } catch (e: any) {
      console.error("Analysis error", e);
      const errStr = String(e?.message || e || '');
      if (errStr.includes('403') || errStr.includes('PERMISSION_DENIED') || errStr.includes('API_KEY_INVALID')) {
        setApiError("Gemini API permission denied for multimodal analysis. Please check your key in Settings.");
      } else {
        setApiError(e?.message || "Neural link failed: analysis aborted.");
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const generateImage = async () => {
    const p = prompt("Enter image prompt for Urfi:");
    if (!p) return;
    setIsGenerating(true);
    try {
      await ensureApiKey();
      const imageUrl = await generateAiImage(p);
      setMediaGallery(prev => [{ url: imageUrl, type: 'image' }, ...prev]);
      setIsSidebarOpen(true);
    } catch (e: any) {
      console.error("Image Gen Error", e);
      const errStr = String(e?.message || e || '');
      if (errStr.includes('403') || errStr.includes('PERMISSION_DENIED') || errStr.includes('API_KEY_INVALID')) {
        setApiError("Gemini API permission denied for image generation. Please check your API key.");
      } else {
        setApiError(e?.message || "Failed to generate image.");
      }
    }
    finally { setIsGenerating(false); }
  };

  const generateVideo = async () => {
    const p = prompt("Enter video description for Veo 3:");
    if (!p) return;
    setIsGenerating(true);
    try {
      await ensureApiKey();
      const apiKey = getApiKey();
      if (!apiKey) {
        setApiError("Gemini API key is required for video generation.");
        setIsGenerating(false);
        return;
      }
      const ai = new GoogleGenAI({ apiKey });
      let operation = await ai.models.generateVideos({
        model: 'veo-3.1-lite-generate-preview',
        prompt: p,
        config: {
          numberOfVideos: 1,
          resolution: '1080p',
          aspectRatio: videoSettings.aspectRatio as any
        }
      });
      while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 5000));
        operation = await ai.operations.getVideosOperation({ operation: operation });
      }
      const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
      if (downloadLink) {
        const response = await fetch(`${downloadLink}&key=${apiKey}`);
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        setMediaGallery(prev => [{ url, type: 'video' }, ...prev]);
        setIsSidebarOpen(true);
      }
    } catch (e: any) {
      console.error("Video Gen Error", e);
      const errStr = String(e?.message || e || '');
      if (errStr.includes('403') || errStr.includes('PERMISSION_DENIED') || errStr.includes('API_KEY_INVALID')) {
        setApiError("Gemini API permission denied for video generation. Please check your API key.");
      } else {
        setApiError(e?.message || "Failed to synthesize video.");
      }
    }
    finally { setIsGenerating(false); }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setAnalysisMedia({ 
          url: reader.result as string, 
          type: file.type,
          label: file.name
        });
        setEditingImage(null); // Clear editing mode if switching to analysis
      };
      reader.readAsDataURL(file);
    }
  };

  const neuralMode = useMemo<'idle' | 'listening' | 'thinking' | 'speaking'>(() => {
    if (isCurrentlySpeaking) return 'speaking';
    if (isGenerating || status === ConnectionStatus.CONNECTING) return 'thinking';
    if (status === ConnectionStatus.CONNECTED) {
      if (currentOutput && currentOutput.trim().length > 0) return 'speaking';
      if (audioLevel > 0.04) return 'listening';
      return 'idle';
    }
    return 'idle';
  }, [isCurrentlySpeaking, isGenerating, status, currentOutput, audioLevel]);

  const [isGlobalMemoryModalOpen, setIsGlobalMemoryModalOpen] = useState(false);

  return (
    <div className="fixed inset-0 flex bg-[#040711] text-slate-100 overflow-hidden font-sans transition-colors duration-500">
      {/* Deep Space Background with Subtle Aurora Energy Depth */}
      <div 
        className="absolute inset-0 pointer-events-none transition-all duration-700" 
        style={{ 
          background: 'radial-gradient(circle at 50% 32%, #0a132b 0%, #060b1b 45%, #040711 85%, #020409 100%)',
        }} 
      />
      <div 
        className="absolute inset-0 pointer-events-none opacity-30 transition-all duration-700"
        style={{
          background: 'radial-gradient(ellipse 65% 45% at 50% 30%, rgba(0, 240, 255, 0.08) 0%, rgba(168, 85, 247, 0.05) 50%, transparent 80%)',
        }}
      />
      <div 
        className="absolute inset-0 opacity-[0.03] pointer-events-none transition-all duration-500" 
        style={{ 
          backgroundImage: `radial-gradient(circle at 2px 2px, #00f0ff 1px, transparent 0)`, 
          backgroundSize: '48px 48px' 
        }} 
      />

      {/* Desktop Responsive Futuristic Sidebar */}
      <DesktopSidebar
        activeView={activeView}
        onNavigate={(v) => setActiveView(v)}
        profile={userProfile}
        isVoiceActive={status === ConnectionStatus.CONNECTED}
        onOpenMemoryModal={() => setIsGlobalMemoryModalOpen(true)}
        currentTheme={currentTheme}
      />
      
      {/* Main Viewport Container */}
      <div className="flex-1 flex flex-col h-full min-w-0 relative overflow-hidden">
        <div className="relative z-10 flex-1 overflow-y-auto w-full flex flex-col no-scrollbar">
          {activeView === "home" && (
            <HomeScreen
              profile={userProfile}
              status={status}
              isListening={neuralMode === "listening"}
              audioLevel={audioLevel}
              onToggleVoice={status === ConnectionStatus.CONNECTED ? disconnect : connect}
              onNavigate={(v) => setActiveView(v)}
              onOpenImageGen={() => setIsImageGenOpen(true)}
              onOpenCamera={startCamera}
              onOpenGmail={() => setIsGmailOpen(true)}
              onOpenDrive={() => setIsGoogleDriveOpen(true)}
              onOpenMemoryModal={() => setIsGlobalMemoryModalOpen(true)}
              onToggleTheme={() => {
                const next = currentTheme === "light" ? "ilyas-cyber" : "light";
                setCurrentTheme(next);
                saveStoredTheme(next);
              }}
              isDarkTheme={currentTheme !== "light"}
              recentTranscript={currentOutput || transcriptions[transcriptions.length - 1]?.text}
              onUpdateProfile={(updated) => {
                if (updated.voice) {
                  setSelectedVoice(updated.voice);
                  try { localStorage.setItem("urfi_selected_voice", updated.voice); } catch (_) {}
                }
                if (updated.speechRate !== undefined) {
                  setSpeechRate(updated.speechRate);
                  try { localStorage.setItem("urfi_speech_rate", String(updated.speechRate)); } catch (_) {}
                }
                if (updated.voicePitch !== undefined) {
                  handleVoicePitchChange(updated.voicePitch);
                }
                if (updated.autoSpeak !== undefined) {
                  setAutoSpeak(updated.autoSpeak);
                  try { localStorage.setItem("urfi_auto_speak", String(updated.autoSpeak)); } catch (_) {}
                }
                if (updated.chatScriptMode) {
                  handleChatScriptModeChange(updated.chatScriptMode);
                }
                if (updated.promptRefinerMode) {
                  handlePromptRefinerChange(updated.promptRefinerMode);
                }
                if (updated.language) {
                  setLanguage(updated.language === 'ur' ? 'ur' : 'en');
                }
              }}
            />
          )}

          {activeView === "chat" && (
            <ChatScreen
              profile={userProfile}
              messages={transcriptions}
              onMessagesChange={setTranscriptions}
              onClearChat={() => {
                setTranscriptions([]);
                try { localStorage.removeItem("urfi_cached_messages"); } catch (_) {}
              }}
              chatScriptMode={chatScriptMode}
              onScriptModeChange={handleChatScriptModeChange}
              promptRefinerMode={promptRefinerMode}
              onRefinerModeChange={handlePromptRefinerChange}
              status={status}
              audioLevel={audioLevel}
              onToggleVoice={status === ConnectionStatus.CONNECTED ? disconnect : connect}
              onOpenImageGen={() => setIsImageGenOpen(true)}
              onOpenCamera={startCamera}
              onOpenTasks={() => setActiveView("tasks")}
              onToggleAutoSpeak={() => {
                setAutoSpeak((prev) => {
                  const nextVal = !prev;
                  try { localStorage.setItem("urfi_auto_speak", String(nextVal)); } catch (_) {}
                  return nextVal;
                });
              }}
              onUpdateProfile={(updated) => {
                if (updated.voice) {
                  setSelectedVoice(updated.voice);
                  try { localStorage.setItem("urfi_selected_voice", updated.voice); } catch (_) {}
                }
                if (updated.speechRate !== undefined) {
                  setSpeechRate(updated.speechRate);
                  try { localStorage.setItem("urfi_speech_rate", String(updated.speechRate)); } catch (_) {}
                }
                if (updated.voicePitch !== undefined) {
                  handleVoicePitchChange(updated.voicePitch);
                }
                if (updated.autoSpeak !== undefined) {
                  setAutoSpeak(updated.autoSpeak);
                  try { localStorage.setItem("urfi_auto_speak", String(updated.autoSpeak)); } catch (_) {}
                }
                if (updated.chatScriptMode) {
                  handleChatScriptModeChange(updated.chatScriptMode);
                }
                if (updated.promptRefinerMode) {
                  handlePromptRefinerChange(updated.promptRefinerMode);
                }
                if (updated.language) {
                  setLanguage(updated.language === 'ur' ? 'ur' : 'en');
                }
              }}
            />
          )}

          {activeView === "tasks" && (
            <TaskCenterScreen
              profile={userProfile}
              onNavigateToChatWithPrompt={(prompt) => {
                setTextInput(prompt);
                setActiveView('chat');
              }}
            />
          )}

          {activeView === "search" && (
            <SearchScreen
              profile={userProfile}
              onNavigateToChatWithQuery={(q) => {
                setTextInput(q);
                setActiveView("chat");
              }}
            />
          )}

          {activeView === "voice" && (
            <VoiceScreen
              profile={userProfile}
              status={status}
              isListening={neuralMode === "listening"}
              audioLevel={audioLevel}
              onToggleVoice={status === ConnectionStatus.CONNECTED ? disconnect : connect}
              recentTranscript={transcriptions[transcriptions.length - 1]?.role === "user" ? transcriptions[transcriptions.length - 1]?.text : undefined}
              recentAiResponse={currentOutput || (transcriptions[transcriptions.length - 1]?.role !== "user" ? transcriptions[transcriptions.length - 1]?.text : undefined)}
              onLanguageChange={(l) => setLanguage(l === "ur" ? "ur" : "en")}
              onVoiceChange={(v) => {
                setSelectedVoice(v);
                try { localStorage.setItem("urfi_selected_voice", v); } catch (_) {}
              }}
              onUpdateProfile={(updated) => {
                if (updated.voice) {
                  setSelectedVoice(updated.voice);
                  try { localStorage.setItem("urfi_selected_voice", updated.voice); } catch (_) {}
                }
                if (updated.speechRate !== undefined) {
                  setSpeechRate(updated.speechRate);
                  try { localStorage.setItem("urfi_speech_rate", String(updated.speechRate)); } catch (_) {}
                }
                if (updated.voicePitch !== undefined) {
                  handleVoicePitchChange(updated.voicePitch);
                }
                if (updated.autoSpeak !== undefined) {
                  setAutoSpeak(updated.autoSpeak);
                  try { localStorage.setItem("urfi_auto_speak", String(updated.autoSpeak)); } catch (_) {}
                }
                if (updated.chatScriptMode) {
                  handleChatScriptModeChange(updated.chatScriptMode);
                }
                if (updated.promptRefinerMode) {
                  handlePromptRefinerChange(updated.promptRefinerMode);
                }
                if (updated.language) {
                  setLanguage(updated.language === 'ur' ? 'ur' : 'en');
                }
              }}
            />
          )}

          {activeView === "settings" && (
            <SettingsScreen
              profile={userProfile}
              onScriptModeChange={handleChatScriptModeChange}
              onOpenGmailModal={() => setIsGmailOpen(true)}
              onOpenDriveModal={() => setIsGoogleDriveOpen(true)}
              onSaveProfile={(p) => {
                setUserName(p.name);
                try { localStorage.setItem("urfi_userName", p.name); } catch (_) {}
                setCurrentTheme(p.theme as ThemeId);
                saveStoredTheme(p.theme as ThemeId);
                setChatScriptMode(p.chatScriptMode || "roman");
                setPromptRefinerMode(p.promptRefinerMode || "concise");
                if (p.voice) {
                  setSelectedVoice(p.voice);
                  try { localStorage.setItem("urfi_selected_voice", p.voice); } catch (_) {}
                }
                if (p.autoSpeak !== undefined) {
                  setAutoSpeak(p.autoSpeak);
                  try { localStorage.setItem("urfi_auto_speak", String(p.autoSpeak)); } catch (_) {}
                }
                if (p.speechRate !== undefined) {
                  setSpeechRate(p.speechRate);
                  try { localStorage.setItem("urfi_speech_rate", String(p.speechRate)); } catch (_) {}
                }
              }}
              onClearChatHistory={() => {
                setTranscriptions([]);
                try { localStorage.removeItem("urfi_cached_messages"); } catch (_) {}
              }}
              isDarkTheme={currentTheme !== "light"}
              onToggleDarkTheme={() => {
                const next = currentTheme === "light" ? "ilyas-cyber" : "light";
                setCurrentTheme(next);
                saveStoredTheme(next);
              }}
            />
          )}
        </div>

        {/* Global Futuristic Cyber Bottom Navigation for Mobile */}
        <BottomNav
          activeView={activeView}
          onNavigate={(v) => setActiveView(v)}
          isVoiceActive={status === ConnectionStatus.CONNECTED}
        />
      </div>

      {/* Global AI Image Generation Modal */}
      <AiImageGenModal
        isOpen={isImageGenOpen}
        onClose={() => setIsImageGenOpen(false)}
        onImageGenerated={(url, p) => {
          const uniqueId = `img-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
          setTranscriptions(prev => deduplicateMessages([
            ...prev,
            {
              id: uniqueId,
              role: "assistant",
              text: "Cyber art generated: " + p,
              timestamp: Date.now(),
              media: { url, type: "image" },
            }
          ]));
        }}
      />

      {/* To-Do List & Categorized Tasks Modal */}
      {isTasksOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-200">
          <div className="glass-panel w-full max-w-3xl max-h-[85vh] rounded-3xl border border-[var(--theme-border)] shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-4 sm:p-5 border-b border-white/10 flex justify-between items-center bg-slate-950/70">
              <div className="flex items-center gap-2.5">
                <div 
                  className="p-2 rounded-xl text-slate-950 font-bold transition-colors duration-500"
                  style={{ backgroundColor: activeThemeConfig.primaryColor }}
                >
                  <CheckSquare className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xs sm:text-sm font-bold tracking-[0.2em] uppercase transition-colors duration-500" style={{ color: activeThemeConfig.primaryColor }}>
                    TO-DO TASKS & CATEGORIES
                  </h2>
                  <p className="text-[10px] text-slate-400 font-mono">
                    Work, Personal, and Urgent color-coded tags
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsTasksOpen(false)} 
                className="p-1.5 hover:bg-white/10 rounded-full text-slate-400 hover:text-white transition-colors cursor-pointer"
                title="Close To-Do List"
              >
                <XIcon />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-2 sm:p-4 no-scrollbar">
              <TasksView
                tasks={tasks}
                onTasksChange={handleTasksChange}
                onClose={() => setIsTasksOpen(false)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Saved Notes & Ideas Modal */}
      {isNotesOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-200">
          <div className="glass-panel w-full max-w-3xl max-h-[85vh] rounded-3xl border border-[var(--theme-border)] shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-4 sm:p-5 border-b border-white/10 flex justify-between items-center bg-slate-950/70">
              <div className="flex items-center gap-2.5">
                <div 
                  className="p-2 rounded-xl text-slate-950 font-bold transition-colors duration-500"
                  style={{ backgroundColor: activeThemeConfig.primaryColor }}
                >
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xs sm:text-sm font-bold tracking-[0.2em] uppercase transition-colors duration-500" style={{ color: activeThemeConfig.primaryColor }}>
                    SAVED NOTES & IDEAS
                  </h2>
                  <p className="text-[10px] text-slate-400 font-mono">
                    Urfi Personal Notebook & Idea Archive
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsNotesOpen(false)} 
                className="p-1.5 hover:bg-white/10 rounded-full text-slate-400 hover:text-white transition-colors cursor-pointer"
                title="Close Saved Notes"
              >
                <XIcon />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-2 sm:p-4 no-scrollbar">
              <NotesView
                notes={notes}
                onNotesChange={handleNotesChange}
                onClose={() => setIsNotesOpen(false)}
                activeThemeColor={activeThemeConfig.primaryColor}
              />
            </div>
          </div>
        </div>
      )}

      {/* Google Drive Workspace Modal */}
      <GoogleDriveModal
        isOpen={isGoogleDriveOpen}
        onClose={() => setIsGoogleDriveOpen(false)}
        currentTheme={currentTheme}
        notes={notes}
        tasks={tasks}
        onAskUrfiAboutFile={handleAskUrfiAboutFile}
      />

      {/* Gmail Workspace Modal */}
      <GmailModal
        isOpen={isGmailOpen}
        onClose={() => setIsGmailOpen(false)}
        userProfile={userProfile}
        onAskUrfiAboutEmail={handleAskUrfiAboutEmail}
      />
      <aside className={`fixed inset-y-0 right-0 w-full sm:w-96 glass-panel z-40 transform transition-transform duration-500 border-l border-[var(--theme-border)] shadow-2xl ${isSidebarOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="flex flex-col h-full">
          <div className="p-4 md:p-6 border-b border-white/10 flex justify-between items-center bg-slate-950/40 backdrop-blur-md">
            <h2 className="tracking-[0.2em] md:tracking-[0.3em] font-bold text-xs md:text-sm transition-colors duration-500" style={{ color: activeThemeConfig.primaryColor }}>SYSTEM ARCHIVES</h2>
            <button onClick={() => setIsSidebarOpen(false)} className="p-2 text-slate-500 hover:text-white transition-colors active:scale-90">
              <XIcon />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6 md:space-y-8 no-scrollbar">
            {mediaGallery.length > 0 && (
              <section>
                <h3 className="text-[9px] md:text-[10px] text-cyan-500/60 uppercase tracking-widest mb-3 md:mb-4 font-bold font-mono">RECONSTRUCTIONS</h3>
                <div className="grid grid-cols-2 gap-2 md:gap-3">
                  {mediaGallery.map((item, i) => (
                    <div key={i} className="relative group overflow-hidden rounded-xl border border-cyan-500/20 shadow-lg bg-slate-950">
                      {item.type === 'image' ? (
                        <div className="relative group cursor-pointer">
                          <img src={item.url} className="w-full aspect-square object-cover transition-transform group-hover:scale-110" />
                          <div className="absolute inset-0 bg-cyan-500/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1.5 md:gap-2 p-2">
                            <button 
                              onClick={(e) => { e.stopPropagation(); setEditingImage(item.url); setIsSidebarOpen(false); }}
                              className="w-full py-1.5 bg-slate-950 text-cyan-400 rounded-lg font-bold text-[8px] md:text-[10px] flex items-center justify-center gap-1 md:gap-2 hover:bg-cyan-400 hover:text-slate-950 transition-all active:scale-95"
                            >
                              <EditIcon /> RECONSTRUCT
                            </button>
                            <button 
                              onClick={(e) => { e.stopPropagation(); analyzeBase64(item.url, item.type === 'image' ? 'image/jpeg' : 'video/mp4', 'Gallery Analysis'); }}
                              className="w-full py-1.5 bg-slate-950 text-cyan-400 rounded-lg font-bold text-[8px] md:text-[10px] flex items-center justify-center gap-1 md:gap-2 hover:bg-cyan-400 hover:text-slate-950 transition-all active:scale-95"
                            >
                              <SearchIcon /> ANALYZE
                            </button>
                          </div>
                        </div>
                      ) : <video src={item.url} controls className="w-full aspect-video object-cover" />}
                    </div>
                  ))}
                </div>
              </section>
            )}
            {/* Quick To-Do Tasks Widget in Sidebar */}
            <section className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <CheckSquare className="w-3.5 h-3.5 text-cyan-400" />
                  <span className="text-[10px] uppercase tracking-wider font-mono font-bold text-slate-200">
                    TO-DO TASKS ({tasks.filter(t => !t.completed).length})
                  </span>
                </div>
                <button
                  onClick={() => {
                    setIsTasksOpen(true);
                    setIsSidebarOpen(false);
                  }}
                  className="text-[10px] font-mono text-cyan-400 hover:text-cyan-300 font-semibold cursor-pointer"
                >
                  Open Manager →
                </button>
              </div>

              {/* Tag Badges Counts */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse" />
                  Urgent: {tasks.filter(t => !t.completed && (t.category || '').toLowerCase().includes('urgent')).length}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-blue-500/20 text-blue-300 border border-blue-500/40">
                  Work: {tasks.filter(t => !t.completed && ((t.category || '').toLowerCase() === 'work' || !String(t.category || '').match(/urgent|personal|ذاتی|فوری/i))).length}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  Personal: {tasks.filter(t => !t.completed && (t.category || '').toLowerCase().includes('personal')).length}
                </span>
              </div>
            </section>

            {/* Quick Notes & Backup Data Widget in Sidebar */}
            <section className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-amber-400" />
                  <span className="text-[10px] uppercase tracking-wider font-mono font-bold text-slate-200">
                    NOTES & BACKUP
                  </span>
                </div>
                <button
                  onClick={() => {
                    setIsNotesOpen(true);
                    setIsSidebarOpen(false);
                  }}
                  className="text-[10px] font-mono text-cyan-400 hover:text-cyan-300 font-semibold cursor-pointer"
                >
                  View Notes ({notes.length}) →
                </button>
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-white/5">
                <span className="text-[9px] font-mono text-slate-400">
                  {notes.length} Notes • {tasks.length} Tasks
                </span>
                <button
                  onClick={() => {
                    setIsSettingsOpen(true);
                    setIsSidebarOpen(false);
                  }}
                  className="px-2 py-0.5 rounded-md bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-[9px] font-mono text-cyan-300 font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Database className="w-3 h-3" />
                  <span>Backup/Restore</span>
                </button>
              </div>
            </section>

            <section className="space-y-4 md:space-y-6">
              <div className="flex items-center justify-between mb-3 md:mb-4">
                <h3 className="text-[9px] md:text-[10px] text-cyan-500/60 uppercase tracking-widest font-bold font-mono">
                  LOGS ({transcriptions.length})
                </h3>
                <span className="text-[9px] font-mono text-emerald-400/90 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                  Offline Saved
                </span>
              </div>
              {transcriptions.length === 0 ? (
                <div className="text-center py-6 text-slate-500 text-xs font-mono">
                  Abhi tak koi baatcheet record nahi hui.
                </div>
              ) : (
                transcriptions.map((msg, index) => {
                  const isMsgUrdu = isUrdu(msg.text) || msg.script === 'nastaliq';
                  return (
                    <div key={msg.id ? `${msg.id}-${index}` : `log-${index}`} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                      <div className={`flex items-center gap-1.5 mb-1 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                        <span className={`text-[8px] md:text-[9px] uppercase font-bold font-mono ${msg.role === 'user' ? 'text-slate-500' : 'text-cyan-400'}`}>
                          {msg.role === 'user' ? (userName || 'USER') : 'URFI (Ilyas)'}
                        </span>
                        {msg.role !== 'user' && (
                          <>
                            <span 
                              className={`text-[8px] px-1.5 py-0.5 rounded border transition-all ${
                                isMsgUrdu 
                                  ? 'bg-violet-500/15 text-violet-300 border-violet-500/30 font-nastaliq leading-none' 
                                  : 'bg-cyan-500/10 text-cyan-300 border-cyan-500/20 font-mono'
                              }`}
                            >
                              {isMsgUrdu ? 'نستعلیق' : 'Roman'}
                            </span>
                            {msg.refinerMode && (
                              <span 
                                className={`text-[8px] px-1.5 py-0.5 rounded border transition-all font-mono ${
                                  msg.refinerMode === 'concise'
                                    ? 'bg-cyan-500/10 text-cyan-300 border-cyan-500/20'
                                    : 'bg-violet-500/15 text-violet-300 border-violet-500/30'
                                }`}
                              >
                                {msg.refinerMode === 'concise' ? '⚡ Concise' : '📖 Detailed'}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                      <div 
                        dir={isMsgUrdu ? 'rtl' : 'ltr'}
                        className={`p-3 md:p-4 rounded-2xl leading-relaxed max-w-[90%] md:max-w-[95%] shadow-md transition-all ${
                          isMsgUrdu 
                            ? 'urdu-bubble-nastaliq text-sm sm:text-base' 
                            : 'roman-bubble-script text-xs md:text-sm font-mono'
                        } ${
                          msg.role === 'user' 
                            ? 'bg-slate-900 text-slate-400 rounded-tr-none' 
                            : 'bg-cyan-950/20 text-cyan-100 border border-cyan-500/10 rounded-tl-none'
                        }`}
                      >
                        {msg.text}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={transcriptionEndRef} />
            </section>
          </div>
        </div>
      </aside>
      {isSidebarOpen && <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30" onClick={() => setIsSidebarOpen(false)} />}
      
      {showOnboarding && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md p-6 md:p-8 rounded-3xl shadow-2xl border border-cyan-500/30 flex flex-col gap-6 animate-in slide-in-from-bottom-8">
            <div className="flex flex-col items-center text-center gap-2">
              <div className="w-16 h-16 md:w-20 md:h-20 rounded-full bg-cyan-500/10 flex items-center justify-center mb-2 border border-cyan-500/30">
                <SparklesIcon />
              </div>
              <h2 className="text-xl md:text-2xl text-cyan-400 font-bold tracking-widest uppercase">Welcome to Urfi</h2>
              <p className="text-xs md:text-sm text-cyan-100/60 font-mono">Your Intelligent Synthetic Responsive Assistant</p>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="text-[10px] md:text-xs text-cyan-500/60 uppercase font-bold mb-2 block">How should I address you?</label>
                <input
                  type="text"
                  value={onboardingNameInput}
                  onChange={(e) => setOnboardingNameInput(e.target.value)}
                  placeholder="Enter your name"
                  autoFocus
                  className="w-full bg-slate-950/50 border border-cyan-500/20 rounded-xl p-3 text-sm font-mono text-cyan-100/80 focus:outline-none focus:border-cyan-500/80 transition-colors shadow-inner"
                />
              </div>
              <div>
                <label className="text-[10px] md:text-xs text-cyan-500/60 uppercase font-bold mb-2 block">What do you want briefings on?</label>
                <textarea
                  value={onboardingPrefInput}
                  onChange={(e) => setOnboardingPrefInput(e.target.value)}
                  placeholder="e.g. AI research, global news, specific hobbies..."
                  className="w-full h-24 bg-slate-950/50 border border-cyan-500/20 rounded-xl p-3 text-sm font-mono text-cyan-100/80 focus:outline-none focus:border-cyan-500/80 transition-colors resize-none shadow-inner"
                />
              </div>
            </div>

            <button
              onClick={() => {
                localStorage.setItem('urfi_userName', onboardingNameInput);
                localStorage.setItem('urfi_preference', onboardingPrefInput);
                setUserName(onboardingNameInput);
                setUserPreference(onboardingPrefInput);
                setShowOnboarding(false);
              }}
              className="w-full py-4 rounded-xl bg-cyan-500 text-slate-950 font-bold uppercase tracking-widest text-sm hover:bg-cyan-400 hover:scale-[1.02] active:scale-95 transition-all shadow-lg shadow-cyan-500/20"
            >
              Initialize Neural Link
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
