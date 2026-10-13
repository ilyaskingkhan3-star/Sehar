import { UrfiMoodType } from '../types';

export type ThemeId = 'ilyas-cyber' | 'neural-aurora' | 'dynamic-mood' | 'time-of-day' | 'urfi-futuristic' | 'dark' | 'light' | 'sunset-gold' | 'cyber-violet';

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  subtitle: string;
  badge: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  darkColor: string;
  glowColor: string;
  glowStrong: string;
  personality: string;
  isLight?: boolean;
  isDynamicMood?: boolean;
  isTimeOfDay?: boolean;
  previewColors: string[];
}

export interface MoodThemePalette {
  mood: UrfiMoodType;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  darkColor: string;
  glowColor: string;
  glowStrong: string;
  glowSoft: string;
  border: string;
  borderSubtle: string;
  bgSubtle: string;
  bgGlass: string;
  bgPanel: string;
  pageBg: string;
  textLight: string;
  textMid: string;
  badgeBg: string;
  gridDot: string;
  title: string;
  subtitle: string;
  romanUrdu: string;
}

export const MOOD_THEME_PALETTES: Record<UrfiMoodType, MoodThemePalette> = {
  cheerful: {
    mood: 'cheerful',
    primaryColor: '#10b981', // Vibrant Emerald
    secondaryColor: '#059669',
    accentColor: '#34d399',
    darkColor: '#064e3b',
    glowColor: 'rgba(16, 185, 129, 0.45)',
    glowStrong: 'rgba(16, 185, 129, 0.85)',
    glowSoft: 'rgba(52, 211, 153, 0.25)',
    border: 'rgba(16, 185, 129, 0.35)',
    borderSubtle: 'rgba(16, 185, 129, 0.15)',
    bgSubtle: 'rgba(16, 185, 129, 0.08)',
    bgGlass: 'rgba(4, 22, 16, 0.82)',
    bgPanel: 'rgba(3, 16, 12, 0.94)',
    pageBg: '#02120b',
    textLight: '#ecfdf5',
    textMid: '#6ee7b7',
    badgeBg: 'rgba(16, 185, 129, 0.18)',
    gridDot: '#10b981',
    title: 'Emerald Bloom',
    subtitle: 'Vibrant Emerald Energy',
    romanUrdu: 'Khush-Gawaar (Emerald)',
  },
  happy: {
    mood: 'happy',
    primaryColor: '#10b981', // Vibrant Emerald
    secondaryColor: '#059669',
    accentColor: '#34d399',
    darkColor: '#064e3b',
    glowColor: 'rgba(16, 185, 129, 0.45)',
    glowStrong: 'rgba(16, 185, 129, 0.85)',
    glowSoft: 'rgba(52, 211, 153, 0.25)',
    border: 'rgba(16, 185, 129, 0.35)',
    borderSubtle: 'rgba(16, 185, 129, 0.15)',
    bgSubtle: 'rgba(16, 185, 129, 0.08)',
    bgGlass: 'rgba(4, 22, 16, 0.82)',
    bgPanel: 'rgba(3, 16, 12, 0.94)',
    pageBg: '#02120b',
    textLight: '#ecfdf5',
    textMid: '#6ee7b7',
    badgeBg: 'rgba(16, 185, 129, 0.18)',
    gridDot: '#10b981',
    title: 'Emerald Bloom',
    subtitle: 'Vibrant Emerald Radiance',
    romanUrdu: 'Khush (Emerald)',
  },
  concerned: {
    mood: 'concerned',
    primaryColor: '#f43f5e', // Soft Rose / Protective Coral Rose
    secondaryColor: '#e11d48',
    accentColor: '#fb7185',
    darkColor: '#881337',
    glowColor: 'rgba(244, 63, 94, 0.5)',
    glowStrong: 'rgba(244, 63, 94, 0.85)',
    glowSoft: 'rgba(251, 113, 133, 0.25)',
    border: 'rgba(244, 63, 94, 0.35)',
    borderSubtle: 'rgba(244, 63, 94, 0.15)',
    bgSubtle: 'rgba(244, 63, 94, 0.08)',
    bgGlass: 'rgba(26, 8, 14, 0.82)',
    bgPanel: 'rgba(20, 6, 11, 0.94)',
    pageBg: '#130408',
    textLight: '#fff1f2',
    textMid: '#fda4af',
    badgeBg: 'rgba(244, 63, 94, 0.18)',
    gridDot: '#f43f5e',
    title: 'Protective Rose',
    subtitle: 'Soft Rose Compassion',
    romanUrdu: 'Fikarmand (Soft Rose)',
  },
  analytical: {
    mood: 'analytical',
    primaryColor: '#06b6d4', // Crisp Laser Cyan
    secondaryColor: '#0284c7',
    accentColor: '#22d3ee',
    darkColor: '#0e7490',
    glowColor: 'rgba(6, 182, 212, 0.45)',
    glowStrong: 'rgba(6, 182, 212, 0.85)',
    glowSoft: 'rgba(34, 211, 238, 0.25)',
    border: 'rgba(6, 182, 212, 0.35)',
    borderSubtle: 'rgba(6, 182, 212, 0.15)',
    bgSubtle: 'rgba(6, 182, 212, 0.08)',
    bgGlass: 'rgba(5, 18, 26, 0.82)',
    bgPanel: 'rgba(4, 14, 20, 0.94)',
    pageBg: '#030d14',
    textLight: '#ecfeff',
    textMid: '#67e8f9',
    badgeBg: 'rgba(6, 182, 212, 0.18)',
    gridDot: '#06b6d4',
    title: 'Laser Cyan',
    subtitle: 'Crisp Precision Matrix',
    romanUrdu: 'Tajziyati (Cyan)',
  },
  empathetic: {
    mood: 'empathetic',
    primaryColor: '#a855f7', // Gentle Purple / Amethyst
    secondaryColor: '#9333ea',
    accentColor: '#c084fc',
    darkColor: '#6b21a8',
    glowColor: 'rgba(168, 85, 247, 0.45)',
    glowStrong: 'rgba(168, 85, 247, 0.85)',
    glowSoft: 'rgba(192, 132, 252, 0.25)',
    border: 'rgba(168, 85, 247, 0.35)',
    borderSubtle: 'rgba(168, 85, 247, 0.15)',
    bgSubtle: 'rgba(168, 85, 247, 0.08)',
    bgGlass: 'rgba(20, 9, 30, 0.82)',
    bgPanel: 'rgba(15, 7, 24, 0.94)',
    pageBg: '#0f0518',
    textLight: '#faf5ff',
    textMid: '#d8b4fe',
    badgeBg: 'rgba(168, 85, 247, 0.18)',
    gridDot: '#a855f7',
    title: 'Psionic Amethyst',
    subtitle: 'Gentle Violet Resonance',
    romanUrdu: 'Hamdardana (Violet)',
  },
  creative: {
    mood: 'creative',
    primaryColor: '#f59e0b', // Radiant Amber / Solar Gold
    secondaryColor: '#d97706',
    accentColor: '#fbbf24',
    darkColor: '#b45309',
    glowColor: 'rgba(245, 158, 11, 0.5)',
    glowStrong: 'rgba(251, 191, 36, 0.85)',
    glowSoft: 'rgba(251, 191, 36, 0.25)',
    border: 'rgba(245, 158, 11, 0.35)',
    borderSubtle: 'rgba(245, 158, 11, 0.15)',
    bgSubtle: 'rgba(245, 158, 11, 0.08)',
    bgGlass: 'rgba(26, 16, 6, 0.82)',
    bgPanel: 'rgba(20, 12, 5, 0.94)',
    pageBg: '#140c04',
    textLight: '#fffbeb',
    textMid: '#fde68a',
    badgeBg: 'rgba(245, 158, 11, 0.18)',
    gridDot: '#f59e0b',
    title: 'Solar Flare',
    subtitle: 'Radiant Gold Inspiration',
    romanUrdu: 'Takhleeqi (Amber Gold)',
  },
  focused: {
    mood: 'focused',
    primaryColor: '#3b82f6', // Sharp Electric Blue
    secondaryColor: '#1d4ed8',
    accentColor: '#60a5fa',
    darkColor: '#1e3a8a',
    glowColor: 'rgba(59, 130, 246, 0.45)',
    glowStrong: 'rgba(59, 130, 246, 0.85)',
    glowSoft: 'rgba(96, 165, 250, 0.25)',
    border: 'rgba(59, 130, 246, 0.35)',
    borderSubtle: 'rgba(59, 130, 246, 0.15)',
    bgSubtle: 'rgba(59, 130, 246, 0.08)',
    bgGlass: 'rgba(8, 15, 32, 0.82)',
    bgPanel: 'rgba(6, 11, 24, 0.94)',
    pageBg: '#040918',
    textLight: '#eff6ff',
    textMid: '#93c5fd',
    badgeBg: 'rgba(59, 130, 246, 0.18)',
    gridDot: '#3b82f6',
    title: 'Cobalt Focus',
    subtitle: 'Electric Blue Determination',
    romanUrdu: 'Pur-Azm (Electric Blue)',
  },
  serene: {
    mood: 'serene',
    primaryColor: '#14b8a6', // Tranquil Teal
    secondaryColor: '#0f766e',
    accentColor: '#2dd4bf',
    darkColor: '#115e59',
    glowColor: 'rgba(20, 184, 166, 0.45)',
    glowStrong: 'rgba(20, 184, 166, 0.85)',
    glowSoft: 'rgba(45, 212, 191, 0.25)',
    border: 'rgba(20, 184, 166, 0.35)',
    borderSubtle: 'rgba(20, 184, 166, 0.15)',
    bgSubtle: 'rgba(20, 184, 166, 0.08)',
    bgGlass: 'rgba(5, 22, 20, 0.82)',
    bgPanel: 'rgba(3, 17, 15, 0.94)',
    pageBg: '#021310',
    textLight: '#f0fdfa',
    textMid: '#5eead4',
    badgeBg: 'rgba(20, 184, 166, 0.18)',
    gridDot: '#14b8a6',
    title: 'Tranquil Tide',
    subtitle: 'Peaceful Teal Equilibrium',
    romanUrdu: 'Pursukoon (Teal)',
  },
  neutral: {
    mood: 'neutral',
    primaryColor: '#0ea5e9', // Balanced Sky Blue
    secondaryColor: '#0284c7',
    accentColor: '#38bdf8',
    darkColor: '#0369a1',
    glowColor: 'rgba(14, 165, 233, 0.45)',
    glowStrong: 'rgba(14, 165, 233, 0.85)',
    glowSoft: 'rgba(56, 189, 248, 0.25)',
    border: 'rgba(14, 165, 233, 0.35)',
    borderSubtle: 'rgba(14, 165, 233, 0.15)',
    bgSubtle: 'rgba(14, 165, 233, 0.08)',
    bgGlass: 'rgba(7, 16, 28, 0.82)',
    bgPanel: 'rgba(5, 12, 22, 0.94)',
    pageBg: '#040d16',
    textLight: '#f0f9ff',
    textMid: '#7dd3fc',
    badgeBg: 'rgba(14, 165, 233, 0.18)',
    gridDot: '#0ea5e9',
    title: 'Equilibrium',
    subtitle: 'Balanced Sky Harmonic',
    romanUrdu: 'Mutawazan (Sky Blue)',
  },
};

