import {
  UserProfile,
  Note,
  Task,
  Reminder,
  Alarm,
  Conversation,
  FavoriteAnswer,
  PermissionConsentMap,
  QuickContact,
  MobileActionLog,
} from '../types';
import { clearMemories } from './memoryService';
import { clearAppLockData } from './securityService';

const STORAGE_KEYS = {
  PROFILE: 'urfi_user_profile',
  NOTES: 'urfi_notes',
  TASKS: 'urfi_tasks',
  REMINDERS: 'urfi_reminders',
  ALARMS: 'urfi_alarms',
  CONVERSATIONS: 'urfi_conversations',
  ACTIVE_CONV_ID: 'urfi_active_conv_id',
  CACHED_MESSAGES: 'urfi_cached_messages',
  FAVORITES: 'urfi_favorite_answers',
  FEEDBACK: 'urfi_user_feedback',
  PERMISSIONS: 'urfi_permission_consents_v1',
  QUICK_CONTACTS: 'urfi_quick_contacts_v1',
  MOBILE_ACTION_LOGS: 'urfi_mobile_action_logs_v1',
};

const FEMALE_VOICE_SET = new Set([
  'Kore',
  'Aoede',
  'Zephyr',
  'Leda',
  'Sulafat',
  'Autonoe',
  'Erinome',
  'Laomedeia',
  'Sadachbia',
  'Achernar',
  'Sadaltager',
  'Callirrhoe',
  'Despina',
  'Pulcherrima',
  'Vindemiatrix',
]);

const PROFILE_MIGRATION_V2_KEY = 'urfi_navy_gold_profile_v2';
const PROFILE_MIGRATION_V3_KEY = 'urfi_roman_female_voice_v3';
const PROFILE_MIGRATION_V4_KEY = 'urfi_deep_black_emerald_profile_v4';
const PROFILE_MIGRATION_V5_KEY = 'urfi_premium_voice_v5';

export const DEFAULT_PROFILE: UserProfile = {
  name: 'Ilyas',
  nickname: 'Khan',
  avatarUrl: '/assets/aistudio/VEGA_1793907685236_2ab4c2ef.jpg',
  language: 'roman-ur',
  voice: 'Sulafat',
  theme: 'deep-black-emerald',
  appearanceMode: 'dark',
  accentColor: '#10A37F',
  chatBackground: 'obsidian',
  fontSize: 'medium',
  personality: 'Beautiful, sweet, intelligent, loving and caring Pakistani female personal AI assistant',
  customInstructions: '',
  responseLength: 'short',
  smartResponse: true,
  conversationStyle: 'warm',
  favoriteTopics: ['Technology', 'Pakistan', 'Daily Planning', 'Social Media'],
  speechRate: 0.94,
  voicePitch: 1.02,
  autoSpeak: true,
  handsFreeContinuous: true,
  ttsEngineMode: 'auto',
  liveTransportMode: 'duplex-auto',
  chatScriptMode: 'roman',
  promptRefinerMode: 'concise',
  agentMode: false,
  requireApproval: true,
  memoryEnabled: true,
  temporaryChat: false,
  notificationsEnabled: true,
  notificationPrefs: {
    alarms: true,
    reminders: true,
    assistant: true,
  },
  soundEffectsEnabled: true,
  appLockEnabled: false,
  wakeWordConfig: {
    enabled: false,
    phrase: 'Hey Urfi',
    autoConnectLive: true,
    playChime: true,
    sensitivity: 'standard',
  },
};

