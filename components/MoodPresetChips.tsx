import React from 'react';
import {
  Heart,
  Smile,
  Sparkles,
  Target,
  Wand2,
} from 'lucide-react';
import { UrfiMoodType } from '../types';
import {
  getMoodDisplayLabel,
  MOOD_PRESET_OPTIONS,
  MoodPresetId,
  resolveActivePresetId,
} from '../services/moodPresets';

interface MoodPresetChipsProps {
  pinnedMood?: UrfiMoodType | null;
  activeMood: UrfiMoodType;
  onSelectPreset: (presetId: MoodPresetId) => void;
  variant?: 'oled' | 'themed';
  testIdPrefix?: string;
}

const PRESET_ICONS: Record<MoodPresetId, React.ReactNode> = {
  auto: <Sparkles className="w-3.5 h-3.5 shrink-0" />,
  empathetic: <Heart className="w-3.5 h-3.5 shrink-0" />,
  cheerful: <Smile className="w-3.5 h-3.5 shrink-0" />,
  focused: <Target className="w-3.5 h-3.5 shrink-0" />,
  creative: <Wand2 className="w-3.5 h-3.5 shrink-0" />,
};

export const MoodPresetChips: React.FC<MoodPresetChipsProps> = ({
  pinnedMood,
  activeMood,
  onSelectPreset,
  variant = 'oled',
  testIdPrefix = 'mood-chip',
}) => {
  const selectedId = resolveActivePresetId(pinnedMood);
  const autoMoodLabel =
    selectedId === 'auto' && activeMood !== 'neutral'
      ? getMoodDisplayLabel(activeMood)
      : null;

  return (
    <div
      role="group"
      aria-label="URFI emotional persona presets"
      data-testid={`${testIdPrefix}-bar`}
      className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5"
    >
      {MOOD_PRESET_OPTIONS.map((opt) => {
        const isSelected = selectedId === opt.id;
        const displayLabel =
          opt.id === 'auto' && autoMoodLabel ? `Auto · ${autoMoodLabel}` : opt.label;

        const pillClasses =
          variant === 'oled'
            ? isSelected
              ? `${opt.softBgClass} ${opt.activeBorderClass} ${opt.activeTextClass} shadow-[0_0_14px_rgba(56,189,248,0.14)]`
              : 'bg-white/[0.04] border-white/[0.1] text-zinc-400 group-hover:text-zinc-200 group-hover:bg-white/[0.08] group-hover:border-white/[0.18]'
            : isSelected
            ? 'bg-[var(--urfi-accent-soft)] border-[var(--urfi-accent)]/55 text-[var(--urfi-accent)]'
            : 'bg-[var(--urfi-card)] border-[var(--urfi-border)] text-[var(--urfi-text-muted)] group-hover:text-[var(--urfi-text)] group-hover:bg-[var(--urfi-card-hover)]';

        return (
          <button
            key={opt.id}
            type="button"
            data-testid={`${testIdPrefix}-${opt.id}`}
            aria-pressed={isSelected}
            title={`${opt.label} — ${opt.romanUrduHint}`}
            onClick={() => onSelectPreset(opt.id)}
            className="group min-h-[48px] shrink-0 flex items-center cursor-pointer focus:outline-none"
          >
            <span
              className={`h-8 px-3 rounded-full border text-[11px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-all duration-150 ${pillClasses}`}
            >
              <span
                style={
                  isSelected && variant === 'oled'
                    ? { color: opt.accentHex }
                    : undefined
                }
                className="inline-flex items-center"
              >
                {PRESET_ICONS[opt.id]}
              </span>
              <span>{displayLabel}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
};

export default MoodPresetChips;