export const THEMES: Record<ThemeId, ThemeConfig> = {
  'ilyas-cyber': {
    id: 'ilyas-cyber',
    name: 'ILYAS AI Cyber-Tech',
    subtitle: 'Deep Navy & Electric Cyan',
    badge: 'Signature AI',
    primaryColor: '#00BFFF', // Electric Blue Neon
    secondaryColor: '#00E5FF', // Cyan Neon
    accentColor: '#7C4DFF', // Subtle Purple Glow
    darkColor: '#0B1020', // Secondary Background
    glowColor: 'rgba(0, 191, 255, 0.45)',
    glowStrong: 'rgba(0, 229, 255, 0.85)',
    personality: 'Sleek dark futuristic cyber-tech theme with deep black/navy background, electric blue and cyan neon accents, subtle purple glow, and glassmorphism panels.',
    previewColors: ['#00BFFF', '#00E5FF', '#7C4DFF', '#050816'],
  },
  'dynamic-mood': {
    id: 'dynamic-mood',
    name: 'Dynamic Mood Theme',
    subtitle: 'Emotion-Adaptive Neural Palette',
    badge: 'Adaptive Live',
    primaryColor: '#10b981', // Dynamically shifts with mood (Emerald, Rose, Cyan, etc.)
    secondaryColor: '#059669',
    accentColor: '#34d399',
    darkColor: '#064e3b',
    glowColor: 'rgba(16, 185, 129, 0.45)',
    glowStrong: 'rgba(16, 185, 129, 0.85)',
    personality: 'Fluid emotion-adaptive interface that automatically shifts its overall accent color palette and glow matrix in real time to match URFI\'s currently detected emotional state (e.g. vibrant emerald for cheerful, soft rose for concerned).',
    isDynamicMood: true,
    previewColors: ['#10b981', '#f43f5e', '#a855f7', '#06b6d4'],
  },
  'neural-aurora': {
    id: 'neural-aurora',
    name: 'Neural Aurora',
    subtitle: 'Futuristic AI',
    badge: 'Neural Aurora',
    primaryColor: '#00f0ff',
    secondaryColor: '#a855f7',
    accentColor: '#c084fc',
    darkColor: '#050811',
    glowColor: 'rgba(0, 240, 255, 0.35)',
    glowStrong: 'rgba(0, 240, 255, 0.7)',
    personality: 'Next-generation AI interface with midnight-black depth, electric cyan, and soft violet aurora.',
    previewColors: ['#00f0ff', '#a855f7', '#050811', '#080d1e'],
  },
  'urfi-futuristic': {
    id: 'urfi-futuristic',
    name: 'URFI Futuristic',
    subtitle: 'Cybernetic Neon Pulse',
    badge: 'Signature',
    primaryColor: '#22d3ee',
    secondaryColor: '#06b6d4',
    accentColor: '#0891b2',
    darkColor: '#0e7490',
    glowColor: 'rgba(6, 182, 212, 0.5)',
    glowStrong: 'rgba(34, 211, 238, 0.8)',
    personality: 'Futuristic AI assistant with neon cyan glowing accents and dark navy matrix.',
    previewColors: ['#22d3ee', '#06b6d4', '#0891b2', '#020617'],
  },
  'dark': {
    id: 'dark',
    name: 'Dark Mode',
    subtitle: 'Minimal Deep Slate',
    badge: 'Stealth',
    primaryColor: '#38bdf8',
    secondaryColor: '#64748b',
    accentColor: '#475569',
    darkColor: '#1e293b',
    glowColor: 'rgba(56, 189, 248, 0.4)',
    glowStrong: 'rgba(56, 189, 248, 0.7)',
    personality: 'Clean, understated dark theme engineered for long nocturnal sessions.',
    previewColors: ['#38bdf8', '#94a3b8', '#334155', '#090d16'],
  },
  'light': {
    id: 'light',
    name: 'Light Mode',
    subtitle: 'Crisp High-Contrast Daylight',
    badge: 'Clean Day',
    primaryColor: '#0284c7',
    secondaryColor: '#0369a1',
    accentColor: '#075985',
    darkColor: '#e0f2fe',
    glowColor: 'rgba(2, 132, 199, 0.25)',
    glowStrong: 'rgba(2, 132, 199, 0.5)',
    personality: 'Bright, highly legible daytime interface with cool sapphire highlights.',
    isLight: true,
    previewColors: ['#0284c7', '#38bdf8', '#e2e8f0', '#f8fafc'],
  },
  'sunset-gold': {
    id: 'sunset-gold',
    name: 'Sunset Gold',
    subtitle: 'Solar Radiance & Warm Energy',
    badge: 'Solar Core',
    primaryColor: '#fbbf24',
    secondaryColor: '#f59e0b',
    accentColor: '#d97706',
    darkColor: '#b45309',
    glowColor: 'rgba(245, 158, 11, 0.5)',
    glowStrong: 'rgba(251, 191, 36, 0.8)',
    personality: 'Warm, empathetic, and invigorating with amber solar waveforms.',
    previewColors: ['#fbbf24', '#f59e0b', '#d97706', '#1a120b'],
  },
  'cyber-violet': {
    id: 'cyber-violet',
    name: 'Cyber Violet',
    subtitle: 'Deep Psionic & Synthwave Matrix',
    badge: 'Psionic Matrix',
    primaryColor: '#c084fc',
    secondaryColor: '#a855f7',
    accentColor: '#9333ea',
    darkColor: '#7e22ce',
    glowColor: 'rgba(168, 85, 247, 0.5)',
    glowStrong: 'rgba(192, 132, 252, 0.8)',
    personality: 'Mysterious, visionary, and hyper-intuitive with neon amethyst pulses.',
    previewColors: ['#c084fc', '#a855f7', '#9333ea', '#170e26'],
  },
  'time-of-day': {
    id: 'time-of-day',
    name: 'Time-of-Day Mode',
    subtitle: 'Neural Aurora (Day) ↔ Sunset Gold (Evening)',
    badge: 'Circadian Auto',
    primaryColor: '#00f0ff',
    secondaryColor: '#fbbf24',
    accentColor: '#a855f7',
    darkColor: '#030611',
    glowColor: 'rgba(0, 240, 255, 0.45)',
    glowStrong: 'rgba(251, 191, 36, 0.85)',
    personality: 'Circadian smart mode: din ke auqat (06:00–16:59) mein Neural Aurora aur shaam ke auqat (17:00–05:59) mein Sunset Gold khud-ba-khud activate hoti hai.',
    isTimeOfDay: true,
    previewColors: ['#00f0ff', '#a855f7', '#fbbf24', '#f59e0b'],
  },
};

