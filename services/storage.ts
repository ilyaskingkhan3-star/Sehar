import { UserProfile, Note, Task, Reminder, Alarm, Conversation, FavoriteAnswer } from '../types';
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

export const DEFAULT_PROFILE: UserProfile = {
  name: 'Ilyas',
  nickname: 'Khan',
  avatarUrl: '/assets/aistudio/VEGA_1793907685236_2ab4c2ef.jpg',
  language: 'ur',
  voice: 'Kore',
  theme: 'navy-gold',
  appearanceMode: 'dark',
  accentColor: '#D4AF37',
  chatBackground: 'chatgpt-clean',
  fontSize: 'medium',
  personality: 'Genuine, caring, respectful Pakistani female companion',
  customInstructions: '',
  responseLength: 'balanced',
  smartResponse: true,
  conversationStyle: 'warm',
  favoriteTopics: ['Technology', 'Pakistan', 'Daily Planning', 'Social Media'],
  speechRate: 1.0,
  voicePitch: 1.05,
  autoSpeak: true,
  handsFreeContinuous: true,
  ttsEngineMode: 'auto',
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
  appLockEnabled: false,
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
      voice: FEMALE_VOICE_SET.has(parsed?.voice) ? parsed.voice : 'Kore',
      notificationPrefs: {
        ...DEFAULT_PROFILE.notificationPrefs!,
        ...(parsed?.notificationPrefs || {}),
      },
    };

    if (!localStorage.getItem(PROFILE_MIGRATION_V2_KEY)) {
      localStorage.setItem(PROFILE_MIGRATION_V2_KEY, '1');
      if (merged.accentColor === '#10A37F') merged.accentColor = '#D4AF37';
      if (merged.theme === 'dark' || (merged.theme as string) === 'chatgpt-pro') {
        merged.theme = 'navy-gold';
      }
      if (merged.language === 'roman-ur') merged.language = 'ur';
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
    localStorage.removeItem('urfi_theme');
    localStorage.removeItem('urfi_userName');
    localStorage.removeItem('urfi_preference');
    localStorage.removeItem('urfi_portrait_backdrop_choice');
    clearMemories();
    clearAppLockData();
  } catch {}
}
