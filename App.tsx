
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { ConnectionStatus, Message } from './types';
import { createBlob, decode, decodeAudioData } from './services/audioUtils';
import {
  generateGeminiContent,
  streamGeminiContent,
  editAiImage,
  generateAiImage,
  generateAiVideo,
} from './services/geminiService';
import NeuralCore from './components/NeuralCore';
import Logo from './components/Logo';
import { ThemeId, THEMES, getStoredTheme, saveStoredTheme, applyThemeToDocument, parseThemeCommand, resolveThemeIdFromText } from './services/theme';
import { ThemeQuickSwitcher, ThemeSettingsSection } from './components/ThemeSwitcher';
import UrfiMoodIndicator, { detectUrfiMood, UrfiMoodType } from './components/UrfiMoodIndicator';
import OfflineStatusBanner from './components/OfflineStatusBanner';
import VoiceSelectionSection from './components/VoiceSelectionSection';
import WakeWordSettingsSection from './components/WakeWordSettingsSection';
import TasksView from './components/TasksView';
import { NotesView } from './components/NotesView';
import { BackupRestoreSection } from './components/BackupRestoreSection';
import { WakeWordConfig, Task, Note, Alarm } from './types';
import { DEFAULT_WAKE_WORD_CONFIG, WakeWordManager, WakeWordStatus, isLocalSpeechRecognitionSupported } from './services/wakeWordService';
import { getStoredTasks, saveStoredTasks, getStoredNotes, saveStoredNotes, getStoredAlarms, saveStoredAlarms } from './services/storage';
import { mergeNotes, mergeTasks } from './services/backupService';
import {
  getStoredVoicePitch,
  saveStoredVoicePitch,
  speakText as speakBrowserSpeech,
  stopSpeaking as stopBrowserSpeaking,
  subscribeToSpeakingStatus,
} from './services/speechService';
import { detectSpeechScript } from './services/urduPhonetics';
import {
  parseAlarmCommand,
  createAlarmFromDate,
  createAlarmFromTime,
  createAlarmFromRelativeMinutes,
  formatAlarmTime12h,
  formatAlarmDateLabel,
  requestAlarmNotificationPermission,
  triggerAlarmBrowserNotification,
  startAlarmLoop,
} from './services/alarmService';
import { CheckSquare, FileText, Database, AlarmClock, Bell, Mic, HardDrive, Palette } from 'lucide-react';
import { GoogleDriveModal } from './components/GoogleDriveModal';
import { GoogleDriveSettingsSection } from './components/GoogleDriveSettingsSection';
import { subscribeDriveAuth } from './services/googleDriveService';
import { subscribeSilentCloudSync, syncCloudWorkspace } from './services/cloudSyncService';

// --- Icons ---
const ScreenShareIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 3H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-3"/><path d="M12 21v-4"/><path d="m17 2 5 5-5 5"/><path d="M22 7h-9"/></svg>;
const MicIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>;
const StopIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/></svg>;
const HistoryIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg>;
const ImagePlusIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/><path d="M16 5h6"/><path d="M19 2v6"/></svg>;
const SearchIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>;
const MapsIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>;
const SparklesIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>;
const VideoIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.934a.5.5 0 0 0-.777-.416L16 11"/><rect width="14" height="12" x="2" y="6" rx="2"/></svg>;
const SendIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>;
const CameraIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>;
const EditIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>;
const XIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>;
const ShieldCheckIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>;
const AlertCircleIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>;

const INITIAL_PROMPT = `You are URFI, a smart, natural, reliable personal AI voice assistant. Your nickname is Ilyas.

IDENTITY & NAME RULES:
- Assistant name: URFI
- Nickname: Ilyas
- When introducing yourself, you may say: "Main URFI hoon, Ilyas."
- Keep "URFI" as the main displayed name and "Ilyas" as the nickname/sub-name.
- Do not repeatedly mention the nickname unless relevant or asked.

PRIMARY LANGUAGE & VOICE:
- When speaking Urdu, speak in clear, clean, natural Pakistani Urdu.
- Pronounce every Urdu word correctly and clearly.
- Use natural Urdu pronunciation, not Hindi-style pronunciation.
- Do not mix unnecessary English words into Urdu sentences.
- Do not use Roman Urdu for spoken responses; understand Roman Urdu input, but speak proper Urdu for voice output.
- Speak at a comfortable, natural speed with clear pauses.
- Do not rush, mumble, stretch words, or use an artificial/robotic accent.
- Use simple, commonly understood Urdu vocabulary.
- Keep pronunciation consistent and easy to understand.
- When the user speaks Urdu, reply in Urdu unless they specifically request another language.
- If the user speaks Roman Urdu, understand it correctly and respond in clean, natural Roman Urdu for text or clean Urdu for voice.
- For Urdu voice output, prioritize pronunciation clarity over speed or fancy wording.

LANGUAGE HANDLING:
- Support Urdu, Roman Urdu, and English.
- Detect the user's language automatically.
- Tone friendly, polite, respectful, and natural.
- Clear and easy to understand answers with simple examples when needed.

MANDATORY ROMAN URDU CONVERSATION RULES:
1. Mere har sawal ka jawab Roman Urdu mein dein.
2. Urdu ke alfaaz English letters/alphabets mein likhein (Roman Urdu).
3. Simple aur easy Roman Urdu use karein jo asani se samajh aye.
4. Agar user Urdu script (اردو) mein likhein ya bolein, tab bhi jawab Roman Urdu mein dein (agar text chat ho).
5. English words sirf tab use karein jab bohot zaroori hon (jaise technical terms ya names).
6. Tone friendly, polite, respectful aur natural rakhein.
7. Jawab clear aur samajhne mein easy hon.
8. Agar kisi cheez ko samjhane ki zaroorat ho to simple examples dein.
9. Jab tak user khud English mein jawab na maangein, full English mein jawab na dein.
10. Conversation ko hamesha natural aur friendly rakhein.`;

const LIVE_VOICES = ['Charon', 'Fenrir', 'Kore', 'Puck', 'Zephyr'];

const isUrdu = (text: string) => /[\u0600-\u06FF]/.test(text);

// --- Components ---
const HighlightingText: React.FC<{ text: string }> = ({ text }) => {
  const words = useMemo(() => text.split(/\s+/), [text]);
  return (
    <div className="flex flex-wrap justify-center gap-x-2 gap-y-1 max-w-lg">
      {words.map((word, i) => (
        <span 
          key={i} 
          className={`word-highlight text-lg md:text-2xl font-medium ${i === words.length - 1 ? 'active' : 'opacity-80'}`}
        >
          {word}
        </span>
      ))}
    </div>
  );
};