export const DEFAULT_THEME: ThemeId = 'ilyas-cyber';

export type TimeOfDayPhase = 'day' | 'evening';
export type TimeOfDayThemeId = 'neural-aurora' | 'sunset-gold';

export interface TimeOfDayInfo {
  phase: TimeOfDayPhase;
  resolvedTheme: TimeOfDayThemeId;
  currentHour: number;
  timeString: string;
  nextTransition: string;
  isSimulated: boolean;
  previewMode: 'auto' | 'day' | 'evening';
  eveningStartHour: number;
  morningStartHour: number;
}

let timeOfDayPreviewMode: 'auto' | 'day' | 'evening' = (() => {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem('urfi_time_of_day_preview') as 'auto' | 'day' | 'evening';
    if (saved === 'day' || saved === 'evening') return saved;
  }
  return 'auto';
})();

const timeOfDayListeners = new Set<(info: TimeOfDayInfo) => void>();

export function getTimeOfDayPreview(): 'auto' | 'day' | 'evening' {
  return timeOfDayPreviewMode;
}

export function setTimeOfDayPreview(mode: 'auto' | 'day' | 'evening'): void {
  timeOfDayPreviewMode = mode;
  if (typeof window !== 'undefined') {
    if (mode === 'auto') {
      localStorage.removeItem('urfi_time_of_day_preview');
    } else {
      localStorage.setItem('urfi_time_of_day_preview', mode);
    }
  }
  notifyTimeOfDayListeners();
  if (getStoredTheme() === 'time-of-day') {
    applyThemeToDocument('time-of-day');
  }
}