export function getStoredProfile(): UserProfile {
  if (typeof window === 'undefined') return DEFAULT_PROFILE;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PROFILE);
    if (!raw) return DEFAULT_PROFILE;
    const parsed = JSON.parse(raw);
    const merged: UserProfile = {
      ...DEFAULT_PROFILE,
      ...parsed,
      voice: FEMALE_VOICE_SET.has(parsed?.voice) ? parsed.voice : 'Sulafat',
      notificationPrefs: {
        ...DEFAULT_PROFILE.notificationPrefs!,
        ...(parsed?.notificationPrefs || {}),
      },
      wakeWordConfig: {
        ...DEFAULT_PROFILE.wakeWordConfig!,
        ...(parsed?.wakeWordConfig || {}),
      },
    };

    if (!localStorage.getItem(PROFILE_MIGRATION_V2_KEY)) {
      localStorage.setItem(PROFILE_MIGRATION_V2_KEY, '1');
    }

    if (!localStorage.getItem(PROFILE_MIGRATION_V3_KEY)) {
      localStorage.setItem(PROFILE_MIGRATION_V3_KEY, '1');
      if (!merged.language || merged.language === 'ur') {
        merged.language = 'roman-ur';
      }
      merged.chatScriptMode = 'roman';
      merged.ttsEngineMode = 'auto';
      merged.voice = FEMALE_VOICE_SET.has(merged.voice) ? merged.voice : 'Kore';
      if (!merged.voicePitch || merged.voicePitch < 0.95) {
        merged.voicePitch = 1.06;
      }
      localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(merged));
    }

    if (!localStorage.getItem(PROFILE_MIGRATION_V4_KEY)) {
      localStorage.setItem(PROFILE_MIGRATION_V4_KEY, '1');
      merged.theme = 'deep-black-emerald';
      merged.accentColor = '#10A37F';
      merged.chatBackground = 'obsidian';
      if (!merged.wakeWordConfig) {
        merged.wakeWordConfig = { ...DEFAULT_PROFILE.wakeWordConfig! };
      }
      localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(merged));
    }

    if (!localStorage.getItem(PROFILE_MIGRATION_V5_KEY)) {
      localStorage.setItem(PROFILE_MIGRATION_V5_KEY, '1');
      if (!merged.voice || merged.voice === 'Kore') {
        merged.voice = 'Sulafat';
      }
      if (!merged.speechRate || merged.speechRate >= 1.0) {
        merged.speechRate = 0.94;
      }
      if (!merged.voicePitch || merged.voicePitch >= 1.05) {
        merged.voicePitch = 1.02;
      }
      merged.language = 'roman-ur';
      merged.ttsEngineMode = 'auto';
      merged.responseLength = 'short';
      localStorage.setItem('urfi_selected_voice', merged.voice);
      localStorage.setItem('urfi_speech_rate', String(merged.speechRate));
      localStorage.setItem('urfi_voice_pitch', String(merged.voicePitch));
      localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(merged));
    }

    return merged;
  } catch (e) {
    console.error('Error reading profile:', e);
    return DEFAULT_PROFILE;
  }
}

export function saveStoredProfile(profile: UserProfile): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(profile));
  } catch (e) {
    console.error('Error saving profile:', e);
  }
}

export function clearStoredProfile(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_KEYS.PROFILE);
  } catch {}
}

// --- Notes ---
export function getStoredNotes(): Note[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.NOTES);
    if (!raw) {
      const initialNotes: Note[] = [
        {
          id: 'note-1',
          title: 'Khush Amdeed - URFI AI',
          content: 'Assalamualaikum Ilyas! Main aapki personal AI assistant URFI hoon. Aap mujhse Urdu, Roman Urdu, English, Hindi aur Sindhi mein baat kar sakte hain.',
          category: 'Personal',
          createdAt: Date.now() - 3600000,
          updatedAt: Date.now() - 3600000,
          pinned: true,
        },
        {
          id: 'note-2',
          title: 'Project Ideas 2026',
          content: '1. AI Voice Integration for mobile\n2. Real-time Urdu translation module\n3. Daily productivity dashboard with automated reminders',
          category: 'Work',
          createdAt: Date.now() - 7200000,
          updatedAt: Date.now() - 7200000,
        }
      ];
      localStorage.setItem(STORAGE_KEYS.NOTES, JSON.stringify(initialNotes));
      return initialNotes;
    }
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function saveStoredNotes(notes: Note[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.NOTES, JSON.stringify(notes));
  } catch {}
}

// --- Tasks ---
export function getStoredTasks(): Task[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.TASKS);
    if (!raw) {
      const initialTasks: Task[] = [
        {
          id: 'task-1',
          title: 'Morning Walk & Fitness',
          completed: true,
          priority: 'medium',
          category: 'Personal',
          createdAt: Date.now() - 86400000,
        },
        {
          id: 'task-2',
          title: 'Finalize daily project priorities',
          completed: false,
          priority: 'medium',
          category: 'Work',
          createdAt: Date.now() - 3600000,
        },
        {
          id: 'task-3',
          title: 'Backup important workspace data',
          completed: false,
          priority: 'high',
          category: 'Urgent',
          createdAt: Date.now() - 1800000,
        }
      ];
      localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(initialTasks));
      return initialTasks;
    }
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function saveStoredTasks(tasks: Task[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(tasks));
  } catch {}
}

// --- Reminders ---
export function getStoredReminders(): Reminder[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.REMINDERS);
    if (!raw) {
      const today = new Date().toISOString().split('T')[0];
      const initialReminders: Reminder[] = [
        {
          id: 'rem-1',
          title: 'Stay Hydrated',
          date: today,
          time: '16:00',
          completed: false,
          createdAt: Date.now(),
        },
        {
          id: 'rem-2',
          title: 'Evening Review',
          date: today,
          time: '18:30',
          completed: false,
          createdAt: Date.now(),
        }
      ];
      localStorage.setItem(STORAGE_KEYS.REMINDERS, JSON.stringify(initialReminders));
      return initialReminders;
    }
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function saveStoredReminders(reminders: Reminder[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.REMINDERS, JSON.stringify(reminders));
  } catch {}
}

// --- Alarms ---
export function getStoredAlarms(): Alarm[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ALARMS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStoredAlarms(alarms: Alarm[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.ALARMS, JSON.stringify(alarms));
  } catch (e) {
    console.error('Error saving alarms:', e);
  }
}

