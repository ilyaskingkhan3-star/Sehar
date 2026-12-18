import { UrfiMoodType } from '../types';

export type ThemeId =
  | 'deep-black-emerald'
  | 'navy-gold'
  | 'chatgpt-pro'
  | 'holographic-cyber'
  | 'crimson-amber'
  | 'quantum-gold'
  | 'ilyas-cyber'
  | 'neural-aurora'
  | 'dynamic-mood'
  | 'urfi-futuristic'
  | 'dark'
  | 'light'
  | 'sunset-gold'
  | 'cyber-violet'
  | 'time-of-day';

export interface PortraitBackdropOption {
  id: string;
  label: string;
  url: string;
}

export const PORTRAIT_THEME_PHOTOS: PortraitBackdropOption[] = [
  {
    id: 'sunbeam',
    label: 'Sunbeam Obsidian',
    url: '/assets/aistudio/VEGA_1793907685236_2ab4c2ef.jpg',
  },
  {
    id: 'evening-street',
    label: 'Evening Amber',
    url: '/assets/aistudio/VEGA_1793912532737_75585eaa.jpg',
  },
  {
    id: 'garden-lounge',
    label: 'Golden Lounge',
    url: '/assets/aistudio/VEGA_1793912314759_29618094.jpg',
  },
];

export function getTimeOfDayInfo(): { phase: 'day' | 'evening'; hour: number } {
  const hour = new Date().getHours();
  const phase = hour >= 17 || hour < 6 ? 'evening' : 'day';
  return { phase, hour };
}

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
  previewColors: string[];
  backgroundImage?: string;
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
  'deep-black-emerald': {
    id: 'deep-black-emerald',
    name: 'Deep Black & Emerald',
    subtitle: 'Pure Obsidian Black & Luminous Emerald Glass',
    badge: 'Flagship Default',
    primaryColor: '#10A37F',
    secondaryColor: '#059669',
    accentColor: '#34D399',
    darkColor: '#050507',
    glowColor: 'rgba(16, 185, 129, 0.34)',
    glowStrong: 'rgba(16, 185, 129, 0.72)',
    personality: 'Pure deep black OLED canvas paired with sleek frosted glassmorphism and vibrant Emerald accents.',
    previewColors: ['#050507', '#0A0B0E', '#10A37F', '#34D399'],
  },
  'navy-gold': {
    id: 'navy-gold',
    name: 'Royal Navy & Gold',
    subtitle: 'Midnight Navy, Crisp White & Metallic Gold',
    badge: 'Signature Luxe',
    primaryColor: '#D4AF37',
    secondaryColor: '#B8860B',
    accentColor: '#F2D272',
    darkColor: '#0B132B',
    glowColor: 'rgba(212, 175, 55, 0.35)',
    glowStrong: 'rgba(212, 175, 55, 0.72)',
    personality: 'Premium midnight navy blue, crisp white typography, and metallic royal gold interface crafted for Ilyas.',
    previewColors: ['#0B132B', '#131E3A', '#D4AF37', '#FFFFFF'],
  },
  'chatgpt-pro': {
    id: 'chatgpt-pro',
    name: 'Navy Sapphire',
    subtitle: 'Deep Royal Navy & Warm Gold Accent',
    badge: 'Classic Navy',
    primaryColor: '#D4AF37',
    secondaryColor: '#131E3A',
    accentColor: '#F2D272',
    darkColor: '#0B132B',
    glowColor: 'rgba(212, 175, 55, 0.35)',
    glowStrong: 'rgba(212, 175, 55, 0.72)',
    personality: 'Refined deep navy surfaces paired with crisp white readability and subtle gold accents.',
    previewColors: ['#D4AF37', '#0B132B', '#131E3A', '#FFFFFF'],
  },
  'holographic-cyber': {
    id: 'holographic-cyber',
    name: 'Holographic Cyber Neon',
    subtitle: 'Cyberpunk Neon Pink, Cyan & Deep Void Black',
    badge: 'Ultra Next-Gen',
    primaryColor: '#FF2A85', // Neon Pink
    secondaryColor: '#00F0FF', // Cyan Glow
    accentColor: '#7000FF', // Electric Violet
    darkColor: '#070510',
    glowColor: 'rgba(255, 42, 133, 0.55)',
    glowStrong: 'rgba(0, 240, 255, 0.95)',
    personality: 'Ultra-modern cyberpunk holographic theme with striking neon pink, electric cyan glow, deep void black background, and futuristic glass panels.',
    previewColors: ['#FF2A85', '#00F0FF', '#7000FF', '#070510'],
  },
  'crimson-amber': {
    id: 'crimson-amber',
    name: 'URFI Champagne Luxe',
    subtitle: 'Champagne Gold & Natural Portrait',
    badge: 'Portrait HD',
    primaryColor: '#E6C27A',
    secondaryColor: '#C59648',
    accentColor: '#F6E2B3',
    darkColor: '#16110D',
    glowColor: 'rgba(230, 194, 122, 0.34)',
    glowStrong: 'rgba(230, 194, 122, 0.65)',
    personality: 'Sharp HD portrait showcase with warm champagne gold accents and natural lighting.',
    previewColors: ['#E6C27A', '#C59648', '#F6E2B3', '#16110D'],
    backgroundImage: '/assets/aistudio/VEGA_1793907685236_2ab4c2ef.jpg',
  },
  'quantum-gold': {
    id: 'quantum-gold',
    name: 'Quantum Gold AI Next-Gen',
    subtitle: 'Obsidian Black & Cyber Champagne Gold Matrix',
    badge: 'Next-Gen AI',
    primaryColor: '#F0D492',
    secondaryColor: '#D6B779',
    accentColor: '#4A6B4A',
    darkColor: '#121217',
    glowColor: 'rgba(214, 183, 121, 0.5)',
    glowStrong: 'rgba(240, 212, 146, 0.9)',
    personality: 'Next-level quantum futuristic AI theme with deep obsidian backdrop, brilliant champagne gold auroras, luminous emerald green data matrix, and ultra-crisp glassmorphism cards.',
    previewColors: ['#F0D492', '#D6B779', '#4A6B4A', '#0D0D11'],
  },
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
    name: 'Neural Aurora OLED',
    subtitle: 'Pure OLED Black · Blue, Purple & Cyan',
    badge: 'Flagship Default',
    primaryColor: '#38BDF8',
    secondaryColor: '#8B5CF6',
    accentColor: '#22D3EE',
    darkColor: '#000000',
    glowColor: 'rgba(56, 189, 248, 0.34)',
    glowStrong: 'rgba(139, 92, 246, 0.68)',
    personality: 'Pure OLED black canvas paired with futuristic electric blue, violet purple, and crisp cyan lighting.',
    previewColors: ['#000000', '#38BDF8', '#8B5CF6', '#22D3EE'],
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
    name: 'Time-of-Day (Auto)',
    subtitle: 'Circadian Neural Adaptation',
    badge: 'Circadian',
    primaryColor: '#00f0ff',
    secondaryColor: '#a855f7',
    accentColor: '#fbbf24',
    darkColor: '#030611',
    glowColor: 'rgba(0, 240, 255, 0.5)',
    glowStrong: 'rgba(168, 85, 247, 0.8)',
    personality: 'Automatically shifts between Neural Aurora by day and Sunset Gold in the evening.',
    previewColors: ['#00f0ff', '#a855f7', '#fbbf24', '#030611'],
  },
};