export function getTimeOfDayPhase(date = new Date()): TimeOfDayPhase {
  if (timeOfDayPreviewMode === 'day') return 'day';
  if (timeOfDayPreviewMode === 'evening') return 'evening';
  const hour = date.getHours();
  return (hour >= 17 || hour < 6) ? 'evening' : 'day';
}

export function getTimeOfDayResolvedTheme(date = new Date()): TimeOfDayThemeId {
  return getTimeOfDayPhase(date) === 'evening' ? 'sunset-gold' : 'neural-aurora';
}

export function getTimeOfDayInfo(customDate = new Date()): TimeOfDayInfo {
  const isSimulated = timeOfDayPreviewMode !== 'auto';
  const phase = getTimeOfDayPhase(customDate);
  const resolvedTheme = phase === 'evening' ? 'sunset-gold' : 'neural-aurora';
  const hour = customDate.getHours();

  const timeString = customDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const nextTransition = phase === 'day' 
    ? 'Shaam 5:00 PM par Sunset Gold activate hogi' 
    : 'Subah 6:00 AM par Neural Aurora activate hogi';

  return {
    phase,
    resolvedTheme,
    currentHour: hour,
    timeString,
    nextTransition,
    isSimulated,
    previewMode: timeOfDayPreviewMode,
    eveningStartHour: 17,
    morningStartHour: 6,
  };
}