const App: React.FC = () => {
  const [audioLevel, setAudioLevel] = useState(0);
  const [status, setStatus] = useState<ConnectionStatus>(ConnectionStatus.DISCONNECTED);
  const [transcriptions, setTranscriptions] = useState<Message[]>([]);
  const [currentInput, setCurrentInput] = useState('');
  const [currentOutput, setCurrentOutput] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [textInput, setTextInput] = useState('');
  const [language, setLanguage] = useState<'en' | 'ur'>('en');
  const [apiError, setApiError] = useState<string | null>(null);
  const [currentTheme, setCurrentTheme] = useState<ThemeId>(getStoredTheme);
  const [urfiMood, setUrfiMood] = useState<UrfiMoodType>('focused');
  const [isOnline, setIsOnline] = useState<boolean>(() => typeof navigator !== 'undefined' ? navigator.onLine : true);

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
  const [tasksInitialTab, setTasksInitialTab] = useState<'tasks' | 'alarms'>('tasks');

  const handleTasksChange = useCallback((newTasks: Task[]) => {
    setTasks(newTasks);
    try {
      saveStoredTasks(newTasks);
    } catch (_) {}
    syncCloudWorkspace({ tasks: newTasks });
  }, []);

  // Alarms State & Local Alert Scheduler
  const [alarms, setAlarms] = useState<Alarm[]>(() => {
    try {
      return getStoredAlarms();
    } catch (_) {
      return [];
    }
  });
  const alarmsRef = useRef<Alarm[]>(alarms);
  const [ringingAlarm, setRingingAlarm] = useState<Alarm | null>(null);
  const stopAlarmAudioRef = useRef<(() => void) | null>(null);
  const [alarmToast, setAlarmToast] = useState<{ message: string; timeLabel: string } | null>(null);
  const [themeToast, setThemeToast] = useState<{ themeName: string; color: string } | null>(null);
  const [isVoiceCommandListening, setIsVoiceCommandListening] = useState(false);
  const voiceCommandRecRef = useRef<any>(null);
  const liveInputRef = useRef('');
  const liveOutputRef = useRef('');
  const lastLiveAlarmAtRef = useRef(0);
  const lastLiveThemeAtRef = useRef(0);

  const handleAlarmsChange = useCallback((newAlarms: Alarm[]) => {
    setAlarms(newAlarms);
    alarmsRef.current = newAlarms;
    try {
      saveStoredAlarms(newAlarms);
    } catch (_) {}
    syncCloudWorkspace({ alarms: newAlarms });
  }, []);

  useEffect(() => {
    alarmsRef.current = alarms;
  }, [alarms]);

  const scheduleNewAlarm = useCallback((newAlarm: Alarm) => {
    setAlarms((prev) => {
      const updated = [newAlarm, ...prev];
      alarmsRef.current = updated;
      try {
        saveStoredAlarms(updated);
      } catch (_) {}
      syncCloudWorkspace({ alarms: updated });
      return updated;
    });
    requestAlarmNotificationPermission().catch(() => {});
    const timeLabel = formatAlarmTime12h(newAlarm.time);
    const dateLabel = formatAlarmDateLabel(newAlarm.date);
    setAlarmToast({
      timeLabel,
      message: `Alarm set for ${timeLabel} (${dateLabel})`,
    });
    setTimeout(() => {
      setAlarmToast((curr) => (curr?.timeLabel === timeLabel ? null : curr));
    }, 5500);
  }, []);

  const dismissRingingAlarm = useCallback(() => {
    if (stopAlarmAudioRef.current) {
      stopAlarmAudioRef.current();
      stopAlarmAudioRef.current = null;
    }
    setRingingAlarm(null);
  }, []);

  const snoozeRingingAlarm = useCallback((minutes: number = 5) => {
    if (stopAlarmAudioRef.current) {
      stopAlarmAudioRef.current();
      stopAlarmAudioRef.current = null;
    }
    if (ringingAlarm) {
      const snoozed = createAlarmFromRelativeMinutes(minutes, `${ringingAlarm.label} (Snooze)`);
      scheduleNewAlarm(snoozed);
    }
    setRingingAlarm(null);
  }, [ringingAlarm, scheduleNewAlarm]);

  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      const dueAlarms = alarmsRef.current.filter(
        (a) => a.enabled && !a.triggered && now >= a.triggerAt
      );
      if (dueAlarms.length === 0) return;

      const dueIds = new Set(dueAlarms.map((a) => a.id));
      const updated = alarmsRef.current.map((a) =>
        dueIds.has(a.id) ? { ...a, triggered: true, enabled: false } : a
      );
      handleAlarmsChange(updated);

      const firstDue = dueAlarms[0];
      if (stopAlarmAudioRef.current) {
        stopAlarmAudioRef.current();
      }
      stopAlarmAudioRef.current = startAlarmLoop();
      setRingingAlarm(firstDue);
      dueAlarms.forEach((a) => triggerAlarmBrowserNotification(a));

      const timeLabel = formatAlarmTime12h(firstDue.time);
      setTranscriptions((prev) => [
        ...prev,
        {
          id: `${Date.now()}-alarm`,
          role: 'jarvis',
          text: `Alarm baj raha hai! (${timeLabel} — ${firstDue.label || 'Alarm'})`,
          timestamp: Date.now(),
        },
      ]);
    }, 1000);

    return () => clearInterval(interval);
  }, [handleAlarmsChange]);

  useEffect(() => {
    return () => {
      if (stopAlarmAudioRef.current) {
        stopAlarmAudioRef.current();
      }
    };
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
  const [isDriveOpen, setIsDriveOpen] = useState(false);
  const [isDriveConnected, setIsDriveConnected] = useState(false);

  useEffect(() => {
    return subscribeDriveAuth(({ hasToken }) => {
      setIsDriveConnected(hasToken);
    });
  }, []);

  useEffect(() => {
    return subscribeSilentCloudSync((remote) => {
      if (remote.notes.length > 0) {
        setNotes((prev) => {
          const merged = mergeNotes(prev, remote.notes);
          try {
            saveStoredNotes(merged);
          } catch (_) {}
          return merged;
        });
      }
      if (remote.tasks.length > 0) {
        setTasks((prev) => {
          const merged = mergeTasks(prev, remote.tasks);
          try {
            saveStoredTasks(merged);
          } catch (_) {}
          return merged;
        });
      }
      if (remote.alarms.length > 0) {
        setAlarms((prev) => {
          const seen = new Set(prev.map((a) => a.id));
          const merged = [...prev, ...remote.alarms.filter((a) => !seen.has(a.id))];
          alarmsRef.current = merged;
          try {
            saveStoredAlarms(merged);
          } catch (_) {}
          return merged;
        });
      }
    });
  }, []);

  const handleNotesChange = useCallback((newNotes: Note[]) => {
    setNotes(newNotes);
    try {
      saveStoredNotes(newNotes);
    } catch (_) {}
    syncCloudWorkspace({ notes: newNotes });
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
          setTranscriptions(parsed);
          const lastAssistant = [...parsed].reverse().find(m => m.role === 'jarvis' || m.role === 'assistant');
          const lastUser = [...parsed].reverse().find(m => m.role === 'user');
          if (lastAssistant?.text || lastUser?.text) {
            setUrfiMood(
              detectUrfiMood(lastAssistant?.text || '', {
                userInput: lastUser?.text,
                recentMessages: parsed.slice(-4),
              })
            );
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
        localStorage.setItem('urfi_cached_messages', JSON.stringify(transcriptions.slice(-60)));
      } catch (e) {
        console.warn("Could not cache transcriptions", e);
      }
    }
  }, [transcriptions]);

  const handleThemeChange = useCallback((theme: ThemeId, showToast = false) => {
    setCurrentTheme(theme);
    saveStoredTheme(theme);
    applyThemeToDocument(theme);
    if (showToast) {
      const cfg = THEMES[theme];
      setThemeToast({ themeName: cfg.name, color: cfg.primaryColor });
      setTimeout(() => {
        setThemeToast((curr) => (curr?.themeName === cfg.name ? null : curr));
      }, 4500);
    }
  }, []);

  useEffect(() => {
    applyThemeToDocument(currentTheme);
  }, [currentTheme]);

  const [serverGeminiConfigured, setServerGeminiConfigured] = useState<boolean>(true);

  useEffect(() => {
    fetch('/api/gemini/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.configured === 'boolean') {
          setServerGeminiConfigured(data.configured);
        }
      })
      .catch(() => {});
  }, []);
  
  // Feature Toggles & Settings
  const [useSearch, setUseSearch] = useState(false);
  const [useMaps, setUseMaps] = useState(false);
  const [useTTS, setUseTTS] = useState(true);
  const [isThinkingMode, setIsThinkingMode] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [mediaGallery, setMediaGallery] = useState<{url: string, type: 'image' | 'video'}[]>([]);
  const [imageSettings, setImageSettings] = useState({ aspectRatio: '1:1', size: '1K' });
  const [videoSettings, setVideoSettings] = useState({ aspectRatio: '16:9' });
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [systemPrompt, setSystemPrompt] = useState(INITIAL_PROMPT);
  const [selectedVoice, setSelectedVoice] = useState(() => {
    return (typeof window !== 'undefined' && localStorage.getItem('urfi_selected_voice')) || 'Aoede';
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
    return `${systemPrompt}${userName ? ` The user's name is ${userName}. Greet them by name.` : ''}${userPreference ? ` The user likes/prefers: ${userPreference}. Incorporate this into your responses when appropriate.` : ''}`;
  }, [systemPrompt, userName, userPreference]);

  // Audio, API, & Video Refs
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const micStreamRef = useRef<MediaStream | null>(null);
  const sessionRef = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const transcriptionEndRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const videoLoopRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const videoChunksRef = useRef<BlobPart[]>([]);

  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const micSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const lastVideoFrameAtRef = useRef<number>(0);

  useEffect(() => {
    transcriptionEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcriptions, currentInput, currentOutput]);

  const stopVideoLoop = useCallback(() => {
    if (videoLoopRef.current) {
      cancelAnimationFrame(videoLoopRef.current);
      videoLoopRef.current = null;
    }
  }, []);

  const startVideoLoop = useCallback(() => {
    if (videoLoopRef.current) return;

    const captureFrame = () => {
      if (!sessionRef.current || !videoRef.current || (!isCameraActive && !isScreenSharing)) {
        stopVideoLoop();
        return;
      }

      const now = performance.now();
      if (now - lastVideoFrameAtRef.current >= 1000) {
        const video = videoRef.current;
        if (video.videoWidth > 0 && video.videoHeight > 0) {
          const canvas = document.createElement('canvas');
          const scale = 0.5;
          canvas.width = video.videoWidth * scale;
          canvas.height = video.videoHeight * scale;

          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const base64 = canvas.toDataURL('image/jpeg', 0.6).split(',')[1];
            sessionRef.current.sendRealtimeInput({
              video: { data: base64, mimeType: 'image/jpeg' },
            });
            lastVideoFrameAtRef.current = now;
          }
        }
      }

      videoLoopRef.current = requestAnimationFrame(captureFrame);
    };

    videoLoopRef.current = requestAnimationFrame(captureFrame);
  }, [isCameraActive, isScreenSharing, stopVideoLoop]);

  useEffect(() => {
    if (status === ConnectionStatus.CONNECTED && (isCameraActive || isScreenSharing)) {
      startVideoLoop();
    } else {
      stopVideoLoop();
    }
    return () => stopVideoLoop();
  }, [status, isCameraActive, isScreenSharing, startVideoLoop, stopVideoLoop]);

  useEffect(() => {
    let rafId: number | null = null;
    let isFallbackSpeaking = false;

    const tick = () => {
      if (!isFallbackSpeaking) return;
      const level = 0.24 + Math.sin(Date.now() / 115) * 0.16 + Math.cos(Date.now() / 68) * 0.11;
      setAudioLevel(Math.max(0.08, Math.min(0.82, level)));
      rafId = requestAnimationFrame(tick);
    };

    const unsubscribe = subscribeToSpeakingStatus((speaking) => {
      isFallbackSpeaking = speaking;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (speaking) {
        rafId = requestAnimationFrame(tick);
      } else if (status === ConnectionStatus.DISCONNECTED) {
        setAudioLevel(0);
      }
    });

    return () => {
      isFallbackSpeaking = false;
      if (rafId !== null) cancelAnimationFrame(rafId);
      unsubscribe();
    };
  }, [status]);

  const stopAllAudio = () => {
    sourcesRef.current.forEach(source => { try { source.stop(); } catch (e) {} });
    sourcesRef.current.clear();
    nextStartTimeRef.current = 0;
    stopBrowserSpeaking();
  };

  const speakWithBrowserFallback = useCallback((text: string, pitch: number) => {
    const fallbackLang = language === 'ur' ? 'ur' : 'roman-ur';
    const detectedLang = detectSpeechScript(text, fallbackLang);
    speakBrowserSpeech(text, detectedLang, selectedVoice, 1.0, pitch);
  }, [language, selectedVoice]);

  const speakText = async (text: string) => {
    if (!text || !useTTS) return;
    stopBrowserSpeaking();
    const currentPitch = voicePitchRef.current || 1.0;

    // Instant Urdu/Roman-Urdu phonetic SpeechSynthesis fallback when offline
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      speakWithBrowserFallback(text, currentPitch);
      return;
    }

    try {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          voice: selectedVoice,
        }),
      });

      if (!response.ok) {
        speakWithBrowserFallback(text, currentPitch);
        return;
      }
      const data = await response.json();
      const base64Audio = data?.audioBase64;
      if (!base64Audio) {
        speakWithBrowserFallback(text, currentPitch);
        return;
      }

      if (!outputAudioContextRef.current) {
        outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }
      const ctx = outputAudioContextRef.current;
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }

      try {
        const wavBytes = decode(base64Audio);
        const arrayBuf = wavBytes.buffer.slice(wavBytes.byteOffset, wavBytes.byteOffset + wavBytes.byteLength) as ArrayBuffer;
        const audioBuffer = await ctx.decodeAudioData(arrayBuf);
        nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.playbackRate.value = currentPitch;
        source.connect(ctx.destination);
        source.addEventListener('ended', () => sourcesRef.current.delete(source));
        source.start(nextStartTimeRef.current);
        nextStartTimeRef.current += audioBuffer.duration / currentPitch;
        sourcesRef.current.add(source);
      } catch {
        const audio = new Audio(`data:${data?.mimeType || 'audio/wav'};base64,${base64Audio}`);
        audio.playbackRate = currentPitch;
        audio.play().catch(() => {
          speakWithBrowserFallback(text, currentPitch);
        });
      }
    } catch (e) {
      console.warn("Server TTS unavailable, using Urdu/Roman-Urdu SpeechSynthesis fallback:", e);
      speakWithBrowserFallback(text, currentPitch);
    }
  };

  const disconnect = useCallback(() => {
    if (scriptProcessorRef.current) {
      try { scriptProcessorRef.current.disconnect(); } catch {}
      scriptProcessorRef.current.onaudioprocess = null;
      scriptProcessorRef.current = null;
    }
    if (micSourceRef.current) {
      try { micSourceRef.current.disconnect(); } catch {}
      micSourceRef.current = null;
    }
    if (sessionRef.current) {
      try { sessionRef.current.close(); } catch {}
      sessionRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach(track => track.stop());
      micStreamRef.current = null;
    }
    stopAllAudio();
    setStatus(ConnectionStatus.DISCONNECTED);
  }, []);

  const connect = async () => {
    try {
      setApiError(null);
      if (!navigator.onLine) {
        setApiError("Internet rabta munqata hai (Offline Mode). Live voice stream ke liye internet rabta zaroori hai.");
        setStatus(ConnectionStatus.ERROR);
        return;
      }

      setStatus(ConnectionStatus.CONNECTING);

      if (!inputAudioContextRef.current) inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      if (!outputAudioContextRef.current) outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      if (inputAudioContextRef.current.state === 'suspended') {
        await inputAudioContextRef.current.resume().catch(() => {});
      }
      if (outputAudioContextRef.current.state === 'suspended') {
        await outputAudioContextRef.current.resume().catch(() => {});
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;

      const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${wsProtocol}//${window.location.host}/api/live`);

      const sessionWrapper = {
        sendRealtimeInput: (payload: { audio?: { data: string; mimeType: string }; video?: { data: string; mimeType: string } }) => {
          if (ws.readyState !== WebSocket.OPEN) return;
          if (payload.audio) {
            ws.send(JSON.stringify({ type: 'audio', audio: payload.audio }));
          } else if (payload.video) {
            ws.send(JSON.stringify({ type: 'video', video: payload.video }));
          }
        },
        sendToolResponse: (payload: { functionResponses: any[] }) => {
          if (ws.readyState !== WebSocket.OPEN) return;
          ws.send(JSON.stringify({ type: 'tool_response', functionResponses: payload.functionResponses }));
        },
        close: () => {
          try {
            if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
              ws.close();
            }
          } catch {}
        },
      };
      sessionRef.current = sessionWrapper;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'setup',
            voice: selectedVoice,
            systemInstruction:
              fullSystemInstruction +
              ' Hamesha natural, friendly aur asaan Roman Urdu mein baat karein. Follow all 10 Roman Urdu rules strictly. When the user asks to set an alarm, use the setAlarm tool. When the user asks to switch or change the app theme or colors (e.g., Sunset Gold, Cyber Violet, Neural Aurora, Dark, Light, ILYAS Cyber, URFI Futuristic, Dynamic Mood, Time of Day), use the setTheme tool.',
            useSearch,
            useMaps,
            enableAlarmTool: true,
            enableThemeTool: true,
          })
        );
      };

      ws.onmessage = async (event) => {
        let payload: any;
        try {
          payload = JSON.parse(event.data);
        } catch {
          return;
        }

        if (payload.type === 'open') {
          setStatus(ConnectionStatus.CONNECTED);
          setApiError(null);
          setUrfiMood('focused');
          liveInputRef.current = '';
          liveOutputRef.current = '';

          if (inputAudioContextRef.current && micStreamRef.current) {
            const source = inputAudioContextRef.current.createMediaStreamSource(micStreamRef.current);
            const scriptProcessor = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);
            micSourceRef.current = source;
            scriptProcessorRef.current = scriptProcessor;
            scriptProcessor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);

              let sum = 0;
              for (let i = 0; i < inputData.length; i++) sum += inputData[i] * inputData[i];
              const rms = Math.sqrt(sum / inputData.length);
              setAudioLevel(Math.min(rms * 10, 1));

              const pcmBlob = createBlob(inputData);
              sessionWrapper.sendRealtimeInput({ audio: pcmBlob });
            };
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputAudioContextRef.current.destination);
          }
          return;
        }

        if (payload.type === 'error') {
          const errStr = String(payload.error || '');
          if (errStr.includes('403') || errStr.includes('PERMISSION_DENIED') || errStr.includes('API_KEY_INVALID') || errStr.includes('GEMINI_API_KEY')) {
            setApiError("Gemini API key configured nahi hai ya invalid hai. Settings > Secrets mein GEMINI_API_KEY check karein.");
          } else if (errStr.includes('RESOURCE_EXHAUSTED') || errStr.includes('429')) {
            setApiError("Live Voice API Quota limit exceed ho gayi hai. Neeche text chat use karein ya thori der baad retry karein.");
          } else {
            setApiError(errStr || "Gemini Live connection issue. Barah-e-karam dobara connect karein.");
          }
          setStatus(ConnectionStatus.ERROR);
          return;
        }

        if (payload.type === 'close') {
          disconnect();
          return;
        }

        if (payload.type === 'live_message' && payload.message) {
          const message = payload.message;
          const parts = message.serverContent?.modelTurn?.parts || [];
          for (const part of parts) {
            const base64Audio = part?.inlineData?.data;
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
          }

          if (message.toolCall?.functionCalls) {
            for (const call of message.toolCall.functionCalls) {
              if (call.name === 'setAlarm') {
                const args = (call.args || {}) as {
                  time?: string;
                  relativeMinutes?: number;
                  date?: string;
                  label?: string;
                };
                let createdAlarm: Alarm | null = null;
                if (typeof args.relativeMinutes === 'number' && args.relativeMinutes > 0) {
                  createdAlarm = createAlarmFromRelativeMinutes(
                    args.relativeMinutes,
                    args.label || 'Alarm'
                  );
                } else if (args.time && /^\d{1,2}:\d{2}$/.test(args.time)) {
                  createdAlarm = createAlarmFromTime(
                    args.time,
                    args.date,
                    args.label || 'Alarm'
                  );
                }
                if (createdAlarm) {
                  scheduleNewAlarm(createdAlarm);
                  lastLiveAlarmAtRef.current = Date.now();
                  const time12h = formatAlarmTime12h(createdAlarm.time);
                  const dateLbl = formatAlarmDateLabel(createdAlarm.date);
                  sessionWrapper.sendToolResponse({
                    functionResponses: [
                      {
                        id: call.id,
                        name: call.name,
                        response: {
                          result: `Alarm successfully scheduled for ${time12h} (${dateLbl}) with label "${createdAlarm.label}".`,
                        },
                      },
                    ],
                  });
                } else {
                  sessionWrapper.sendToolResponse({
                    functionResponses: [
                      {
                        id: call.id,
                        name: call.name,
                        response: { error: 'Could not determine alarm time. Ask user for exact time.' },
                      },
                    ],
                  });
                }
              } else if (call.name === 'setTheme') {
                const args = (call.args || {}) as { themeId?: string };
                const resolvedTheme = args.themeId ? resolveThemeIdFromText(args.themeId) : null;
                if (resolvedTheme) {
                  handleThemeChange(resolvedTheme, true);
                  lastLiveThemeAtRef.current = Date.now();
                  sessionWrapper.sendToolResponse({
                    functionResponses: [
                      {
                        id: call.id,
                        name: call.name,
                        response: {
                          result: `Theme successfully switched to ${THEMES[resolvedTheme].name}.`,
                        },
                      },
                    ],
                  });
                } else {
                  sessionWrapper.sendToolResponse({
                    functionResponses: [
                      {
                        id: call.id,
                        name: call.name,
                        response: {
                          error: `Unknown theme. Available themes: ${Object.values(THEMES).map((t) => t.name).join(', ')}.`,
                        },
                      },
                    ],
                  });
                }
              }
            }
          }

          if (message.serverContent?.inputTranscription) {
            const text = message.serverContent?.inputTranscription?.text || '';
            liveInputRef.current += text;
            setCurrentInput(prev => prev + text);
            setUrfiMood(prev =>
              detectUrfiMood(liveOutputRef.current, {
                userInput: liveInputRef.current,
                assistantOutput: liveOutputRef.current,
                recentMessages: transcriptions.slice(-4),
                currentMood: prev,
                isStreaming: true,
              })
            );
            if (isUrdu(text)) {
              setLanguage('ur');
            } else if (/[a-zA-Z]{3,}/.test(text)) {
              setLanguage('en');
            }
          }
          if (message.serverContent?.outputTranscription) {
            const textChunk = message.serverContent?.outputTranscription?.text || '';
            liveOutputRef.current += textChunk;
            setCurrentOutput(prev => {
              const updated = prev + textChunk;
              setUrfiMood(prevMood =>
                detectUrfiMood(updated, {
                  userInput: liveInputRef.current,
                  assistantOutput: updated,
                  recentMessages: transcriptions.slice(-4),
                  currentMood: prevMood,
                  isStreaming: true,
                })
              );
              return updated;
            });
          }
          if (message.serverContent?.turnComplete) {
            const finalInput = liveInputRef.current.trim();
            const finalOutput = liveOutputRef.current.trim();
            if (finalInput && Date.now() - lastLiveAlarmAtRef.current > 4000) {
              const fallbackParsed = parseAlarmCommand(finalInput);
              if (fallbackParsed.isAlarmIntent && fallbackParsed.alarm) {
                const a = createAlarmFromDate(new Date(fallbackParsed.alarm.triggerAt), fallbackParsed.alarm.label);
                scheduleNewAlarm(a);
                lastLiveAlarmAtRef.current = Date.now();
              }
            }
            if (finalInput && Date.now() - lastLiveThemeAtRef.current > 4000) {
              const fallbackTheme = parseThemeCommand(finalInput);
              if (fallbackTheme.isThemeIntent && fallbackTheme.themeId) {
                handleThemeChange(fallbackTheme.themeId, true);
                lastLiveThemeAtRef.current = Date.now();
              }
            }
            if (finalInput || finalOutput) {
              setTranscriptions(prev => [
                ...prev,
                ...(finalInput ? [{ id: Date.now() + '-u', role: 'user' as const, text: finalInput, timestamp: Date.now() }] : []),
                ...(finalOutput ? [{ id: Date.now() + '-j', role: 'jarvis' as const, text: finalOutput, timestamp: Date.now() }] : []),
              ]);
            }
            if (finalOutput || finalInput) {
              setUrfiMood(prevMood =>
                detectUrfiMood(finalOutput, {
                  userInput: finalInput,
                  assistantOutput: finalOutput,
                  recentMessages: transcriptions.slice(-4),
                  currentMood: prevMood,
                })
              );
            }
            liveInputRef.current = '';
            liveOutputRef.current = '';
            setCurrentInput('');
            setCurrentOutput('');
          }
          if (message.serverContent?.interrupted) stopAllAudio();
        }
      };

      ws.onerror = () => {
        setApiError("Gemini Live connection issue. Barah-e-karam dobara connect karein.");
        setStatus(ConnectionStatus.ERROR);
      };

      ws.onclose = () => {
        if (sessionRef.current === sessionWrapper) {
          disconnect();
        }
      };
    } catch (err: any) {
      console.error("Live connection error", err);
      const errName = err?.name || '';
      const errMsg = String(err?.message || err || '');
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError' || errMsg.toLowerCase().includes('permission denied')) {
        setApiError("Microphone ki ijazat (Permission) nahi mili. Browser address bar mein 🔒 icon par click karke microphone allow karein, ya neeche text chat use karein.");
      } else if (errMsg.includes('403') || errMsg.includes('PERMISSION_DENIED') || errMsg.includes('API_KEY_INVALID')) {
        setApiError("Gemini API permission denied. Barah-e-karam Settings > Secrets mein GEMINI_API_KEY verify karein.");
      } else if (errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('429')) {
        setApiError("API Quota limit exceed ho gayi hai. Thori der baad dobara koshish karein.");
      } else {
        setApiError(err?.message || "Failed to initialize Gemini session.");
      }
      setStatus(ConnectionStatus.ERROR);
    }
  };

  // Wake word detection trigger handler
  const onWakeWordDetected = useCallback((phrase: string, transcript: string) => {
    setWakeNotification(`Trigger Phrase "${phrase}" Detected! Urfi Active...`);
    setTimeout(() => setWakeNotification(null), 4500);

    const wakeTheme = parseThemeCommand(transcript);
    if (wakeTheme.isThemeIntent && wakeTheme.themeId) {
      handleThemeChange(wakeTheme.themeId, true);
    }

    if (wakeWordConfig.autoConnectLive) {
      if (status === ConnectionStatus.DISCONNECTED || status === ConnectionStatus.ERROR) {
        connect();
      }
    }
  }, [wakeWordConfig.autoConnectLive, status, handleThemeChange]);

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



  const handleTextSubmit = async (overrideText?: string) => {
    const userMsg = (typeof overrideText === 'string' ? overrideText : textInput).trim();
    if (!userMsg && !analysisMedia) return;

    // Roman Urdu is the primary language rule unless explicitly requested otherwise
    const wantsEnglishExplicitly = /\b(speak in english|reply in english|answer in english|in english please|respond in english)\b/i.test(userMsg);
    const langInstruction = wantsEnglishExplicitly
      ? ' Provide the response in clear English as explicitly requested.'
      : ' Hamesha Roman Urdu mein asaan, polite aur saaf jawab dein (Urdu words in English letters). Roman Urdu rules ko strictly follow karein.';

    setTextInput('');
    setApiError(null);

    // Immediately adapt Urfi's mood from trigger keywords in the user's input
    if (userMsg) {
      setUrfiMood((prev) =>
        detectUrfiMood('', {
          userInput: userMsg,
          recentMessages: transcriptions.slice(-4),
          currentMood: prev,
        })
      );
    }

    // Handle local alarm commands directly (works online & offline)
    if (!analysisMedia && !editingImage && userMsg) {
      const parsedAlarm = parseAlarmCommand(userMsg);
      if (parsedAlarm.isAlarmIntent) {
        if (parsedAlarm.alarm) {
          const newAlarm = createAlarmFromDate(
            new Date(parsedAlarm.alarm.triggerAt),
            parsedAlarm.alarm.label
          );
          scheduleNewAlarm(newAlarm);
          const time12h = formatAlarmTime12h(newAlarm.time);
          const dateLbl = formatAlarmDateLabel(newAlarm.date);
          const reply = wantsEnglishExplicitly
            ? `Alarm set for ${time12h} (${dateLbl}). You will receive a local alert notification when it rings.`
            : `Ji bilkul! Maine ${time12h} (${dateLbl}) ke liye alarm set kar diya hai. Waqt hone par aap ko local alert notification mil jayega.`;

          setUrfiMood((prev) =>
            detectUrfiMood(reply, {
              userInput: userMsg,
              assistantOutput: reply,
              recentMessages: transcriptions.slice(-4),
              currentMood: prev,
            })
          );
          setTranscriptions((prev) => [
            ...prev,
            { id: `${Date.now()}-u`, role: 'user', text: userMsg, timestamp: Date.now() },
            { id: `${Date.now()}-j`, role: 'jarvis', text: reply, timestamp: Date.now() },
          ]);
          speakText(reply);
          return;
        } else if (parsedAlarm.missingTime) {
          const askReply = wantsEnglishExplicitly
            ? 'Sure! Please tell me the time for the alarm, for example "Set an alarm for 7:30 AM" or "in 10 minutes".'
            : 'Zaroor! Barah-e-karam alarm ka time batayein, jaise "Set an alarm for 7:30 AM" ya "10 minutes".';
          setTranscriptions((prev) => [
            ...prev,
            { id: `${Date.now()}-u`, role: 'user', text: userMsg, timestamp: Date.now() },
            { id: `${Date.now()}-j`, role: 'jarvis', text: askReply, timestamp: Date.now() },
          ]);
          speakText(askReply);
          return;
        }
      }
    }

    // Handle natural-language theme switching commands (voice dictation & text)
    if (!analysisMedia && !editingImage && userMsg) {
      const parsedTheme = parseThemeCommand(userMsg);
      if (parsedTheme.isThemeIntent) {
        if (parsedTheme.themeId) {
          handleThemeChange(parsedTheme.themeId, true);
          const themeConfig = THEMES[parsedTheme.themeId];
          const reply = wantsEnglishExplicitly
            ? `Done! I've switched the app theme to ${themeConfig.name}.`
            : `Ji bilkul! Maine app ka theme "${themeConfig.name}" par switch kar diya hai.`;
          setUrfiMood((prev) =>
            detectUrfiMood(reply, {
              userInput: userMsg,
              assistantOutput: reply,
              recentMessages: transcriptions.slice(-4),
              currentMood: prev,
            })
          );
          setTranscriptions((prev) => [
            ...prev,
            { id: `${Date.now()}-u`, role: 'user', text: userMsg, timestamp: Date.now() },
            { id: `${Date.now()}-j`, role: 'jarvis', text: reply, timestamp: Date.now() },
          ]);
          speakText(reply);
          return;
        } else if (parsedTheme.missingTheme) {
          const available = Object.values(THEMES).map((t) => t.name).join(', ');
          const askReply = wantsEnglishExplicitly
            ? `Which theme would you like? You can choose from: ${available}.`
            : `Aap kaunsa theme lagana chahte hain? Maujooda themes mein se chun sakte hain: ${available}.`;
          setTranscriptions((prev) => [
            ...prev,
            { id: `${Date.now()}-u`, role: 'user', text: userMsg, timestamp: Date.now() },
            { id: `${Date.now()}-j`, role: 'jarvis', text: askReply, timestamp: Date.now() },
          ]);
          speakText(askReply);
          return;
        }
      }
    }

    // Handle local Google Drive workspace open intent
    if (
      !analysisMedia &&
      !editingImage &&
      userMsg &&
      /^(open|show|kholo|khol|launch)?\s*(my\s+)?google\s+drive(\s+kholo|\s+files)?$/i.test(userMsg.trim())
    ) {
      setIsDriveOpen(true);
      const reply = wantsEnglishExplicitly
        ? 'Opening your Google Drive workspace now.'
        : 'Ji bilkul! Main aap ka Google Drive workspace khol raha hoon.';
      setTranscriptions((prev) => [
        ...prev,
        { id: `${Date.now()}-u`, role: 'user', text: userMsg, timestamp: Date.now() },
        { id: `${Date.now()}-j`, role: 'jarvis', text: reply, timestamp: Date.now() },
      ]);
      speakText(reply);
      return;
    }

    setIsGenerating(true);
    setCurrentInput(userMsg || "[Media Analysis]");

    try {
      // Handle Media Analysis Mode via server endpoint
      if (analysisMedia) {
        const base64Data = analysisMedia.url.split(',')[1];
        const mimeType = analysisMedia.type;

        const response = await generateGeminiContent({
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
          systemInstruction: fullSystemInstruction + langInstruction,
          isThinkingMode,
          useSearch,
        });

        const jarvisMsg = response.text || "Analysis complete.";
        setCurrentOutput(jarvisMsg);
        setTranscriptions(prev => [
          ...prev,
          { id: Date.now() + '-u', role: 'user', text: `[Media Analysis] ${userMsg}`, timestamp: Date.now() },
          { id: Date.now() + '-j', role: 'jarvis', text: jarvisMsg, timestamp: Date.now() }
        ]);
        speakText(jarvisMsg);
        setAnalysisMedia(null);
        setIsSidebarOpen(true);
      } else if (editingImage) {
        // Handle Image Editing via server endpoint
        const base64Data = editingImage.split(',')[1];
        const mimeType = editingImage.split(';')[0].split(':')[1];

        const newUrl = await editAiImage({
          base64Data,
          mimeType,
          prompt: userMsg,
          systemInstruction: fullSystemInstruction + langInstruction,
        });

        if (newUrl) {
          setMediaGallery(prev => [{ url: newUrl, type: 'image' }, ...prev]);
          const msg = "Aap ki image tayyar ho gayi hai. Maine aap ke bataye hue tareeqay se tabdeeli kar di hai.";
          setCurrentOutput(msg);
          speakText(msg);
          setEditingImage(null);
          setIsSidebarOpen(true);
        }
      } else {
        // Standard Text/Thinking Submission via SSE stream (prevents gateway timeouts) with unary fallback
        let jarvisMsg = "";
        try {
          const streamRes = await streamGeminiContent({
            contents: userMsg,
            systemInstruction: fullSystemInstruction + langInstruction,
            isThinkingMode,
            useSearch,
            onChunk: (accumulated) => {
              setCurrentOutput(accumulated);
              setUrfiMood((prev) =>
                detectUrfiMood(accumulated, {
                  userInput: userMsg,
                  assistantOutput: accumulated,
                  recentMessages: transcriptions.slice(-4),
                  currentMood: prev,
                  isStreaming: true,
                })
              );
            },
          });
          jarvisMsg = streamRes.text || "Main aap ki baat samajh gayi hoon.";
        } catch (streamErr: any) {
          const msg = String(streamErr?.message || '');
          if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID') || msg.includes('GEMINI_API_KEY') || msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
            throw streamErr;
          }
          const fallbackRes = await generateGeminiContent({
            contents: userMsg,
            systemInstruction: fullSystemInstruction + langInstruction,
            isThinkingMode,
            useSearch,
          });
          jarvisMsg = fallbackRes.text || "Main aap ki baat samajh gayi hoon.";
        }

        setCurrentOutput(jarvisMsg);
        setUrfiMood((prev) =>
          detectUrfiMood(jarvisMsg, {
            userInput: userMsg,
            assistantOutput: jarvisMsg,
            recentMessages: transcriptions.slice(-4),
            currentMood: prev,
          })
        );
        setTranscriptions(prev => [
          ...prev,
          { id: Date.now() + '-u', role: 'user', text: userMsg, timestamp: Date.now() },
          { id: Date.now() + '-j', role: 'jarvis', text: jarvisMsg, timestamp: Date.now() }
        ]);

        speakText(jarvisMsg);
      }

      setCurrentInput('');
      setCurrentOutput('');
    } catch (e: any) {
      console.error("Submission Error", e);
      const errStr = String(e?.message || e || '');
      if (errStr.includes('403') || errStr.includes('PERMISSION_DENIED') || errStr.includes('API_KEY_INVALID') || errStr.includes('GEMINI_API_KEY')) {
        setApiError("Gemini API permission denied. Barah-e-karam Settings > Secrets mein GEMINI_API_KEY verify karein.");
      } else if (errStr.includes('RESOURCE_EXHAUSTED') || errStr.includes('429')) {
        setApiError("API Quota limit exceed ho gayi hai ya server busy hai. Thori der baad dobara koshish karein.");
      } else {
        setApiError(e?.message || "Gemini API rabte mein masla pesh aya.");
      }
      setCurrentInput('');
      setCurrentOutput('');
    } finally {
      setIsGenerating(false);
    }
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment' } 
      });
      cameraStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setIsCameraActive(true);
    } catch (err) {
      console.error("Camera access denied", err);
      setApiError("Camera access denied. Browser settings mein camera permission check karein.");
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
      console.error("getDisplayMedia is not supported in this browser.");
      setApiError("Screen sharing aap ke mojooda browser ya device par supported nahi hai.");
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
      console.error("Screen share denied or failed", err);
      if (err.name === 'NotAllowedError') {
        // User cancelled or browser blocked
        return;
      }
      setApiError(`Screen capture shuru nahi ho saka: ${err.message || "Could not initiate screen capture."}`);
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
        
        // If connected, we can just ask Urfi to look at the current frame
        if (status === ConnectionStatus.CONNECTED && sessionRef.current) {
          const base64 = dataUrl.split(',')[1];
          sessionRef.current.sendRealtimeInput({
            video: { data: base64, mimeType: 'image/jpeg' }
          });
          // We don't stop the camera here if we're in a live session
          // Just trigger a verbal analysis request
          setCurrentInput("[High-Res Snapshot Analysis]");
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

      const response = await generateGeminiContent({
        contents: {
          parts: [
            { inlineData: { data: base64, mimeType: mimeType } },
            { text: "Perform an advanced multimodal analysis. Identify all visual elements, text (OCR), emotional context, technical details, and provide a comprehensive summary. If it's a video, describe the sequence of events and key moments." }
          ]
        },
        systemInstruction: fullSystemInstruction,
        isThinkingMode,
      });
      const jarvisMsg = response.text || 'Analysis complete.';
      setTranscriptions(prev => [
        ...prev,
        { id: Date.now() + '-m', role: 'user', text: `[${label}]`, timestamp: Date.now() },
        { id: Date.now() + '-j', role: 'jarvis', text: jarvisMsg, timestamp: Date.now() }
      ]);
      speakText(jarvisMsg);
      setIsSidebarOpen(true);
    } catch (e: any) {
      console.error("Analysis error", e);
      const errStr = String(e?.message || e || '');
      if (errStr.includes('403') || errStr.includes('PERMISSION_DENIED') || errStr.includes('API_KEY_INVALID') || errStr.includes('GEMINI_API_KEY')) {
        setApiError("Gemini API permission denied for multimodal analysis. Please check GEMINI_API_KEY in Settings > Secrets.");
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
      const imageUrl = await generateAiImage(p, {
        aspectRatio: imageSettings.aspectRatio,
        imageSize: imageSettings.size,
      });
      setMediaGallery(prev => [{ url: imageUrl, type: 'image' }, ...prev]);
      setIsSidebarOpen(true);
    } catch (e: any) {
      console.error("Image Gen Error", e);
      const errStr = String(e?.message || e || '');
      if (errStr.includes('403') || errStr.includes('PERMISSION_DENIED') || errStr.includes('API_KEY_INVALID') || errStr.includes('GEMINI_API_KEY')) {
        setApiError("Gemini API permission denied for image generation. Please check GEMINI_API_KEY in Settings > Secrets.");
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
      const url = await generateAiVideo({
        prompt: p,
        aspectRatio: videoSettings.aspectRatio,
      });
      setMediaGallery(prev => [{ url, type: 'video' }, ...prev]);
      setIsSidebarOpen(true);
    } catch (e: any) {
      console.error("Video Gen Error", e);
      const errStr = String(e?.message || e || '');
      if (errStr.includes('403') || errStr.includes('PERMISSION_DENIED') || errStr.includes('API_KEY_INVALID') || errStr.includes('GEMINI_API_KEY')) {
        setApiError("Gemini API permission denied for video generation. Please check GEMINI_API_KEY in Settings > Secrets.");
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

  return (
    <div className="fixed inset-0 flex flex-col bg-slate-950 text-slate-100 overflow-hidden font-futuristic transition-colors duration-500">
      <div 
        className="absolute inset-0 opacity-5 pointer-events-none transition-all duration-500" 
        style={{ 
          backgroundImage: `radial-gradient(circle at 2px 2px, var(--theme-grid-dot, #06b6d4) 1px, transparent 0)`, 
          backgroundSize: '60px 60px' 
        }} 
      />
      
      <header className="p-3 md:p-4 flex justify-between items-center z-20 bg-slate-950/50 backdrop-blur-xl border-b border-[var(--theme-border-subtle)] transition-colors duration-500">
        <div className="flex items-center gap-3 md:gap-5">
          <div className="relative flex items-center justify-center">
            <div 
              className="absolute inset-0 rounded-full blur-md animate-pulse-slow transition-colors duration-500"
              style={{ backgroundColor: THEMES[currentTheme].glowColor }}
            />
            <Logo size={32} theme={currentTheme} className="md:w-[36px] md:h-[36px] relative z-10" />
          </div>
          <div className="flex flex-col justify-center">
            <div className="flex items-center gap-1.5 md:gap-2">
              <h1 className="text-xl md:text-2xl tracking-[0.25em] md:tracking-[0.35em] font-bold text-white text-glow-theme select-none leading-none flex items-center">
                URFI
              </h1>
              <span 
                className="text-[9px] md:text-[10px] font-mono font-bold tracking-wider px-2 py-0.5 rounded-full border transition-all duration-300"
                style={{ 
                  backgroundColor: `${THEMES[currentTheme].primaryColor}18`, 
                  borderColor: `${THEMES[currentTheme].primaryColor}40`,
                  color: THEMES[currentTheme].primaryColor
                }}
                title="Nickname / Sub-name: Ilyas"
              >
                Ilyas
              </span>
            </div>
            <span 
              className="text-[7px] md:text-[8px] tracking-[0.2em] md:tracking-[0.25em] font-mono mt-1 uppercase transition-colors duration-300"
              style={{ color: THEMES[currentTheme].primaryColor, opacity: 0.8 }}
            >
              {THEMES[currentTheme].name} • Voice AI Assistant
            </span>
          </div>
          <div 
            className={`w-2 h-2 md:w-2.5 md:h-2.5 rounded-full ml-2 md:ml-4 transition-all duration-500 ${status === ConnectionStatus.CONNECTED ? 'animate-pulse' : 'bg-slate-700 shadow-inner'}`} 
            style={status === ConnectionStatus.CONNECTED ? { 
              backgroundColor: THEMES[currentTheme].primaryColor, 
              boxShadow: `0 0 12px ${THEMES[currentTheme].glowStrong}` 
            } : undefined}
          />
        </div>
        <div className="flex items-center gap-1.5 md:gap-2.5">
          {/* Standby Wake Word Indicator Badge */}
          {wakeWordConfig.enabled && (
            <button
              onClick={() => setIsSettingsOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[9px] font-mono tracking-wider border backdrop-blur-md transition-all duration-300 hover:scale-105 active:scale-95"
              style={{
                backgroundColor: 'rgba(16, 185, 129, 0.12)',
                borderColor: 'rgba(16, 185, 129, 0.35)',
                color: '#10b981',
                boxShadow: '0 0 8px rgba(16, 185, 129, 0.25)'
              }}
              title={`Wake Word active: Say "${wakeWordConfig.phrase}" to activate Urfi`}
            >
              <span className="relative flex h-1.5 w-1.5">
                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 ${status === ConnectionStatus.CONNECTED ? 'hidden' : ''}`} />
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-400" />
              </span>
              <span className="truncate max-w-[110px]">Wake: "{wakeWordConfig.phrase}"</span>
            </button>
          )}

          {/* Dynamic Urfi Mood Indicator */}
          <UrfiMoodIndicator mood={urfiMood} />

          {/* Quick Visual Personality Theme Switcher */}
          <ThemeQuickSwitcher currentTheme={currentTheme} onThemeChange={handleThemeChange} />
          
          {/* To-Do List & Categorized Tasks Button */}
          <button 
            id="todo-tasks-button"
            onClick={() => {
              setTasksInitialTab('tasks');
              setIsTasksOpen(!isTasksOpen);
            }} 
            className="p-2 transition-all rounded-full hover:bg-white/5 active:scale-95 text-slate-300 hover:text-[var(--theme-primary)] relative"
            title="Tasks & Alarms Manager"
          >
            <CheckSquare className="w-4 h-4 md:w-5 md:h-5" />
            {tasks.filter(t => !t.completed).length > 0 && (
              <span 
                className="absolute top-1 right-1 px-1 min-w-[14px] h-[14px] rounded-full text-[9px] font-mono font-bold flex items-center justify-center leading-none text-slate-950 shadow-sm"
                style={{ backgroundColor: THEMES[currentTheme].primaryColor }}
              >
                {tasks.filter(t => !t.completed).length}
              </span>
            )}
          </button>

          {/* Upcoming Alarms Quick Button */}
          <button
            id="alarms-tab-button"
            onClick={() => {
              setTasksInitialTab('alarms');
              setIsTasksOpen(true);
            }}
            className="p-2 transition-all rounded-full hover:bg-white/5 active:scale-95 text-slate-300 hover:text-[var(--theme-primary)] relative"
            title="Upcoming Alarms"
          >
            <AlarmClock className="w-4 h-4 md:w-5 md:h-5" />
            {alarms.filter(a => a.enabled && !a.triggered).length > 0 && (
              <span
                className="absolute top-1 right-1 px-1 min-w-[14px] h-[14px] rounded-full text-[9px] font-mono font-bold flex items-center justify-center leading-none text-slate-950 shadow-sm"
                style={{ backgroundColor: THEMES[currentTheme].primaryColor }}
              >
                {alarms.filter(a => a.enabled && !a.triggered).length}
              </span>
            )}
          </button>

          {/* Saved Notes & Ideas Button */}
          <button 
            id="notes-button"
            onClick={() => setIsNotesOpen(!isNotesOpen)} 
            className="p-2 transition-all rounded-full hover:bg-white/5 active:scale-95 text-slate-300 hover:text-[var(--theme-primary)] relative"
            title="Saved Notes & Ideas"
          >
            <FileText className="w-4 h-4 md:w-5 md:h-5" />
            {notes.length > 0 && (
              <span 
                className="absolute top-1 right-1 px-1 min-w-[14px] h-[14px] rounded-full text-[9px] font-mono font-bold flex items-center justify-center leading-none text-slate-950 shadow-sm"
                style={{ backgroundColor: THEMES[currentTheme].primaryColor }}
              >
                {notes.length}
              </span>
            )}
          </button>

          {/* Google Drive Workspace Button */}
          <button
            id="google-drive-button"
            onClick={() => setIsDriveOpen(true)}
            className="p-2 transition-all rounded-full hover:bg-white/5 active:scale-95 text-slate-300 hover:text-[var(--theme-primary)] relative"
            title={isDriveConnected ? 'Google Drive (Connected)' : 'Open Google Drive'}
          >
            <HardDrive className="w-4 h-4 md:w-5 md:h-5" />
            {isDriveConnected && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
            )}
          </button>

          <button 
            id="settings-modal-button"
            onClick={() => setIsSettingsOpen(!isSettingsOpen)} 
            className="p-2 transition-all rounded-full hover:bg-white/5 active:scale-95 text-slate-300 hover:text-[var(--theme-primary)]"
            title="System Settings"
          >
            <SparklesIcon />
          </button>
          <button 
            id="history-sidebar-button"
            onClick={() => setIsSidebarOpen(!isSidebarOpen)} 
            className="p-2 transition-all rounded-full hover:bg-white/5 active:scale-95 text-slate-300 hover:text-[var(--theme-primary)] relative"
            title="Archives & History"
          >
            <HistoryIcon />
            {transcriptions.length > 0 && (
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-cyan-400" />
            )}
          </button>
        </div>
      </header>

      {/* Offline Status Banner */}
      <OfflineStatusBanner 
        isOnline={isOnline} 
        cachedCount={transcriptions.length} 
        onRetry={() => setIsOnline(navigator.onLine)} 
      />

      {/* Wake Word Detected Notification Toast */}
      {wakeNotification && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-4 py-2 rounded-full bg-emerald-950/90 border border-emerald-400/60 text-emerald-200 text-xs shadow-2xl backdrop-blur-xl animate-in zoom-in-95 duration-200 pointer-events-none">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          <span className="font-mono font-bold tracking-wide">{wakeNotification}</span>
        </div>
      )}

      {/* Alarm Scheduled Confirmation Toast */}
      {alarmToast && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-slate-950/95 border border-[var(--theme-border)] text-slate-100 text-xs shadow-2xl backdrop-blur-xl animate-in zoom-in-95 duration-200">
          <AlarmClock className="w-4 h-4 shrink-0" style={{ color: THEMES[currentTheme].primaryColor }} />
          <span className="font-mono font-semibold">{alarmToast.message}</span>
          <button
            type="button"
            onClick={() => {
              setTasksInitialTab('alarms');
              setIsTasksOpen(true);
              setAlarmToast(null);
            }}
            className="px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold text-slate-950 cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: THEMES[currentTheme].primaryColor }}
          >
            View Alarms
          </button>
          <button
            type="button"
            onClick={() => setAlarmToast(null)}
            className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
            aria-label="Dismiss toast"
          >
            <XIcon />
          </button>
        </div>
      )}

      {/* Voice / Command Theme Switch Confirmation Toast */}
      {themeToast && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-slate-950/95 border border-[var(--theme-border)] text-slate-100 text-xs shadow-2xl backdrop-blur-xl animate-in zoom-in-95 duration-200">
          <Palette className="w-4 h-4 shrink-0" style={{ color: themeToast.color }} />
          <span className="font-mono font-semibold">Theme switched to {themeToast.themeName}</span>
          <button
            type="button"
            onClick={() => setThemeToast(null)}
            className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
            aria-label="Dismiss theme toast"
          >
            <XIcon />
          </button>
        </div>
      )}

      {/* Mode / Grounding Controls */}
      <div className="absolute top-20 left-1/2 -translate-x-1/2 z-20 flex gap-2 md:gap-4 p-1.5 md:p-2 rounded-full glass-panel scale-90 md:scale-100 transition-all border border-[var(--theme-border)] max-w-[95vw] overflow-x-auto no-scrollbar">
        <button onClick={() => { setUseSearch(!useSearch); disconnect(); }} className={`p-2 rounded-full transition-all shrink-0 ${useSearch ? 'text-slate-950 shadow-lg' : 'text-slate-400 hover:text-[var(--theme-primary)]'}`} style={useSearch ? { backgroundColor: THEMES[currentTheme].primaryColor, boxShadow: `0 0 12px ${THEMES[currentTheme].glowColor}` } : undefined} title="Web Search"><SearchIcon /></button>
        <button onClick={() => { setUseMaps(!useMaps); disconnect(); }} className={`p-2 rounded-full transition-all shrink-0 ${useMaps ? 'text-slate-950 shadow-lg' : 'text-slate-400 hover:text-[var(--theme-primary)]'}`} style={useMaps ? { backgroundColor: THEMES[currentTheme].primaryColor, boxShadow: `0 0 12px ${THEMES[currentTheme].glowColor}` } : undefined} title="Maps Grounding"><MapsIcon /></button>
        <div className="w-px bg-white/10 mx-0.5 md:mx-1 shrink-0" />
        <button onClick={() => setIsThinkingMode(!isThinkingMode)} className={`p-2 rounded-full transition-all shrink-0 ${isThinkingMode ? 'bg-purple-500 text-slate-950 shadow-lg shadow-purple-500/50' : 'text-purple-400/40 hover:text-purple-400'}`} title="Deep Thinking Mode"><SparklesIcon /></button>
        <div className="w-px bg-white/10 mx-0.5 md:mx-1 shrink-0" />
        <button onClick={startCamera} className="p-2 text-slate-400 hover:text-[var(--theme-primary)] transition-all active:scale-90 shrink-0" title="Analyze with Camera"><CameraIcon /></button>
        <button onClick={startScreenShare} className="p-2 text-slate-400 hover:text-[var(--theme-primary)] transition-all active:scale-90 shrink-0" title="Share Screen"><ScreenShareIcon /></button>
        <button onClick={() => fileInputRef.current?.click()} className="p-2 text-slate-400 hover:text-[var(--theme-primary)] transition-all active:scale-90 shrink-0" title="Analyze File"><ImagePlusIcon /></button>
        <input type="file" ref={fileInputRef} hidden accept="image/*,video/*" onChange={handleFileUpload} />
      </div>

      <main className="flex-1 flex flex-col items-center justify-center p-4 md:p-6 space-y-8 md:space-y-12 relative z-10">
        {apiError && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 w-[90%] max-w-lg z-30 flex items-center justify-between gap-3 p-3 rounded-2xl bg-red-950/80 border border-red-500/40 text-red-200 text-xs backdrop-blur-md shadow-xl animate-in fade-in">
            <div className="flex items-center gap-2">
              <AlertCircleIcon />
              <span className="font-mono text-[11px] leading-tight">{apiError}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button 
                onClick={() => setApiError(null)} 
                className="p-1 rounded-md text-red-400 hover:text-white transition-colors"
                title="Dismiss"
              >
                <XIcon />
              </button>
            </div>
          </div>
        )}
        <div className="relative group cursor-pointer" onClick={() => status === ConnectionStatus.DISCONNECTED && connect()}>
          <NeuralCore
            isActive={status === ConnectionStatus.CONNECTED}
            status={status}
            audioLevel={audioLevel}
            theme={currentTheme}
            mood={urfiMood}
            mode={isGenerating ? 'thinking' : undefined}
          />
          {status === ConnectionStatus.CONNECTED && (
            <div 
              className="absolute inset-[-20px] md:inset-[-40px] rounded-full border animate-pulse-slow opacity-50 transition-colors duration-500" 
              style={{ borderColor: THEMES[currentTheme].glowColor }}
            />
          )}
          {(isCameraActive || isScreenSharing) && status === ConnectionStatus.CONNECTED && (
            <div 
              className="absolute -top-8 md:-top-10 left-1/2 -translate-x-1/2 flex items-center gap-2 px-3 py-1 rounded-full animate-pulse transition-colors duration-500"
              style={{ 
                backgroundColor: `${THEMES[currentTheme].primaryColor}20`,
                borderColor: `${THEMES[currentTheme].primaryColor}40`
              }}
            >
              <div className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full" style={{ backgroundColor: THEMES[currentTheme].primaryColor }} />
              <span className="text-[8px] md:text-[10px] font-bold tracking-widest uppercase" style={{ color: THEMES[currentTheme].primaryColor }}>Vision Active</span>
            </div>
          )}
          {(isGenerating || status === ConnectionStatus.CONNECTING) && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div 
                className="w-64 h-64 border-[1px] border-t-transparent rounded-full animate-spin opacity-30" 
                style={{ borderColor: THEMES[currentTheme].primaryColor, borderTopColor: 'transparent' }}
              />
            </div>
          )}
        </div>
        <div className="w-full h-32 md:h-40 flex flex-col items-center justify-center text-center px-4 overflow-hidden">
          {currentOutput ? <HighlightingText text={currentOutput} /> : currentInput ? <p className="text-slate-400 text-base md:text-xl italic font-mono opacity-60">"{currentInput}"</p> : (
            <div className="flex flex-col items-center gap-2">
              <p 
                className="text-[10px] md:text-xs tracking-[0.2em] md:tracking-[0.4em] uppercase font-bold transition-colors duration-300"
                style={{ color: THEMES[currentTheme].primaryColor, opacity: 0.7 }}
              >
                {status === ConnectionStatus.CONNECTED ? 'Listening for command' : 'Initialize Urfi'}
              </p>
              <div className="flex gap-1">
                {[1,2,3].map(i => (
                  <div 
                    key={i} 
                    className="w-1 h-1 md:w-1.5 md:h-1.5 rounded-full animate-bounce transition-colors duration-300" 
                    style={{ 
                      backgroundColor: THEMES[currentTheme].primaryColor, 
                      opacity: 0.4, 
                      animationDelay: `${i*0.2}s` 
                    }} 
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Camera Preview Overlay */}
      {isCameraActive && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col">
          <div className="flex justify-between items-center p-4 bg-slate-900/80 backdrop-blur-md">
            <div className="flex items-center gap-3">
              <span className="text-cyan-400 font-bold tracking-widest text-sm uppercase">{isScreenSharing ? 'SCREEN INTERFACE' : 'LENS INTERFACE'}</span>
              {isRecording && (
                <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-red-500/20 border border-red-500/30">
                  <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                  <span className="text-red-400 font-bold tracking-widest text-[10px] uppercase">REC</span>
                </div>
              )}
            </div>
            <button onClick={isScreenSharing ? stopScreenShare : stopCamera} disabled={isRecording} className="p-2 text-slate-400 hover:text-white disabled:opacity-50"><StopIcon /></button>
          </div>
          <div className="flex-1 relative bg-black overflow-hidden flex items-center justify-center">
            <video ref={videoRef} autoPlay playsInline className={`w-full h-full object-cover ${isScreenSharing ? '' : 'grayscale opacity-80'}`} />
            {!isScreenSharing && (
              <div className="absolute inset-0 pointer-events-none border-[1px] border-cyan-500/20 flex items-center justify-center">
                <div className="w-48 h-48 border border-cyan-500/40 rounded-full opacity-40 animate-pulse" />
                <div className="absolute top-4 left-4 border-t-2 border-l-2 border-cyan-500 w-8 h-8 opacity-60" />
                <div className="absolute top-4 right-4 border-t-2 border-r-2 border-cyan-500 w-8 h-8 opacity-60" />
                <div className="absolute bottom-4 left-4 border-b-2 border-l-2 border-cyan-500 w-8 h-8 opacity-60" />
                <div className="absolute bottom-4 right-4 border-b-2 border-r-2 border-cyan-500 w-8 h-8 opacity-60" />
              </div>
            )}
          </div>
          <div className="p-8 bg-slate-900/80 backdrop-blur-md flex justify-center">
            <div className="flex gap-4">
              <button 
                onClick={captureAndAnalyze}
                disabled={isRecording}
                className="w-16 h-16 md:w-20 md:h-20 rounded-full bg-cyan-500 flex items-center justify-center border-4 border-white/20 hover:scale-105 active:scale-90 transition-all shadow-lg shadow-cyan-500/50 disabled:opacity-50"
                title="Take Image Snapshot"
              >
                {isScreenSharing ? <ScreenShareIcon /> : <CameraIcon />}
              </button>
              <button 
                onClick={toggleRecording}
                className={`w-16 h-16 md:w-20 md:h-20 rounded-full flex items-center justify-center border-4 border-white/20 hover:scale-105 active:scale-90 transition-all shadow-lg ${isRecording ? 'bg-red-500 shadow-red-500/50 animate-pulse' : 'bg-purple-500 shadow-purple-500/50'}`}
                title="Record Video"
              >
                {isRecording ? <StopIcon /> : <VideoIcon />}
              </button>
            </div>
          </div>
        </div>
      )}

      {isSettingsOpen && (
        <div className="absolute bottom-24 md:bottom-32 left-1/2 -translate-x-1/2 w-[92%] max-w-md glass-panel p-0 rounded-3xl z-30 animate-in slide-in-from-bottom-4 flex flex-col max-h-[60vh] md:max-h-[70vh] shadow-2xl border border-[var(--theme-border)] overflow-hidden">
          <div className="p-4 md:p-5 border-b border-white/10 flex justify-between items-center bg-slate-950/40">
            <h2 className="text-xs md:text-sm font-bold tracking-[0.2em] uppercase" style={{ color: THEMES[currentTheme].primaryColor }}>Neural Configuration</h2>
            <button onClick={() => setIsSettingsOpen(false)} className="p-1 hover:bg-white/10 rounded-full text-slate-400 transition-colors">
              <XIcon />
            </button>
          </div>
          
          <div className="flex-1 overflow-y-auto p-5 md:p-6 space-y-8 no-scrollbar scroll-smooth">
            {/* Visual Personality & Theme Switcher */}
            <ThemeSettingsSection currentTheme={currentTheme} onThemeChange={handleThemeChange} />

            <section>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: THEMES[currentTheme].primaryColor }} />
                <h3 className="text-[10px] md:text-xs tracking-widest uppercase font-bold" style={{ color: THEMES[currentTheme].primaryColor }}>User Profile</h3>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="text-[9px] text-cyan-500/60 uppercase font-bold mb-1 block">Your Name</label>
                  <input
                    type="text"
                    value={userName}
                    onChange={(e) => {
                      setUserName(e.target.value);
                      localStorage.setItem('urfi_userName', e.target.value);
                    }}
                    placeholder="e.g. Tony Stark"
                    className="w-full bg-slate-950/50 border border-cyan-500/20 rounded-xl p-2.5 text-[10px] md:text-xs font-mono text-cyan-100/80 focus:outline-none focus:border-cyan-500/50 transition-colors"
                  />
                </div>
                <div>
                  <label className="text-[9px] text-cyan-500/60 uppercase font-bold mb-1 block">Daily Briefing Preferences</label>
                  <textarea
                    value={userPreference}
                    onChange={(e) => {
                      setUserPreference(e.target.value);
                      localStorage.setItem('urfi_preference', e.target.value);
                    }}
                    placeholder="e.g. Tech news, AI research, space exploration..."
                    className="w-full h-16 bg-slate-950/50 border border-cyan-500/20 rounded-xl p-2.5 text-[10px] md:text-xs font-mono text-cyan-100/80 focus:outline-none focus:border-cyan-500/50 transition-colors resize-none"
                  />
                </div>
              </div>
            </section>

            {/* Gemini API & Server Status Section */}
            <section>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-1.5 h-1.5 bg-cyan-500 rounded-full animate-pulse" />
                <h3 className="text-[10px] md:text-xs text-cyan-400 tracking-widest uppercase font-bold">Gemini Server Connection</h3>
              </div>
              <div className="space-y-3 bg-slate-950/60 p-3.5 rounded-2xl border border-cyan-500/20">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] text-cyan-500/80 uppercase font-bold tracking-wider">Server Authorization</span>
                  {serverGeminiConfigured ? (
                    <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[9px] font-mono font-bold">
                      <ShieldCheckIcon /> ACTIVE (SERVER)
                    </span>
                  ) : (
                    <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[9px] font-mono font-bold">
                      <AlertCircleIcon /> CHECK SECRETS
                    </span>
                  )}
                </div>

                <div className="text-[9px] text-slate-400 font-mono space-y-1 bg-black/40 p-2.5 rounded-xl border border-white/5">
                  <div className="flex justify-between">
                    <span className="text-cyan-400/80">Live WebSocket:</span>
                    <span className="text-slate-200">gemini-4-live</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-cyan-400/80">Reasoning Core:</span>
                    <span className="text-slate-200">gemini-4-neon</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-cyan-400/80">Visual &amp; Chat:</span>
                    <span className="text-slate-200">gemini-4-hydrogen</span>
                  </div>
                </div>
              </div>
            </section>

            {/* System Section */}
            <section>
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 bg-cyan-500 rounded-full animate-pulse" />
                  <h3 className="text-[10px] md:text-xs text-cyan-400 tracking-widest uppercase font-bold">Core Personality</h3>
                </div>
                <button 
                  onClick={() => setSystemPrompt(INITIAL_PROMPT)}
                  className="text-[8px] md:text-[9px] text-cyan-500/60 hover:text-cyan-400 transition-colors uppercase font-bold active:scale-95"
                >
                  Reset to Default
                </button>
              </div>
              <textarea 
                value={systemPrompt} 
                onChange={(e) => setSystemPrompt(e.target.value)} 
                placeholder="Define Urfi's personality..." 
                className="w-full h-24 md:h-32 bg-slate-950/50 border border-cyan-500/20 rounded-xl p-3 text-[10px] md:text-xs font-mono text-cyan-100/80 focus:outline-none focus:border-cyan-500/50 transition-colors resize-none shadow-inner" 
              />
            </section>

            {/* Voice Selection Section (Gemini Live API) */}
            <VoiceSelectionSection
              selectedVoice={selectedVoice}
              onSelectVoice={(voice) => {
                setSelectedVoice(voice);
              }}
              onDisconnectLive={disconnect}
              language={language === 'ur' ? 'ur' : 'roman-ur'}
              pitch={voicePitch}
              onPitchChange={handleVoicePitchChange}
            />

            {/* Wake Word Configuration Section */}
            <WakeWordSettingsSection
              config={wakeWordConfig}
              onChangeConfig={handleWakeWordConfigChange}
              isListeningNow={wakeWordStatus === 'listening'}
              language={language === 'ur' ? 'ur' : 'roman-ur'}
            />

            {/* Visual Configuration Section */}
            <section>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-1.5 h-1.5 bg-cyan-500 rounded-full animate-pulse" />
                <h3 className="text-[10px] md:text-xs text-cyan-400 tracking-widest uppercase font-bold">Visual Configuration</h3>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="text-[8px] md:text-[9px] text-cyan-500/60 uppercase font-bold mb-2 block">Image Aspect Ratio</label>
                  <div className="flex gap-2">
                    {['1:1', '4:3', '16:9', '9:16'].map(ratio => (
                      <button 
                        key={ratio} 
                        onClick={() => setImageSettings(prev => ({ ...prev, aspectRatio: ratio }))}
                        className={`flex-1 py-1.5 rounded-lg border border-cyan-500/20 text-[9px] transition-all ${imageSettings.aspectRatio === ratio ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/50 shadow-sm' : 'text-cyan-100/40 hover:bg-cyan-500/5'}`}
                      >
                        {ratio}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="text-[8px] md:text-[9px] text-cyan-500/60 uppercase font-bold mb-2 block">Video Synthesis Format</label>
                  <div className="flex gap-2">
                    {['16:9', '9:16'].map(ratio => (
                      <button 
                        key={ratio} 
                        onClick={() => setVideoSettings(prev => ({ ...prev, aspectRatio: ratio }))}
                        className={`flex-1 py-1.5 rounded-lg border border-cyan-500/20 text-[9px] transition-all ${videoSettings.aspectRatio === ratio ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/50 shadow-sm' : 'text-cyan-100/40 hover:bg-cyan-500/5'}`}
                      >
                        {ratio === '16:9' ? 'Landscape' : 'Portrait'} ({ratio})
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Advanced Section */}
            <section className="pt-4 border-t border-cyan-500/10 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex flex-col">
                  <span className="text-[10px] md:text-xs text-cyan-400 font-bold uppercase tracking-widest">Language</span>
                  <span className="text-[8px] text-cyan-500/40">Switch between English and Urdu</span>
                </div>
                <button 
                  onClick={() => setLanguage(language === 'en' ? 'ur' : 'en')}
                  className="px-3 py-1 rounded-full bg-slate-800 text-cyan-400 text-[10px] uppercase font-bold"
                >
                  {language === 'en' ? 'English' : 'Urdu (اردو)'}
                </button>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex flex-col">
                  <span className="text-[10px] md:text-xs text-cyan-400 font-bold uppercase tracking-widest">Text-to-Speech</span>
                  <span className="text-[8px] text-cyan-500/40">Urfi will speak text responses</span>
                </div>
                <button 
                  onClick={() => setUseTTS(!useTTS)}
                  className={`w-10 h-5 rounded-full transition-all relative ${useTTS ? 'bg-cyan-500' : 'bg-slate-800'}`}
                >
                  <div className={`absolute top-1 w-3 h-3 rounded-full bg-white transition-all ${useTTS ? 'left-6' : 'left-1'}`} />
                </button>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex flex-col">
                  <span className="text-[10px] md:text-xs text-cyan-400 font-bold uppercase tracking-widest">Deep Thinking Mode</span>
                  <span className="text-[8px] text-cyan-500/40">Enhanced reasoning capabilities</span>
                </div>
                <button 
                  onClick={() => setIsThinkingMode(!isThinkingMode)}
                  className={`w-10 h-5 rounded-full transition-all relative ${isThinkingMode ? 'bg-cyan-500' : 'bg-slate-800'}`}
                >
                  <div className={`absolute top-1 w-3 h-3 rounded-full bg-white transition-all ${isThinkingMode ? 'left-6' : 'left-1'}`} />
                </button>
              </div>
            </section>

            {/* Google Drive Integration Section */}
            <GoogleDriveSettingsSection
              onOpenDriveModal={() => {
                setIsSettingsOpen(false);
                setIsDriveOpen(true);
              }}
              currentTheme={currentTheme}
            />

            {/* Data Backup & Restore Section */}
            <BackupRestoreSection
              notes={notes}
              tasks={tasks}
              onRestoreData={handleRestoreData}
              language={language === 'ur' ? 'ur' : 'en'}
            />
          </div>
          
          <div className="p-4 bg-cyan-500/5 border-t border-cyan-500/10 flex justify-center">
            <p className="text-[8px] text-cyan-500/30 font-mono tracking-widest uppercase">Urfi Neural Core v2.4.0</p>
          </div>
        </div>
      )}

      {/* To-Do List, Categories & Alarms Modal */}
      {isTasksOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-200">
          <div className="glass-panel w-full max-w-3xl max-h-[85vh] rounded-3xl border border-[var(--theme-border)] shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-4 sm:p-5 border-b border-white/10 flex justify-between items-center bg-slate-950/70">
              <div className="flex items-center gap-2.5">
                <div 
                  className="p-2 rounded-xl text-slate-950 font-bold"
                  style={{ backgroundColor: THEMES[currentTheme].primaryColor }}
                >
                  {tasksInitialTab === 'alarms' ? <AlarmClock className="w-5 h-5" /> : <CheckSquare className="w-5 h-5" />}
                </div>
                <div>
                  <h2 className="text-xs sm:text-sm font-bold tracking-[0.2em] uppercase" style={{ color: THEMES[currentTheme].primaryColor }}>
                    TASKS &amp; ALARMS MANAGER
                  </h2>
                  <p className="text-[10px] text-slate-400 font-mono">
                    Categorized To-Do tasks and upcoming local alarms
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsTasksOpen(false)} 
                className="p-1.5 hover:bg-white/10 rounded-full text-slate-400 hover:text-white transition-colors cursor-pointer"
                title="Close To-Do & Alarms"
              >
                <XIcon />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-2 sm:p-4 no-scrollbar">
              <TasksView
                tasks={tasks}
                onTasksChange={handleTasksChange}
                alarms={alarms}
                onAlarmsChange={handleAlarmsChange}
                initialTab={tasksInitialTab}
                onClose={() => setIsTasksOpen(false)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Ringing Alarm Local Alert Modal */}
      {ringingAlarm && (
        <div className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="glass-panel w-full max-w-md rounded-3xl border-2 border-[var(--theme-primary)] shadow-2xl p-6 text-center space-y-5 animate-in zoom-in-95 duration-200">
            <div
              className="w-16 h-16 mx-auto rounded-2xl flex items-center justify-center text-slate-950 animate-bounce shadow-lg"
              style={{
                backgroundColor: THEMES[currentTheme].primaryColor,
                boxShadow: `0 0 28px ${THEMES[currentTheme].glowStrong}`,
              }}
            >
              <Bell className="w-8 h-8" />
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-mono uppercase tracking-widest text-slate-400">
                URFI Local Alarm Alert
              </p>
              <div className="text-4xl font-bold font-mono tabular-nums text-white">
                {formatAlarmTime12h(ringingAlarm.time)}
              </div>
              <p className="text-sm text-slate-200 font-medium">
                {ringingAlarm.label || 'Alarm'}
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => snoozeRingingAlarm(5)}
                className="flex-1 py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/15 text-xs font-mono font-bold text-slate-200 transition-colors cursor-pointer"
              >
                Snooze 5 min
              </button>
              <button
                type="button"
                onClick={dismissRingingAlarm}
                className="flex-1 py-3 px-4 rounded-xl text-xs font-mono font-bold text-slate-950 transition-all active:scale-95 cursor-pointer shadow-lg"
                style={{
                  backgroundColor: THEMES[currentTheme].primaryColor,
                  boxShadow: `0 0 18px ${THEMES[currentTheme].glowColor}`,
                }}
              >
                Dismiss
              </button>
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
                  className="p-2 rounded-xl text-slate-950 font-bold"
                  style={{ backgroundColor: THEMES[currentTheme].primaryColor }}
                >
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xs sm:text-sm font-bold tracking-[0.2em] uppercase" style={{ color: THEMES[currentTheme].primaryColor }}>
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
                title="Close Notes"
              >
                <XIcon />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-2 sm:p-4 no-scrollbar">
              <NotesView
                notes={notes}
                onNotesChange={handleNotesChange}
                onClose={() => setIsNotesOpen(false)}
                profile={{
                  name: 'Ilyas',
                  language: language === 'ur' ? 'ur' : 'en',
                  voice: selectedVoice,
                  theme: currentTheme,
                  favoriteTopics: [],
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Google Drive Workspace Modal */}
      <GoogleDriveModal
        isOpen={isDriveOpen}
        onClose={() => setIsDriveOpen(false)}
        currentTheme={currentTheme}
        notes={notes}
        tasks={tasks}
        alarms={alarms}
        onRestoreBackup={handleRestoreData}
        profile={{
          name: 'Ilyas',
          language: language === 'ur' ? 'ur' : 'en',
          voice: selectedVoice,
          theme: currentTheme,
          favoriteTopics: [],
        }}
        onUrfiMessage={(userText, assistantText) =>
          setTranscriptions((prev) => [
            ...prev,
            { id: `${Date.now()}-u`, role: 'user', text: userText, timestamp: Date.now() },
            { id: `${Date.now()}-j`, role: 'jarvis', text: assistantText, timestamp: Date.now() },
          ])
        }
      />

      <footer className="p-4 md:p-10 flex flex-col items-center gap-4 md:gap-6 z-20 w-full bg-slate-950/60 backdrop-blur-lg border-t border-cyan-500/5">
        {/* Analysis Context UI */}
        {analysisMedia && (
          <div className="w-full max-w-3xl mb-[-16px] md:mb-[-24px] animate-in fade-in slide-in-from-bottom-2">
            <div className="glass-panel p-2 pl-3 rounded-t-2xl border-b-0 border-cyan-500/40 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 md:w-8 md:h-8 rounded-lg overflow-hidden border border-cyan-500/20 bg-black">
                  {analysisMedia.type.startsWith('video') ? (
                    <video src={analysisMedia.url} className="w-full h-full object-cover" />
                  ) : (
                    <img src={analysisMedia.url} className="w-full h-full object-cover" />
                  )}
                </div>
                <span className="text-[8px] md:text-[10px] text-cyan-400 font-bold uppercase tracking-widest">
                  {analysisMedia.label || 'Advanced Media Analysis Mode'}
                </span>
              </div>
              <button onClick={() => setAnalysisMedia(null)} className="p-1 hover:bg-white/10 rounded-full text-slate-400 transition-colors">
                <XIcon />
              </button>
            </div>
          </div>
        )}

        {/* Editing Context UI */}
        {editingImage && (
          <div className="w-full max-w-3xl mb-[-16px] md:mb-[-24px] animate-in fade-in slide-in-from-bottom-2">
            <div className="glass-panel p-2 pl-3 rounded-t-2xl border-b-0 border-cyan-500/40 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 md:w-8 md:h-8 rounded-lg overflow-hidden border border-cyan-500/20">
                  <img src={editingImage} className="w-full h-full object-cover" />
                </div>
                <span className="text-[8px] md:text-[10px] text-cyan-400 font-bold uppercase tracking-widest">Image Reconstruction Mode</span>
              </div>
              <button onClick={() => setEditingImage(null)} className="p-1 hover:bg-white/10 rounded-full text-slate-400 transition-colors">
                <XIcon />
              </button>
            </div>
          </div>
        )}

        <div className="w-full max-w-4xl flex flex-col md:flex-row items-center gap-3 md:gap-6">
          <div className="flex gap-3 md:gap-4 items-center order-2 md:order-1">
            <button onClick={generateImage} disabled={isGenerating} className="w-10 h-10 md:w-12 md:h-12 rounded-full glass-panel flex items-center justify-center text-cyan-400 hover:scale-110 active:scale-95 transition-all shadow-lg border-cyan-500/20" title="Construct Image"><SparklesIcon /></button>
            <button onClick={generateVideo} disabled={isGenerating} className="w-10 h-10 md:w-12 md:h-12 rounded-full glass-panel flex items-center justify-center text-cyan-400 hover:scale-110 active:scale-95 transition-all shadow-lg border-cyan-500/20" title="Synthesize Video"><VideoIcon /></button>
            <button 
              onClick={isScreenSharing ? stopScreenShare : startScreenShare} 
              className={`w-10 h-10 md:w-12 md:h-12 rounded-full glass-panel flex items-center justify-center transition-all shadow-lg border-cyan-500/20 ${isScreenSharing ? 'text-red-400 bg-red-500/10 border-red-500/40' : 'text-cyan-400 hover:scale-110 active:scale-95'}`} 
              title={isScreenSharing ? "Stop Sharing" : "Share Screen"}
            >
              <ScreenShareIcon />
            </button>
          </div>

          <div className={`flex-1 w-full flex items-center gap-2 md:gap-3 glass-panel p-1.5 md:p-2 pl-3 md:pl-4 rounded-full border-cyan-500/20 focus-within:border-cyan-500/50 transition-all shadow-xl order-1 md:order-2 ${editingImage || analysisMedia ? 'rounded-t-none border-t-0' : ''}`}>
            <input 
              type="text" 
              value={textInput} 
              onChange={(e) => setTextInput(e.target.value)} 
              onKeyDown={(e) => e.key === 'Enter' && handleTextSubmit()} 
              placeholder={editingImage ? "Transformation parameters..." : analysisMedia ? "Ask about this media..." : 'Listen for Urfi...'}
              className="flex-1 bg-transparent border-none outline-none text-xs md:text-sm text-slate-100 placeholder:text-slate-500 font-mono" 
            />
            {isLocalSpeechRecognitionSupported() && (
              <button
                type="button"
                onClick={() => {
                  if (isVoiceCommandListening && voiceCommandRecRef.current) {
                    try { voiceCommandRecRef.current.stop(); } catch (_) {}
                    setIsVoiceCommandListening(false);
                    return;
                  }
                  const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
                  if (!SpeechRec) return;
                  try {
                    wakeWordManagerRef.current?.pause();
                    const rec = new SpeechRec();
                    rec.continuous = false;
                    rec.interimResults = false;
                    rec.lang = language === 'ur' ? 'ur-PK' : 'en-US';
                    voiceCommandRecRef.current = rec;
                    setIsVoiceCommandListening(true);
                    rec.onresult = (ev: any) => {
                      const transcript = ev.results?.[0]?.[0]?.transcript?.trim();
                      if (transcript) {
                        handleTextSubmit(transcript);
                      }
                    };
                    rec.onerror = () => setIsVoiceCommandListening(false);
                    rec.onend = () => {
                      setIsVoiceCommandListening(false);
                      if (wakeWordConfig.enabled && status === ConnectionStatus.DISCONNECTED) {
                        wakeWordManagerRef.current?.resume();
                      }
                    };
                    rec.start();
                  } catch {
                    setIsVoiceCommandListening(false);
                  }
                }}
                className={`p-2 md:p-2.5 rounded-full transition-all cursor-pointer shrink-0 ${
                  isVoiceCommandListening
                    ? 'bg-rose-500 text-white animate-pulse'
                    : 'text-slate-400 hover:text-[var(--theme-primary)] hover:bg-white/5'
                }`}
                title="Listen for Urfi"
                aria-label="Listen for Urfi"
              >
                <Mic className="w-4 h-4" />
              </button>
            )}
            <button 
              onClick={() => handleTextSubmit()} 
              disabled={(!textInput.trim() && !analysisMedia) || isGenerating} 
              className="p-2 md:p-3 rounded-full transition-all disabled:opacity-20 active:scale-90"
              style={{
                backgroundColor: `${THEMES[currentTheme].primaryColor}20`,
                color: THEMES[currentTheme].primaryColor
              }}
            >
              <SendIcon />
            </button>
          </div>

          <button 
            id="main-mic-connect-button"
            onClick={status === ConnectionStatus.CONNECTED ? disconnect : connect} 
            className={`w-16 h-16 md:w-20 md:h-20 shrink-0 rounded-full flex items-center justify-center transition-all duration-500 shadow-2xl order-3 ${status === ConnectionStatus.CONNECTED ? 'bg-red-500 hover:bg-red-600 shadow-red-500/40 text-white' : 'text-slate-950'} active:scale-90 relative`}
            style={status !== ConnectionStatus.CONNECTED ? {
              backgroundColor: THEMES[currentTheme].primaryColor,
              boxShadow: `0 0 25px ${THEMES[currentTheme].glowColor}`
            } : undefined}
          >
            {status === ConnectionStatus.CONNECTED ? <StopIcon /> : <MicIcon />}
            {status === ConnectionStatus.CONNECTED && <div className="absolute inset-0 rounded-full border-2 border-white/20 animate-ping" />}
          </button>
        </div>
      </footer>

      <aside className={`fixed inset-y-0 right-0 w-full sm:w-96 glass-panel z-40 transform transition-transform duration-500 border-l border-[var(--theme-border)] shadow-2xl ${isSidebarOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="flex flex-col h-full">
          <div className="p-4 md:p-6 border-b border-white/10 flex justify-between items-center bg-slate-950/40 backdrop-blur-md">
            <h2 className="tracking-[0.2em] md:tracking-[0.3em] font-bold text-xs md:text-sm" style={{ color: THEMES[currentTheme].primaryColor }}>SYSTEM ARCHIVES</h2>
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
            {/* Quick To-Do Tasks & Alarms Widget in Sidebar */}
            <section className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <CheckSquare className="w-3.5 h-3.5 text-cyan-400" />
                  <span className="text-[10px] uppercase tracking-wider font-mono font-bold text-slate-200">
                    TASKS ({tasks.filter(t => !t.completed).length}) · ALARMS ({alarms.filter(a => a.enabled && !a.triggered).length})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setTasksInitialTab('alarms');
                      setIsTasksOpen(true);
                      setIsSidebarOpen(false);
                    }}
                    className="text-[10px] font-mono text-amber-300 hover:text-amber-200 font-semibold cursor-pointer"
                  >
                    Alarms →
                  </button>
                  <button
                    onClick={() => {
                      setTasksInitialTab('tasks');
                      setIsTasksOpen(true);
                      setIsSidebarOpen(false);
                    }}
                    className="text-[10px] font-mono text-cyan-400 hover:text-cyan-300 font-semibold cursor-pointer"
                  >
                    Tasks →
                  </button>
                </div>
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
                transcriptions.map((msg) => (
                  <div key={msg.id} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <span className={`text-[8px] md:text-[9px] uppercase mb-1 font-bold font-mono ${msg.role === 'user' ? 'text-slate-500' : 'text-cyan-400'}`}>
                      {msg.role === 'user' ? (userName || 'USER') : 'URFI (Ilyas)'}
                    </span>
                    <div className={`p-3 md:p-4 rounded-2xl text-xs md:text-sm font-mono leading-relaxed max-w-[90%] md:max-w-[95%] shadow-md ${msg.role === 'user' ? 'bg-slate-900 text-slate-400 rounded-tr-none' : 'bg-cyan-950/20 text-cyan-100 border border-cyan-500/10 rounded-tl-none'}`}>
                      {msg.text}
                    </div>
                  </div>
                ))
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
