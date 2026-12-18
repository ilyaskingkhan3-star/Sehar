import { ConversationStyle, UrfiMoodType } from '../types';

export type MoodPresetId = 'auto' | 'empathetic' | 'cheerful' | 'focused' | 'creative';

export interface MoodPresetOption {
  id: MoodPresetId;
  label: string;
  romanUrduHint: string;
  shortDesc: string;
  conversationStyle?: ConversationStyle;
  responseTemperature?: number;
  aiBehaviorDirective: string;
  compactVoiceDirective: string;
  accentHex: string;
  softBgClass: string;
  activeBorderClass: string;
  activeTextClass: string;
}

export const MOOD_PRESET_OPTIONS: MoodPresetOption[] = [
  {
    id: 'auto',
    label: 'Auto',
    romanUrduHint: 'Aap ke andaaz ke mutabiq',
    shortDesc: 'Adapts naturally to your tone',
    responseTemperature: 0.7,
    aiBehaviorDirective:
      'PERSONALITY MODE (AUTO ADAPT): Read the user’s emotional tone, urgency, and topic on every turn. Mirror warmth when casual, crisp precision when technical, gentle empathy when stressed, and playful spark when brainstorming.',
    compactVoiceDirective:
      'Adapt your tone naturally to the user’s mood, urgency, and topic each turn.',
    accentHex: '#38bdf8',
    softBgClass: 'bg-sky-500/15',
    activeBorderClass: 'border-sky-400/50',
    activeTextClass: 'text-sky-200',
  },
  {
    id: 'empathetic',
    label: 'Caring',
    romanUrduHint: 'Narm, fikarmand aur hamdardana',
    shortDesc: 'Warm, gentle & supportive',
    conversationStyle: 'warm',
    responseTemperature: 0.72,
    aiBehaviorDirective:
      'PERSONALITY MODE (CARING): Respond with deep warmth, gentleness, patience, and genuine emotional empathy. Acknowledge feelings FIRST before offering solutions. Use soothing, reassuring words ("fiker na karein", "main aap ke saath hoon", "bilkul aaraam se"). Never sound rushed, blunt, or overly technical.',
    compactVoiceDirective:
      'Be deeply gentle, caring, and reassuring; validate feelings first using warm comforting words.',
    accentHex: '#c084fc',
    softBgClass: 'bg-purple-500/18',
    activeBorderClass: 'border-purple-400/55',
    activeTextClass: 'text-purple-200',
  },
  {
    id: 'cheerful',
    label: 'Cheerful',
    romanUrduHint: 'Khush-gawaar aur pur-josh',
    shortDesc: 'Upbeat, bright & encouraging',
    conversationStyle: 'casual',
    responseTemperature: 0.85,
    aiBehaviorDirective:
      'PERSONALITY MODE (CHEERFUL): Bring lively, positive, smiling energy and genuine encouragement to every answer. Keep phrasing upbeat, light, approachable, and celebratory of wins ("Zabardast!", "Kya baat hai!", "Bohot khoob!"). Keep sentences energetic and easy to enjoy without sounding forced.',
    compactVoiceDirective:
      'Speak with bright, smiling, upbeat energy and genuine encouragement ("Zabardast!", "Kya baat hai!").',
    accentHex: '#60a5fa',
    softBgClass: 'bg-blue-500/20',
    activeBorderClass: 'border-blue-400/60',
    activeTextClass: 'text-blue-200',
  },
  {
    id: 'focused',
    label: 'Focused',
    romanUrduHint: 'Saaf, seedha aur professional',
    shortDesc: 'Direct, logical & concise',
    conversationStyle: 'professional',
    responseTemperature: 0.35,
    aiBehaviorDirective:
      'PERSONALITY MODE (FOCUSED): Operate with sharp executive precision. Lead immediately with the direct answer or action plan. Eliminate filler, small talk, and fluff. Use numbered steps or compact bullet points for multi-part requests, prioritize factual accuracy, and keep every line high-signal.',
    compactVoiceDirective:
      'Be sharp, direct, structured, and zero-fluff; lead immediately with the answer or steps.',
    accentHex: '#22d3ee',
    softBgClass: 'bg-cyan-500/18',
    activeBorderClass: 'border-cyan-400/55',
    activeTextClass: 'text-cyan-200',
  },
  {
    id: 'creative',
    label: 'Creative',
    romanUrduHint: 'Naye ideas aur dilkash andaaz',
    shortDesc: 'Imaginative, expressive & bold',
    conversationStyle: 'creative',
    responseTemperature: 0.95,
    aiBehaviorDirective:
      'PERSONALITY MODE (CREATIVE): Think imaginatively, vividly, and originally. Offer fresh angles, memorable metaphors, clever hooks, and inventive alternatives rather than predictable textbook answers. Use expressive, eloquent phrasing suited for storytelling, content creation, brainstorming, and design.',
    compactVoiceDirective:
      'Think imaginatively with fresh ideas, vivid phrasing, and original creative angles.',
    accentHex: '#fbbf24',
    softBgClass: 'bg-amber-500/18',
    activeBorderClass: 'border-amber-400/55',
    activeTextClass: 'text-amber-200',
  },
];

export function getMoodPresetOption(
  moodOrPreset?: UrfiMoodType | MoodPresetId | null
): MoodPresetOption {
  const id = moodOrPreset ? resolveActivePresetId(moodOrPreset as UrfiMoodType) : 'auto';
  return MOOD_PRESET_OPTIONS.find((opt) => opt.id === id) || MOOD_PRESET_OPTIONS[0];
}

export function getMoodDisplayLabel(mood?: UrfiMoodType | null): string {
  switch (mood) {
    case 'concerned':
    case 'empathetic':
      return 'Caring';
    case 'happy':
    case 'cheerful':
      return 'Cheerful';
    case 'analytical':
    case 'focused':
      return 'Focused';
    case 'creative':
      return 'Creative';
    case 'serene':
      return 'Caring';
    default:
      return 'Balanced';
  }
}

export function resolveActivePresetId(
  pinnedMood?: UrfiMoodType | null
): MoodPresetId {
  if (!pinnedMood || pinnedMood === 'neutral') return 'auto';
  if (pinnedMood === 'concerned' || pinnedMood === 'empathetic' || pinnedMood === 'serene') {
    return 'empathetic';
  }
  if (pinnedMood === 'happy' || pinnedMood === 'cheerful') return 'cheerful';
  if (pinnedMood === 'analytical' || pinnedMood === 'focused') return 'focused';
  if (pinnedMood === 'creative') return 'creative';
  return 'auto';
}