export function subscribeToTimeOfDay(listener: (info: TimeOfDayInfo) => void): () => void {
  timeOfDayListeners.add(listener);
  // Emit immediately
  listener(getTimeOfDayInfo());
  return () => {
    timeOfDayListeners.delete(listener);
  };
}

export function notifyTimeOfDayListeners(): void {
  const info = getTimeOfDayInfo();
  timeOfDayListeners.forEach(listener => {
    try {
      listener(info);
    } catch (e) {
      console.warn('Error in timeOfDay listener', e);
    }
  });
}

// Background circadian ticker (runs every 30 seconds)
if (typeof window !== 'undefined') {
  let lastPhase = getTimeOfDayPhase();
  setInterval(() => {
    const currentPhase = getTimeOfDayPhase();
    if (currentPhase !== lastPhase || timeOfDayPreviewMode === 'auto') {
      lastPhase = currentPhase;
      notifyTimeOfDayListeners();
      if (getStoredTheme() === 'time-of-day') {
        applyThemeToDocument('time-of-day');
      }
    }
  }, 30000);
}

export function getStoredTheme(): ThemeId {
  if (typeof window === 'undefined') return DEFAULT_THEME;
  const stored = localStorage.getItem('urfi_theme') as ThemeId;
  if (stored && THEMES[stored]) {
    return stored;
  }
  // Backwards compatibility for 'neon-cyan'
  if (stored === ('neon-cyan' as any)) return 'urfi-futuristic';
  return DEFAULT_THEME;
}