export const DEFAULT_THEME: ThemeId = 'neural-aurora';

const CHATGPT_THEME_MIGRATION_KEY = 'urfi_oled_aurora_v5';
const PORTRAIT_SELECTION_KEY = 'urfi_portrait_backdrop_choice';

export function getStoredPortraitSelection(): string {
  if (typeof window === 'undefined') return 'auto';
  try {
    const val = localStorage.getItem(PORTRAIT_SELECTION_KEY);
    if (val === 'auto' || PORTRAIT_THEME_PHOTOS.some((p) => p.id === val)) {
      return val;
    }
  } catch {}
  return 'auto';
}

export function saveStoredPortraitSelection(selection: string): void {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(PORTRAIT_SELECTION_KEY, selection);
    } catch {}
  }
}

export function getStoredTheme(): ThemeId {
  if (typeof window === 'undefined') return DEFAULT_THEME;
  try {
    const migrated = localStorage.getItem(CHATGPT_THEME_MIGRATION_KEY);
    if (!migrated) {
      localStorage.setItem(CHATGPT_THEME_MIGRATION_KEY, '1');
      localStorage.setItem('urfi_theme', DEFAULT_THEME);
      return DEFAULT_THEME;
    }
    const stored = localStorage.getItem('urfi_theme') as ThemeId;
    if (stored && THEMES[stored]) {
      return stored;
    }
    if (stored === ('neon-cyan' as any)) return 'urfi-futuristic';
  } catch {}
  return DEFAULT_THEME;
}

export function saveStoredTheme(theme: ThemeId): void {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(CHATGPT_THEME_MIGRATION_KEY, '1');
      localStorage.setItem('urfi_theme', theme);
    } catch {}
  }
}

/**
 * Returns the effective theme configuration, factoring in active mood if Dynamic Mood mode is selected.
 */
