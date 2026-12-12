import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Alarm,
  Conversation,
  Message,
  Note,
  PrimaryTab,
  SmartVoiceState,
  Task,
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
import { HistoryView } from './components/HistoryView';
import { LiveListenView } from './components/LiveListenView';
import { ExploreView } from './components/ExploreView';
import { SettingsPage } from './components/SettingsPage';
import { AppLockScreen } from './components/AppLockScreen';
import {
  clearAllUserData,
  clearStoredConversations,
  DEFAULT_PROFILE,
  getActiveConversationId,
  getStoredAlarms,
  getStoredConversations,
  getStoredNotes,
  getStoredProfile,
  getStoredTasks,
  saveStoredAlarms,
  saveStoredConversations,
  saveStoredNotes,
  saveStoredProfile,
  saveStoredTasks,
  setActiveConversationId,
} from './services/storage';
import { mergeNotes, mergeTasks } from './services/backupService';
import {
  enforceFeminineSelfReferences,
  withPermanentFemalePersona,
} from './services/femalePersona';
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
  BookOpen,
  CheckSquare,
  Compass,
  Cpu,
  FileText,
  HardDrive,
  History,
  Home,
  Languages,
  MessageSquare,
  MessageSquarePlus,
  Palette,
  PenLine,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';

type AppRoute = PrimaryTab | 'live-listen';