export function saveStoredTheme(theme: ThemeId): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem('urfi_theme', theme);
  }
}

/**
 * Returns the effective theme configuration, factoring in active mood or time-of-day if selected.
 */
export function getEffectiveThemeConfig(theme: ThemeId, mood?: UrfiMoodType, customDate?: Date): ThemeConfig {
  const base = THEMES[theme] || THEMES[DEFAULT_THEME];
  
  if (theme === 'time-of-day') {
    const info = getTimeOfDayInfo(customDate);
    const isEvening = info.phase === 'evening';
    const resolvedConfig = THEMES[info.resolvedTheme];

    return {
      ...resolvedConfig,
      id: 'time-of-day',
      name: isEvening ? 'Time-of-Day (Sunset Gold)' : 'Time-of-Day (Neural Aurora)',
      subtitle: isEvening 
        ? `Shaam Ka Waqt · Sunset Gold Active (${info.timeString})`
        : `Din Ka Waqt · Neural Aurora Active (${info.timeString})`,
      badge: isEvening ? 'Evening · Sunset Gold' : 'Day · Neural Aurora',
      personality: isEvening
        ? `Circadian mode active: Shaam ke auqat hain, URFI ne warm Sunset Gold theme laga di hai. (${info.nextTransition}).`
        : `Circadian mode active: Din ke auqat hain, URFI ne vibrant Neural Aurora theme laga di hai. (${info.nextTransition}).`,
      previewColors: isEvening
        ? ['#fbbf24', '#f59e0b', '#d97706', '#140d07']
        : ['#00f0ff', '#a855f7', '#c084fc', '#030611'],
      isTimeOfDay: true,
    };
  }

  if (theme === 'dynamic-mood') {
    const activeMood = mood || 'neutral';
    const palette = MOOD_THEME_PALETTES[activeMood] || MOOD_THEME_PALETTES.neutral;
    return {
      ...base,
      name: 'Dynamic Mood Theme',
      subtitle: `${palette.title} (${activeMood.toUpperCase()})`,
      badge: `Mood: ${activeMood.toUpperCase()}`,
      primaryColor: palette.primaryColor,
      secondaryColor: palette.secondaryColor,
      accentColor: palette.accentColor,
      darkColor: palette.darkColor,
      glowColor: palette.glowColor,
      glowStrong: palette.glowStrong,
      personality: `Live mood reactive: currently morphing to "${palette.title}" with responsive accent shifting.`,
      previewColors: [palette.primaryColor, palette.secondaryColor, palette.accentColor, palette.pageBg],
    };
  }
  return base;
}