export function getEffectiveThemeConfig(theme: ThemeId, mood?: UrfiMoodType): ThemeConfig {
  const base = THEMES[theme] || THEMES[DEFAULT_THEME];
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

export function resolveSystemAppearance(): 'dark' | 'light' {
  if (typeof window === 'undefined' || !window.matchMedia) return 'dark';
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function applyThemeToDocument(theme: ThemeId, mood?: UrfiMoodType): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);

  if (theme === 'light') {
    root.classList.remove('dark');
    root.classList.add('light');
    root.setAttribute('data-appearance', 'light');
  } else {
    root.classList.remove('light');
    root.classList.add('dark');
    root.setAttribute('data-appearance', 'dark');
  }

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

function computeAccentColorMetrics(hex: string) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const contrast = luminance > 0.55 ? '#070E20' : '#FFFFFF';
  const hoverR = Math.min(255, Math.round(r * 0.92 + (luminance > 0.55 ? -18 : 20)));
  const hoverG = Math.min(255, Math.round(g * 0.92 + (luminance > 0.55 ? -18 : 20)));
  const hoverB = Math.min(255, Math.round(b * 0.92 + (luminance > 0.55 ? -18 : 20)));
  const clamp = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
  const hover = `#${clamp(hoverR)}${clamp(hoverG)}${clamp(hoverB)}`;
  const soft = `rgba(${r}, ${g}, ${b}, 0.16)`;
  return { contrast, hover, soft };
}

export function applyAppearancePreferences(opts: {
  appearanceMode?: 'dark' | 'light' | 'system' | 'custom';
  accentColor?: string;
  fontSize?: 'small' | 'medium' | 'large';
}): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const rawMode = opts.appearanceMode || 'dark';
  const effectiveMode = rawMode === 'system' ? resolveSystemAppearance() : rawMode;

  if (effectiveMode === 'light') {
    root.classList.remove('dark');
    root.classList.add('light');
    root.setAttribute('data-appearance', 'light');
  } else {
    root.classList.remove('light');
    root.classList.add('dark');
    root.setAttribute('data-appearance', effectiveMode);
  }

  const accent = opts.accentColor?.trim();
  if (accent && /^#[0-9a-fA-F]{6}$/.test(accent)) {
    const resolvedAccent =
      effectiveMode === 'light' && accent.toUpperCase() === '#D4AF37' ? '#B8860B' : accent;
    const { contrast, hover, soft } = computeAccentColorMetrics(resolvedAccent);
    root.style.setProperty('--urfi-accent', resolvedAccent);
    root.style.setProperty('--urfi-accent-hover', hover);
    root.style.setProperty('--urfi-accent-contrast', contrast);
    root.style.setProperty('--urfi-accent-soft', soft);
    root.style.setProperty('--urfi-gold', resolvedAccent);
    root.style.setProperty('--theme-primary', resolvedAccent);
  } else {
    root.style.removeProperty('--urfi-accent');
    root.style.removeProperty('--urfi-accent-hover');
    root.style.removeProperty('--urfi-accent-contrast');
    root.style.removeProperty('--urfi-accent-soft');
    root.style.removeProperty('--urfi-gold');
    root.style.removeProperty('--theme-primary');
  }

  const fontPx =
    opts.fontSize === 'small' ? '13.5px' : opts.fontSize === 'large' ? '17px' : '15px';
  root.style.setProperty('--urfi-chat-font-size', fontPx);
}

export interface ParsedThemeCommand {
  isThemeIntent: boolean;
  themeId?: ThemeId;
  themeName?: string;
  missingTheme?: boolean;
}

