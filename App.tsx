import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Alarm,
  Conversation,
  FavoriteAnswer,
  Message,
  Note,
  PrimaryTab,
  SmartVoiceState,
  Task,
  UrfiMoodType,
  UserProfile,
} from './types';
import {
  analyzeDocument,
  buildSystemInstruction,
  generateGeminiContent,
  streamGeminiContent,
} from './services/geminiService';
import Logo from './components/Logo';
import {
  PORTRAIT_THEME_PHOTOS,
  THEMES,
  ThemeId,
  applyAppearancePreferences,
  applyThemeToDocument,
  getStoredPortraitSelection,
  getStoredTheme,
  parseThemeCommand,
  saveStoredPortraitSelection,
  saveStoredTheme,
} from './services/theme';
import OfflineStatusBanner from './components/OfflineStatusBanner';
import TasksView from './components/TasksView';
import { NotesView } from './components/NotesView';
import { GoogleDriveModal } from './components/GoogleDriveModal';
import { SmartChatView, SmartChatAttachment } from './components/SmartChatView';
import { HistoryView, HistoryFilterTab } from './components/HistoryView';
import { LiveListenView, LiveConversationTurn } from './components/LiveListenView';
import { ExploreView } from './components/ExploreView';
import { SettingsPage, SettingsSectionTarget } from './components/SettingsPage';
import { AppLockScreen } from './components/AppLockScreen';
import {
  clearAllUserData,
  clearStoredConversations,
  DEFAULT_PROFILE,
  getActiveConversationId,
  getStoredAlarms,
  getStoredConversations,
  getStoredFavorites,
  getStoredNotes,
  getStoredProfile,
  getStoredTasks,
  saveStoredAlarms,
  saveStoredConversations,
  saveStoredFavorites,
  saveStoredNotes,
  saveStoredProfile,
  saveStoredTasks,
  setActiveConversationId,
} from './services/storage';
import { mergeNotes, mergeTasks } from './services/backupService';
import {
  enforceFeminineSelfReferences,
  normalizeFemaleVoiceName,
  withPermanentFemalePersona,
} from './services/femalePersona';
import { analyzeUrduSentiment } from './services/sentimentService';
import {
  createAlarmFromDate,
  createAlarmFromRelativeMinutes,
  formatAlarmDateLabel,
  formatAlarmTime12h,
  parseAlarmCommand,
  requestAlarmNotificationPermission,
  startAlarmLoop,
  triggerAlarmBrowserNotification,
} from './services/alarmService';
import { isAppLockEnabled } from './services/securityService';
import { subscribeSilentCloudSync, syncCloudWorkspace } from './services/cloudSyncService';
import { VoiceListeningSystem, VoiceCaptureEngine } from './services/voiceListeningSystem';
import { ttsEngine } from './services/ttsEngine';
import {
  AlarmClock,
  AudioLines,
  Bell,
  Bookmark,
  BookOpen,
  CheckSquare,
  Compass,
  Cpu,
  FileText,
  HelpCircle,
  History,
  Home,
  Info,
  Languages,
  Menu,
  MessageSquare,
  MessageSquarePlus,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  PenLine,
  Settings,
  Sparkles,
  Star,
  User,
  X,
} from 'lucide-react';

type AppRoute = PrimaryTab | 'live-listen';