// --- Conversations & Chat History ---
export function getStoredConversations(): Conversation[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CONVERSATIONS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStoredConversations(conversations: Conversation[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.CONVERSATIONS, JSON.stringify(conversations));
  } catch {}
}

export function getActiveConversationId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(STORAGE_KEYS.ACTIVE_CONV_ID);
  } catch {
    return null;
  }
}

export function setActiveConversationId(id: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (id) {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_CONV_ID, id);
    } else {
      localStorage.removeItem(STORAGE_KEYS.ACTIVE_CONV_ID);
    }
  } catch {}
}

export function clearStoredConversations(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_KEYS.CONVERSATIONS);
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_CONV_ID);
    localStorage.removeItem(STORAGE_KEYS.CACHED_MESSAGES);
  } catch {}
}

// --- Favorite Answers ---
export function getStoredFavorites(): FavoriteAnswer[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.FAVORITES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStoredFavorites(favorites: FavoriteAnswer[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.FAVORITES, JSON.stringify(favorites));
  } catch {}
}

export interface FeedbackEntry {
  id: string;
  rating: 'helpful' | 'issue' | 'suggestion';
  message: string;
  createdAt: number;
}

export function getStoredFeedback(): FeedbackEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.FEEDBACK);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStoredFeedback(entry: Omit<FeedbackEntry, 'id' | 'createdAt'>): FeedbackEntry[] {
  const list = getStoredFeedback();
  const next: FeedbackEntry[] = [
    {
      id: `fb-${Date.now()}`,
      rating: entry.rating,
      message: entry.message,
      createdAt: Date.now(),
    },
    ...list,
  ].slice(0, 30);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEYS.FEEDBACK, JSON.stringify(next));
    } catch {}
  }
  return next;
}

export const DEFAULT_PERMISSION_CONSENTS: PermissionConsentMap = {
  microphone: false,
  contacts: false,
  notifications_read: false,
  notifications_post: false,
  phone_calls: false,
  app_launcher: false,
};

export function getStoredPermissionConsents(): PermissionConsentMap {
  if (typeof window === 'undefined') return { ...DEFAULT_PERMISSION_CONSENTS };
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PERMISSIONS);
    if (!raw) return { ...DEFAULT_PERMISSION_CONSENTS };
    return { ...DEFAULT_PERMISSION_CONSENTS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_PERMISSION_CONSENTS };
  }
}

export function saveStoredPermissionConsents(consents: PermissionConsentMap): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.PERMISSIONS, JSON.stringify(consents));
  } catch {}
}

export function getStoredQuickContacts(): QuickContact[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.QUICK_CONTACTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStoredQuickContacts(contacts: QuickContact[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.QUICK_CONTACTS, JSON.stringify(contacts));
  } catch {}
}

export function getStoredMobileActionLogs(): MobileActionLog[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.MOBILE_ACTION_LOGS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStoredMobileActionLog(entry: MobileActionLog): MobileActionLog[] {
  const existing = getStoredMobileActionLogs();
  const next = [entry, ...existing].slice(0, 40);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEYS.MOBILE_ACTION_LOGS, JSON.stringify(next));
    } catch {}
  }
  return next;
}

export function updateStoredMobileActionLog(
  id: string,
  patch: Partial<MobileActionLog>
): MobileActionLog[] {
  const existing = getStoredMobileActionLogs();
  const next = existing.map((item) => (item.id === id ? { ...item, ...patch } : item));
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEYS.MOBILE_ACTION_LOGS, JSON.stringify(next));
    } catch {}
  }
  return next;
}

export function clearAllUserData(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_KEYS.PROFILE);
    localStorage.removeItem(STORAGE_KEYS.NOTES);
    localStorage.removeItem(STORAGE_KEYS.TASKS);
    localStorage.removeItem(STORAGE_KEYS.REMINDERS);
    localStorage.removeItem(STORAGE_KEYS.ALARMS);
    localStorage.removeItem(STORAGE_KEYS.CONVERSATIONS);
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_CONV_ID);
    localStorage.removeItem(STORAGE_KEYS.CACHED_MESSAGES);
    localStorage.removeItem(STORAGE_KEYS.FAVORITES);
    localStorage.removeItem(STORAGE_KEYS.FEEDBACK);
    localStorage.removeItem(STORAGE_KEYS.PERMISSIONS);
    localStorage.removeItem(STORAGE_KEYS.QUICK_CONTACTS);
    localStorage.removeItem(STORAGE_KEYS.MOBILE_ACTION_LOGS);
    localStorage.removeItem('urfi_theme');
    localStorage.removeItem('urfi_userName');
    localStorage.removeItem('urfi_preference');
    localStorage.removeItem('urfi_portrait_backdrop_choice');
    clearMemories();
    clearAppLockData();
  } catch {}
}
