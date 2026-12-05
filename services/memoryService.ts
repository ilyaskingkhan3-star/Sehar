const MEMORY_ENABLED_KEY = 'urfi_memory_enabled';
const MEMORIES_STORAGE_KEY = 'urfi_user_memories';

export interface MemoryItem {
  id: string;
  text: string;
  createdAt: number;
}

export function isMemoryEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const val = localStorage.getItem(MEMORY_ENABLED_KEY);
    if (val === 'false') return false;
  } catch {}
  return true;
}

export function setMemoryEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(MEMORY_ENABLED_KEY, String(enabled));
  } catch {}
}

export function getMemories(): MemoryItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(MEMORIES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

export function saveMemories(items: MemoryItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(MEMORIES_STORAGE_KEY, JSON.stringify(items));
  } catch {}
}

export function clearMemories(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(MEMORIES_STORAGE_KEY);
  } catch {}
}