const THEME_ALIAS_MAP: Array<{ id: ThemeId; patterns: RegExp[] }> = [
  {
    id: 'deep-black-emerald',
    patterns: [
      /\bdeep\s*black\b/i,
      /\bemerald\b/i,
      /\bobsidian\s*emerald\b/i,
      /\bgreen\s*(?:and|&)?\s*black\b/i,
      /\bsabz\b/i,
    ],
  },
  {
    id: 'navy-gold',
    patterns: [
      /\bnavy\s*(?:and|&)?\s*gold\b/i,
      /\broyal\s*navy\b/i,
      /\bnavy\s*(?:theme|mode)?\b/i,
      /\bwhite\s*(?:and|&)?\s*gold\b/i,
    ],
  },
  {
    id: 'crimson-amber',
    patterns: [
      /\bportrait\s*(?:luxe|theme|mode|hd)?\b/i,
      /\bchampagne\s*(?:gold|luxe|theme|mode)?\b/i,
      /\bcrimson\s*(?:amber|rose)?\b/i,
      /\burfi\s*(?:portrait|champagne)\b/i,
      /\bphoto\s*(?:theme|mode)\b/i,
      /\bcustom\s*theme\b/i,
      /\bmera\s*theme\b/i,
    ],
  },
  {
    id: 'sunset-gold',
    patterns: [
      /\bsunset\s*gold\b/i,
      /\bgold(?:en)?\s*(?:theme|mode)?\b/i,
      /\bamber\b/i,
      /\bsolar\s*(?:core|radiance)?\b/i,
      /\bsunset\b/i,
      /\bsunehri\b/i,
    ],
  },
  {
    id: 'cyber-violet',
    patterns: [
      /\bcyber\s*violet\b/i,
      /\bviolet\b/i,
      /\bpurple\b/i,
      /\bamethyst\b/i,
      /\bsynthwave\b/i,
      /\bpsionic\b/i,
      /\bjamni\b/i,
    ],
  },
  {
    id: 'neural-aurora',
    patterns: [/\bneural\s*aurora\b/i, /\baurora\b/i],
  },
  {
    id: 'ilyas-cyber',
    patterns: [
      /\bilyas\s*(?:ai\s*)?cyber(?:\s*-?\s*tech)?\b/i,
      /\bcyber\s*-?\s*tech\b/i,
      /\bsignature\s*ai\b/i,
      /\bdefault\s*(?:theme|mode)\b/i,
      /\boriginal\s*(?:theme|mode)\b/i,
    ],
  },
  {
    id: 'urfi-futuristic',
    patterns: [
      /\burfi\s*futuristic\b/i,
      /\bfuturistic\b/i,
      /\bneon\s*cyan\b/i,
      /\bcyan\s*(?:theme|mode|neon)?\b/i,
    ],
  },
  {
    id: 'dynamic-mood',
    patterns: [
      /\bdynamic\s*mood\b/i,
      /\bmood\s*(?:adaptive|theme|mode)\b/i,
      /\badaptive\s*(?:theme|mode|live)\b/i,
      /\bemotion\s*(?:theme|mode)\b/i,
    ],
  },
  {
    id: 'time-of-day',
    patterns: [
      /\btime\s*-?\s*of\s*-?\s*day\b/i,
      /\bcircadian\b/i,
      /\bauto(?:matic)?\s*(?:theme|mode)\b/i,
    ],
  },
  {
    id: 'light',
    patterns: [
      /\blight\s*(?:theme|mode)\b/i,
      /\bday(?:light)?\s*(?:theme|mode)\b/i,
      /\bbright\s*(?:theme|mode)\b/i,
      /\bwhite\s*(?:theme|mode)\b/i,
      /\bto\s+light\b/i,
      /\broshan\b/i,
    ],
  },
  {
    id: 'dark',
    patterns: [
      /\bdark\s*(?:theme|mode)\b/i,
      /\bnight\s*(?:theme|mode)\b/i,
      /\bblack\s*(?:theme|mode)\b/i,
      /\bstealth\s*(?:theme|mode)?\b/i,
      /\bto\s+dark\b/i,
      /\bandhera\b/i,
    ],
  },
];

export function resolveThemeIdFromText(text: string): ThemeId | null {
  const normalized = text.trim();
  if (!normalized) return null;

  // Exact ID match first (for tool calls or direct IDs)
  const lower = normalized.toLowerCase();
  if (lower in THEMES) {
    return lower as ThemeId;
  }

  for (const entry of THEME_ALIAS_MAP) {
    if (entry.patterns.some((re) => re.test(normalized))) {
      return entry.id;
    }
  }
  return null;
}

export function parseThemeCommand(input: string): ParsedThemeCommand {
  const text = (input || '').trim();
  if (!text) return { isThemeIntent: false };

  // Explicit intent cues in English and Roman Urdu
  const hasThemeNoun = /\b(theme|mode|appearance|palette|color\s*scheme|rang|look)\b/i.test(text);
  const hasActionVerb =
    /\b(switch|change|set|apply|enable|activate|use|turn\s+on|make\s+it|go|kar\s*do|kardo|kar\s*dein|kardein|laga\s*do|lagao|lagayein|badal\s*do|badlo|badlein|rakh\s*do|rakho|chala\s*do)\b/i.test(
      text
    );

  // Exclude clear non-switching questions like "what themes do you have" unless they also name a target with action
  const isQuestionOnly =
    /^(what|which|tell me|explain|why|how|kya|kaun\s*sa|kaun\s*si)\b/i.test(text) && !hasActionVerb;
  if (isQuestionOnly) {
    return { isThemeIntent: false };
  }

  const matchedThemeId = resolveThemeIdFromText(text);

  if (matchedThemeId && (hasThemeNoun || hasActionVerb)) {
    return {
      isThemeIntent: true,
      themeId: matchedThemeId,
      themeName: THEMES[matchedThemeId].name,
    };
  }

  // Handle "switch theme" / "change the theme" / "theme badlo" without naming one
  if (hasThemeNoun && hasActionVerb && !matchedThemeId) {
    return {
      isThemeIntent: true,
      missingTheme: true,
    };
  }

  return { isThemeIntent: false };
}