const App: React.FC = () => {
  const [profile, setProfile] = useState<UserProfile>(() => getStoredProfile());
  const [activeRoute, setActiveRoute] = useState<AppRoute>('home');
  const [isLocked, setIsLocked] = useState<boolean>(() => isAppLockEnabled());

  // Navigation Drawer / Desktop Sidebar State
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [historyInitialTab, setHistoryInitialTab] = useState<HistoryFilterTab>('all');
  const [settingsInitialSection, setSettingsInitialSection] = useState<SettingsSectionTarget | null>(null);
  const [notifPopoverOpen, setNotifPopoverOpen] = useState(false);

  const [currentTheme, setCurrentTheme] = useState<ThemeId>(() => getStoredTheme());
  const [portraitSelection, setPortraitSelection] = useState<string>(getStoredPortraitSelection);
  const [activePortraitIdx, setActivePortraitIdx] = useState<number>(0);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Conversations, Favorites & Active Chat
  const [conversations, setConversations] = useState<Conversation[]>(() => getStoredConversations());
  const [favorites, setFavorites] = useState<FavoriteAnswer[]>(() => getStoredFavorites());
  const [activeConversationId, setActiveConvIdState] = useState<string | null>(() => {
    const storedId = getActiveConversationId();
    const list = getStoredConversations();
    if (storedId && list.some((c) => c.id === storedId)) return storedId;
    return list[0]?.id || null;
  });
  const [tempMessages, setTempMessages] = useState<Message[]>([]);
  const [draftText, setDraftText] = useState('');
  const [attachment, setAttachment] = useState<SmartChatAttachment | null>(null);
  const [streamingText, setStreamingText] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [useSearch, setUseSearch] = useState(false);
  const [isThinkingMode, setIsThinkingMode] = useState(false);
  const [activeMood, setActiveMood] = useState<UrfiMoodType>('neutral');
  const activeMoodRef = useRef<UrfiMoodType>('neutral');
  const abortControllerRef = useRef<AbortController | null>(null);
  const streamingTextRef = useRef<string>('');

  // Live Listen State
  const [voiceState, setVoiceState] = useState<SmartVoiceState>('IDLE');
  const [voiceCaptureEngine, setVoiceCaptureEngine] = useState<VoiceCaptureEngine>('speech-recognition');
  const [voiceAudioLevel, setVoiceAudioLevel] = useState<number>(0);
  const [voiceTranscript, setVoiceTranscript] = useState<string>('');
  const [voiceReply, setVoiceReply] = useState<string>('');
  const [liveTurns, setLiveTurns] = useState<LiveConversationTurn[]>([]);
  const [micMuted, setMicMuted] = useState<boolean>(false);
  const [speakerMuted, setSpeakerMuted] = useState<boolean>(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  // Tasks, Alarms, Notes, Drive
  const [tasks, setTasks] = useState<Task[]>(() => {
    try {
      return getStoredTasks();
    } catch {
      return [];
    }
  });
  const [isTasksOpen, setIsTasksOpen] = useState(false);
  const [tasksInitialTab, setTasksInitialTab] = useState<'tasks' | 'alarms'>('tasks');

  const [alarms, setAlarms] = useState<Alarm[]>(() => {
    try {
      return getStoredAlarms();
    } catch {
      return [];
    }
  });
  const alarmsRef = useRef<Alarm[]>(alarms);
  const [ringingAlarm, setRingingAlarm] = useState<Alarm | null>(null);
  const stopAlarmAudioRef = useRef<(() => void) | null>(null);
  const [alarmToast, setAlarmToast] = useState<{ message: string; timeLabel: string } | null>(null);
  const [themeToast, setThemeToast] = useState<{ themeName: string; color: string } | null>(null);

  const [notes, setNotes] = useState<Note[]>(() => {
    try {
      return getStoredNotes();
    } catch {
      return [];
    }
  });
  const [isNotesOpen, setIsNotesOpen] = useState(false);
  const [isDriveOpen, setIsDriveOpen] = useState(false);

  // Sync theme & appearance live + watch system color-scheme changes
  useEffect(() => {
    const syncAppearance = () => {
      applyThemeToDocument(currentTheme);
      applyAppearancePreferences({
        appearanceMode: profile.appearanceMode || 'dark',
        accentColor: profile.accentColor,
        fontSize: profile.fontSize || 'medium',
      });
    };
    syncAppearance();

    if (typeof window !== 'undefined' && window.matchMedia && profile.appearanceMode === 'system') {
      const mql = window.matchMedia('(prefers-color-scheme: light)');
      mql.addEventListener('change', syncAppearance);
      return () => mql.removeEventListener('change', syncAppearance);
    }
  }, [currentTheme, profile.appearanceMode, profile.accentColor, profile.fontSize]);

  // Auto-save conversations & favorites
  useEffect(() => {
    if (!profile.temporaryChat) {
      saveStoredConversations(conversations);
    }
  }, [conversations, profile.temporaryChat]);

  useEffect(() => {
    saveStoredFavorites(favorites);
  }, [favorites]);

  useEffect(() => {
    setActiveConversationId(activeConversationId);
  }, [activeConversationId]);

  useEffect(() => {
    streamingTextRef.current = streamingText;
  }, [streamingText]);

  // Network listeners
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Portrait auto-rotation when set to 'auto'
  useEffect(() => {
    if (portraitSelection !== 'auto') return;
    const timer = setInterval(() => {
      setActivePortraitIdx((prev) => (prev + 1) % PORTRAIT_THEME_PHOTOS.length);
    }, 18000);
    return () => clearInterval(timer);
  }, [portraitSelection]);

  const displayedPortraitIdx =
    portraitSelection === 'auto'
      ? activePortraitIdx
      : Math.max(0, PORTRAIT_THEME_PHOTOS.findIndex((p) => p.id === portraitSelection));

  const activePortraitPhoto =
    PORTRAIT_THEME_PHOTOS[displayedPortraitIdx] || PORTRAIT_THEME_PHOTOS[0];

  const handlePortraitSelectionChange = useCallback((selection: string) => {
    setPortraitSelection(selection);
    saveStoredPortraitSelection(selection);
    const idx = PORTRAIT_THEME_PHOTOS.findIndex((p) => p.id === selection);
    if (idx >= 0) setActivePortraitIdx(idx);
  }, []);

  const handleUpdateProfile = useCallback((next: UserProfile) => {
    setProfile(next);
    saveStoredProfile(next);
    try {
      localStorage.setItem('urfi_userName', next.name || 'Ilyas');
    } catch {}
  }, []);

  const handleThemeChange = useCallback((theme: ThemeId, showToast = false) => {
    setCurrentTheme(theme);
    saveStoredTheme(theme);
    applyThemeToDocument(theme);
    if (showToast) {
      const cfg = THEMES[theme];
      setThemeToast({ themeName: cfg.name, color: cfg.primaryColor });
      setTimeout(() => {
        setThemeToast((curr) => (curr?.themeName === cfg.name ? null : curr));
      }, 4000);
    }
  }, []);

  // Active Conversation & Messages
  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) || null,
    [conversations, activeConversationId]
  );

  const activeMessages: Message[] = useMemo(() => {
    if (profile.temporaryChat) return tempMessages;
    return activeConversation?.messages || [];
  }, [profile.temporaryChat, tempMessages, activeConversation]);

  const appendMessagesToConversation = useCallback(
    (newMsgs: Message[], targetConvId?: string | null) => {
      if (profile.temporaryChat) {
        setTempMessages((prev) => [...prev, ...newMsgs]);
        return;
      }

      const convId = targetConvId ?? activeConversationId;
      if (!convId) {
        const firstUser = newMsgs.find((m) => m.role === 'user');
        const autoTitle = firstUser?.text
          ? firstUser.text.replace(/\s+/g, ' ').trim().slice(0, 46)
          : 'New Chat';
        const created: Conversation = {
          id: `conv-${Date.now()}`,
          title: autoTitle || 'New Chat',
          createdAt: Date.now(),
          updatedAt: Date.now(),
          messages: newMsgs,
        };
        setConversations((prev) => [created, ...prev]);
        setActiveConvIdState(created.id);
        return;
      }

      setConversations((prev) => {
        const exists = prev.some((c) => c.id === convId);
        if (!exists) {
          const firstUser = newMsgs.find((m) => m.role === 'user');
          const created: Conversation = {
            id: convId,
            title: firstUser?.text.slice(0, 46) || 'New Chat',
            createdAt: Date.now(),
            updatedAt: Date.now(),
            messages: newMsgs,
          };
          return [created, ...prev];
        }
        return prev.map((c) => {
          if (c.id !== convId) return c;
          const updatedMsgs = [...c.messages, ...newMsgs];
          const shouldRetitle =
            (!c.title || c.title === 'New Chat') &&
            updatedMsgs.some((m) => m.role === 'user' && m.text.trim());
          const firstUserText = updatedMsgs.find((m) => m.role === 'user')?.text || '';
          return {
            ...c,
            title: shouldRetitle ? firstUserText.replace(/\s+/g, ' ').trim().slice(0, 46) : c.title,
            updatedAt: Date.now(),
            messages: updatedMsgs,
          };
        });
      });
    },
    [profile.temporaryChat, activeConversationId]
  );

  // Tasks & Notes & Alarms handlers
  const handleTasksChange = useCallback((newTasks: Task[]) => {
    setTasks(newTasks);
    saveStoredTasks(newTasks);
    syncCloudWorkspace({ tasks: newTasks });
  }, []);

  const handleNotesChange = useCallback((newNotes: Note[]) => {
    setNotes(newNotes);
    saveStoredNotes(newNotes);
    syncCloudWorkspace({ notes: newNotes });
  }, []);

  const handleAlarmsChange = useCallback((newAlarms: Alarm[]) => {
    setAlarms(newAlarms);
    alarmsRef.current = newAlarms;
    saveStoredAlarms(newAlarms);
    syncCloudWorkspace({ alarms: newAlarms });
  }, []);

  useEffect(() => {
    alarmsRef.current = alarms;
  }, [alarms]);

  const scheduleNewAlarm = useCallback(
    (newAlarm: Alarm) => {
      setAlarms((prev) => {
        const updated = [newAlarm, ...prev];
        alarmsRef.current = updated;
        saveStoredAlarms(updated);
        syncCloudWorkspace({ alarms: updated });
        return updated;
      });
      if (profile.notificationsEnabled !== false && profile.notificationPrefs?.alarms !== false) {
        requestAlarmNotificationPermission().catch(() => {});
      }
      const timeLabel = formatAlarmTime12h(newAlarm.time);
      const dateLabel = formatAlarmDateLabel(newAlarm.date);
      setAlarmToast({
        timeLabel,
        message: `Alarm set for ${timeLabel} (${dateLabel})`,
      });
      setTimeout(() => {
        setAlarmToast((curr) => (curr?.timeLabel === timeLabel ? null : curr));
      }, 5000);
    },
    [profile.notificationsEnabled, profile.notificationPrefs]
  );

  const dismissRingingAlarm = useCallback(() => {
    if (stopAlarmAudioRef.current) {
      stopAlarmAudioRef.current();
      stopAlarmAudioRef.current = null;
    }
    setRingingAlarm(null);
  }, []);

  const snoozeRingingAlarm = useCallback(
    (minutes = 5) => {
      if (stopAlarmAudioRef.current) {
        stopAlarmAudioRef.current();
        stopAlarmAudioRef.current = null;
      }
      if (ringingAlarm) {
        scheduleNewAlarm(createAlarmFromRelativeMinutes(minutes, `${ringingAlarm.label} (Snooze)`));
      }
      setRingingAlarm(null);
    },
    [ringingAlarm, scheduleNewAlarm]
  );

  // Alarm Ticker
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
      if (stopAlarmAudioRef.current) stopAlarmAudioRef.current();
      stopAlarmAudioRef.current = startAlarmLoop();
      setRingingAlarm(firstDue);

      if (profile.notificationsEnabled !== false && profile.notificationPrefs?.alarms !== false) {
        dueAlarms.forEach((a) => triggerAlarmBrowserNotification(a));
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [handleAlarmsChange, profile.notificationsEnabled, profile.notificationPrefs]);

  useEffect(() => {
    return () => {
      if (stopAlarmAudioRef.current) stopAlarmAudioRef.current();
    };
  }, []);

  // Cloud workspace sync
  useEffect(() => {
    return subscribeSilentCloudSync((remote) => {
      if (remote.notes.length > 0) {
        setNotes((prev) => {
          const merged = mergeNotes(prev, remote.notes);
          saveStoredNotes(merged);
          return merged;
        });
      }
      if (remote.tasks.length > 0) {
        setTasks((prev) => {
          const merged = mergeTasks(prev, remote.tasks);
          saveStoredTasks(merged);
          return merged;
        });
      }
      if (remote.alarms.length > 0) {
        setAlarms((prev) => {
          const seen = new Set(prev.map((a) => a.id));
          const merged = [...prev, ...remote.alarms.filter((a) => !seen.has(a.id))];
          alarmsRef.current = merged;
          saveStoredAlarms(merged);
          return merged;
        });
      }
    });
  }, []);

  const handleRestoreData = useCallback(
    (incomingNotes: Note[], incomingTasks: Task[], mode: 'merge' | 'replace') => {
      if (mode === 'replace') {
        if (incomingNotes?.length) {
          setNotes(incomingNotes);
          saveStoredNotes(incomingNotes);
        }
        if (incomingTasks?.length) {
          setTasks(incomingTasks);
          saveStoredTasks(incomingTasks);
        }
      } else {
        if (incomingNotes?.length) {
          setNotes((prev) => {
            const merged = mergeNotes(prev, incomingNotes);
            saveStoredNotes(merged);
            return merged;
          });
        }
        if (incomingTasks?.length) {
          setTasks((prev) => {
            const merged = mergeTasks(prev, incomingTasks);
            saveStoredTasks(merged);
            return merged;
          });
        }
      }
    },
    []
  );

  // Full system instruction synced to profile & activeMood
  const fullSystemInstruction = useMemo(
    () => withPermanentFemalePersona(buildSystemInstruction(profile, activeMood)),
    [profile, activeMood]
  );

  const systemInstructionRef = useRef<string>(fullSystemInstruction);
  const messagesRef = useRef<Message[]>(activeMessages);
  const appendMessagesRef = useRef(appendMessagesToConversation);

  useEffect(() => {
    activeMoodRef.current = activeMood;
  }, [activeMood]);

  useEffect(() => {
    systemInstructionRef.current = fullSystemInstruction;
  }, [fullSystemInstruction]);

  useEffect(() => {
    messagesRef.current = activeMessages;
  }, [activeMessages]);

  useEffect(() => {
    appendMessagesRef.current = appendMessagesToConversation;
  }, [appendMessagesToConversation]);

  // Initialize Real-Time VoiceListeningSystem
  const voiceSystemRef = useRef<VoiceListeningSystem | null>(null);
  useEffect(() => {
    const voiceSystem = new VoiceListeningSystem(
      {
        language: profile.language,
        voiceName: normalizeFemaleVoiceName(profile.voice || 'Kore'),
        speechRate: profile.speechRate || 1.0,
        voicePitch: profile.voicePitch || 1.05,
        wakeWordEnabled: false,
        wakeWordPhrase: 'Hey Urfi',
        handsFreeContinuous: profile.handsFreeContinuous ?? true,
        silenceTimeoutMs: 1500,
      },
      {
        onStateChange: (nextState) => {
          setVoiceState(nextState);
          if (nextState === 'LISTENING') setVoiceError(null);
        },
        onAudioLevel: (level) => setVoiceAudioLevel(level),
        onTranscript: (transcript, isFinal) => {
          setVoiceTranscript(transcript);
          if (isFinal && transcript.trim()) {
            const clean = transcript.trim();
            const sent = analyzeUrduSentiment(clean, {
              userInput: clean,
              currentMood: activeMoodRef.current,
            });
            setActiveMood(sent.mood);
            setLiveTurns((prev) => [
              ...prev.slice(-24),
              { id: `${Date.now()}-lu`, role: 'user', text: clean, timestamp: Date.now() },
            ]);
            appendMessagesRef.current([
              { id: `${Date.now()}-vu`, role: 'user', text: clean, timestamp: Date.now() },
            ]);
          }
        },
        onAssistantResponse: (response) => {
          const femReply = enforceFeminineSelfReferences(response);
          setVoiceReply(femReply);
          const sent = analyzeUrduSentiment(femReply, {
            assistantOutput: femReply,
            currentMood: activeMoodRef.current,
          });
          setActiveMood(sent.mood);
          setLiveTurns((prev) => [
            ...prev.slice(-24),
            { id: `${Date.now()}-la`, role: 'assistant', text: femReply, timestamp: Date.now() },
          ]);
          appendMessagesRef.current([
            { id: `${Date.now()}-va`, role: 'assistant', text: femReply, timestamp: Date.now() },
          ]);
        },
        onError: (errMsg) => setVoiceError(errMsg),
        onWakeWord: () => {},
        onEngineChange: (engine) => setVoiceCaptureEngine(engine),
      },
      () => systemInstructionRef.current,
      () => messagesRef.current
    );

    voiceSystemRef.current = voiceSystem;
    setVoiceCaptureEngine(voiceSystem.getCaptureEngine());
    return () => {
      voiceSystem.destroy();
      voiceSystemRef.current = null;
    };
  }, []);

  useEffect(() => {
    voiceSystemRef.current?.updateConfig({
      language: profile.language,
      voiceName: normalizeFemaleVoiceName(profile.voice || 'Kore'),
      speechRate: profile.speechRate || 1.0,
      voicePitch: profile.voicePitch || 1.05,
      handsFreeContinuous: profile.handsFreeContinuous ?? true,
    });
  }, [
    profile.language,
    profile.voice,
    profile.speechRate,
    profile.voicePitch,
    profile.handsFreeContinuous,
  ]);

  const navigateTo = useCallback((route: AppRoute) => {
    setActiveRoute(route);
    setMobileDrawerOpen(false);
    setNotifPopoverOpen(false);
  }, []);

  const handleOpenLiveListenPage = useCallback(() => {
    setVoiceError(null);
    navigateTo('live-listen');
  }, [navigateTo]);

  const handleStartLiveListen = useCallback(async () => {
    ttsEngine.unlockAudio();
    navigateTo('live-listen');
    setVoiceError(null);
    setVoiceTranscript('');
    setVoiceReply('');
    setMicMuted(false);
    voiceSystemRef.current?.setMicMuted(false);
    await voiceSystemRef.current?.startListeningSession();
  }, [navigateTo]);

  const handleStopLiveListen = useCallback(() => {
    voiceSystemRef.current?.stopListeningSession();
    voiceSystemRef.current?.setMicMuted(false);
    setMicMuted(false);
    setVoiceAudioLevel(0);
  }, []);

  const handleToggleMicMute = useCallback(() => {
    setMicMuted((prev) => {
      const next = !prev;
      voiceSystemRef.current?.setMicMuted(next);
      return next;
    });
  }, []);

  const handleToggleSpeakerMute = useCallback(() => {
    setSpeakerMuted((prev) => {
      const next = !prev;
      ttsEngine.setMuted(next);
      return next;
    });
  }, []);

  const handleToggleContinuousVoice = useCallback(() => {
    const next = !(profile.handsFreeContinuous ?? true);
    handleUpdateProfile({ ...profile, handsFreeContinuous: next });
    voiceSystemRef.current?.updateConfig({ handsFreeContinuous: next });
  }, [profile, handleUpdateProfile]);

  // Chat Operations
  const handleStartNewChat = useCallback(
    (initialPrompt = '', enableSearch = false) => {
      voiceSystemRef.current?.stopListeningSession();
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
      if (profile.temporaryChat) {
        setTempMessages([]);
      } else {
        const newId = `conv-${Date.now()}`;
        const fresh: Conversation = {
          id: newId,
          title: 'New Chat',
          createdAt: Date.now(),
          updatedAt: Date.now(),
          messages: [],
        };
        setConversations((prev) => [fresh, ...prev]);
        setActiveConvIdState(newId);
      }
      setDraftText(initialPrompt);
      setAttachment(null);
      setStreamingText('');
      setIsGenerating(false);
      setApiError(null);
      if (enableSearch) setUseSearch(true);
      navigateTo('chat');
    },
    [profile.temporaryChat, navigateTo]
  );

  const handleStopGenerating = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    const partial = streamingTextRef.current.trim();
    if (partial) {
      appendMessagesToConversation([
        {
          id: `${Date.now()}-a`,
          role: 'assistant',
          text: enforceFeminineSelfReferences(partial),
          timestamp: Date.now(),
        },
      ]);
    }
    setStreamingText('');
    setIsGenerating(false);
  }, [appendMessagesToConversation]);

  const runAssistantTurn = useCallback(
    async (
      promptText: string,
      historyBeforeTurn: Message[],
      activeAtt: SmartChatAttachment | null,
      signal: AbortSignal,
      turnMood?: UrfiMoodType
    ): Promise<{ text: string; sources?: any[] }> => {
      const wantsEnglish = /\b(speak in english|reply in english|answer in english|in english please)\b/i.test(
        promptText
      );
      const langHint = wantsEnglish
        ? ' Provide this response in clear English as explicitly requested.'
        : '';
      const turnSystemInstruction = turnMood
        ? withPermanentFemalePersona(buildSystemInstruction(profile, turnMood)) + langHint
        : fullSystemInstruction + langHint;

      if (activeAtt?.kind === 'document' && activeAtt.textContent) {
        const docAnswer = await analyzeDocument({
          content: activeAtt.textContent,
          filename: activeAtt.name,
          query: promptText || 'Summarize key points and takeaways.',
          profile,
        });
        return { text: enforceFeminineSelfReferences(docAnswer) };
      }

      if (activeAtt?.kind === 'image' && activeAtt.base64) {
        const res = await generateGeminiContent({
          contents: {
            parts: [
              { inlineData: { data: activeAtt.base64, mimeType: activeAtt.mimeType } },
              { text: promptText || 'Analyze this image carefully and describe what is visible.' },
            ],
          },
          systemInstruction: turnSystemInstruction,
          isThinkingMode,
          useSearch,
          abortSignal: signal,
        });
        return {
          text: enforceFeminineSelfReferences(res.text || 'Analysis complete.'),
          sources: res.sources,
        };
      }

      const contents: any[] = historyBeforeTurn.slice(-10).map((m) => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.text }],
      }));
      contents.push({
        role: 'user',
        parts: [{ text: promptText }],
      });

      try {
        const streamRes = await streamGeminiContent({
          contents,
          systemInstruction: turnSystemInstruction,
          isThinkingMode,
          useSearch,
          abortSignal: signal,
          onChunk: (accumulated) => {
            setStreamingText(accumulated);
          },
        });
        return {
          text: enforceFeminineSelfReferences(streamRes.text || 'Main aapki baat samajh gayi hoon.'),
          sources: streamRes.sources,
        };
      } catch (streamErr: any) {
        if (streamErr?.name === 'AbortError' || signal.aborted) {
          throw streamErr;
        }
        const msg = String(streamErr?.message || '');
        if (
          msg.includes('403') ||
          msg.includes('PERMISSION_DENIED') ||
          msg.includes('API_KEY_INVALID') ||
          msg.includes('429') ||
          msg.includes('RESOURCE_EXHAUSTED')
        ) {
          throw streamErr;
        }
        const fallbackRes = await generateGeminiContent({
          contents,
          systemInstruction: turnSystemInstruction,
          isThinkingMode,
          useSearch,
          abortSignal: signal,
        });
        return {
          text: enforceFeminineSelfReferences(fallbackRes.text || 'Main aapki baat samajh gayi hoon.'),
          sources: fallbackRes.sources,
        };
      }
    },
    [profile, fullSystemInstruction, isThinkingMode, useSearch]
  );

  const handleSendMessage = useCallback(
    async (overrideText?: string) => {
      const userMsgText = (typeof overrideText === 'string' ? overrideText : draftText).trim();
      const currentAtt = attachment;
      if ((!userMsgText && !currentAtt) || isGenerating) return;

      let targetConvId = activeConversationId;
      if (!profile.temporaryChat && !targetConvId) {
        targetConvId = `conv-${Date.now()}`;
        const fresh: Conversation = {
          id: targetConvId,
          title: userMsgText.slice(0, 46) || currentAtt?.name || 'New Chat',
          createdAt: Date.now(),
          updatedAt: Date.now(),
          messages: [],
        };
        setConversations((prev) => [fresh, ...prev]);
        setActiveConvIdState(targetConvId);
      }

      setDraftText('');
      setAttachment(null);
      setApiError(null);
      setStreamingText('');

      if (!currentAtt && userMsgText) {
        const parsedAlarm = parseAlarmCommand(userMsgText);
        if (parsedAlarm.isAlarmIntent) {
          if (parsedAlarm.alarm) {
            const newAlarm = createAlarmFromDate(
              new Date(parsedAlarm.alarm.triggerAt),
              parsedAlarm.alarm.label
            );
            scheduleNewAlarm(newAlarm);
            const reply = `Ji bilkul! Maine ${formatAlarmTime12h(newAlarm.time)} (${formatAlarmDateLabel(newAlarm.date)}) ke liye alarm set kar diya hai.`;
            appendMessagesToConversation(
              [
                { id: `${Date.now()}-u`, role: 'user', text: userMsgText, timestamp: Date.now() },
                { id: `${Date.now()}-a`, role: 'assistant', text: reply, timestamp: Date.now() },
              ],
              targetConvId
            );
            return;
          } else if (parsedAlarm.missingTime) {
            const askReply =
              'Zaroor! Barah-e-karam alarm ka time batayein, jaise "7:30 AM" ya "10 minutes".';
            appendMessagesToConversation(
              [
                { id: `${Date.now()}-u`, role: 'user', text: userMsgText, timestamp: Date.now() },
                { id: `${Date.now()}-a`, role: 'assistant', text: askReply, timestamp: Date.now() },
              ],
              targetConvId
            );
            return;
          }
        }

        const parsedTheme = parseThemeCommand(userMsgText);
        if (parsedTheme.isThemeIntent && parsedTheme.themeId) {
          handleThemeChange(parsedTheme.themeId, true);
          const reply = `Ji bilkul! Maine theme "${THEMES[parsedTheme.themeId].name}" par switch kar diya hai.`;
          appendMessagesToConversation(
            [
              { id: `${Date.now()}-u`, role: 'user', text: userMsgText, timestamp: Date.now() },
              { id: `${Date.now()}-a`, role: 'assistant', text: reply, timestamp: Date.now() },
            ],
            targetConvId
          );
          return;
        }

        if (/^(open|show|kholo|launch)?\s*(my\s+)?google\s+drive(\s+kholo|\s+files)?$/i.test(userMsgText)) {
          setIsDriveOpen(true);
          appendMessagesToConversation(
            [
              { id: `${Date.now()}-u`, role: 'user', text: userMsgText, timestamp: Date.now() },
              {
                id: `${Date.now()}-a`,
                role: 'assistant',
                text: 'Ji bilkul! Main aap ka Google Drive workspace khol rahi hoon.',
                timestamp: Date.now(),
              },
            ],
            targetConvId
          );
          return;
        }
      }

      const userMessage: Message = {
        id: `${Date.now()}-u`,
        role: 'user',
        text: userMsgText || (currentAtt ? `[Attached: ${currentAtt.name}]` : ''),
        timestamp: Date.now(),
        media: currentAtt
          ? {
              url: currentAtt.dataUrl || '',
              type: currentAtt.kind === 'image' ? 'image' : 'file',
              name: currentAtt.name,
              mimeType: currentAtt.mimeType,
            }
          : undefined,
      };

      const priorHistory = [...activeMessages];
      const detectedSentiment = analyzeUrduSentiment(userMsgText, {
        userInput: userMsgText,
        recentMessages: priorHistory.slice(-4),
        currentMood: activeMoodRef.current,
      });
      setActiveMood(detectedSentiment.mood);

      appendMessagesToConversation([userMessage], targetConvId);
      setIsGenerating(true);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const result = await runAssistantTurn(
          userMsgText,
          priorHistory,
          currentAtt,
          controller.signal,
          detectedSentiment.mood
        );
        if (!controller.signal.aborted) {
          const msgId = `${Date.now()}-a`;
          appendMessagesToConversation(
            [
              {
                id: msgId,
                role: 'assistant',
                text: result.text,
                timestamp: Date.now(),
                sources: result.sources,
              },
            ],
            targetConvId
          );
          if (profile.autoSpeak) {
            ttsEngine.unlockAudio();
            void ttsEngine.speak(result.text, {
              messageId: msgId,
              language: profile.language,
              voice: normalizeFemaleVoiceName(profile.voice || 'Kore'),
              rate: profile.speechRate || 1.0,
              pitch: profile.voicePitch || 1.05,
            });
          }
        }
      } catch (e: any) {
        if (e?.name !== 'AbortError' && !controller.signal.aborted) {
          setApiError(e?.message || 'URFI AI se rabte mein masla aya. Dobara koshish karein.');
        }
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        setStreamingText('');
        setIsGenerating(false);
      }
    },
    [
      draftText,
      attachment,
      isGenerating,
      activeConversationId,
      profile.temporaryChat,
      profile.autoSpeak,
      profile.language,
      profile.voice,
      profile.speechRate,
      profile.voicePitch,
      scheduleNewAlarm,
      appendMessagesToConversation,
      handleThemeChange,
      activeMessages,
      runAssistantTurn,
    ]
  );

  const handleEditMessage = useCallback(
    async (messageId: string, newText: string, rerunAi: boolean) => {
      const updateMsg = (list: Message[]) =>
        list.map((m) => (m.id === messageId ? { ...m, text: newText, editedAt: Date.now() } : m));

      if (!rerunAi) {
        if (profile.temporaryChat) {
          setTempMessages(updateMsg);
        } else {
          setConversations((prev) =>
            prev.map((c) =>
              c.id === activeConversationId ? { ...c, updatedAt: Date.now(), messages: updateMsg(c.messages) } : c
            )
          );
        }
        return;
      }

      const idx = activeMessages.findIndex((m) => m.id === messageId);
      if (idx < 0) return;

      const truncated = activeMessages
        .slice(0, idx + 1)
        .map((m) => (m.id === messageId ? { ...m, text: newText, editedAt: Date.now() } : m));

      if (profile.temporaryChat) {
        setTempMessages(truncated);
      } else {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === activeConversationId ? { ...c, updatedAt: Date.now(), messages: truncated } : c
          )
        );
      }

      setIsGenerating(true);
      setApiError(null);
      setStreamingText('');
      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const sent = analyzeUrduSentiment(newText, {
          userInput: newText,
          recentMessages: truncated.slice(-4, -1),
          currentMood: activeMoodRef.current,
        });
        setActiveMood(sent.mood);
        const res = await runAssistantTurn(
          newText,
          truncated.slice(0, -1),
          null,
          controller.signal,
          sent.mood
        );
        if (!controller.signal.aborted) {
          appendMessagesToConversation(
            [
              {
                id: `${Date.now()}-a`,
                role: 'assistant',
                text: res.text,
                timestamp: Date.now(),
                sources: res.sources,
              },
            ],
            activeConversationId
          );
        }
      } catch (e: any) {
        if (e?.name !== 'AbortError' && !controller.signal.aborted) {
          setApiError(e?.message || 'Edit karke regenerate karne mein masla aya.');
        }
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        setStreamingText('');
        setIsGenerating(false);
      }
    },
    [
      profile.temporaryChat,
      activeConversationId,
      activeMessages,
      runAssistantTurn,
      appendMessagesToConversation,
    ]
  );

  const handleRegenerateResponse = useCallback(
    async (assistantMessageId: string) => {
      if (isGenerating) return;
      const idx = activeMessages.findIndex((m) => m.id === assistantMessageId);
      if (idx < 0) return;

      let userIdx = idx - 1;
      while (userIdx >= 0 && activeMessages[userIdx].role !== 'user') {
        userIdx--;
      }
      if (userIdx < 0) return;

      const userPrompt = activeMessages[userIdx].text;
      const historyBefore = activeMessages.slice(0, userIdx);
      const keptMessages = activeMessages.slice(0, idx);

      if (profile.temporaryChat) {
        setTempMessages(keptMessages);
      } else {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === activeConversationId ? { ...c, updatedAt: Date.now(), messages: keptMessages } : c
          )
        );
      }

      setIsGenerating(true);
      setApiError(null);
      setStreamingText('');
      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const sent = analyzeUrduSentiment(userPrompt, {
          userInput: userPrompt,
          recentMessages: historyBefore.slice(-3),
          currentMood: activeMoodRef.current,
        });
        setActiveMood(sent.mood);
        const res = await runAssistantTurn(
          userPrompt,
          historyBefore,
          null,
          controller.signal,
          sent.mood
        );
        if (!controller.signal.aborted) {
          appendMessagesToConversation(
            [
              {
                id: `${Date.now()}-a`,
                role: 'assistant',
                text: res.text,
                timestamp: Date.now(),
                sources: res.sources,
              },
            ],
            activeConversationId
          );
        }
      } catch (e: any) {
        if (e?.name !== 'AbortError' && !controller.signal.aborted) {
          setApiError(e?.message || 'Jawab regenerate karne mein masla aya.');
        }
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        setStreamingText('');
        setIsGenerating(false);
      }
    },
    [
      isGenerating,
      activeMessages,
      profile.temporaryChat,
      activeConversationId,
      runAssistantTurn,
      appendMessagesToConversation,
    ]
  );

  const handleDeleteMessage = useCallback(
    (messageId: string) => {
      if (profile.temporaryChat) {
        setTempMessages((prev) => prev.filter((m) => m.id !== messageId));
      } else {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === activeConversationId
              ? { ...c, updatedAt: Date.now(), messages: c.messages.filter((m) => m.id !== messageId) }
              : c
          )
        );
      }
    },
    [profile.temporaryChat, activeConversationId]
  );

  const handleClearCurrentChat = useCallback(() => {
    if (profile.temporaryChat) {
      setTempMessages([]);
    } else if (activeConversationId) {
      setConversations((prev) =>
        prev.map((c) => (c.id === activeConversationId ? { ...c, messages: [], updatedAt: Date.now() } : c))
      );
    }
  }, [profile.temporaryChat, activeConversationId]);

  const handleToggleFavoriteAnswer = useCallback(
    (msg: Message) => {
      setFavorites((prev) => {
        const exists = prev.some((f) => f.messageId === msg.id);
        if (exists) {
          return prev.filter((f) => f.messageId !== msg.id);
        }
        return [
          {
            id: `fav-${Date.now()}`,
            messageId: msg.id,
            conversationId: activeConversationId || undefined,
            conversationTitle: activeConversation?.title || 'URFI Chat',
            text: msg.text,
            savedAt: Date.now(),
          },
          ...prev,
        ];
      });
    },
    [activeConversationId, activeConversation?.title]
  );

  const handleRemoveFavoriteAnswer = useCallback((id: string) => {
    setFavorites((prev) => prev.filter((f) => f.id !== id));
  }, []);

  // History actions
  const handleSelectConversation = useCallback(
    (id: string) => {
      setActiveConvIdState(id);
      navigateTo('chat');
    },
    [navigateTo]
  );

  const handleRenameConversation = useCallback((id: string, newTitle: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title: newTitle } : c))
    );
  }, []);

  const handleDeleteConversation = useCallback(
    (id: string) => {
      setConversations((prev) => {
        const next = prev.filter((c) => c.id !== id);
        if (activeConversationId === id) {
          setActiveConvIdState(next[0]?.id || null);
        }
        return next;
      });
    },
    [activeConversationId]
  );

  const handleTogglePinConversation = useCallback((id: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c))
    );
  }, []);

  const handleClearAllConversations = useCallback(() => {
    clearStoredConversations();
    setConversations([]);
    setTempMessages([]);
    setActiveConvIdState(null);
  }, []);

  const handleDeleteAllUserData = useCallback(() => {
    clearAllUserData();
    setProfile(DEFAULT_PROFILE);
    setConversations([]);
    setFavorites([]);
    setTempMessages([]);
    setActiveConvIdState(null);
    setNotes(getStoredNotes());
    setTasks(getStoredTasks());
    setAlarms([]);
    setIsLocked(false);
    setPortraitSelection('auto');
  }, []);

  // Home 6 Smart Suggestions
  const handleHomeSuggestion = useCallback(
    (kind: 'ask' | 'translate' | 'write' | 'explain' | 'help' | 'tech') => {
      const promptMap: Record<typeof kind, string> = {
        ask: '',
        translate: 'Is text ko natural Urdu aur English mein translate karein:\n',
        write: 'Mere liye ek clear aur polite text likh dein:\n',
        explain: 'Is cheez ko bilkul simple alfaz aur misalon se samjhayein:\n',
        help: 'Mujhe is kaam mein step-by-step madad chahiye:\n',
        tech: 'Technology aur mobile/coding ke is sawal mein madad karein:\n',
      };
      handleStartNewChat(promptMap[kind], kind === 'tech');
    },
    [handleStartNewChat]
  );

  const openHistorySection = useCallback(
    (tab: HistoryFilterTab) => {
      setHistoryInitialTab(tab);
      navigateTo('history');
    },
    [navigateTo]
  );

  const openSettingsSection = useCallback(
    (section: SettingsSectionTarget) => {
      setSettingsInitialSection(section);
      navigateTo('settings');
    },
    [navigateTo]
  );

  const homePortraitUrl = profile.avatarUrl || activePortraitPhoto.url;
  const recentChats = useMemo(
    () => [...conversations].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 6),
    [conversations]
  );
  const activeAlarmsCount = useMemo(() => alarms.filter((a) => a.enabled).length, [alarms]);
  const pendingTasksCount = useMemo(() => tasks.filter((t) => !t.completed).length, [tasks]);
  const totalNotifCount = activeAlarmsCount + pendingTasksCount;

  const isVoiceActive =
    voiceState === 'LISTENING' ||
    voiceState === 'PROCESSING' ||
    voiceState === 'THINKING' ||
    voiceState === 'SPEAKING';

  const mobileNavItems: Array<{
    id: AppRoute;
    label: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'chat', label: 'Chat', icon: MessageSquare },
    { id: 'live-listen', label: 'Listen', icon: AudioLines },
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'history', label: 'History', icon: History },
  ];

  const renderDrawerContent = (isDesktop: boolean) => (
    <div className="flex flex-col h-full bg-[var(--urfi-surface)] text-[var(--urfi-text)] select-none">
      {/* Drawer Header */}
      <div className="h-14 px-3.5 flex items-center justify-between border-b border-[var(--urfi-border-subtle)] shrink-0">
        <button
          type="button"
          onClick={() => navigateTo('home')}
          className="flex items-center gap-2.5 cursor-pointer"
        >
          <Logo size={28} theme={currentTheme} />
          <span className="text-sm font-semibold tracking-wide text-[var(--urfi-text)]">
            URFI <span className="text-[var(--urfi-accent)]">AI</span>
          </span>
        </button>

        {isDesktop ? (
          <button
            type="button"
            onClick={() => setDesktopSidebarOpen(false)}
            className="p-2 rounded-lg text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)] cursor-pointer"
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(false)}
            className="p-2 rounded-lg text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)] cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Scrollable Navigation Sections */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        {/* MAIN */}
        <div className="space-y-1">
          <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--urfi-text-muted)]">
            Main
          </p>
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className={`w-full min-h-[40px] px-3 rounded-xl text-xs sm:text-sm font-medium flex items-center gap-3 transition-colors cursor-pointer ${
              activeRoute === 'home'
                ? 'bg-[var(--urfi-card)] text-[var(--urfi-text)]'
                : 'text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)]/60'
            }`}
          >
            <Home className="w-4 h-4 shrink-0 text-[var(--urfi-accent)]" />
            <span>Home</span>
          </button>

          <button
            type="button"
            onClick={() => handleStartNewChat('')}
            className="w-full min-h-[40px] px-3 rounded-xl text-xs sm:text-sm font-medium flex items-center gap-3 text-[var(--urfi-text)] bg-[var(--urfi-card)]/70 hover:bg-[var(--urfi-card)] transition-colors cursor-pointer"
          >
            <MessageSquarePlus className="w-4 h-4 shrink-0 text-[var(--urfi-accent)]" />
            <span>New Chat</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTo('explore')}
            className={`w-full min-h-[40px] px-3 rounded-xl text-xs sm:text-sm font-medium flex items-center gap-3 transition-colors cursor-pointer ${
              activeRoute === 'explore'
                ? 'bg-[var(--urfi-card)] text-[var(--urfi-text)]'
                : 'text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)]/60'
            }`}
          >
            <Compass className="w-4 h-4 shrink-0 text-[var(--urfi-accent)]" />
            <span>Explore AI</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTo('live-listen')}
            className={`w-full min-h-[40px] px-3 rounded-xl text-xs sm:text-sm font-medium flex items-center gap-3 transition-colors cursor-pointer ${
              activeRoute === 'live-listen'
                ? 'bg-[var(--urfi-card)] text-[var(--urfi-text)]'
                : 'text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)]/60'
            }`}
          >
            <AudioLines className="w-4 h-4 shrink-0 text-[var(--urfi-accent)]" />
            <span>Live Listen</span>
          </button>
        </div>

        {/* LIBRARY */}
        <div className="space-y-1">
          <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--urfi-text-muted)]">
            Library
          </p>
          <button
            type="button"
            onClick={() => openHistorySection('all')}
            className={`w-full min-h-[40px] px-3 rounded-xl text-xs sm:text-sm font-medium flex items-center gap-3 transition-colors cursor-pointer ${
              activeRoute === 'history' && historyInitialTab === 'all'
                ? 'bg-[var(--urfi-card)] text-[var(--urfi-text)]'
                : 'text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)]/60'
            }`}
          >
            <History className="w-4 h-4 shrink-0 text-[var(--urfi-accent)]" />
            <span>Chat History</span>
          </button>

          <button
            type="button"
            onClick={() => openHistorySection('saved')}
            className={`w-full min-h-[40px] px-3 rounded-xl text-xs sm:text-sm font-medium flex items-center gap-3 transition-colors cursor-pointer ${
              activeRoute === 'history' && historyInitialTab === 'saved'
                ? 'bg-[var(--urfi-card)] text-[var(--urfi-text)]'
                : 'text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)]/60'
            }`}
          >
            <Bookmark className="w-4 h-4 shrink-0 text-[var(--urfi-accent)]" />
            <span>Saved Conversations</span>
          </button>

          <button
            type="button"
            onClick={() => openHistorySection('favorites')}
            className={`w-full min-h-[40px] px-3 rounded-xl text-xs sm:text-sm font-medium flex items-center justify-between transition-colors cursor-pointer ${
              activeRoute === 'history' && historyInitialTab === 'favorites'
                ? 'bg-[var(--urfi-card)] text-[var(--urfi-text)]'
                : 'text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)]/60'
            }`}
          >
            <span className="flex items-center gap-3">
              <Star className="w-4 h-4 shrink-0 text-[var(--urfi-accent)]" />
              <span>Favorites</span>
            </span>
            {favorites.length > 0 && (
              <span className="text-[11px] font-mono text-[var(--urfi-text-muted)]">
                {favorites.length}
              </span>
            )}
          </button>

          {recentChats.length > 0 && (
            <div className="pt-2 space-y-0.5">
              <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--urfi-text-muted)]">
                Recent Chats
              </p>
              {recentChats.map((conv) => {
                const isSelected = activeRoute === 'chat' && conv.id === activeConversationId;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => handleSelectConversation(conv.id)}
                    className={`w-full min-h-[36px] px-3 rounded-xl text-xs text-left truncate transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--urfi-card)] text-[var(--urfi-text)] font-medium'
                        : 'text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)]/50'
                    }`}
                    title={conv.title || 'Untitled Chat'}
                  >
                    {conv.title || 'Untitled Chat'}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* PERSONAL */}
        <div className="space-y-1">
          <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--urfi-text-muted)]">
            Personal
          </p>
          <button
            type="button"
            onClick={() => openSettingsSection('profile')}
            className="w-full min-h-[40px] px-3 rounded-xl text-xs sm:text-sm font-medium flex items-center gap-3 text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)]/60 transition-colors cursor-pointer"
          >
            <User className="w-4 h-4 shrink-0 text-[var(--urfi-accent)]" />
            <span>My Profile</span>
          </button>

          <button
            type="button"
            onClick={() => openSettingsSection('appearance')}
            className={`w-full min-h-[40px] px-3 rounded-xl text-xs sm:text-sm font-medium flex items-center gap-3 transition-colors cursor-pointer ${
              activeRoute === 'settings'
                ? 'bg-[var(--urfi-card)] text-[var(--urfi-text)]'
                : 'text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)]/60'
            }`}
          >
            <Settings className="w-4 h-4 shrink-0 text-[var(--urfi-accent)]" />
            <span>Settings</span>
          </button>

          <button
            type="button"
            onClick={() => openSettingsSection('help')}
            className="w-full min-h-[40px] px-3 rounded-xl text-xs sm:text-sm font-medium flex items-center gap-3 text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)]/60 transition-colors cursor-pointer"
          >
            <HelpCircle className="w-4 h-4 shrink-0 text-[var(--urfi-accent)]" />
            <span>Help &amp; Support</span>
          </button>

          <button
            type="button"
            onClick={() => openSettingsSection('about')}
            className="w-full min-h-[40px] px-3 rounded-xl text-xs sm:text-sm font-medium flex items-center gap-3 text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)]/60 transition-colors cursor-pointer"
          >
            <Info className="w-4 h-4 shrink-0 text-[var(--urfi-accent)]" />
            <span>About URFI</span>
          </button>
        </div>
      </div>

      {/* Drawer Footer Profile Card */}
      <div className="p-2.5 border-t border-[var(--urfi-border-subtle)] shrink-0">
        <button
          type="button"
          onClick={() => openSettingsSection('profile')}
          className="w-full p-2 rounded-xl hover:bg-[var(--urfi-card)] flex items-center gap-2.5 text-left transition-colors cursor-pointer"
        >
          <img
            src={homePortraitUrl}
            alt={profile.name || 'Ilyas'}
            className="w-8 h-8 rounded-full object-cover object-[50%_18%] border border-[var(--urfi-border)] shrink-0"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[var(--urfi-text)] truncate">
              {profile.name || 'Ilyas'}
            </p>
            <p className="text-[11px] text-[var(--urfi-text-muted)] truncate">
              {profile.nickname || 'Khan'} · Personal Assistant
            </p>
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 h-[100dvh] flex overflow-hidden transition-colors duration-200"
      style={{
        backgroundColor: 'var(--urfi-bg, #0B132B)',
        color: 'var(--urfi-text, #FFFFFF)',
      }}
    >
      {/* App Lock Security Overlay */}
      {isLocked && (
        <AppLockScreen
          portraitUrl={homePortraitUrl}
          ownerName={profile.name || 'Ilyas'}
          onUnlock={() => setIsLocked(false)}
        />
      )}

      {/* Desktop Persistent Collapsible Sidebar (#171717) */}
      {desktopSidebarOpen && (
        <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-[var(--urfi-border-subtle)] bg-[var(--urfi-surface)]">
          {renderDrawerContent(true)}
        </aside>
      )}

      {/* Mobile / Tablet Slide-Over Navigation Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/65"
            onClick={() => setMobileDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[82vw] h-full border-r border-[var(--urfi-border)] bg-[var(--urfi-surface)] shadow-2xl pt-safe pb-safe">
            {renderDrawerContent(false)}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* Clean Top Header */}
        <header className="h-14 shrink-0 px-3 sm:px-5 flex items-center justify-between gap-3 border-b border-[var(--urfi-border-subtle)] bg-[var(--urfi-header-bg)] pt-safe z-30">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)] cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            {!desktopSidebarOpen && (
              <button
                type="button"
                onClick={() => setDesktopSidebarOpen(true)}
                className="hidden lg:flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)] cursor-pointer"
                title="Open sidebar"
                aria-label="Open sidebar"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => navigateTo('home')}
              className="flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Logo size={30} theme={currentTheme} className="shrink-0" />
              <span className="text-sm sm:text-base font-semibold tracking-wide text-[var(--urfi-text)]">
                URFI <span className="text-[var(--urfi-accent)]">AI</span>
              </span>
            </button>
          </div>

          {/* Right Header Controls: Notification Bell, Settings Shortcut, User Avatar */}
          <div className="flex items-center gap-1.5 shrink-0 relative">
            <button
              type="button"
              onClick={() => setNotifPopoverOpen((v) => !v)}
              className="relative min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)] transition-colors cursor-pointer"
              title="Notifications"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {totalNotifCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[var(--urfi-accent)]" />
              )}
            </button>

            {notifPopoverOpen && (
              <div className="absolute right-0 top-12 w-72 rounded-2xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] shadow-2xl p-3.5 space-y-3 z-50">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--urfi-text)]">
                    Notifications &amp; Alerts
                  </span>
                  <button
                    type="button"
                    onClick={() => setNotifPopoverOpen(false)}
                    className="p-1 text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="space-y-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setNotifPopoverOpen(false);
                      setTasksInitialTab('alarms');
                      setIsTasksOpen(true);
                    }}
                    className="w-full p-2.5 rounded-xl bg-[var(--urfi-surface)] hover:bg-[var(--urfi-card-hover)] flex items-center justify-between text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2 text-[var(--urfi-text)]">
                      <AlarmClock className="w-4 h-4 text-[var(--urfi-accent)]" />
                      <span>Active Alarms</span>
                    </span>
                    <span className="font-mono text-[var(--urfi-text-muted)]">{activeAlarmsCount}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNotifPopoverOpen(false);
                      setTasksInitialTab('tasks');
                      setIsTasksOpen(true);
                    }}
                    className="w-full p-2.5 rounded-xl bg-[var(--urfi-surface)] hover:bg-[var(--urfi-card-hover)] flex items-center justify-between text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2 text-[var(--urfi-text)]">
                      <CheckSquare className="w-4 h-4 text-[var(--urfi-accent)]" />
                      <span>Pending Tasks</span>
                    </span>
                    <span className="font-mono text-[var(--urfi-text-muted)]">{pendingTasksCount}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNotifPopoverOpen(false);
                      setIsNotesOpen(true);
                    }}
                    className="w-full p-2.5 rounded-xl bg-[var(--urfi-surface)] hover:bg-[var(--urfi-card-hover)] flex items-center justify-between text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2 text-[var(--urfi-text)]">
                      <FileText className="w-4 h-4 text-[var(--urfi-accent)]" />
                      <span>Saved Notes</span>
                    </span>
                    <span className="font-mono text-[var(--urfi-text-muted)]">{notes.length}</span>
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => openSettingsSection('appearance')}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)] transition-colors cursor-pointer"
              title="Settings"
              aria-label="Settings"
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => openSettingsSection('profile')}
              className="p-0.5 rounded-full border border-[var(--urfi-border)] hover:border-[var(--urfi-accent)] transition-colors cursor-pointer shrink-0"
              title={`${profile.name || 'Ilyas'} — My Profile`}
              aria-label="My Profile"
            >
              <img
                src={homePortraitUrl}
                alt={profile.name || 'Ilyas'}
                className="w-8 h-8 rounded-full object-cover object-[50%_18%]"
              />
            </button>
          </div>
        </header>

        {/* Offline Status Banner */}
        <OfflineStatusBanner
          isOnline={isOnline}
          cachedCount={activeMessages.length}
          onRetry={() => setIsOnline(navigator.onLine)}
        />

        {/* Alarm Scheduled Toast */}
        {alarmToast && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[var(--urfi-card)] border border-[var(--urfi-accent)]/50 text-[var(--urfi-text)] text-xs shadow-xl">
            <AlarmClock className="w-4 h-4 shrink-0 text-[var(--urfi-accent)]" />
            <span className="font-medium">{alarmToast.message}</span>
            <button
              type="button"
              onClick={() => {
                setTasksInitialTab('alarms');
                setIsTasksOpen(true);
                setAlarmToast(null);
              }}
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] cursor-pointer whitespace-nowrap"
            >
              View
            </button>
            <button
              type="button"
              onClick={() => setAlarmToast(null)}
              className="p-0.5 text-[var(--urfi-text-muted)] cursor-pointer"
              aria-label="Dismiss toast"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Theme Toast */}
        {themeToast && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] text-[var(--urfi-text)] text-xs shadow-xl">
            <Palette className="w-4 h-4 shrink-0" style={{ color: themeToast.color }} />
            <span className="font-medium">Theme switched to {themeToast.themeName}</span>
            <button
              type="button"
              onClick={() => setThemeToast(null)}
              className="p-0.5 text-[var(--urfi-text-muted)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Active View Area */}
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {activeRoute === 'home' && (
            <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 sm:py-10">
              <div className="max-w-3xl mx-auto flex flex-col items-center space-y-7">
                {/* Compact Female AI Portrait + Welcome */}
                <div className="flex flex-col items-center text-center space-y-4">
                  <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden border-2 border-[var(--urfi-accent)]/50 bg-[var(--urfi-card)] shadow-lg">
                    <img
                      src={activePortraitPhoto.url}
                      alt="URFI Personal AI Companion"
                      loading="eager"
                      decoding="async"
                      className="w-full h-full object-cover object-[50%_18%]"
                    />
                  </div>
                  <div className="space-y-1">
                    <h1 className="text-2xl sm:text-4xl font-semibold tracking-tight text-[var(--urfi-text)]">
                      Hello {profile.name || 'Ilyas'}!
                    </h1>
                    <p className="text-sm sm:text-base text-[var(--urfi-text-muted)]">
                      Your intelligent Pakistani female AI companion.
                    </p>
                  </div>
                </div>

                {/* Four Main Actions */}
                <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                  <button
                    id="new-chat-button"
                    type="button"
                    onClick={() => handleStartNewChat('')}
                    className="min-h-[52px] px-4 py-3 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 bg-[var(--urfi-accent)] hover:bg-[var(--urfi-accent-hover)] text-[var(--urfi-accent-contrast)] transition-colors active:scale-[0.98] cursor-pointer shadow-sm"
                  >
                    <MessageSquarePlus className="w-4 h-4 shrink-0" />
                    <span>New Chat</span>
                  </button>

                  <button
                    id="live-listen-button"
                    type="button"
                    onClick={handleOpenLiveListenPage}
                    className={`min-h-[52px] px-4 py-3 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 border transition-colors active:scale-[0.98] cursor-pointer ${
                      isVoiceActive
                        ? 'bg-[var(--urfi-accent-soft)] text-[var(--urfi-accent)] border-[var(--urfi-accent)]'
                        : 'bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] text-[var(--urfi-text)] border-[var(--urfi-border)]'
                    }`}
                  >
                    <AudioLines className="w-4 h-4 shrink-0 text-[var(--urfi-accent)]" />
                    <span>{isVoiceActive ? 'Voice Call Live' : 'Live Listen'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateTo('explore')}
                    className="min-h-[52px] px-4 py-3 rounded-2xl font-medium text-sm flex items-center justify-center gap-2 bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] text-[var(--urfi-text)] border border-[var(--urfi-border)] transition-colors cursor-pointer"
                  >
                    <Compass className="w-4 h-4 shrink-0 text-[var(--urfi-accent)]" />
                    <span>Explore AI</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openHistorySection('all')}
                    className="min-h-[52px] px-4 py-3 rounded-2xl font-medium text-sm flex items-center justify-center gap-2 bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] text-[var(--urfi-text)] border border-[var(--urfi-border)] transition-colors cursor-pointer"
                  >
                    <History className="w-4 h-4 shrink-0 text-[var(--urfi-accent)]" />
                    <span>Chat History</span>
                  </button>
                </div>

                {/* Six Smart Suggestions */}
                <div className="w-full space-y-2.5">
                  <p className="text-xs font-medium text-[var(--urfi-text-muted)]">
                    Smart Suggestions
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {(
                      [
                        { id: 'ask', title: 'Ask Anything', icon: Compass },
                        { id: 'translate', title: 'Translate Text', icon: Languages },
                        { id: 'write', title: 'Write Something', icon: PenLine },
                        { id: 'explain', title: 'Explain Anything', icon: BookOpen },
                        { id: 'help', title: 'Help Me', icon: Sparkles },
                        { id: 'tech', title: 'Technology', icon: Cpu },
                      ] as const
                    ).map((card) => {
                      const Icon = card.icon;
                      return (
                        <button
                          key={card.id}
                          type="button"
                          onClick={() => handleHomeSuggestion(card.id)}
                          className="min-h-[72px] p-3.5 rounded-2xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)] text-left flex flex-col justify-between gap-2 transition-colors active:scale-[0.98] cursor-pointer"
                        >
                          <Icon className="w-4 h-4 text-[var(--urfi-accent)] shrink-0" />
                          <span className="text-xs sm:text-sm font-medium text-[var(--urfi-text)] leading-snug">
                            {card.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </main>
          )}

          {activeRoute === 'chat' && (
            <SmartChatView
              profile={profile}
              portraitUrl={activePortraitPhoto.url}
              conversationTitle={activeConversation?.title || 'New Chat'}
              messages={activeMessages}
              streamingText={streamingText}
              isGenerating={isGenerating}
              apiError={apiError}
              onDismissError={() => setApiError(null)}
              draftText={draftText}
              onDraftTextChange={setDraftText}
              attachment={attachment}
              onAttachmentChange={setAttachment}
              useSearch={useSearch}
              onToggleSearch={() => setUseSearch((v) => !v)}
              isThinkingMode={isThinkingMode}
              onToggleThinking={() => setIsThinkingMode((v) => !v)}
              voiceState={voiceState}
              onOpenLiveListen={handleOpenLiveListenPage}
              onSendMessage={handleSendMessage}
              onStopGenerating={handleStopGenerating}
              onNewChat={() => handleStartNewChat('')}
              onClearChat={handleClearCurrentChat}
              onCopyMessage={() => {}}
              onEditMessage={handleEditMessage}
              onDeleteMessage={handleDeleteMessage}
              onRegenerateResponse={handleRegenerateResponse}
              favorites={favorites}
              onToggleFavorite={handleToggleFavoriteAnswer}
              onQuickPrompt={(prompt) => handleSendMessage(prompt)}
              activeMood={activeMood}
            />
          )}

          {activeRoute === 'history' && (
            <HistoryView
              conversations={conversations}
              activeConversationId={activeConversationId}
              favorites={favorites}
              initialTab={historyInitialTab}
              onSelectConversation={handleSelectConversation}
              onNewChat={() => handleStartNewChat('')}
              onRenameConversation={handleRenameConversation}
              onDeleteConversation={handleDeleteConversation}
              onTogglePinConversation={handleTogglePinConversation}
              onClearAllHistory={handleClearAllConversations}
              onRemoveFavorite={handleRemoveFavoriteAnswer}
            />
          )}

          {activeRoute === 'explore' && (
            <ExploreView
              profile={profile}
              onStartPromptInChat={(prompt, enableSearch) => handleStartNewChat(prompt, enableSearch)}
              onOpenTasks={(tab) => {
                setTasksInitialTab(tab);
                setIsTasksOpen(true);
              }}
              onOpenNotes={() => setIsNotesOpen(true)}
              onOpenDrive={() => setIsDriveOpen(true)}
            />
          )}

          {activeRoute === 'settings' && (
            <SettingsPage
              profile={profile}
              portraitSelection={portraitSelection}
              conversationsCount={conversations.length}
              initialSection={settingsInitialSection}
              onClearInitialSection={() => setSettingsInitialSection(null)}
              onPortraitSelectionChange={handlePortraitSelectionChange}
              onUpdateProfile={handleUpdateProfile}
              onClearAllConversations={handleClearAllConversations}
              onDeleteAllUserData={handleDeleteAllUserData}
              onLockAppNow={() => setIsLocked(true)}
              notes={notes}
              tasks={tasks}
              onRestoreData={handleRestoreData}
              onOpenDriveModal={() => setIsDriveOpen(true)}
            />
          )}

          {activeRoute === 'live-listen' && (
            <LiveListenView
              portraitUrl={activePortraitPhoto.url}
              userName={profile.name || 'Ilyas'}
              voiceState={voiceState}
              captureEngine={voiceCaptureEngine}
              audioLevel={voiceAudioLevel}
              transcript={voiceTranscript}
              reply={voiceReply}
              liveTurns={liveTurns}
              error={voiceError}
              micMuted={micMuted}
              speakerMuted={speakerMuted}
              continuousVoice={profile.handsFreeContinuous ?? true}
              activeMood={activeMood}
              selectedVoice={normalizeFemaleVoiceName(profile.voice || 'Kore')}
              onStart={handleStartLiveListen}
              onStop={handleStopLiveListen}
              onToggleMicMute={handleToggleMicMute}
              onToggleSpeakerMute={handleToggleSpeakerMute}
              onToggleContinuous={handleToggleContinuousVoice}
              onSubmitNow={() => {
                ttsEngine.unlockAudio();
                void voiceSystemRef.current?.submitCurrentTurn(true);
              }}
              onInterrupt={() => {
                voiceSystemRef.current?.interruptAssistant();
              }}
              onSwitchEngine={(engine) => {
                ttsEngine.unlockAudio();
                setVoiceError(null);
                void voiceSystemRef.current?.setCaptureEngine(engine);
              }}
              onSendVoiceText={(text) => {
                ttsEngine.unlockAudio();
                setVoiceError(null);
                void voiceSystemRef.current?.processDirectCommand(text);
              }}
              onOpenChat={() => {
                handleStopLiveListen();
                navigateTo('chat');
              }}
              onBackHome={() => {
                handleStopLiveListen();
                navigateTo('home');
              }}
            />
          )}
        </div>

        {/* Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Primary Navigation"
          className="md:hidden shrink-0 border-t border-[var(--urfi-border-subtle)] bg-[var(--urfi-header-bg)] grid grid-cols-5 pb-safe z-30"
        >
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`min-h-[52px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  active ? 'text-[var(--urfi-accent)]' : 'text-[var(--urfi-text-muted)]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-medium leading-none">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Preserved Workspace Modals */}
      {isTasksOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-3xl max-h-[85vh] rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] shadow-2xl flex flex-col overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[var(--urfi-border-subtle)] flex justify-between items-center bg-[var(--urfi-surface)]">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)]">
                  {tasksInitialTab === 'alarms' ? (
                    <AlarmClock className="w-5 h-5" />
                  ) : (
                    <CheckSquare className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-[var(--urfi-text)]">
                    Tasks &amp; Alarms
                  </h2>
                  <p className="text-xs text-[var(--urfi-text-muted)]">
                    Daily tasks aur local alarms manage karein
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsTasksOpen(false)}
                className="p-2 hover:bg-white/10 rounded-full text-[var(--urfi-text-muted)] cursor-pointer"
                aria-label="Close Tasks"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 no-scrollbar">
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

      {isNotesOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-3xl max-h-[85vh] rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] shadow-2xl flex flex-col overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[var(--urfi-border-subtle)] flex justify-between items-center bg-[var(--urfi-surface)]">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)]">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-[var(--urfi-text)]">
                    Saved Notes &amp; Ideas
                  </h2>
                  <p className="text-xs text-[var(--urfi-text-muted)]">
                    URFI Personal Notebook
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsNotesOpen(false)}
                className="p-2 hover:bg-white/10 rounded-full text-[var(--urfi-text-muted)] cursor-pointer"
                aria-label="Close Notes"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 no-scrollbar">
              <NotesView
                notes={notes}
                onNotesChange={handleNotesChange}
                onClose={() => setIsNotesOpen(false)}
                profile={profile}
              />
            </div>
          </div>
        </div>
      )}

      {ringingAlarm && (
        <div className="fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-[var(--urfi-card)] border-2 border-[var(--urfi-accent)] shadow-2xl p-6 text-center space-y-5">
            <div className="w-16 h-16 mx-auto rounded-2xl flex items-center justify-center bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] shadow-lg">
              <Bell className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <p className="text-xs uppercase tracking-widest text-[var(--urfi-accent)] font-semibold">
                URFI Alarm Alert
              </p>
              <div className="text-4xl font-bold font-mono tabular-nums text-[var(--urfi-text)]">
                {formatAlarmTime12h(ringingAlarm.time)}
              </div>
              <p className="text-sm text-[var(--urfi-text-muted)]">
                {ringingAlarm.label || 'Alarm'}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => snoozeRingingAlarm(5)}
                className="flex-1 py-3 px-4 rounded-xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] text-xs font-semibold text-[var(--urfi-text)] cursor-pointer"
              >
                Snooze 5 min
              </button>
              <button
                type="button"
                onClick={dismissRingingAlarm}
                className="flex-1 py-3 px-4 rounded-xl bg-[var(--urfi-accent)] text-xs font-semibold text-[var(--urfi-accent-contrast)] cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      <GoogleDriveModal
        isOpen={isDriveOpen}
        onClose={() => setIsDriveOpen(false)}
        currentTheme={currentTheme}
        notes={notes}
        tasks={tasks}
        alarms={alarms}
        onRestoreBackup={handleRestoreData}
        profile={profile}
        onUrfiMessage={(userText, assistantText) =>
          appendMessagesToConversation([
            { id: `${Date.now()}-du`, role: 'user', text: userText, timestamp: Date.now() },
            { id: `${Date.now()}-da`, role: 'assistant', text: assistantText, timestamp: Date.now() },
          ])
        }
      />
    </div>
  );
};

export default App;
