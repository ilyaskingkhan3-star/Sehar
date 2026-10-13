import { MemoryItem } from '../types';

const MEMORY_STORAGE_KEY = 'urfi_user_memories';
const MEMORY_ENABLED_KEY = 'urfi_memory_enabled';

export function isMemoryEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  const val = localStorage.getItem(MEMORY_ENABLED_KEY);
  return val === null ? true : val === 'true';
}

export function setMemoryEnabled(enabled: boolean): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(MEMORY_ENABLED_KEY, String(enabled));
  }
}

export function getStoredMemories(): MemoryItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(MEMORY_STORAGE_KEY);
    if (!raw) {
      // Seed initial helpful non-sensitive default preference memory
      const defaults: MemoryItem[] = [
        {
          id: 'mem-default-1',
          key: 'Language Preference',
          value: 'Prefers natural conversational Roman Urdu and Pakistani Urdu',
          category: 'preference',
          createdAt: Date.now() - 86400000,
          updatedAt: Date.now() - 86400000,
        },
        {
          id: 'mem-default-2',
          key: 'Communication Style',
          value: 'Values concise, direct, intelligent answers without robotic filler',
          category: 'preference',
          createdAt: Date.now() - 86400000,
          updatedAt: Date.now() - 86400000,
        }
      ];
      saveStoredMemories(defaults);
      return defaults;
    }
    return JSON.parse(raw);
  } catch (e) {
    console.warn('Failed to load stored memories', e);
    return [];
  }
}

export function saveStoredMemories(items: MemoryItem[]): void {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(items));
    } catch (e) {
      console.warn('Failed to save memories', e);
    }
  }
}

export function addMemoryItem(key: string, value: string, category: MemoryItem['category'] = 'preference'): MemoryItem {
  const current = getStoredMemories();
  const newItem: MemoryItem = {
    id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    key: key.trim(),
    value: value.trim(),
    category,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  const updated = [newItem, ...current];
  saveStoredMemories(updated);
  return newItem;
}

export function updateMemoryItem(id: string, key: string, value: string): void {
  const current = getStoredMemories();
  const updated = current.map(item => item.id === id ? { ...item, key: key.trim(), value: value.trim(), updatedAt: Date.now() } : item);
  saveStoredMemories(updated);
}

export function removeMemoryItem(id: string): void {
  const current = getStoredMemories();
  const filtered = current.filter(item => item.id !== id);
  saveStoredMemories(filtered);
}

export function clearMemories(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(MEMORY_STORAGE_KEY);
  }
}

export function formatMemoriesForPrompt(): string {
  if (!isMemoryEnabled()) return '';
  const memories = getStoredMemories();
  if (!memories.length) return '';

  const lines = memories.map(m => `- ${m.key}: ${m.value}`).join('\n');
  return `\nACTIVE STORED USER MEMORIES & PREFERENCES (Non-sensitive context):\n${lines}\nNote: Never claim you remember something unless it is explicitly listed above or stored by the user.\n`;
}

export const memoryService = {
  isMemoryEnabled,
  setMemoryEnabled,
  getStoredMemories,
  saveStoredMemories,
  addMemoryItem,
  updateMemoryItem,
  removeMemoryItem,
  clearMemories,
  formatMemoriesForPrompt,
  getPromptInjection: (): string => formatMemoriesForPrompt(),
  detectMemoryIntent: (prompt: string): { text: string; category?: MemoryItem['category'] } | null => {
    if (!isMemoryEnabled() || !prompt) return null;
    const trimmed = prompt.trim();
    const patterns = [
      /(?:remember\s+(?:that\s+)?|yaad\s+rakhna\s+(?:ke\s+)?|note\s+(?:that\s+)?)(.+)/i,
      /(?:meri\s+favourite|my\s+favorite|my\s+favourite)\s+(.+)/i,
      /(?:mujhe\s+pasand\s+hai|i\s+like|i\s+prefer)\s+(.+)/i,
      /(?:mera\s+naam|my\s+name\s+is)\s+(.+)/i,
    ];

    for (const pattern of patterns) {
      const match = trimmed.match(pattern);
      if (match && match[1]) {
        const text = match[1].trim().replace(/[.!?]+$/, '');
        let category: MemoryItem['category'] = 'preference';
        if (/naam|name/i.test(prompt)) category = 'personal';
        else if (/pasand|prefer|like|favourite|favorite/i.test(prompt)) category = 'preference';
        else category = 'context';
        return { text, category };
      }
    }
    return null;
  },
  addMemory: (text: string, category: MemoryItem['category'] = 'preference', source: string = 'manual'): MemoryItem => {
    const parts = text.split(/[:=]|is\s+|hai\s+/i);
    const key = parts.length > 1 ? parts[0].trim() : 'Preference';
    const val = parts.length > 1 ? parts.slice(1).join(' ').trim() : text.trim();
    return addMemoryItem(key || 'Note', val || text, category);
  }
};

export default memoryService;