const App: React.FC = () => {
  const [profile, setProfile] = useState<UserProfile>(() => getStoredProfile());
  const [activeRoute, setActiveRoute] = useState<AppRoute>('home');
  const [isLocked, setIsLocked] = useState<boolean>(() => isAppLockEnabled());

  const [currentTheme, setCurrentTheme] = useState<ThemeId>(() => {
    try {
      const stored = localStorage.getItem('urfi_theme');
      if (stored === 'quantum-gold' || !stored) {
        localStorage.setItem('urfi_theme', 'quantum-gold');
        return 'quantum-gold';
      }
      return getStoredTheme();
    } catch {
      return 'quantum-gold';
    }
  });
  const [portraitSelection, setPortraitSelection] = useState<string>(getStoredPortraitSelection);
  const [activePortraitIdx, setActivePortraitIdx] = useState<number>(0);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Conversations & Active Chat
  const [conversations, setConversations] = useState<Conversation[]>(() => getStoredConversations());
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

  // Live Listen State
  const [voiceState, setVoiceState] = useState<SmartVoiceState>('IDLE');
  const [voiceCaptureEngine, setVoiceCaptureEngine] = useState<VoiceCaptureEngine>('speech-recognition');
  const [voiceAudioLevel, setVoiceAudioLevel] = useState<number>(0);
  const [voiceTranscript, setVoiceTranscript] = useState<string>('');
  const [voiceReply, setVoiceReply] = useState<string>('');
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

  // Sync theme & appearance live
  useEffect(() => {
    applyThemeToDocument(currentTheme);
    applyAppearancePreferences({
      appearanceMode: profile.appearanceMode || 'dark',
      accentColor: profile.accentColor,
      fontSize: profile.fontSize || 'medium',
    });
  }, [currentTheme, profile.appearanceMode, profile.accentColor, profile.fontSize]);

  // Auto-save conversations
  useEffect(() => {
    if (!profile.temporaryChat) {
      saveStoredConversations(conversations);
    }
  }, [conversations, profile.temporaryChat]);

  useEffect(() => {
    setActiveConversationId(activeConversationId);
  }, [activeConversationId]);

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

  const scheduleNewAlarm = useCallback((newAlarm: Alarm) => {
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
  }, [profile.notificationsEnabled, profile.notificationPrefs]);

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

  // Full system instruction synced to profile
  const fullSystemInstruction = useMemo(
    () => withPermanentFemalePersona(buildSystemInstruction(profile)),
    [profile]
  );

  const systemInstructionRef = useRef<string>(fullSystemInstruction);
  const messagesRef = useRef<Message[]>(activeMessages);
  const appendMessagesRef = useRef(appendMessagesToConversation);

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
        voiceName: profile.voice || 'Kore',
        speechRate: profile.speechRate || 1.0,
        voicePitch: profile.voicePitch || 1.05,
        wakeWordEnabled: false,
        wakeWordPhrase: 'Hey Urfi',
        handsFreeContinuous: true,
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
            appendMessagesRef.current([
              { id: `${Date.now()}-vu`, role: 'user', text: transcript.trim(), timestamp: Date.now() },
            ]);
          }
        },
        onAssistantResponse: (response) => {
          const femReply = enforceFeminineSelfReferences(response);
          setVoiceReply(femReply);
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
      voiceName: profile.voice || 'Kore',
      speechRate: profile.speechRate || 1.0,
      voicePitch: profile.voicePitch || 1.05,
    });
  }, [profile.language, profile.voice, profile.speechRate, profile.voicePitch]);

  const handleStartLiveListen = useCallback(async () => {
    ttsEngine.unlockAudio();
    setActiveRoute('live-listen');
    setVoiceError(null);
    setVoiceTranscript('');
    setVoiceReply('');
    await voiceSystemRef.current?.startListeningSession();
  }, []);

  const handleStopLiveListen = useCallback(() => {
    voiceSystemRef.current?.stopListeningSession();
    setVoiceAudioLevel(0);
  }, []);

  // Chat Operations
  const handleStartNewChat = useCallback(
    (initialPrompt = '', enableSearch = false) => {
      voiceSystemRef.current?.stopListeningSession();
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
      setApiError(null);
      if (enableSearch) setUseSearch(true);
      setActiveRoute('chat');
    },
    [profile.temporaryChat]
  );

  const runAssistantTurn = useCallback(
    async (
      promptText: string,
      historyBeforeTurn: Message[],
      activeAtt: SmartChatAttachment | null,
      convIdForAppend?: string | null
    ): Promise<{ text: string; sources?: any[] }> => {
      const wantsEnglish = /\b(speak in english|reply in english|answer in english|in english please)\b/i.test(
        promptText
      );
      const langHint = wantsEnglish
        ? ' Provide this response in clear English as explicitly requested.'
        : '';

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
          systemInstruction: fullSystemInstruction + langHint,
          isThinkingMode,
          useSearch,
        });
        return { text: enforceFeminineSelfReferences(res.text || 'Analysis complete.'), sources: res.sources };
      }

      // Build multi-turn context contents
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
          systemInstruction: fullSystemInstruction + langHint,
          isThinkingMode,
          useSearch,
          onChunk: (accumulated) => {
            setStreamingText(accumulated);
          },
        });
        return {
          text: enforceFeminineSelfReferences(streamRes.text || 'Main aapki baat samajh gayi hoon.'),
          sources: streamRes.sources,
        };
      } catch (streamErr: any) {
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
          systemInstruction: fullSystemInstruction + langHint,
          isThinkingMode,
          useSearch,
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

      // Ensure an active conversation exists if persistent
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

      // Check local alarm command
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

        // Check theme switching command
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

        // Check Google Drive intent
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
      appendMessagesToConversation([userMessage], targetConvId);
      setIsGenerating(true);

      try {
        const result = await runAssistantTurn(userMsgText, priorHistory, currentAtt, targetConvId);
        appendMessagesToConversation(
          [
            {
              id: `${Date.now()}-a`,
              role: 'assistant',
              text: result.text,
              timestamp: Date.now(),
              sources: result.sources,
            },
          ],
          targetConvId
        );
      } catch (e: any) {
        setApiError(e?.message || 'URFI AI se rabte mein masla aya. Dobara koshish karein.');
      } finally {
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

      // Edit and re-run from that user prompt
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
      try {
        const res = await runAssistantTurn(newText, truncated.slice(0, -1), null, activeConversationId);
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
      } catch (e: any) {
        setApiError(e?.message || 'Edit karke regenerate karne mein masla aya.');
      } finally {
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

      // Find preceding user message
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
      try {
        const res = await runAssistantTurn(userPrompt, historyBefore, null, activeConversationId);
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
      } catch (e: any) {
        setApiError(e?.message || 'Jawab regenerate karne mein masla aya.');
      } finally {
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

  // History actions
  const handleSelectConversation = useCallback((id: string) => {
    setActiveConvIdState(id);
    setActiveRoute('chat');
  }, []);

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
    (
      kind: 'ask' | 'translate' | 'write' | 'explain' | 'help' | 'tech'
    ) => {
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

  const homePortraitUrl = profile.avatarUrl || activePortraitPhoto.url;

  const navItems: Array<{ id: PrimaryTab; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'chat', label: 'Chat', icon: MessageSquare },
    { id: 'history', label: 'History', icon: History },
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const isVoiceActive =
    voiceState === 'LISTENING' ||
    voiceState === 'PROCESSING' ||
    voiceState === 'THINKING' ||
    voiceState === 'SPEAKING';

  return (
    <div
      className="fixed inset-0 h-[100dvh] flex flex-col overflow-hidden transition-colors duration-300"
      style={{
        backgroundColor: 'var(--urfi-bg, #111114)',
        color: 'var(--urfi-text, #F5F0E8)',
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

      {/* Top Navigation Header (Compact on mobile, full 5-route bar on desktop) */}
      <header className="h-14 shrink-0 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 border-b border-[var(--urfi-border-subtle)] bg-[var(--urfi-header-bg)] z-30">
        <button
          type="button"
          onClick={() => setActiveRoute('home')}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Logo size={24} theme={currentTheme} className="shrink-0" />
          <span className="text-base sm:text-lg font-semibold tracking-[0.22em] text-[var(--urfi-text)] leading-none">
            URFI <span className="text-[var(--urfi-gold)] font-medium">AI</span>
          </span>
        </button>

        {/* Desktop 5-Route Primary Navigation */}
        <nav className="hidden md:flex items-center gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              activeRoute === item.id || (activeRoute === 'live-listen' && item.id === 'home');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveRoute(item.id)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[var(--urfi-olive)] text-[#F5F0E8] border border-[var(--urfi-gold)]/40'
                    : 'text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-white/5'
                }`}
              >
                <Icon className="w-4 h-4 text-[var(--urfi-gold)]" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Quick Utility & Profile Avatar */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setTasksInitialTab('alarms');
              setIsTasksOpen(true);
            }}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[var(--urfi-text-muted)] hover:text-[var(--urfi-gold)] hover:bg-white/5 transition-colors cursor-pointer"
            title="Tasks & Alarms"
            aria-label="Tasks & Alarms"
          >
            <AlarmClock className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setIsNotesOpen(true)}
            className="hidden sm:flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[var(--urfi-text-muted)] hover:text-[var(--urfi-gold)] hover:bg-white/5 transition-colors cursor-pointer"
            title="Saved Notes"
            aria-label="Saved Notes"
          >
            <FileText className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setActiveRoute('settings')}
            className="p-1 rounded-full border border-[var(--urfi-gold)]/55 cursor-pointer shrink-0"
            title={`${profile.name || 'Ilyas'} — Profile & Settings`}
            aria-label="Profile & Settings"
          >
            <img
              src={homePortraitUrl}
              alt={profile.name || 'Ilyas'}
              className="w-7 h-7 rounded-full object-cover object-top"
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

      {/* Alarm Scheduled Confirmation Toast */}
      {alarmToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[var(--urfi-card)] border border-[var(--urfi-gold)]/45 text-[var(--urfi-text)] text-xs shadow-2xl">
          <AlarmClock className="w-4 h-4 shrink-0 text-[var(--urfi-gold)]" />
          <span className="font-medium">{alarmToast.message}</span>
          <button
            type="button"
            onClick={() => {
              setTasksInitialTab('alarms');
              setIsTasksOpen(true);
              setAlarmToast(null);
            }}
            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[var(--urfi-gold)] text-[#111114] cursor-pointer whitespace-nowrap"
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
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-[var(--urfi-card)] border border-[var(--urfi-gold)]/45 text-[var(--urfi-text)] text-xs shadow-2xl">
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

      {/* ===================================================================== */}
      {/* ACTIVE PAGE ROUTING                                                   */}
      {/* ===================================================================== */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {activeRoute === 'home' && (
          <main className="flex-1 overflow-y-auto no-scrollbar">
            <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 flex flex-col lg:grid lg:grid-cols-12 lg:items-center lg:gap-10">
              {/* HD Female Portrait — Crystal-Clear, Face Unobstructed */}
              <div className="relative w-full h-[38dvh] min-h-[240px] max-h-[390px] lg:col-span-5 lg:h-[calc(100dvh-130px)] lg:max-h-[650px] shrink-0 overflow-hidden rounded-3xl border border-[var(--urfi-gold)]/28 bg-[#18181D] shadow-2xl">
                {PORTRAIT_THEME_PHOTOS.map((photo, idx) => (
                  <img
                    key={photo.id}
                    src={photo.url}
                    alt="URFI AI Personal Assistant"
                    loading="eager"
                    decoding="async"
                    style={{
                      filter: 'brightness(1.06) contrast(1.04) saturate(1.03)',
                    }}
                    className={`absolute inset-0 w-full h-full object-cover object-[50%_14%] transition-opacity duration-700 ${
                      idx === displayedPortraitIdx ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                ))}
                {/* Subtle bottom edge blend only */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#111114]/85 via-[#111114]/30 to-transparent" />
              </div>

              {/* Greeting, 4 Main Options & 6 Smart Suggestion Cards */}
              <div className="flex-1 lg:col-span-7 flex flex-col justify-center pt-5 lg:pt-0 space-y-5 sm:space-y-6">
                <div className="space-y-1.5">
                  <div className="w-10 h-[2px] bg-[var(--urfi-gold)] mb-2" aria-hidden="true" />
                  <h1
                    className="text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight leading-[1.12] text-[var(--urfi-text)]"
                    style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                  >
                    Hello <span className="text-[var(--urfi-gold)]">{profile.name || 'Ilyas'}</span>, Welcome Back!
                  </h1>
                  <p className="text-sm sm:text-base text-[var(--urfi-text-muted)] leading-relaxed">
                    Your intelligent personal assistant.
                  </p>
                </div>

                {/* Four Main Action Buttons */}
                <div className="grid grid-cols-2 gap-3">
                  <button
                    id="live-listen-button"
                    type="button"
                    onClick={handleStartLiveListen}
                    className={`min-h-[54px] px-4 py-3 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2.5 transition-transform active:scale-[0.98] cursor-pointer shadow-lg ${
                      isVoiceActive
                        ? 'bg-[var(--urfi-olive)] text-[#F5F0E8] border border-[var(--urfi-gold)]'
                        : 'bg-[var(--urfi-gold)] text-[#111114]'
                    }`}
                  >
                    <AudioLines className="w-5 h-5 shrink-0" />
                    <span>{isVoiceActive ? 'Listening…' : 'Live Listen'}</span>
                  </button>

                  <button
                    id="new-chat-button"
                    type="button"
                    onClick={() => handleStartNewChat('')}
                    className="min-h-[54px] px-4 py-3 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2.5 bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] text-[var(--urfi-text)] border border-[var(--urfi-border)] transition-transform active:scale-[0.98] cursor-pointer"
                  >
                    <MessageSquarePlus className="w-5 h-5 shrink-0 text-[var(--urfi-gold)]" />
                    <span>New Chat</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveRoute('history')}
                    className="min-h-[50px] px-4 py-3 rounded-2xl font-medium text-sm flex items-center justify-center gap-2.5 bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] text-[var(--urfi-text)] border border-[var(--urfi-border-subtle)] hover:border-[var(--urfi-border)] transition-colors cursor-pointer"
                  >
                    <History className="w-4 h-4 shrink-0 text-[var(--urfi-gold)]" />
                    <span>Chat History</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveRoute('explore')}
                    className="min-h-[50px] px-4 py-3 rounded-2xl font-medium text-sm flex items-center justify-center gap-2.5 bg-[var(--urfi-olive)] hover:opacity-95 text-[#F5F0E8] border border-[var(--urfi-gold)]/30 transition-opacity cursor-pointer"
                  >
                    <Compass className="w-4 h-4 shrink-0 text-[#D6B779]" />
                    <span>Explore AI</span>
                  </button>
                </div>

                {/* Six Smart Suggestion Cards */}
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--urfi-gold)]">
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
                          className="min-h-[68px] p-3.5 rounded-2xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border-subtle)] hover:border-[var(--urfi-border)] text-left flex flex-col justify-between gap-2 transition-colors active:scale-[0.98] cursor-pointer"
                        >
                          <Icon className="w-4 h-4 text-[var(--urfi-gold)] shrink-0" />
                          <span className="text-xs sm:text-sm font-medium text-[var(--urfi-text)] leading-snug">
                            {card.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </main>
        )}

        {activeRoute === 'chat' && (
          <SmartChatView
            profile={profile}
            portraitUrl={homePortraitUrl}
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
            onOpenLiveListen={handleStartLiveListen}
            onSendMessage={handleSendMessage}
            onNewChat={() => handleStartNewChat('')}
            onClearChat={handleClearCurrentChat}
            onCopyMessage={() => {}}
            onEditMessage={handleEditMessage}
            onDeleteMessage={handleDeleteMessage}
            onRegenerateResponse={handleRegenerateResponse}
            onQuickPrompt={(prompt) => handleSendMessage(prompt)}
          />
        )}

        {activeRoute === 'history' && (
          <HistoryView
            conversations={conversations}
            activeConversationId={activeConversationId}
            onSelectConversation={handleSelectConversation}
            onNewChat={() => handleStartNewChat('')}
            onRenameConversation={handleRenameConversation}
            onDeleteConversation={handleDeleteConversation}
            onTogglePinConversation={handleTogglePinConversation}
            onClearAllHistory={handleClearAllConversations}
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
            portraitUrl={homePortraitUrl}
            userName={profile.name || 'Ilyas'}
            voiceState={voiceState}
            captureEngine={voiceCaptureEngine}
            audioLevel={voiceAudioLevel}
            transcript={voiceTranscript}
            reply={voiceReply}
            error={voiceError}
            onStart={() => {
              ttsEngine.unlockAudio();
              setVoiceError(null);
              void voiceSystemRef.current?.startListeningSession();
            }}
            onStop={handleStopLiveListen}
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
              setActiveRoute('chat');
            }}
            onBackHome={() => {
              handleStopLiveListen();
              setActiveRoute('home');
            }}
          />
        )}
      </div>

      {/* Mobile Bottom 5-Tab Navigation Bar (Thumb-Zone Ergonomics) */}
      <nav
        aria-label="Primary Navigation"
        className="md:hidden shrink-0 h-16 border-t border-[var(--urfi-border-subtle)] bg-[var(--urfi-header-bg)] grid grid-cols-5 z-30"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active =
            activeRoute === item.id || (activeRoute === 'live-listen' && item.id === 'home');
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveRoute(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                active ? 'text-[var(--urfi-gold)]' : 'text-[var(--urfi-text-muted)]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-medium leading-none">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* ===================================================================== */}
      {/* PRESERVED WORKSPACE MODALS (TASKS/ALARMS, NOTES, DRIVE, RINGING ALARM) */}
      {/* ===================================================================== */}
      {isTasksOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-3xl max-h-[85vh] rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] shadow-2xl flex flex-col overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[var(--urfi-border-subtle)] flex justify-between items-center bg-[var(--urfi-surface)]">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-[var(--urfi-gold)] text-[#111114]">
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
                <div className="p-2 rounded-xl bg-[var(--urfi-gold)] text-[#111114]">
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
          <div className="w-full max-w-md rounded-3xl bg-[var(--urfi-card)] border-2 border-[var(--urfi-gold)] shadow-2xl p-6 text-center space-y-5">
            <div className="w-16 h-16 mx-auto rounded-2xl flex items-center justify-center bg-[var(--urfi-gold)] text-[#111114] shadow-lg">
              <Bell className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <p className="text-xs uppercase tracking-widest text-[var(--urfi-gold)] font-semibold">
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
                className="flex-1 py-3 px-4 rounded-xl bg-[var(--urfi-gold)] text-xs font-semibold text-[#111114] cursor-pointer"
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
