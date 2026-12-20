import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Alarm,
  Conversation,
  FavoriteAnswer,
  LiveActiveTransport,
  LiveTransportMode,
  Message,
  MobileActionLog,
  MobileActionType,
  Note,
  PendingMobileAction,
  PermissionConsentMap,
  PermissionKey,
  PrimaryTab,
  QuickContact,
  Reminder,
  SmartVoiceState,
  Task,
  UrfiMoodType,
  UserProfile,
  WakeWordConfig,
} from './types';
import {
  analyzeDocument,
  buildSystemInstruction,
  generateGeminiContent,
  streamGeminiContent,
  trimConversationHistory,
} from './services/geminiService';
import Logo from './components/Logo';
import {
  DEFAULT_THEME,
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
import { MoodPresetChips } from './components/MoodPresetChips';
import { SmartChatView, SmartChatAttachment } from './components/SmartChatView';
import { HistoryView, HistoryFilterTab } from './components/HistoryView';
import { LiveListenView, LiveConversationTurn } from './components/LiveListenView';
import { ExploreView, ExploreTool } from './components/ExploreView';
import { SmartControlDashboard } from './components/SmartControlDashboard';
import { HomeView } from './components/HomeView';
import { MobileActionModal } from './components/MobileActionModal';
import { SettingsPage, SettingsSectionTarget } from './components/SettingsPage';
import { AppLockScreen } from './components/AppLockScreen';
import {
  clearAllUserData,
  clearStoredConversations,
  DEFAULT_PERMISSION_CONSENTS,
  DEFAULT_PROFILE,
  getActiveConversationId,
  getStoredAlarms,
  getStoredConversations,
  getStoredFavorites,
  getStoredMobileActionLogs,
  getStoredNotes,
  getStoredPermissionConsents,
  getStoredProfile,
  getStoredQuickContacts,
  getStoredReminders,
  getStoredTasks,
  saveStoredAlarms,
  saveStoredConversations,
  saveStoredFavorites,
  saveStoredMobileActionLog,
  saveStoredNotes,
  saveStoredPermissionConsents,
  saveStoredProfile,
  saveStoredQuickContacts,
  saveStoredReminders,
  saveStoredTasks,
  setActiveConversationId,
  updateStoredMobileActionLog,
} from './services/storage';
import { mergeNotes, mergeTasks } from './services/backupService';
import {
  enforceFeminineSelfReferences,
  normalizeFemaleVoiceName,
  withPermanentFemalePersona,
} from './services/femalePersona';
import { analyzeUrduSentiment } from './services/sentimentService';
import { MOOD_PRESET_OPTIONS, MoodPresetId, getMoodPresetOption, resolveActivePresetId } from './services/moodPresets';
import {
  createAlarmFromDate,
  createAlarmFromRelativeMinutes,
  createAlarmFromTime,
  formatAlarmDateLabel,
  formatAlarmTime12h,
  parseAlarmCommand,
  parseReminderCommand,
  playAlarmChimeOnce,
  requestAlarmNotificationPermission,
  startAlarmLoop,
  toLocalDateString,
  toTime24String,
  triggerAlarmBrowserNotification,
  triggerReminderBrowserNotification,
} from './services/alarmService';
import { isAppLockEnabled } from './services/securityService';
import { VoiceListeningSystem, VoiceCaptureEngine, LiveToolActivity } from './services/voiceListeningSystem';
import { ttsEngine } from './services/ttsEngine';
import { sfxEngine } from './services/soundEffectsService';
import {
  buildWhatsAppPromptCopy,
  lookupContactsWithAndroidFallback,
  parseMobileAssistantIntent,
  parseWhatsAppConfirmationReply,
} from './services/mobileAssistantService';
import {
  checkWhatsAppDeliveryStatus,
  executeOpenDeviceSetting,
  executeWhatsAppSend,
  isNativeAndroidApk,
  launchAppByQuery,
  NativeVoiceAudioStatus,
  openGoogleMapsNavigation,
  sanitizePhoneForDialer,
  scheduleNativeAndroidAlarm,
  setDeviceFlashlight,
  setDeviceVolume,
} from './services/androidBridgeService';
import {
  requestMicrophonePermission,
  requestPermissionByKey,
  setPermissionConsent,
} from './services/permissionService';
import {
  DEFAULT_WAKE_WORD_CONFIG,
  WakeWordManager,
  WakeWordStatus,
} from './services/wakeWordService';
import {
  AlarmClock,
  AudioLines,
  Bell,
  Bookmark,
  CheckSquare,
  Compass,
  FileText,
  HelpCircle,
  History,
  Home,
  Info,
  Menu,
  MessageSquare,
  MessageSquarePlus,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  User,
  X,
} from 'lucide-react';

type AppRoute = PrimaryTab | 'live-listen';

const App: React.FC = () => {
  const [profile, setProfile] = useState<UserProfile>(() => getStoredProfile());
  const [activeRoute, setActiveRoute] = useState<AppRoute>('home');
  const preLiveRouteRef = useRef<PrimaryTab>('home');
  const [isLocked, setIsLocked] = useState<boolean>(() => isAppLockEnabled());

  // Navigation Drawer / Desktop Sidebar State
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [historyInitialTab, setHistoryInitialTab] = useState<HistoryFilterTab>('all');
  const [exploreInitialTool, setExploreInitialTool] = useState<ExploreTool | null>(null);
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
  const [activeMood, setActiveMood] = useState<UrfiMoodType>(() => profile.pinnedMood || 'neutral');
  const activeMoodRef = useRef<UrfiMoodType>(profile.pinnedMood || 'neutral');
  const pinnedMoodRef = useRef<UrfiMoodType | null>(profile.pinnedMood ?? null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const streamingTextRef = useRef<string>('');

  // Live Listen State
  const [voiceState, setVoiceState] = useState<SmartVoiceState>('IDLE');
  const [voiceCaptureEngine, setVoiceCaptureEngine] = useState<VoiceCaptureEngine>('speech-recognition');
  const [liveTransport, setLiveTransport] = useState<LiveActiveTransport>('duplex-live');
  const [audioRouteStatus, setAudioRouteStatus] = useState<NativeVoiceAudioStatus | null>(null);
  const [voiceAudioLevel, setVoiceAudioLevel] = useState<number>(0);
  const [voiceTranscript, setVoiceTranscript] = useState<string>('');
  const [voiceReply, setVoiceReply] = useState<string>('');
  const [liveTurns, setLiveTurns] = useState<LiveConversationTurn[]>([]);
  const [micMuted, setMicMuted] = useState<boolean>(false);
  const [speakerMuted, setSpeakerMuted] = useState<boolean>(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [liveToolActivity, setLiveToolActivity] = useState<LiveToolActivity | null>(null);
  const [liveCameraCommand, setLiveCameraCommand] = useState<{
    action: 'on' | 'off' | 'flip';
    seq: number;
  } | null>(null);

  // Tasks, Alarms, Notes, Drive
  const [tasks, setTasks] = useState<Task[]>(() => {
    try {
      return getStoredTasks();
    } catch {
      return [];
    }
  });
  const [isTasksOpen, setIsTasksOpen] = useState(false);
  const [tasksInitialTab, setTasksInitialTab] = useState<'tasks' | 'alarms' | 'reminders'>('tasks');

  const [alarms, setAlarms] = useState<Alarm[]>(() => {
    try {
      return getStoredAlarms();
    } catch {
      return [];
    }
  });
  const alarmsRef = useRef<Alarm[]>(alarms);
  const [reminders, setReminders] = useState<Reminder[]>(() => {
    try {
      return getStoredReminders();
    } catch {
      return [];
    }
  });
  const remindersRef = useRef<Reminder[]>(reminders);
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
  const [moodSheetOpen, setMoodSheetOpen] = useState(false);

  // Mobile Assistant, Permissions, Contacts & Opt-In Wake Word State
  const [permissionConsents, setPermissionConsents] = useState<PermissionConsentMap>(() =>
    getStoredPermissionConsents()
  );
  const [quickContacts, setQuickContacts] = useState<QuickContact[]>(() =>
    getStoredQuickContacts()
  );
  const [actionLogs, setActionLogs] = useState<MobileActionLog[]>(() =>
    getStoredMobileActionLogs()
  );
  const [pendingMobileAction, setPendingMobileAction] = useState<PendingMobileAction | null>(null);
  const [wakeWordStatus, setWakeWordStatus] = useState<WakeWordStatus>('idle');

  const quickContactsRef = useRef<QuickContact[]>(quickContacts);
  const voiceStateRef = useRef<SmartVoiceState>(voiceState);
  const isGeneratingRef = useRef<boolean>(isGenerating);
  const pendingMobileActionRef = useRef<PendingMobileAction | null>(pendingMobileAction);
  const profileLanguageRef = useRef(profile.language);
  const permissionConsentsRef = useRef<PermissionConsentMap>(permissionConsents);
  const wakeWordManagerRef = useRef<WakeWordManager | null>(null);

  useEffect(() => {
    quickContactsRef.current = quickContacts;
  }, [quickContacts]);

  useEffect(() => {
    voiceStateRef.current = voiceState;
  }, [voiceState]);

  useEffect(() => {
    isGeneratingRef.current = isGenerating;
  }, [isGenerating]);

  useEffect(() => {
    pendingMobileActionRef.current = pendingMobileAction;
  }, [pendingMobileAction]);

  useEffect(() => {
    profileLanguageRef.current = profile.language;
  }, [profile.language]);

  useEffect(() => {
    permissionConsentsRef.current = permissionConsents;
  }, [permissionConsents]);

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

  // Sync Sci-Fi UI Sound Effects & Female TTS settings with profile
  useEffect(() => {
    sfxEngine.setEnabled(profile.soundEffectsEnabled ?? true);
  }, [profile.soundEffectsEnabled]);

  useEffect(() => {
    ttsEngine.setVoice(normalizeFemaleVoiceName(profile.voice || 'Sulafat'));
    ttsEngine.setSpeechRate(profile.speechRate || 0.94);
    ttsEngine.setVoicePitch(profile.voicePitch || 1.02);
    ttsEngine.setEngineMode(profile.ttsEngineMode || 'auto');
  }, [profile.voice, profile.speechRate, profile.voicePitch, profile.ttsEngineMode]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleGlobalButtonTap = (ev: MouseEvent) => {
      const target = ev.target as HTMLElement | null;
      const btn = target?.closest('button, [role="button"]') as HTMLElement | null;
      if (!btn) return;
      if ((btn as HTMLButtonElement).disabled || btn.getAttribute('aria-disabled') === 'true') {
        return;
      }
      const sfxMode = btn.getAttribute('data-sfx');
      if (sfxMode === 'voice-start' || sfxMode === 'voice-stop' || sfxMode === 'none') {
        return;
      }
      if (btn.hasAttribute('aria-pressed')) {
        const nextPressed = btn.getAttribute('aria-pressed') !== 'true';
        sfxEngine.playToggleTap(nextPressed);
      } else {
        sfxEngine.playButtonTap();
      }
    };

    document.addEventListener('click', handleGlobalButtonTap, true);
    return () => {
      document.removeEventListener('click', handleGlobalButtonTap, true);
    };
  }, []);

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
    pinnedMoodRef.current = next.pinnedMood ?? null;
    try {
      localStorage.setItem('urfi_userName', next.name || 'Ilyas');
    } catch {}
  }, []);

  const handleSelectMoodPreset = useCallback(
    (presetId: MoodPresetId) => {
      const currentPinned = resolveActivePresetId(profile.pinnedMood);
      if (presetId === 'auto' || presetId === currentPinned) {
        pinnedMoodRef.current = null;
        activeMoodRef.current = 'neutral';
        setActiveMood('neutral');
        handleUpdateProfile({ ...profile, pinnedMood: null });
        return;
      }
      const option = MOOD_PRESET_OPTIONS.find((item) => item.id === presetId);
      const nextMood = presetId as UrfiMoodType;
      pinnedMoodRef.current = nextMood;
      activeMoodRef.current = nextMood;
      setActiveMood(nextMood);
      handleUpdateProfile({
        ...profile,
        pinnedMood: nextMood,
        conversationStyle: option?.conversationStyle || profile.conversationStyle || 'warm',
      });
    },
    [profile, handleUpdateProfile]
  );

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

  // Tasks & Notes & Alarms handlers (local storage only)
  const handleTasksChange = useCallback((newTasks: Task[]) => {
    setTasks(newTasks);
    saveStoredTasks(newTasks);
  }, []);

  const handleNotesChange = useCallback((newNotes: Note[]) => {
    setNotes(newNotes);
    saveStoredNotes(newNotes);
  }, []);

  const handleAlarmsChange = useCallback((newAlarms: Alarm[]) => {
    setAlarms(newAlarms);
    alarmsRef.current = newAlarms;
    saveStoredAlarms(newAlarms);
  }, []);

  const handleRemindersChange = useCallback((newReminders: Reminder[]) => {
    setReminders(newReminders);
    remindersRef.current = newReminders;
    saveStoredReminders(newReminders);
  }, []);

  useEffect(() => {
    alarmsRef.current = alarms;
  }, [alarms]);

  useEffect(() => {
    remindersRef.current = reminders;
  }, [reminders]);

  const scheduleNewAlarm = useCallback(
    (newAlarm: Alarm) => {
      setAlarms((prev) => {
        const updated = [newAlarm, ...prev];
        alarmsRef.current = updated;
        saveStoredAlarms(updated);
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

  const scheduleNewReminder = useCallback(
    (title: string, date: string, time: string) => {
      const newRem: Reminder = {
        id: `rem-${Date.now()}`,
        title,
        date,
        time,
        completed: false,
        notified: false,
        createdAt: Date.now(),
      };
      setReminders((prev) => {
        const updated = [newRem, ...prev];
        remindersRef.current = updated;
        saveStoredReminders(updated);
        return updated;
      });
      if (profile.notificationsEnabled !== false && profile.notificationPrefs?.reminders !== false) {
        requestAlarmNotificationPermission().catch(() => {});
      }
      const timeLabel = formatAlarmTime12h(time);
      const dateLabel = formatAlarmDateLabel(date);
      setAlarmToast({
        timeLabel,
        message: `Reminder: "${title}" at ${timeLabel} (${dateLabel})`,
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

  // Alarm & Reminder Ticker
  useEffect(() => {
    const interval = setInterval(() => {
      const nowDate = new Date();
      const now = nowDate.getTime();
      const dueAlarms = alarmsRef.current.filter(
        (a) => a.enabled && !a.triggered && now >= a.triggerAt
      );
      if (dueAlarms.length > 0) {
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
      }

      const todayStr = toLocalDateString(nowDate);
      const nowTimeStr = toTime24String(nowDate);
      const dueReminders = remindersRef.current.filter(
        (r) => !r.completed && !r.notified && r.date === todayStr && r.time === nowTimeStr
      );
      if (dueReminders.length > 0) {
        const dueRemIds = new Set(dueReminders.map((r) => r.id));
        handleRemindersChange(
          remindersRef.current.map((r) => (dueRemIds.has(r.id) ? { ...r, notified: true } : r))
        );
        playAlarmChimeOnce();
        const firstRem = dueReminders[0];
        const timeLabel = formatAlarmTime12h(firstRem.time);
        setAlarmToast({
          timeLabel,
          message: `Reminder due: ${firstRem.title}`,
        });
        if (profile.notificationsEnabled !== false && profile.notificationPrefs?.reminders !== false) {
          dueReminders.forEach((r) => triggerReminderBrowserNotification(r));
        }
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [handleAlarmsChange, handleRemindersChange, profile.notificationsEnabled, profile.notificationPrefs]);

  useEffect(() => {
    return () => {
      if (stopAlarmAudioRef.current) stopAlarmAudioRef.current();
    };
  }, []);

  // Local-storage-only mode: cloud database sync removed.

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

  // Compact system instruction for fast default chat turns
  const compactChatSystemInstruction = useMemo(
    () => withPermanentFemalePersona(buildSystemInstruction(profile, activeMood, { compact: true, mode: 'chat' })),
    [profile, activeMood]
  );

  // Compact system instruction for ultra-low-latency voice conversations
  const voiceSystemInstruction = useMemo(
    () => withPermanentFemalePersona(buildSystemInstruction(profile, activeMood, { compact: true, mode: 'voice' })),
    [profile, activeMood]
  );

  const systemInstructionRef = useRef<string>(fullSystemInstruction);
  const voiceSystemInstructionRef = useRef<string>(voiceSystemInstruction);
  const messagesRef = useRef<Message[]>(activeMessages);
  const appendMessagesRef = useRef(appendMessagesToConversation);

  useEffect(() => {
    activeMoodRef.current = activeMood;
  }, [activeMood]);

  useEffect(() => {
    systemInstructionRef.current = fullSystemInstruction;
  }, [fullSystemInstruction]);

  useEffect(() => {
    voiceSystemInstructionRef.current = voiceSystemInstruction;
  }, [voiceSystemInstruction]);

  useEffect(() => {
    messagesRef.current = activeMessages;
  }, [activeMessages]);

  useEffect(() => {
    appendMessagesRef.current = appendMessagesToConversation;
  }, [appendMessagesToConversation]);

  const scheduleNewAlarmRef = useRef(scheduleNewAlarm);
  useEffect(() => {
    scheduleNewAlarmRef.current = scheduleNewAlarm;
  }, [scheduleNewAlarm]);

  const scheduleNewReminderRef = useRef(scheduleNewReminder);
  useEffect(() => {
    scheduleNewReminderRef.current = scheduleNewReminder;
  }, [scheduleNewReminder]);

  const handleThemeChangeRef = useRef(handleThemeChange);
  useEffect(() => {
    handleThemeChangeRef.current = handleThemeChange;
  }, [handleThemeChange]);

  const parseCameraControlCommand = (raw: string): 'on' | 'off' | 'flip' | null => {
    const t = (raw || '').trim();
    if (!t) return null;
    if (
      /\b(flip|switch|swap|palto|badlo|ghuma[oa]?)\s+(the\s+)?camera\b/i.test(t) ||
      /\bcamera\s+(flip|switch|palto|badlo|ghuma[oa]?|change)\b/i.test(t) ||
      /\b(front|back|rear|selfie)\s+camera(\s+(on|lagao|kholo|chalao|karo|dikhao))?\b/i.test(t)
    ) {
      return 'flip';
    }
    if (
      /\b(close|stop|turn\s+off|disable|band|off)\s+(the\s+)?camera\b/i.test(t) ||
      /\bcamera\s+(band|close|off|stop)\b/i.test(t) ||
      /کیمر[ہاہ]\s*(بند|آف)/.test(t)
    ) {
      return 'off';
    }
    if (
      /\b(live\s+camera|camera\s+vision|turn\s+on\s+(the\s+)?camera|camera\s+on\s*karo|camera\s+on|camera\s+se\s+dekho|use\s+camera)\b/i.test(t) ||
      /کیمر[ہاہ]\s*(آن|ویژن)/.test(t)
    ) {
      return 'on';
    }
    return null;
  };

  // Initialize Real-Time VoiceListeningSystem
  const voiceSystemRef = useRef<VoiceListeningSystem | null>(null);
  useEffect(() => {
    const voiceSystem = new VoiceListeningSystem(
      {
        language: profile.language,
        voiceName: normalizeFemaleVoiceName(profile.voice || 'Sulafat'),
        speechRate: profile.speechRate || 0.94,
        voicePitch: profile.voicePitch || 1.02,
        wakeWordEnabled: false,
        wakeWordPhrase: 'Hey Urfi',
        handsFreeContinuous: profile.handsFreeContinuous ?? true,
        silenceTimeoutMs: 750,
        liveTransportMode: profile.liveTransportMode || 'duplex-auto',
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
            setVoiceReply('');
            const clean = transcript.trim();
            const sent = analyzeUrduSentiment(clean, {
              userInput: clean,
              currentMood: activeMoodRef.current,
            });
            if (!pinnedMoodRef.current) {
              setActiveMood(sent.mood);
            }
            setLiveTurns((prev) => [
              ...prev.slice(-24),
              { id: `${Date.now()}-lu`, role: 'user', text: clean, timestamp: Date.now() },
            ]);
            appendMessagesRef.current([
              { id: `${Date.now()}-vu`, role: 'user', text: clean, timestamp: Date.now() },
            ]);
          }
        },
        onAssistantStream: (partial) => {
          setVoiceReply(partial);
        },
        onAssistantResponse: (response) => {
          const femReply = enforceFeminineSelfReferences(response);
          setVoiceReply(femReply);
          const sent = analyzeUrduSentiment(femReply, {
            assistantOutput: femReply,
            currentMood: activeMoodRef.current,
          });
          if (!pinnedMoodRef.current) {
            setActiveMood(sent.mood);
          }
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
        onTransportChange: (transport) => setLiveTransport(transport),
        onAudioRouteChange: (routeStat) => setAudioRouteStatus(routeStat),
        onToolActivity: (activity) => setLiveToolActivity(activity),
        onLiveToolCall: async (name, args) => {
          if (name === 'setAlarm') {
            const label = String(args?.label || 'Alarm').trim() || 'Alarm';
            const relMins = Number(args?.relativeMinutes);
            let newAlarm: Alarm | null = null;
            if (Number.isFinite(relMins) && relMins > 0) {
              newAlarm = createAlarmFromRelativeMinutes(relMins, label);
            } else if (typeof args?.time === 'string' && args.time.trim()) {
              newAlarm = createAlarmFromTime(
                args.time.trim(),
                typeof args?.date === 'string' ? args.date.trim() : undefined,
                label
              );
            }
            if (!newAlarm) {
              return {
                ok: false,
                label: 'Alarm time missing',
                result: { ok: false, error: 'Please specify time or relativeMinutes.' },
              };
            }
            scheduleNewAlarmRef.current(newAlarm);
            if (isNativeAndroidApk()) {
              const targetDate = new Date(newAlarm.triggerAt);
              void scheduleNativeAndroidAlarm({
                hour: targetDate.getHours(),
                minute: targetDate.getMinutes(),
                label: newAlarm.label,
              });
            }
            return {
              ok: true,
              label: `Alarm • ${formatAlarmTime12h(newAlarm.time)}`,
              result: {
                ok: true,
                time: newAlarm.time,
                date: newAlarm.date,
                label: newAlarm.label,
              },
            };
          }

          if (name === 'setReminder') {
            const title = String(args?.title || 'Reminder').trim() || 'Reminder';
            const relMins = Number(args?.relativeMinutes);
            let remDate = typeof args?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(args.date.trim())
              ? args.date.trim()
              : toLocalDateString(new Date());
            let remTime = typeof args?.time === 'string' && /^\d{1,2}:\d{2}$/.test(args.time.trim())
              ? args.time.trim().padStart(5, '0')
              : toTime24String(new Date(Date.now() + 15 * 60000));
            if (Number.isFinite(relMins) && relMins > 0) {
              const target = new Date(Date.now() + relMins * 60000);
              remDate = toLocalDateString(target);
              remTime = toTime24String(target);
            }
            scheduleNewReminderRef.current(title, remDate, remTime);
            return {
              ok: true,
              label: `Reminder • ${title}`,
              result: { ok: true, title, date: remDate, time: remTime },
            };
          }

          if (name === 'setTheme') {
            const rawTheme = String(args?.themeId || '').trim() as ThemeId;
            if (!rawTheme || !(rawTheme in THEMES)) {
              return {
                ok: false,
                label: 'Unknown theme',
                result: { ok: false, error: 'Unsupported themeId.' },
              };
            }
            handleThemeChangeRef.current(rawTheme, true);
            return {
              ok: true,
              label: `Theme • ${THEMES[rawTheme].name}`,
              result: { ok: true, themeId: rawTheme, name: THEMES[rawTheme].name },
            };
          }

          if (name === 'controlDevice') {
            const action = String(args?.action || '').trim();
            const target = String(args?.target || '').trim();

            if (action === 'camera_on' || action === 'camera_off' || action === 'camera_flip') {
              const camAction =
                action === 'camera_on' ? 'on' : action === 'camera_off' ? 'off' : 'flip';
              setLiveCameraCommand({ action: camAction, seq: Date.now() });
              return {
                ok: true,
                label:
                  camAction === 'on'
                    ? 'Camera Vision On'
                    : camAction === 'off'
                    ? 'Camera Off'
                    : 'Camera Switched',
                result: { ok: true, action },
              };
            }

            if (action === 'flashlight_on' || action === 'flashlight_off') {
              const res = await setDeviceFlashlight(action === 'flashlight_on');
              return {
                ok: res.ok,
                label: res.ok
                  ? res.enabled
                    ? 'Flashlight On'
                    : 'Flashlight Off'
                  : 'Flashlight unavailable',
                result: res,
              };
            }

            if (action === 'open_app') {
              const res = await launchAppByQuery(target);
              const nextLogs = saveStoredMobileActionLog({
                id: `log-${Date.now()}`,
                type: 'open_app',
                target: res.launchedLabel || target || 'App',
                summary: `Open ${res.launchedLabel || target || 'App'}`,
                outcome: res.ok ? 'launched' : 'failed',
                channel: res.channel,
                detail:
                  res.error ||
                  (res.launchedPackage
                    ? `${res.launchedPackage} (${res.launchMethod || 'intent'})`
                    : res.isBrowserPreview
                    ? 'Browser web fallback opened'
                    : undefined),
                timestamp: Date.now(),
              });
              setActionLogs(nextLogs);
              return {
                ok: res.ok,
                label: res.ok
                  ? res.isBrowserPreview
                    ? `Web: ${res.launchedLabel || target}`
                    : `Opened ${res.launchedLabel || target}`
                  : `Unavailable: ${target || 'App'}`,
                result: res,
              };
            }

            if (action === 'open_settings') {
              const key = target.toLowerCase() || 'general';
              const res = await executeOpenDeviceSetting(key);
              return {
                ok: res.ok,
                label: res.ok ? `Settings • ${key}` : 'Settings unavailable',
                result: res,
              };
            }

            if (action === 'navigate') {
              const res = await openGoogleMapsNavigation({
                destination: target,
                mode: target ? 'navigate' : 'search',
              });
              return {
                ok: res.ok,
                label: res.ok ? `Maps • ${target || 'Open'}` : 'Maps blocked',
                result: res,
              };
            }

            if (action === 'volume') {
              const rawPct = Number(args?.levelPercent);
              const levelPercent = Number.isFinite(rawPct)
                ? Math.max(0, Math.min(100, Math.round(rawPct)))
                : undefined;
              const res = await setDeviceVolume({ stream: 'media', levelPercent });
              return {
                ok: res.ok,
                label: res.ok ? `Volume ${res.percent ?? levelPercent ?? ''}%` : 'Volume unavailable',
                result: res,
              };
            }

            return {
              ok: false,
              label: 'Unsupported control action',
              result: { ok: false, error: `Unsupported action: ${action}` },
            };
          }

          return {
            ok: false,
            label: `Unknown tool: ${name}`,
            result: { ok: false, error: `Unknown tool: ${name}` },
          };
        },
        onInterceptCommand: async (spokenText) => {
          const camCmd = parseCameraControlCommand(spokenText);
          if (camCmd) {
            setLiveCameraCommand({ action: camCmd, seq: Date.now() });
            if (camCmd === 'on') {
              return 'Ji bilkul! Maine live camera vision on kar diya hai — ab aap mujhe kuch bhi dikha kar pooch sakte hain.';
            }
            if (camCmd === 'off') {
              return 'Theek hai, maine camera band kar diya hai.';
            }
            return 'Ji, maine camera switch kar diya hai.';
          }
          const parsedRem = parseReminderCommand(spokenText);
          if (parsedRem.isReminderIntent) {
            if (parsedRem.reminder) {
              scheduleNewReminderRef.current(
                parsedRem.reminder.title,
                parsedRem.reminder.date,
                parsedRem.reminder.time
              );
              return `Ji bilkul! Maine "${parsedRem.reminder.title}" ka reminder ${formatAlarmTime12h(parsedRem.reminder.time)} (${formatAlarmDateLabel(parsedRem.reminder.date)}) ke liye set kar diya hai.`;
            }
            return 'Zaroor! Reminder ke liye time bhi batayein, jaise "6 PM" ya "10 minutes baad".';
          }
          const parsedAlarm = parseAlarmCommand(spokenText);
          if (parsedAlarm.isAlarmIntent) {
            if (parsedAlarm.alarm) {
              const targetDate = new Date(parsedAlarm.alarm.triggerAt);
              const newAlarm = createAlarmFromDate(targetDate, parsedAlarm.alarm.label);
              scheduleNewAlarmRef.current(newAlarm);
              if (isNativeAndroidApk()) {
                void scheduleNativeAndroidAlarm({
                  hour: targetDate.getHours(),
                  minute: targetDate.getMinutes(),
                  label: newAlarm.label,
                });
              }
              return `Ji bilkul! Maine ${formatAlarmTime12h(newAlarm.time)} (${formatAlarmDateLabel(newAlarm.date)}) ke liye alarm set kar diya hai.`;
            }
            return 'Zaroor! Alarm ka time batayein, jaise "Subah 6:30 baje" ya "10 minutes".';
          }
          return handleAssistantCommandTurnRef.current(spokenText);
        },
      },
      () => voiceSystemInstructionRef.current,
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
      voiceName: normalizeFemaleVoiceName(profile.voice || 'Sulafat'),
      speechRate: profile.speechRate || 0.94,
      voicePitch: profile.voicePitch || 1.02,
      handsFreeContinuous: profile.handsFreeContinuous ?? true,
      liveTransportMode: profile.liveTransportMode || 'duplex-auto',
    });
  }, [
    profile.language,
    profile.voice,
    profile.speechRate,
    profile.voicePitch,
    profile.handsFreeContinuous,
    profile.liveTransportMode,
  ]);

  const navigateTo = useCallback((route: AppRoute) => {
    if (route !== 'live-listen') {
      preLiveRouteRef.current = route;
    }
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
    sfxEngine.playVoiceStart();
    navigateTo('live-listen');
    setVoiceError(null);
    setVoiceTranscript('');
    setVoiceReply('');
    setMicMuted(false);
    voiceSystemRef.current?.setMicMuted(false);
    await voiceSystemRef.current?.startListeningSession();
  }, [navigateTo]);

  const handleStopLiveListen = useCallback(() => {
    const currentState = voiceSystemRef.current?.getState();
    const wasActive = Boolean(currentState && currentState !== 'IDLE');
    voiceSystemRef.current?.stopListeningSession();
    voiceSystemRef.current?.setMicMuted(false);
    setMicMuted(false);
    setVoiceAudioLevel(0);
    setLiveToolActivity(null);
    if (wasActive) {
      sfxEngine.playVoiceStop();
    }
  }, []);

  const handleToggleHomeVoiceOrb = useCallback(async () => {
    const activeState = voiceSystemRef.current?.getState() || voiceStateRef.current;
    if (activeState === 'SPEAKING') {
      voiceSystemRef.current?.interruptAssistant();
      return;
    }
    if (
      activeState === 'LISTENING' ||
      activeState === 'PROCESSING' ||
      activeState === 'THINKING'
    ) {
      handleStopLiveListen();
      return;
    }

    ttsEngine.unlockAudio();
    sfxEngine.playVoiceStart();
    setVoiceError(null);
    setVoiceTranscript('');
    setVoiceReply('');
    setMicMuted(false);
    voiceSystemRef.current?.setMicMuted(false);
    await voiceSystemRef.current?.startListeningSession();
  }, [handleStopLiveListen]);

  const getMicFrequencyData = useCallback((target?: Uint8Array) => {
    return voiceSystemRef.current?.getFrequencyData(target) ?? null;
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

  const handleAssistantCommandTurn = useCallback(
    async (rawInput: string): Promise<string | null> => {
      const inputText = (rawInput || '').trim();
      if (!inputText) return null;

      const copy = buildWhatsAppPromptCopy(profileLanguageRef.current);
      const currentPending = pendingMobileActionRef.current;

      // 1. Handle multi-turn WhatsApp workflow follow-ups
      if (currentPending?.type === 'whatsapp') {
        const decision = parseWhatsAppConfirmationReply(inputText);
        const step =
          currentPending.workflowStep ||
          (currentPending.phoneNumber && currentPending.messageBody?.trim()
            ? 'awaiting_confirmation'
            : currentPending.phoneNumber
            ? 'awaiting_message'
            : 'awaiting_contact');

        if (decision === 'cancel') {
          setPendingMobileAction(null);
          const targetLabel = currentPending.recipientName || currentPending.phoneNumber || 'Contact';
          const logs = saveStoredMobileActionLog({
            id: `log-${Date.now()}`,
            type: 'whatsapp',
            target: targetLabel,
            summary: `Cancelled WhatsApp message to ${targetLabel}`,
            channel: isNativeAndroidApk() ? 'capacitor-android' : 'web-deep-link',
            outcome: 'cancelled',
            timestamp: Date.now(),
          });
          setActionLogs(logs);
          return copy.cancelled();
        }

        if (decision === 'edit' && currentPending.phoneNumber) {
          setPendingMobileAction({
            ...currentPending,
            messageBody: '',
            workflowStep: 'awaiting_message',
          });
          return copy.askEditMessage(currentPending.recipientName || currentPending.phoneNumber);
        }

        if (step === 'awaiting_contact') {
          const freshIntent = parseMobileAssistantIntent(inputText, quickContactsRef.current);
          if (freshIntent && freshIntent.type !== 'whatsapp') {
            if (freshIntent.type === 'open_app') {
              const appLabel = freshIntent.targetAppLabel || 'App';
              const res = await launchAppByQuery(appLabel, freshIntent.targetPackageName);
              const finalLabel = res.launchedLabel || appLabel;
              const nextLogs = saveStoredMobileActionLog({
                id: `log-${Date.now()}`,
                type: 'open_app',
                target: finalLabel,
                summary: `Open ${finalLabel}`,
                outcome: res.ok ? 'launched' : 'failed',
                channel: res.channel,
                detail:
                  res.error ||
                  (res.launchedPackage
                    ? `${res.launchedPackage} (${res.launchMethod || 'intent'})`
                    : res.isBrowserPreview
                    ? 'Browser web fallback opened'
                    : undefined),
                timestamp: Date.now(),
              });
              setActionLogs(nextLogs);
              setPendingMobileAction(null);
              if (res.ok && res.channel === 'capacitor-android') {
                return `Ji, maine ${finalLabel} open kar diya hai.`;
              }
              if (res.ok && res.channel === 'web-deep-link') {
                return `Browser preview mein installed Android app direct launch nahi ho sakti, is liye maine ${finalLabel} ka web version open kiya hai. Native Android app intent (PackageManager + UrfiDeviceBridgePlugin) packaged APK mein chalta hai.`;
              }
              return res.error || `${finalLabel} is device par install ya available nahi mila.`;
            }
            if (freshIntent.type === 'flashlight') {
              const desired = freshIntent.flashlightEnabled !== false;
              const res = await setDeviceFlashlight(desired);
              setActionLogs(
                saveStoredMobileActionLog({
                  id: `log-${Date.now()}`,
                  type: 'flashlight',
                  target: desired ? 'Flashlight ON' : 'Flashlight OFF',
                  summary: `Flashlight ${desired ? 'ON' : 'OFF'}`,
                  outcome: res.ok ? 'launched' : 'failed',
                  channel: res.channel,
                  detail: res.error,
                  timestamp: Date.now(),
                })
              );
              setPendingMobileAction(null);
              return res.ok
                ? `Ji, maine flashlight ${res.enabled ? 'ON' : 'OFF'} kar di hai.`
                : res.error || 'Is device ya browser par flashlight control available nahi hai.';
            }
            if (freshIntent.type === 'volume') {
              const stream = freshIntent.volumeStream || 'media';
              const res = await setDeviceVolume({
                stream,
                levelPercent: freshIntent.volumePercent,
                direction: freshIntent.volumeDirection,
              });
              setActionLogs(
                saveStoredMobileActionLog({
                  id: `log-${Date.now()}`,
                  type: 'volume',
                  target: `${stream} Volume`,
                  summary: freshIntent.volumeDirection
                    ? `${stream} volume ${freshIntent.volumeDirection}`
                    : `Set ${stream} volume to ${freshIntent.volumePercent ?? ''}%`,
                  outcome: res.ok ? 'launched' : 'failed',
                  channel: res.channel,
                  detail: res.error,
                  timestamp: Date.now(),
                })
              );
              setPendingMobileAction(null);
              return res.ok
                ? `Ji, ${stream} volume ${res.percent ?? freshIntent.volumePercent ?? ''}% par set ho gaya hai.`
                : res.error || 'Device volume change nahi ho saka.';
            }
            if (freshIntent.type === 'maps_navigation') {
              const dest = (freshIntent.mapsDestination || '').trim();
              const mode = freshIntent.mapsMode || (dest ? 'navigate' : 'search');
              const res = await openGoogleMapsNavigation({ destination: dest, mode });
              setActionLogs(
                saveStoredMobileActionLog({
                  id: `log-${Date.now()}`,
                  type: 'maps_navigation',
                  target: dest || 'Google Maps',
                  summary: dest ? `Maps ${mode}: ${dest}` : 'Open Google Maps',
                  outcome: res.ok ? 'launched' : 'failed',
                  channel: res.channel,
                  detail: res.error,
                  timestamp: Date.now(),
                })
              );
              setPendingMobileAction(null);
              if (res.ok) {
                return res.channel === 'capacitor-android'
                  ? dest
                    ? `Ji, maine "${dest}" ke liye Google Maps navigation start kar di hai.`
                    : 'Ji, maine Google Maps open kar diya hai.'
                  : `Browser preview mein native Google Maps app nahi khulti, is liye maine Google Maps web link${dest ? ` ("${dest}")` : ''} open kiya hai.`;
              }
              return res.error || 'Google Maps open nahi ho saka.';
            }
            if (freshIntent.type === 'device_setting') {
              const key = freshIntent.settingKey || 'general';
              const res = await executeOpenDeviceSetting(key);
              setActionLogs(
                saveStoredMobileActionLog({
                  id: `log-${Date.now()}`,
                  type: 'device_setting',
                  target: key,
                  summary: `Open ${key} settings`,
                  outcome: res.ok ? 'launched' : 'failed',
                  channel: res.channel,
                  detail: res.error,
                  timestamp: Date.now(),
                })
              );
              setPendingMobileAction(null);
              return res.ok
                ? `Ji, maine ${key} settings open kar di hain.`
                : res.error || `${key} settings open nahi ho sakin.`;
            }
            setPendingMobileAction(freshIntent);
            if (freshIntent.type === 'call') {
              return `Ji! Maine ${freshIntent.recipientName || 'Phone Call'} ka dial confirmation khol diya hai — confirm kar dein.`;
            }
            if (freshIntent.type === 'read_notifications') {
              return 'Maine notifications panel khol diya hai. Permission allow karke notifications dekh lein.';
            }
            return 'Maine confirmation screen khol di hai.';
          }

          let hasContactsConsent = Boolean(permissionConsentsRef.current.contacts);
          if (isNativeAndroidApk() && !hasContactsConsent) {
            const permRes = await requestPermissionByKey('contacts');
            hasContactsConsent = permRes.granted;
            setPermissionConsent('contacts', permRes.granted);
            setPermissionConsents((prev) => {
              const next = { ...prev, contacts: permRes.granted };
              saveStoredPermissionConsents(next);
              return next;
            });
          }

          let lookup = await lookupContactsWithAndroidFallback(
            inputText,
            quickContactsRef.current,
            hasContactsConsent
          );

          if (lookup.androidPermissionMissing && isNativeAndroidApk()) {
            setPermissionConsent('contacts', false);
            setPermissionConsents((prev) => {
              const next = { ...prev, contacts: false };
              saveStoredPermissionConsents(next);
              return next;
            });
            const permRes = await requestPermissionByKey('contacts');
            hasContactsConsent = permRes.granted;
            setPermissionConsent('contacts', permRes.granted);
            setPermissionConsents((prev) => {
              const next = { ...prev, contacts: permRes.granted };
              saveStoredPermissionConsents(next);
              return next;
            });
            if (hasContactsConsent) {
              lookup = await lookupContactsWithAndroidFallback(
                inputText,
                quickContactsRef.current,
                true
              );
            }
          }

          const picked = lookup.exactMatch || (lookup.matches.length === 1 ? lookup.matches[0] : null);
          if (picked) {
            const msg = (currentPending.messageBody || '').trim();
            if (msg) {
              setPendingMobileAction({
                ...currentPending,
                recipientName: picked.name,
                phoneNumber: picked.phone,
                matchedContacts: lookup.matches,
                workflowStep: 'awaiting_confirmation',
              });
              return copy.askConfirmation(picked.name, msg);
            }
            setPendingMobileAction({
              ...currentPending,
              recipientName: picked.name,
              phoneNumber: picked.phone,
              matchedContacts: lookup.matches,
              workflowStep: 'awaiting_message',
            });
            return copy.askMessage(picked.name);
          }

          if (lookup.matches.length > 1) {
            setPendingMobileAction({
              ...currentPending,
              recipientName: inputText,
              matchedContacts: lookup.matches,
              workflowStep: 'awaiting_contact',
            });
            return copy.askContactDisambiguate(lookup.matches.slice(0, 4).map((m) => m.name));
          }

          const rawDigits = sanitizePhoneForDialer(inputText);
          if (rawDigits.length >= 7) {
            const msg = (currentPending.messageBody || '').trim();
            setPendingMobileAction({
              ...currentPending,
              recipientName: currentPending.recipientName || rawDigits,
              phoneNumber: rawDigits,
              workflowStep: msg ? 'awaiting_confirmation' : 'awaiting_message',
            });
            return msg
              ? copy.askConfirmation(currentPending.recipientName || rawDigits, msg)
              : copy.askMessage(currentPending.recipientName || rawDigits);
          }

          return copy.askContactPicker(inputText);
        }

        if (step === 'awaiting_message') {
          const cleanBody = inputText.trim();
          if (!cleanBody) {
            return copy.askMessage(currentPending.recipientName || currentPending.phoneNumber || 'Contact');
          }
          const displayName = currentPending.recipientName || currentPending.phoneNumber || 'Contact';
          setPendingMobileAction({
            ...currentPending,
            messageBody: cleanBody,
            workflowStep: 'awaiting_confirmation',
          });
          return copy.askConfirmation(displayName, cleanBody);
        }

        if (step === 'awaiting_confirmation') {
          const displayName = currentPending.recipientName || currentPending.phoneNumber || 'Contact';
          const msgBody = (currentPending.messageBody || '').trim();
          if (decision === 'confirm') {
            const res = await executeWhatsAppSend({
              phoneNumber: currentPending.phoneNumber || '',
              message: msgBody,
              mode: currentPending.preferredChannel || 'auto',
            });

            if (res.ok && res.deliveryMode === 'cloud-api-sent') {
              const logId = `log-${Date.now()}`;
              const logs = saveStoredMobileActionLog({
                id: logId,
                type: 'whatsapp',
                target: displayName,
                summary: `Sent WhatsApp message to ${displayName} via Business Cloud API`,
                channel: 'whatsapp-cloud-api',
                outcome: 'sent',
                messageId: res.messageId,
                deliveryStatus: 'accepted',
                detail: res.messageId ? `Meta Message ID: ${res.messageId}` : undefined,
                timestamp: Date.now(),
              });
              setActionLogs(logs);
              setPendingMobileAction(null);

              if (res.messageId) {
                const msgId = res.messageId;
                setTimeout(() => {
                  void checkWhatsAppDeliveryStatus(msgId).then((delivery) => {
                    if (!delivery.found || delivery.status === 'unknown') return;
                    const updatedLogs = updateStoredMobileActionLog(logId, {
                      deliveryStatus: delivery.status,
                      outcome: delivery.status === 'failed' ? 'failed' : 'sent',
                      detail: delivery.errorMessage
                        ? `Meta Error: ${delivery.errorMessage}`
                        : `Meta Message ID: ${msgId} (${delivery.status})`,
                    });
                    setActionLogs(updatedLogs);
                    if (delivery.status === 'failed') {
                      setVoiceReply(
                        copy.cloudApiDeliveryUpdated(displayName, 'failed', delivery.errorMessage)
                      );
                    }
                  });
                }, 3500);
              }
              return copy.sentCloudApi(displayName, res.messageId);
            }

            if (res.ok && res.deliveryMode === 'opened-app-manual-send') {
              const fallbackNote = res.fallbackUsed
                ? `Cloud API fallback (${res.fallbackReason || 'invalid config'})`
                : undefined;
              const logs = saveStoredMobileActionLog({
                id: `log-${Date.now()}`,
                type: 'whatsapp',
                target: displayName,
                summary: `Prepared WhatsApp message for ${displayName} (user must tap Send)`,
                channel: res.channel,
                outcome: 'opened-tap-send',
                deliveryStatus: 'manual-pending',
                detail: [res.packageUsed ? `Opened ${res.packageUsed}` : '', fallbackNote || '']
                  .filter(Boolean)
                  .join(' • ') || undefined,
                timestamp: Date.now(),
              });
              setActionLogs(logs);
              setPendingMobileAction(null);
              return res.fallbackUsed
                ? `${copy.openedStandardWhatsApp(displayName)} (Note: Cloud API unavailable/invalid thi, is liye standard WhatsApp khola gaya.)`
                : copy.openedStandardWhatsApp(displayName);
            }

            const failLogs = saveStoredMobileActionLog({
              id: `log-${Date.now()}`,
              type: 'whatsapp',
              target: displayName,
              summary: `Failed WhatsApp send to ${displayName}`,
              channel: res.channel,
              outcome: 'failed',
              deliveryStatus: 'failed',
              detail: res.error,
              timestamp: Date.now(),
            });
            setActionLogs(failLogs);
            return copy.sendFailed(res.error || 'Message send nahi ho saka.');
          }

          return copy.askConfirmation(displayName, msgBody);
        }
      }

      // 2. Camera control command from text/voice
      if (
        /\b(flip|switch|swap|palto|badlo|ghuma[oa]?)\s+(the\s+)?camera\b/i.test(inputText) ||
        /\bcamera\s+(flip|switch|palto|badlo|ghuma[oa]?|change)\b/i.test(inputText) ||
        /\b(front|back|rear|selfie)\s+camera(\s+(on|lagao|kholo|chalao|karo|dikhao))?\b/i.test(inputText)
      ) {
        setLiveCameraCommand({ action: 'flip', seq: Date.now() });
        return 'Ji, maine camera switch kar diya hai.';
      }
      if (
        /\b(close|stop|turn\s+off|disable|band|off)\s+(the\s+)?camera\b/i.test(inputText) ||
        /\bcamera\s+(band|close|off|stop)\b/i.test(inputText) ||
        /کیمر[ہاہ]\s*(بند|آف)/.test(inputText)
      ) {
        setLiveCameraCommand({ action: 'off', seq: Date.now() });
        return 'Theek hai, maine camera band kar diya hai.';
      }
      if (
        /\b(live\s+camera|camera\s+vision|turn\s+on\s+(the\s+)?camera|camera\s+on\s*karo|camera\s+on|camera\s+se\s+dekho|use\s+camera)\b/i.test(inputText) ||
        /کیمر[ہاہ]\s*(آن|ویژن)/.test(inputText)
      ) {
        setLiveCameraCommand({ action: 'on', seq: Date.now() });
        navigateTo('live-listen');
        return 'Ji bilkul! Maine live camera vision khol diya hai — ab aap mujhe kuch bhi dikha kar pooch sakte hain.';
      }

      // 3. Detect new mobile assistant intent
      const intent = parseMobileAssistantIntent(inputText, quickContactsRef.current);
      if (!intent) return null;

      if (intent.type === 'whatsapp') {
        let hasContactsConsent = Boolean(permissionConsentsRef.current.contacts);
        if (isNativeAndroidApk() && !hasContactsConsent) {
          const permRes = await requestPermissionByKey('contacts');
          hasContactsConsent = permRes.granted;
          setPermissionConsent('contacts', permRes.granted);
          setPermissionConsents((prev) => {
            const next = { ...prev, contacts: permRes.granted };
            saveStoredPermissionConsents(next);
            return next;
          });
        }

        const lookupQuery = intent.recipientName || intent.phoneNumber || '';
        let lookup = await lookupContactsWithAndroidFallback(
          lookupQuery,
          quickContactsRef.current,
          hasContactsConsent
        );

        if (lookup.androidPermissionMissing && isNativeAndroidApk()) {
          setPermissionConsent('contacts', false);
          setPermissionConsents((prev) => {
            const next = { ...prev, contacts: false };
            saveStoredPermissionConsents(next);
            return next;
          });
          const permRes = await requestPermissionByKey('contacts');
          hasContactsConsent = permRes.granted;
          setPermissionConsent('contacts', permRes.granted);
          setPermissionConsents((prev) => {
            const next = { ...prev, contacts: permRes.granted };
            saveStoredPermissionConsents(next);
            return next;
          });
          if (hasContactsConsent) {
            lookup = await lookupContactsWithAndroidFallback(
              lookupQuery,
              quickContactsRef.current,
              true
            );
          }
        }

        const chosen = lookupQuery
          ? lookup.exactMatch || (lookup.matches.length === 1 ? lookup.matches[0] : null)
          : null;
        const resolvedPhone = chosen?.phone || intent.phoneNumber || '';
        const resolvedName = chosen?.name || intent.recipientName || resolvedPhone;
        const msgBody = (intent.messageBody || '').trim();

        if (resolvedPhone && msgBody) {
          setPendingMobileAction({
            ...intent,
            recipientName: resolvedName,
            phoneNumber: resolvedPhone,
            matchedContacts: lookup.matches,
            workflowStep: 'awaiting_confirmation',
          });
          return copy.askConfirmation(resolvedName, msgBody);
        }

        if (resolvedPhone && !msgBody) {
          setPendingMobileAction({
            ...intent,
            recipientName: resolvedName,
            phoneNumber: resolvedPhone,
            matchedContacts: lookup.matches,
            workflowStep: 'awaiting_message',
          });
          return copy.askMessage(resolvedName);
        }

        if (lookupQuery && lookup.matches.length > 1) {
          setPendingMobileAction({
            ...intent,
            recipientName: intent.recipientName || '',
            matchedContacts: lookup.matches,
            workflowStep: 'awaiting_contact',
          });
          return copy.askContactDisambiguate(lookup.matches.slice(0, 4).map((m) => m.name));
        }

        setPendingMobileAction({
          ...intent,
          matchedContacts: lookup.matches,
          workflowStep: 'awaiting_contact',
        });
        return copy.askContactPicker(intent.recipientName || '');
      }

      if (intent.type === 'call') {
        const lookupQuery = intent.recipientName || intent.phoneNumber || '';
        let resolvedIntent = intent;
        if (lookupQuery && !intent.phoneNumber) {
          const lookup = await lookupContactsWithAndroidFallback(
            lookupQuery,
            quickContactsRef.current,
            Boolean(permissionConsentsRef.current.contacts)
          );
          if (lookup.matches.length > 0) {
            resolvedIntent = {
              ...intent,
              recipientName: lookup.matches[0].name,
              phoneNumber: lookup.matches[0].phone,
              matchedContacts: lookup.matches,
            };
          }
        }
        setPendingMobileAction(resolvedIntent);
        return `Ji! Maine ${resolvedIntent.recipientName || 'Phone Call'} ka dial confirmation khol diya hai — confirm kar dein.`;
      }

      if (intent.type === 'open_app') {
        const appLabel = intent.targetAppLabel || 'App';
        const res = await launchAppByQuery(appLabel, intent.targetPackageName);
        const finalLabel = res.launchedLabel || appLabel;
        const nextLogs = saveStoredMobileActionLog({
          id: `log-${Date.now()}`,
          type: 'open_app',
          target: finalLabel,
          summary: `Open ${finalLabel}`,
          outcome: res.ok ? 'launched' : 'failed',
          channel: res.channel,
          detail:
            res.error ||
            (res.launchedPackage
              ? `${res.launchedPackage} (${res.launchMethod || 'intent'})`
              : res.isBrowserPreview
              ? 'Browser web fallback opened'
              : undefined),
          timestamp: Date.now(),
        });
        setActionLogs(nextLogs);
        if (res.ok && res.channel === 'capacitor-android') {
          return `Ji, maine ${finalLabel} open kar diya hai.`;
        }
        if (res.ok && res.channel === 'web-deep-link') {
          return `Browser preview mein installed Android app direct launch nahi ho sakti, is liye maine ${finalLabel} ka web version open kiya hai. Native Android app intent (PackageManager + UrfiDeviceBridgePlugin) packaged APK mein chalta hai.`;
        }
        return res.error || `${finalLabel} is device par install ya available nahi mila.`;
      }
      if (intent.type === 'flashlight') {
        const desired = intent.flashlightEnabled !== false;
        const res = await setDeviceFlashlight(desired);
        const logs = saveStoredMobileActionLog({
          id: `log-${Date.now()}`,
          type: 'flashlight',
          target: desired ? 'Flashlight ON' : 'Flashlight OFF',
          summary: `Flashlight ${desired ? 'ON' : 'OFF'}`,
          outcome: res.ok ? 'launched' : 'failed',
          channel: res.channel,
          detail: res.error,
          timestamp: Date.now(),
        });
        setActionLogs(logs);
        return res.ok
          ? `Ji, maine flashlight ${res.enabled ? 'ON' : 'OFF'} kar di hai.`
          : res.error || 'Is device ya browser par flashlight control available nahi hai.';
      }
      if (intent.type === 'volume') {
        const stream = intent.volumeStream || 'media';
        const res = await setDeviceVolume({
          stream,
          levelPercent: intent.volumePercent,
          direction: intent.volumeDirection,
        });
        const logs = saveStoredMobileActionLog({
          id: `log-${Date.now()}`,
          type: 'volume',
          target: `${stream} Volume`,
          summary: intent.volumeDirection
            ? `${stream} volume ${intent.volumeDirection}`
            : `Set ${stream} volume to ${intent.volumePercent ?? ''}%`,
          outcome: res.ok ? 'launched' : 'failed',
          channel: res.channel,
          detail: res.error,
          timestamp: Date.now(),
        });
        setActionLogs(logs);
        return res.ok
          ? `Ji, ${stream} volume ${res.percent ?? intent.volumePercent ?? ''}% par set ho gaya hai.`
          : res.error || 'Device volume change nahi ho saka.';
      }
      if (intent.type === 'maps_navigation') {
        const dest = (intent.mapsDestination || '').trim();
        const mode = intent.mapsMode || (dest ? 'navigate' : 'search');
        const res = await openGoogleMapsNavigation({ destination: dest, mode });
        const logs = saveStoredMobileActionLog({
          id: `log-${Date.now()}`,
          type: 'maps_navigation',
          target: dest || 'Google Maps',
          summary: dest ? `Maps ${mode}: ${dest}` : 'Open Google Maps',
          outcome: res.ok ? 'launched' : 'failed',
          channel: res.channel,
          detail: res.error,
          timestamp: Date.now(),
        });
        setActionLogs(logs);
        if (res.ok) {
          return res.channel === 'capacitor-android'
            ? dest
              ? `Ji, maine "${dest}" ke liye Google Maps navigation start kar di hai.`
              : 'Ji, maine Google Maps open kar diya hai.'
            : `Browser preview mein native Google Maps app nahi khulti, is liye maine Google Maps web link${dest ? ` ("${dest}")` : ''} open kiya hai.`;
        }
        return res.error || 'Google Maps open nahi ho saka.';
      }
      if (intent.type === 'device_setting') {
        const key = intent.settingKey || 'general';
        const res = await executeOpenDeviceSetting(key);
        const logs = saveStoredMobileActionLog({
          id: `log-${Date.now()}`,
          type: 'device_setting',
          target: key,
          summary: `Open ${key} settings`,
          outcome: res.ok ? 'launched' : 'failed',
          channel: res.channel,
          detail: res.error,
          timestamp: Date.now(),
        });
        setActionLogs(logs);
        return res.ok
          ? `Ji, maine ${key} settings open kar di hain.`
          : res.error || `${key} settings open nahi ho sakin.`;
      }
      setPendingMobileAction(intent);
      if (intent.type === 'read_notifications') {
        return 'Maine notifications panel khol diya hai. Permission allow karke notifications dekh lein.';
      }
      return 'Maine confirmation screen khol di hai.';
    },
    []
  );

  const handleAssistantCommandTurnRef = useRef(handleAssistantCommandTurn);
  useEffect(() => {
    handleAssistantCommandTurnRef.current = handleAssistantCommandTurn;
  }, [handleAssistantCommandTurn]);

  // Permissions, Quick Contacts, Mobile Actions & Opt-In Wake Word Handlers
  const handleUpdatePermissionConsent = useCallback(
    (key: PermissionKey, granted: boolean) => {
      setPermissionConsent(key, granted);
      setPermissionConsents((prev) => {
        const next = { ...prev, [key]: granted };
        saveStoredPermissionConsents(next);
        return next;
      });
      if (!granted && key === 'microphone' && profile.wakeWordConfig?.enabled) {
        const baseWake = profile.wakeWordConfig || DEFAULT_WAKE_WORD_CONFIG;
        handleUpdateProfile({
          ...profile,
          wakeWordConfig: { ...baseWake, enabled: false },
        });
      }
    },
    [profile, handleUpdateProfile]
  );

  const handleSaveQuickContact = useCallback((contact: QuickContact) => {
    setQuickContacts((prev) => {
      const normPhone = contact.phone.replace(/\s+/g, '');
      const filtered = prev.filter(
        (c) => c.id !== contact.id && c.phone.replace(/\s+/g, '') !== normPhone
      );
      const next = [contact, ...filtered];
      saveStoredQuickContacts(next);
      return next;
    });
  }, []);

  const handleDeleteQuickContact = useCallback((id: string) => {
    setQuickContacts((prev) => {
      const next = prev.filter((c) => c.id !== id);
      saveStoredQuickContacts(next);
      return next;
    });
  }, []);

  const handleLogMobileAction = useCallback((log: MobileActionLog) => {
    const next = saveStoredMobileActionLog(log);
    setActionLogs(next);
  }, []);

  const handleUpdateMobileActionLog = useCallback((id: string, patch: Partial<MobileActionLog>) => {
    const next = updateStoredMobileActionLog(id, patch);
    setActionLogs(next);
  }, []);

  const handleTriggerMobileAction = useCallback((type: MobileActionType) => {
    const permissionMap: Record<MobileActionType, PermissionKey> = {
      whatsapp: 'contacts',
      call: 'phone_calls',
      open_app: 'app_launcher',
      device_setting: 'app_launcher',
      read_notifications: 'notifications_read',
      flashlight: 'app_launcher',
      volume: 'app_launcher',
      maps_navigation: 'app_launcher',
    };
    setPendingMobileAction({
      id: `act-${Date.now()}`,
      type,
      originalQuery: `Quick action: ${type}`,
      settingKey: type === 'device_setting' ? 'general' : undefined,
      permissionRequired: permissionMap[type],
      createdAt: Date.now(),
    });
  }, []);

  const handleChangeWakeWordConfig = useCallback(
    async (next: WakeWordConfig) => {
      if (next.enabled && !permissionConsents.microphone) {
        const micRes = await requestMicrophonePermission();
        handleUpdatePermissionConsent('microphone', micRes.granted);
        if (!micRes.granted) return;
      }
      handleUpdateProfile({
        ...profile,
        wakeWordConfig: next,
      });
    },
    [permissionConsents.microphone, handleUpdatePermissionConsent, handleUpdateProfile, profile]
  );

  const startLiveListenRef = useRef(handleStartLiveListen);
  useEffect(() => {
    startLiveListenRef.current = handleStartLiveListen;
  }, [handleStartLiveListen]);

  // Opt-In Wake-Word Lifecycle Manager (disabled by default until mic granted + user enables)
  useEffect(() => {
    const wakeCfg = profile.wakeWordConfig || DEFAULT_WAKE_WORD_CONFIG;
    const isWakeActive = Boolean(wakeCfg.enabled && permissionConsents.microphone);

    if (!isWakeActive) {
      if (wakeWordManagerRef.current) {
        wakeWordManagerRef.current.stop();
        wakeWordManagerRef.current = null;
      }
      setWakeWordStatus('idle');
      return;
    }

    const effectiveConfig: WakeWordConfig = { ...wakeCfg, enabled: true };

    if (!wakeWordManagerRef.current) {
      const manager = new WakeWordManager({
        config: effectiveConfig,
        language: profile.language,
        isBusy: () =>
          voiceStateRef.current !== 'IDLE' ||
          isGeneratingRef.current ||
          ttsEngine.isSpeaking(),
        onStatusChange: (status) => setWakeWordStatus(status),
        onWake: (_phrase, _transcript, trailingCommand) => {
          const cmd = (trailingCommand || '').trim();
          if (effectiveConfig.autoConnectLive !== false) {
            ttsEngine.unlockAudio();
            if (cmd) {
              void voiceSystemRef.current?.processDirectCommand(cmd);
            } else {
              void startLiveListenRef.current();
            }
          } else if (cmd) {
            void handleAssistantCommandTurnRef.current(cmd).then((reply) => {
              if (reply) {
                setVoiceTranscript(cmd);
                setVoiceReply(reply);
              }
            });
          }
        },
      });
      wakeWordManagerRef.current = manager;
      manager.start();
    } else {
      wakeWordManagerRef.current.updateOptions({
        config: effectiveConfig,
        language: profile.language,
      });
    }
  }, [profile.wakeWordConfig, profile.language, permissionConsents.microphone, navigateTo]);

  useEffect(() => {
    if (
      voiceState === 'IDLE' &&
      profile.wakeWordConfig?.enabled &&
      permissionConsents.microphone
    ) {
      wakeWordManagerRef.current?.resume();
    }
  }, [voiceState, profile.wakeWordConfig?.enabled, permissionConsents.microphone]);

  useEffect(() => {
    return () => {
      wakeWordManagerRef.current?.stop();
      wakeWordManagerRef.current = null;
    };
  }, []);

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
      const useCompactFastPrompt =
        !isThinkingMode &&
        profile.responseLength !== 'detailed' &&
        profile.promptRefinerMode !== 'detailed';
      const presetOption = getMoodPresetOption(turnMood ?? profile.pinnedMood);
      const turnTemperature = presetOption.responseTemperature;
      const turnSystemInstruction =
        (turnMood
          ? withPermanentFemalePersona(
              buildSystemInstruction(
                profile,
                turnMood,
                useCompactFastPrompt ? { compact: true, mode: 'chat' } : undefined
              )
            )
          : useCompactFastPrompt
          ? compactChatSystemInstruction
          : fullSystemInstruction) + langHint;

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
          temperature: turnTemperature,
          abortSignal: signal,
        });
        return {
          text: enforceFeminineSelfReferences(res.text || 'Analysis complete.'),
          sources: res.sources,
        };
      }

      const maxHistoryCount = profile.responseLength === 'short' ? 4 : 6;
      const contents: any[] = trimConversationHistory(historyBeforeTurn, maxHistoryCount, 700);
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
          temperature: turnTemperature,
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
          temperature: turnTemperature,
          abortSignal: signal,
        });
        return {
          text: enforceFeminineSelfReferences(fallbackRes.text || 'Main aapki baat samajh gayi hoon.'),
          sources: fallbackRes.sources,
        };
      }
    },
    [profile, compactChatSystemInstruction, fullSystemInstruction, isThinkingMode, useSearch]
  );

  const handleSendMessage = useCallback(
    async (overrideText?: string, forcedConvId?: string) => {
      const userMsgText = (typeof overrideText === 'string' ? overrideText : draftText).trim();
      const currentAtt = attachment;
      if ((!userMsgText && !currentAtt) || isGenerating) return;

      let targetConvId = forcedConvId ?? activeConversationId;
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
        const isFollowUpWhatsApp = pendingMobileActionRef.current?.type === 'whatsapp';
        const commandReply = await handleAssistantCommandTurn(userMsgText);
        if (commandReply) {
          appendMessagesToConversation(
            [
              { id: `${Date.now()}-u`, role: 'user', text: userMsgText, timestamp: Date.now() },
              { id: `${Date.now()}-a`, role: 'assistant', text: commandReply, timestamp: Date.now() },
            ],
            targetConvId
          );
          if (profile.autoSpeak || isFollowUpWhatsApp) {
            ttsEngine.unlockAudio();
            void ttsEngine.speak(commandReply, {
              language: profile.language,
              voice: normalizeFemaleVoiceName(profile.voice || 'Sulafat'),
              rate: profile.speechRate || 0.94,
              pitch: profile.voicePitch || 1.02,
            });
          }
          return;
        }

        const parsedRem = parseReminderCommand(userMsgText);
        if (parsedRem.isReminderIntent) {
          if (parsedRem.reminder) {
            scheduleNewReminder(
              parsedRem.reminder.title,
              parsedRem.reminder.date,
              parsedRem.reminder.time
            );
            const reply = `Ji bilkul! Maine "${parsedRem.reminder.title}" ka reminder ${formatAlarmTime12h(parsedRem.reminder.time)} (${formatAlarmDateLabel(parsedRem.reminder.date)}) ke liye set kar diya hai.`;
            appendMessagesToConversation(
              [
                { id: `${Date.now()}-u`, role: 'user', text: userMsgText, timestamp: Date.now() },
                { id: `${Date.now()}-a`, role: 'assistant', text: reply, timestamp: Date.now() },
              ],
              targetConvId
            );
            return;
          } else if (parsedRem.missingTime) {
            const askReply =
              'Zaroor! Barah-e-karam reminder ka time batayein, jaise "6:00 PM" ya "15 minutes".';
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
          appendMessagesToConversation(
            [
              { id: `${Date.now()}-u`, role: 'user', text: userMsgText, timestamp: Date.now() },
              {
                id: `${Date.now()}-a`,
                role: 'assistant',
                text: 'Google Drive backup abhi hidden hai — URFI ab sirf aap ke device ki local storage use kar rahi hai.',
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
      const effectiveTurnMood = pinnedMoodRef.current || detectedSentiment.mood;
      if (!pinnedMoodRef.current) {
        setActiveMood(detectedSentiment.mood);
      }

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
          effectiveTurnMood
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
              voice: normalizeFemaleVoiceName(profile.voice || 'Sulafat'),
              rate: profile.speechRate || 0.94,
              pitch: profile.voicePitch || 1.02,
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
      scheduleNewReminder,
      appendMessagesToConversation,
      handleThemeChange,
      activeMessages,
      runAssistantTurn,
      handleAssistantCommandTurn,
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
        const effectiveEditMood = pinnedMoodRef.current || sent.mood;
        if (!pinnedMoodRef.current) {
          setActiveMood(sent.mood);
        }
        const res = await runAssistantTurn(
          newText,
          truncated.slice(0, -1),
          null,
          controller.signal,
          effectiveEditMood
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
        const effectiveRegenMood = pinnedMoodRef.current || sent.mood;
        if (!pinnedMoodRef.current) {
          setActiveMood(sent.mood);
        }
        const res = await runAssistantTurn(
          userPrompt,
          historyBefore,
          null,
          controller.signal,
          effectiveRegenMood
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

  const handleSubmitHomePrompt = useCallback(
    async (rawText: string) => {
      const prompt = rawText.trim();
      if (!prompt) return;

      const commandReply = await handleAssistantCommandTurn(prompt);
      if (commandReply) {
        setVoiceTranscript(prompt);
        setVoiceReply(commandReply);
        ttsEngine.unlockAudio();
        void ttsEngine.speak(commandReply, {
          language: profile.language,
          voice: normalizeFemaleVoiceName(profile.voice || 'Sulafat'),
          rate: profile.speechRate || 0.94,
          pitch: profile.voicePitch || 1.02,
        });
        return;
      }

      let freshConvId: string | undefined;
      if (!profile.temporaryChat) {
        freshConvId = `conv-${Date.now()}`;
        const fresh: Conversation = {
          id: freshConvId,
          title: prompt.slice(0, 46) || 'New Chat',
          createdAt: Date.now(),
          updatedAt: Date.now(),
          messages: [],
        };
        setConversations((prev) => [fresh, ...prev]);
        setActiveConvIdState(freshConvId);
      } else {
        setTempMessages([]);
      }
      navigateTo('chat');
      void handleSendMessage(prompt, freshConvId);
    },
    [
      profile.temporaryChat,
      profile.language,
      profile.voice,
      profile.speechRate,
      profile.voicePitch,
      navigateTo,
      handleSendMessage,
      handleAssistantCommandTurn,
    ]
  );

  const handleDeleteAllUserData = useCallback(() => {
    clearAllUserData();
    setProfile(DEFAULT_PROFILE);
    setConversations([]);
    setFavorites([]);
    setTempMessages([]);
    setActiveConvIdState(null);
    setNotes(getStoredNotes());
    setTasks(getStoredTasks());
    setReminders(getStoredReminders());
    setAlarms([]);
    setIsLocked(false);
    setPortraitSelection('auto');
    setPermissionConsents({ ...DEFAULT_PERMISSION_CONSENTS });
    setQuickContacts([]);
    setActionLogs([]);
    setWakeWordStatus('idle');
    handleThemeChange(DEFAULT_THEME, false);
  }, [handleThemeChange]);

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

  const openSmartControl = useCallback(() => {
    navigateTo('smart-control');
  }, [navigateTo]);

  const homePortraitUrl = profile.avatarUrl || activePortraitPhoto.url;
  const recentChats = useMemo(
    () => [...conversations].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 6),
    [conversations]
  );
  const activeAlarmsCount = useMemo(() => alarms.filter((a) => a.enabled).length, [alarms]);
  const pendingTasksCount = useMemo(() => tasks.filter((t) => !t.completed).length, [tasks]);
  const pendingRemindersCount = useMemo(() => reminders.filter((r) => !r.completed).length, [reminders]);
  const totalNotifCount = activeAlarmsCount + pendingTasksCount + pendingRemindersCount;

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
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'history', label: 'History', icon: History },
    { id: 'settings', label: 'Settings', icon: Settings },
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
            onClick={openSmartControl}
            className={`w-full min-h-[44px] px-3 rounded-xl text-xs sm:text-sm font-medium flex items-center gap-3 transition-colors cursor-pointer ${
              activeRoute === 'smart-control'
                ? 'bg-[var(--urfi-card)] text-[var(--urfi-text)] border border-sky-400/30'
                : 'text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)]/60'
            }`}
          >
            <Smartphone className="w-4 h-4 shrink-0 text-[var(--urfi-accent)]" />
            <span>Smart Control</span>
          </button>

          <button
            type="button"
            onClick={() => void handleStartLiveListen()}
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
            onClick={() => openSettingsSection('permissions')}
            className="w-full min-h-[40px] px-3 rounded-xl text-xs sm:text-sm font-medium flex items-center gap-3 text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)]/60 transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 shrink-0 text-[var(--urfi-accent)]" />
            <span>Permissions &amp; Bridge</span>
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

      {/* Drawer Footer Account Pill (avatar-free minimal style) */}
      <div className="p-2.5 border-t border-[var(--urfi-border-subtle)] shrink-0">
        <button
          type="button"
          onClick={() => openSettingsSection('profile')}
          className="w-full p-2 rounded-xl hover:bg-[var(--urfi-card)] flex items-center gap-2.5 text-left transition-colors cursor-pointer"
        >
          <div className="w-8 h-8 rounded-full bg-[var(--urfi-accent-soft)] border border-[var(--urfi-accent)]/40 flex items-center justify-center text-xs font-semibold text-[var(--urfi-accent)] shrink-0">
            {(profile.name || 'U').slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[var(--urfi-text)] truncate">
              {profile.name || 'Profile'}
            </p>
            <p className="text-[11px] text-[var(--urfi-text-muted)] truncate">
              URFI Personal Assistant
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
        backgroundColor:
          activeRoute === 'live-listen' || activeRoute === 'smart-control'
            ? '#000000'
            : 'var(--urfi-bg, #0B132B)',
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
      {desktopSidebarOpen && activeRoute !== 'live-listen' && (
        <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-[var(--urfi-border-subtle)] bg-[var(--urfi-surface)]">
          {renderDrawerContent(true)}
        </aside>
      )}

      {/* Mobile / Tablet Slide-Over Navigation Drawer */}
      {mobileDrawerOpen && activeRoute !== 'live-listen' && (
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
        {/* Minimal OLED Header (hidden in full-screen Live Voice Mode) */}
        {activeRoute !== 'live-listen' && (
        <header
          className={`h-14 shrink-0 px-3 sm:px-5 flex items-center justify-between gap-3 pt-safe z-30 ${
            activeRoute === 'home'
              ? 'bg-black/80 backdrop-blur-md border-b border-white/[0.04]'
              : 'border-b border-[var(--urfi-border-subtle)] bg-[var(--urfi-header-bg)]'
          }`}
        >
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
              <Logo size={28} theme={currentTheme} className="shrink-0" />
              <span className="text-sm sm:text-base font-semibold tracking-wide text-[var(--urfi-text)]">
                URFI <span className="text-[var(--urfi-accent)]">AI</span>
              </span>
            </button>
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-1 shrink-0 relative">
            <button
              type="button"
              onClick={openSmartControl}
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                activeRoute === 'smart-control'
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                  : 'text-[var(--urfi-text-muted)] hover:text-[var(--urfi-accent)] hover:bg-[var(--urfi-card)]'
              }`}
              title="Smart Control"
              aria-label="Smart Control"
            >
              <Smartphone className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setNotifPopoverOpen((v) => !v)}
              className="relative min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-[var(--urfi-card)] transition-colors cursor-pointer"
              title="Notifications"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {totalNotifCount > 0 && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[var(--urfi-accent)]" />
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
                      setTasksInitialTab('reminders');
                      setIsTasksOpen(true);
                    }}
                    className="w-full p-2.5 rounded-xl bg-[var(--urfi-surface)] hover:bg-[var(--urfi-card-hover)] flex items-center justify-between text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2 text-[var(--urfi-text)]">
                      <Bell className="w-4 h-4 text-[var(--urfi-accent)]" />
                      <span>Active Reminders</span>
                    </span>
                    <span className="font-mono text-[var(--urfi-text-muted)]">{pendingRemindersCount}</span>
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
          </div>
        </header>
        )}

        {/* Offline Status Banner */}
        {activeRoute !== 'live-listen' && (
          <OfflineStatusBanner
            isOnline={isOnline}
            cachedCount={activeMessages.length}
            onRetry={() => setIsOnline(navigator.onLine)}
          />
        )}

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
            <HomeView
              profile={profile}
              voiceState={voiceState}
              audioLevel={voiceAudioLevel}
              micMuted={micMuted}
              getMicFrequencyData={getMicFrequencyData}
              transcript={voiceTranscript}
              reply={voiceReply}
              voiceError={voiceError}
              activeMood={activeMood}
              actionLogs={actionLogs}
              onSelectMoodPreset={handleSelectMoodPreset}
              onToggleVoiceOrb={() => void handleToggleHomeVoiceOrb()}
              onOpenLiveListen={() => void handleStartLiveListen()}
              onOpenChats={() => navigateTo('chat')}
              onToggleMicMute={handleToggleMicMute}
              onClearVoiceError={() => setVoiceError(null)}
              onOpenSmartControl={openSmartControl}
              onSubmitHomePrompt={(text) => void handleSubmitHomePrompt(text)}
            />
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
              onOpenLiveListen={() => void handleStartLiveListen()}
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
              onSelectMoodPreset={handleSelectMoodPreset}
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
              initialTool={exploreInitialTool}
              onClearInitialTool={() => setExploreInitialTool(null)}
              onStartPromptInChat={(prompt, enableSearch) => handleStartNewChat(prompt, enableSearch)}
              onOpenTasks={(tab) => {
                setTasksInitialTab(tab);
                setIsTasksOpen(true);
              }}
              onOpenNotes={() => setIsNotesOpen(true)}
              onOpenDrive={() => {}}
              contacts={quickContacts}
              alarms={alarms}
              reminders={reminders}
              permissionConsents={permissionConsents}
              actionLogs={actionLogs}
              onUpdatePermissionConsent={handleUpdatePermissionConsent}
              onSaveQuickContact={handleSaveQuickContact}
              onLogAction={handleLogMobileAction}
              onRequestActionModal={(act) => setPendingMobileAction(act)}
              onScheduleAlarm={scheduleNewAlarm}
              onScheduleReminder={scheduleNewReminder}
              onSummarizeNotifications={(summaryPrompt) => void handleSubmitHomePrompt(summaryPrompt)}
              onOpenSmartControl={openSmartControl}
            />
          )}

          {activeRoute === 'smart-control' && (
            <div className="flex-1 overflow-y-auto bg-black px-4 sm:px-6 py-5">
              <div className="max-w-5xl mx-auto">
                <SmartControlDashboard
                  contacts={quickContacts}
                  alarms={alarms}
                  reminders={reminders}
                  permissionConsents={permissionConsents}
                  actionLogs={actionLogs}
                  onUpdatePermissionConsent={handleUpdatePermissionConsent}
                  onSaveQuickContact={handleSaveQuickContact}
                  onDeleteQuickContact={handleDeleteQuickContact}
                  onLogAction={handleLogMobileAction}
                  onRequestActionModal={(act) => setPendingMobileAction(act)}
                  onScheduleAlarm={scheduleNewAlarm}
                  onScheduleReminder={scheduleNewReminder}
                  onAlarmsChange={handleAlarmsChange}
                  onRemindersChange={handleRemindersChange}
                  onOpenTasksModal={(tab) => {
                    setTasksInitialTab(tab);
                    setIsTasksOpen(true);
                  }}
                  onSummarizeNotifications={(summaryPrompt) =>
                    void handleSubmitHomePrompt(summaryPrompt)
                  }
                />
              </div>
            </div>
          )}

          {activeRoute === 'settings' && (
            <SettingsPage
              profile={profile}
              currentTheme={currentTheme}
              onSelectTheme={(t) => handleThemeChange(t, true)}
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
              onOpenDriveModal={() => {}}
              permissionConsents={permissionConsents}
              onUpdatePermissionConsent={handleUpdatePermissionConsent}
              quickContacts={quickContacts}
              onSaveQuickContact={handleSaveQuickContact}
              onDeleteQuickContact={handleDeleteQuickContact}
              actionLogs={actionLogs}
              onUpdateActionLog={handleUpdateMobileActionLog}
              wakeWordStatus={wakeWordStatus}
              onChangeWakeWordConfig={(next) => void handleChangeWakeWordConfig(next)}
            />
          )}

          {activeRoute === 'live-listen' && (
            <LiveListenView
              portraitUrl={activePortraitPhoto.url}
              userName={profile.name || 'Ilyas'}
              voiceState={voiceState}
              captureEngine={voiceCaptureEngine}
              activeTransport={liveTransport}
              liveTransportMode={profile.liveTransportMode || 'duplex-auto'}
              audioRouteStatus={audioRouteStatus}
              audioLevel={voiceAudioLevel}
              getMicFrequencyData={getMicFrequencyData}
              transcript={voiceTranscript}
              reply={voiceReply}
              liveTurns={liveTurns}
              error={voiceError}
              micMuted={micMuted}
              speakerMuted={speakerMuted}
              continuousVoice={profile.handsFreeContinuous ?? true}
              activeMood={activeMood}
              selectedVoice={normalizeFemaleVoiceName(profile.voice || 'Sulafat')}
              language={profile.language}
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
              onChangeLiveTransportMode={(mode: LiveTransportMode) => {
                handleUpdateProfile({ ...profile, liveTransportMode: mode });
                voiceSystemRef.current?.updateConfig({ liveTransportMode: mode });
              }}
              onOpenSoundSettings={() => {
                void executeOpenDeviceSetting('sound');
              }}
              onChangeLanguage={(lang) => {
                handleUpdateProfile({
                  ...profile,
                  language: lang,
                  chatScriptMode: lang === 'ur' ? 'nastaliq' : 'roman',
                });
                voiceSystemRef.current?.updateConfig({ language: lang });
              }}
              onSelectVoice={(voiceName) => {
                const safe = normalizeFemaleVoiceName(voiceName);
                ttsEngine.setVoice(safe);
                handleUpdateProfile({ ...profile, voice: safe });
                voiceSystemRef.current?.updateConfig({ voiceName: safe });
              }}
              onSendVoiceText={(text) => {
                ttsEngine.unlockAudio();
                setVoiceError(null);
                void voiceSystemRef.current?.processDirectCommand(text);
              }}
              toolActivity={liveToolActivity}
              cameraCommand={liveCameraCommand}
              onSendLiveVideoFrame={(base64Jpeg) => {
                voiceSystemRef.current?.sendLiveVideoFrame(base64Jpeg);
              }}
              onRegisterCameraFrameProvider={(provider) => {
                voiceSystemRef.current?.setCameraFrameProvider(provider);
              }}
              onOpenChat={() => {
                handleStopLiveListen();
                navigateTo('chat');
              }}
              onBackHome={() => {
                handleStopLiveListen();
                navigateTo(preLiveRouteRef.current || 'home');
              }}
            />
          )}
        </div>

        {/* Mobile Bottom Navigation Bar: Left AI Mood · Center Live Listen · Right Chats */}
        {activeRoute !== 'live-listen' && (
          <div className="md:hidden shrink-0 relative z-30">
            {moodSheetOpen && (
              <div
                data-testid="bottom-ai-mood-sheet"
                className="mx-3 mb-2 rounded-2xl bg-[#0B0E17]/95 border border-violet-400/30 p-3 backdrop-blur-xl shadow-2xl space-y-2"
              >
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-violet-200 inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-violet-300" />
                    <span>AI Mood</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setMoodSheetOpen(false)}
                    className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-white cursor-pointer"
                    aria-label="Close AI Mood"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <MoodPresetChips
                  pinnedMood={profile.pinnedMood}
                  activeMood={activeMood}
                  onSelectPreset={(id) => {
                    handleSelectMoodPreset(id);
                    setMoodSheetOpen(false);
                  }}
                  variant="oled"
                  testIdPrefix="nav-mood-chip"
                />
              </div>
            )}

            <nav
              aria-label="Primary Navigation"
              className="border-t border-white/[0.06] bg-black/95 backdrop-blur-xl grid grid-cols-5 items-center px-1 py-1 pb-safe"
            >
              <button
                type="button"
                data-testid="bottom-nav-home"
                onClick={() => {
                  setMoodSheetOpen(false);
                  navigateTo('home');
                }}
                className={`min-h-[50px] rounded-2xl flex flex-col items-center justify-center gap-1 transition-all duration-200 cursor-pointer ${
                  activeRoute === 'home'
                    ? 'text-[var(--urfi-accent)] bg-white/[0.06]'
                    : 'text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)]'
                }`}
              >
                <Home className="w-5 h-5" />
                <span className="text-[10px] font-medium leading-none">Home</span>
              </button>

              <button
                type="button"
                data-testid="bottom-nav-ai-mood"
                aria-expanded={moodSheetOpen}
                onClick={() => setMoodSheetOpen((v) => !v)}
                className={`min-h-[50px] rounded-2xl flex flex-col items-center justify-center gap-1 transition-all duration-200 cursor-pointer ${
                  moodSheetOpen
                    ? 'text-violet-300 bg-violet-500/15'
                    : 'text-[var(--urfi-text-muted)] hover:text-violet-200'
                }`}
              >
                <Sparkles className="w-5 h-5" />
                <span className="text-[10px] font-medium leading-none">AI Mood</span>
              </button>

              <button
                type="button"
                data-testid="bottom-nav-live-listen"
                onClick={() => {
                  setMoodSheetOpen(false);
                  void handleStartLiveListen();
                }}
                className="min-h-[54px] -mt-3 mx-1 rounded-2xl bg-gradient-to-tr from-blue-600 via-cyan-500 to-violet-500 text-white flex flex-col items-center justify-center gap-0.5 shadow-[0_0_20px_rgba(56,189,248,0.35)] border border-white/20 cursor-pointer"
                aria-label="Open Live Listen"
              >
                <AudioLines className="w-5 h-5" />
                <span className="text-[9px] font-bold leading-none">Live</span>
              </button>

              <button
                type="button"
                data-testid="bottom-nav-chats"
                onClick={() => {
                  setMoodSheetOpen(false);
                  navigateTo('chat');
                }}
                className={`min-h-[50px] rounded-2xl flex flex-col items-center justify-center gap-1 transition-all duration-200 cursor-pointer ${
                  activeRoute === 'chat'
                    ? 'text-[var(--urfi-accent)] bg-white/[0.06]'
                    : 'text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)]'
                }`}
              >
                <MessageSquare className="w-5 h-5" />
                <span className="text-[10px] font-medium leading-none">Chats</span>
              </button>

              <button
                type="button"
                data-testid="bottom-nav-settings"
                onClick={() => {
                  setMoodSheetOpen(false);
                  navigateTo('settings');
                }}
                className={`min-h-[50px] rounded-2xl flex flex-col items-center justify-center gap-1 transition-all duration-200 cursor-pointer ${
                  activeRoute === 'settings'
                    ? 'text-[var(--urfi-accent)] bg-white/[0.06]'
                    : 'text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)]'
                }`}
              >
                <Settings className="w-5 h-5" />
                <span className="text-[10px] font-medium leading-none">Settings</span>
              </button>
            </nav>
          </div>
        )}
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
                    Tasks, Alarms &amp; Reminders
                  </h2>
                  <p className="text-xs text-[var(--urfi-text-muted)]">
                    Daily tasks, local alarms aur reminders manage karein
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
                profile={profile}
                tasks={tasks}
                onTasksChange={handleTasksChange}
                alarms={alarms}
                onAlarmsChange={handleAlarmsChange}
                reminders={reminders}
                onRemindersChange={handleRemindersChange}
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

      <MobileActionModal
        action={pendingMobileAction}
        contacts={quickContacts}
        permissionConsents={permissionConsents}
        language={profile.language}
        voice={normalizeFemaleVoiceName(profile.voice || 'Sulafat')}
        onUpdateAction={(updated) => setPendingMobileAction(updated)}
        onUpdatePermissionConsent={handleUpdatePermissionConsent}
        onSaveQuickContact={handleSaveQuickContact}
        onLogAction={handleLogMobileAction}
        onUpdateActionLog={handleUpdateMobileActionLog}
        onActionResultNotice={(noticeText) => {
          setVoiceReply(noticeText);
          appendMessagesToConversation([
            { id: `${Date.now()}-ma`, role: 'assistant', text: noticeText, timestamp: Date.now() },
          ]);
        }}
        onSummarizeNotifications={(summaryPrompt) => void handleSubmitHomePrompt(summaryPrompt)}
        onClose={() => setPendingMobileAction(null)}
      />
    </div>
  );
};

export default App;