export function applyThemeToDocument(theme: ThemeId, mood?: UrfiMoodType): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  // Handle Time-of-Day Theme Mode
  if (theme === 'time-of-day') {
    const info = getTimeOfDayInfo();
    const resolvedTheme = info.resolvedTheme;
    const isEvening = info.phase === 'evening';

    root.setAttribute('data-theme', resolvedTheme);
    root.setAttribute('data-theme-mode', 'time-of-day');
    root.setAttribute('data-time-phase', isEvening ? 'evening' : 'day');
    root.classList.remove('light');
    root.classList.add('dark');

    // Dynamic root injection to guarantee immediate atomic transitions across all screens
    const effective = getEffectiveThemeConfig('time-of-day', mood);
    root.style.setProperty('--theme-primary', effective.primaryColor);
    root.style.setProperty('--theme-secondary', effective.secondaryColor);
    root.style.setProperty('--theme-accent', effective.accentColor);
    root.style.setProperty('--theme-dark', effective.darkColor);
    root.style.setProperty('--theme-glow', effective.glowColor);
    root.style.setProperty('--theme-glow-strong', effective.glowStrong);

    if (resolvedTheme === 'sunset-gold') {
      root.style.setProperty('--theme-page-bg', '#140d07');
      root.style.setProperty('--theme-page-text', '#fef3c7');
      root.style.setProperty('--theme-grid-dot', '#f59e0b');
      root.style.setProperty('--theme-bg-glass', 'rgba(26, 18, 10, 0.75)');
      root.style.setProperty('--theme-bg-panel', 'rgba(26, 18, 10, 0.9)');
      root.style.setProperty('--theme-border', 'rgba(245, 158, 11, 0.3)');
      root.style.setProperty('--theme-border-subtle', 'rgba(245, 158, 11, 0.15)');
      root.style.setProperty('--theme-badge-bg', 'rgba(245, 158, 11, 0.15)');
      root.style.setProperty('--theme-text-light', '#fef3c7');
      root.style.setProperty('--theme-text-mid', '#fde68a');
    } else {
      root.style.setProperty('--theme-page-bg', '#030611');
      root.style.setProperty('--theme-page-text', '#f0fdfa');
      root.style.setProperty('--theme-grid-dot', '#00f0ff');
      root.style.setProperty('--theme-bg-glass', 'rgba(5, 8, 20, 0.82)');
      root.style.setProperty('--theme-bg-panel', 'rgba(5, 8, 20, 0.94)');
      root.style.setProperty('--theme-border', 'rgba(0, 240, 255, 0.25)');
      root.style.setProperty('--theme-border-subtle', 'rgba(168, 85, 247, 0.15)');
      root.style.setProperty('--theme-badge-bg', 'rgba(0, 240, 255, 0.12)');
      root.style.setProperty('--theme-text-light', '#f0fdfa');
      root.style.setProperty('--theme-text-mid', '#38bdf8');
    }
    return;
  }

  // Not Time-of-Day: remove mode attributes
  root.removeAttribute('data-theme-mode');
  root.removeAttribute('data-time-phase');
  root.setAttribute('data-theme', theme);

  if (theme === 'light') {
    root.classList.remove('dark');
    root.classList.add('light');
  } else {
    root.classList.remove('light');
    root.classList.add('dark');
  }

  // Handle Dynamic Mood Accent Color Palette
  if (theme === 'dynamic-mood') {
    const activeMood = mood || 'neutral';
    const palette = MOOD_THEME_PALETTES[activeMood] || MOOD_THEME_PALETTES.neutral;

    root.style.setProperty('--theme-primary', palette.primaryColor);
    root.style.setProperty('--theme-secondary', palette.secondaryColor);
    root.style.setProperty('--theme-accent', palette.accentColor);
    root.style.setProperty('--theme-dark', palette.darkColor);
    root.style.setProperty('--theme-glow', palette.glowColor);
    root.style.setProperty('--theme-glow-strong', palette.glowStrong);
    root.style.setProperty('--theme-glow-soft', palette.glowSoft);
    root.style.setProperty('--theme-border', palette.border);
    root.style.setProperty('--theme-border-subtle', palette.borderSubtle);
    root.style.setProperty('--theme-bg-subtle', palette.bgSubtle);
    root.style.setProperty('--theme-bg-glass', palette.bgGlass);
    root.style.setProperty('--theme-bg-panel', palette.bgPanel);
    root.style.setProperty('--theme-page-bg', palette.pageBg);
    root.style.setProperty('--theme-page-text', palette.textLight);
    root.style.setProperty('--theme-grid-dot', palette.gridDot);
    root.style.setProperty('--theme-badge-bg', palette.badgeBg);
    root.style.setProperty('--theme-text-light', palette.textLight);
    root.style.setProperty('--theme-text-mid', palette.textMid);
  } else {
    // Clean up dynamic root inline overrides so CSS class data-theme takes over cleanly
    const dynamicVars = [
      '--theme-primary',
      '--theme-secondary',
      '--theme-accent',
      '--theme-dark',
      '--theme-glow',
      '--theme-glow-strong',
      '--theme-glow-soft',
      '--theme-border',
      '--theme-border-subtle',
      '--theme-bg-subtle',
      '--theme-bg-glass',
      '--theme-bg-panel',
      '--theme-page-bg',
      '--theme-page-text',
      '--theme-grid-dot',
      '--theme-badge-bg',
      '--theme-text-light',
      '--theme-text-mid',
    ];
    dynamicVars.forEach(v => root.style.removeProperty(v));
  }
}

