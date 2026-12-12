import { UserProfile, Note, Task, Reminder, Alarm, Conversation } from '../types';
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
};

export const DEFAULT_PROFILE: UserProfile = {
  name: 'Ilyas',
  nickname: 'Khan',
  avatarUrl: '/assets/aistudio/VEGA_1793907685236_2ab4c2ef.jpg',
  language: 'roman-ur',
  voice: 'Kore',
  theme: 'crimson-amber',
  appearanceMode: 'dark',
  accentColor: '#D6B779',
  chatBackground: 'obsidian',
  fontSize: 'medium',
  personality: 'Intelligent, caring, respectful female assistant',
  responseLength: 'balanced',
  smartResponse: true,
  conversationStyle: 'warm',
  favoriteTopics: ['Technology', 'Pakistan', 'Daily Planning', 'General Knowledge'],
  speechRate: 1.0,
  voicePitch: 1.05,
  autoSpeak: true,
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
    return {
      ...DEFAULT_PROFILE,
      ...parsed,
      notificationPrefs: {
        ...DEFAULT_PROFILE.notificationPrefs!,
        ...(parsed?.notificationPrefs || {}),
      },
    };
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
    localStorage.removeItem('urfi_theme');
    localStorage.removeItem('urfi_userName');
    localStorage.removeItem('urfi_preference');
    localStorage.removeItem('urfi_portrait_backdrop_choice');
    clearMemories();
    clearAppLockData();
  } catch {}
}
