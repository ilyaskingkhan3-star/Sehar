import React, { useState, useRef, useEffect } from 'react';
import { ThemeId, THEMES, ThemeConfig, getEffectiveThemeConfig, MOOD_THEME_PALETTES } from '../services/theme';
import { UrfiMoodType } from '../types';

interface ThemeSwitcherProps {
  currentTheme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
  compact?: boolean;
  currentMood?: UrfiMoodType;
  onMoodChange?: (mood: UrfiMoodType) => void;
}

const PaletteIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
    <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
    <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
    <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
    <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.563-2.512 5.563-5.563C22 6.5 17.5 2 12 2z" />
  </svg>
);

const SparkleIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
    <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>
  </svg>
);

const CheckIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

export const ThemeQuickSwitcher: React.FC<ThemeSwitcherProps> = ({ 
  currentTheme, 
  onThemeChange,
  currentMood = 'neutral' as UrfiMoodType
}: ThemeSwitcherProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const currentConfig = getEffectiveThemeConfig(currentTheme, currentMood as UrfiMoodType);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const themesList = Object.values(THEMES);

  return (
    <div className="relative" ref={menuRef}>
      <button
        id="theme-switcher-button"
        onClick={() => setIsOpen(!isOpen)}
        className="p-2 rounded-full transition-all duration-300 flex items-center gap-1.5 hover:bg-white/5 active:scale-95 border border-transparent hover:border-[var(--theme-border)]"
        title={`Current Theme: ${currentConfig.name} ${currentTheme === 'dynamic-mood' ? `(Mood: ${currentMood})` : ''} (Click to switch)`}
        style={{
          color: currentConfig.primaryColor,
        }}
      >
        <div 
          className="w-3.5 h-3.5 rounded-full shadow-sm transition-all duration-500 animate-pulse-slow relative flex items-center justify-center"
          style={{ 
            backgroundColor: currentConfig.primaryColor,
            boxShadow: `0 0 12px ${currentConfig.glowColor}` 
          }}
        >
          {currentTheme === 'dynamic-mood' && (
            <span className="w-1 h-1 rounded-full bg-white animate-ping" />
          )}
        </div>
        <PaletteIcon />
      </button>

      {isOpen && (
        <div 
          id="theme-switcher-menu"
          className="absolute right-0 mt-2 w-72 md:w-80 rounded-2xl glass-panel shadow-2xl p-3 z-50 animate-in fade-in zoom-in-95 duration-200 border border-[var(--theme-border)]"
          style={{
            backdropFilter: 'blur(20px)',
            background: 'var(--theme-bg-glass, rgba(15, 23, 42, 0.9))'
          }}
        >
          <div className="flex items-center justify-between px-2 pb-2 mb-2 border-b border-white/10">
            <span className="text-[10px] uppercase tracking-widest font-mono font-bold text-slate-300 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--theme-primary)] animate-ping" />
              Visual Personality & Mood
            </span>
            <span 
              className="text-[9px] font-mono px-1.5 py-0.5 rounded border"
              style={{
                borderColor: currentConfig.primaryColor,
                color: currentConfig.primaryColor,
                backgroundColor: `${currentConfig.primaryColor}15`
              }}
            >
              {currentConfig.badge}
            </span>
          </div>

          <div className="space-y-1.5">
            {themesList.map((theme: ThemeConfig) => {
              const isSelected = theme.id === currentTheme;
              const displayConfig = getEffectiveThemeConfig(theme.id, currentMood as UrfiMoodType);
              
              return (
                <button
                  key={theme.id}
                  id={`theme-option-${theme.id}`}
                  onClick={() => {
                    onThemeChange(theme.id);
                    setIsOpen(false);
                  }}
                  className={`w-full p-2.5 rounded-xl text-left transition-all duration-300 flex items-center justify-between group ${
                    isSelected 
                      ? 'bg-white/10 border border-white/20 shadow-md' 
                      : 'hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {/* Glowing Orb */}
                    <div 
                      className="w-5 h-5 rounded-full relative flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110"
                      style={{ 
                        background: `linear-gradient(135deg, ${displayConfig.primaryColor}, ${displayConfig.accentColor})`,
                        boxShadow: `0 0 12px ${displayConfig.glowColor}`
                      }}
                    >
                      {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />}
                    </div>
                    
                    <div className="flex flex-col">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-white tracking-wide flex items-center gap-1">
                          {theme.name}
                          {theme.id === 'dynamic-mood' && (
                            <span className="text-emerald-400">
                              <SparkleIcon />
                            </span>
                          )}
                        </span>
                        <span 
                          className="text-[8px] font-mono px-1.5 py-0.2 rounded-full border tracking-wider uppercase"
                          style={{
                            borderColor: displayConfig.secondaryColor,
                            color: displayConfig.primaryColor,
                            backgroundColor: `${displayConfig.primaryColor}15`
                          }}
                        >
                          {theme.id === 'dynamic-mood' ? `Live: ${currentMood}` : displayConfig.badge}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono line-clamp-1">
                        {theme.id === 'dynamic-mood' ? displayConfig.subtitle : theme.subtitle}
                      </span>
                    </div>
                  </div>

                  {isSelected && (
                    <div 
                      className="p-1 rounded-full text-slate-950 font-bold shrink-0 ml-2"
                      style={{ backgroundColor: displayConfig.primaryColor }}
                    >
                      <CheckIcon />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export const ThemeSettingsSection: React.FC<ThemeSwitcherProps> = ({ 
  currentTheme, 
  onThemeChange,
  currentMood = 'neutral' as UrfiMoodType,
  onMoodChange
}: ThemeSwitcherProps) => {
  const themesList = Object.values(THEMES);
  const activeEffectiveConfig = getEffectiveThemeConfig(currentTheme, currentMood as UrfiMoodType);
  const isDynamicActive = currentTheme === 'dynamic-mood';

  const MOOD_SIMULATIONS: { mood: UrfiMoodType; label: string; color: string; desc: string }[] = [
    { mood: 'cheerful', label: 'Cheerful', color: '#10b981', desc: 'Vibrant Emerald' },
    { mood: 'concerned', label: 'Concerned', color: '#f43f5e', desc: 'Soft Rose' },
    { mood: 'analytical', label: 'Analytical', color: '#06b6d4', desc: 'Laser Cyan' },
    { mood: 'empathetic', label: 'Empathetic', color: '#a855f7', desc: 'Gentle Violet' },
    { mood: 'creative', label: 'Creative', color: '#f59e0b', desc: 'Solar Gold' },
    { mood: 'focused', label: 'Focused', color: '#3b82f6', desc: 'Electric Blue' },
    { mood: 'serene', label: 'Serene', color: '#14b8a6', desc: 'Tranquil Teal' },
    { mood: 'neutral', label: 'Neutral', color: '#0ea5e9', desc: 'Sky Blue' },
  ];

  return (
    <section id="theme-settings-section" className="space-y-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div 
            className="w-1.5 h-1.5 rounded-full animate-pulse transition-colors duration-500" 
            style={{ backgroundColor: activeEffectiveConfig.primaryColor }}
          />
          <h3 
            className="text-[10px] md:text-xs tracking-widest uppercase font-bold transition-colors duration-500"
            style={{ color: activeEffectiveConfig.primaryColor }}
          >
            Visual Personality & Theme
          </h3>
        </div>
        <span className="text-[9px] font-mono text-slate-400">
          {isDynamicActive ? `Dynamic Palette Active (${currentMood})` : 'Neural Transition Engine'}
        </span>
      </div>

      {/* Dynamic Mood Theme Live Showcase / Quick Activator */}
      <div 
        className={`p-4 rounded-2xl border transition-all duration-500 relative overflow-hidden ${
          isDynamicActive 
            ? 'bg-slate-900/90 shadow-2xl scale-[1.01]' 
            : 'bg-slate-950/50 hover:bg-slate-900/60'
        }`}
        style={{
          borderColor: isDynamicActive ? activeEffectiveConfig.primaryColor : 'rgba(255,255,255,0.1)',
          boxShadow: isDynamicActive ? `0 0 25px ${activeEffectiveConfig.glowColor}` : 'none'
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5">
            <div 
              className="w-8 h-8 rounded-xl flex items-center justify-center transition-all duration-500 shadow-md"
              style={{
                background: `linear-gradient(135deg, ${activeEffectiveConfig.primaryColor}, ${activeEffectiveConfig.accentColor})`,
                boxShadow: `0 0 15px ${activeEffectiveConfig.glowColor}`
              }}
            >
              <SparkleIcon />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-xs sm:text-sm font-bold text-white tracking-wide">
                  Dynamic Mood Theme Mode
                </h4>
                <span 
                  className="text-[8px] font-mono px-2 py-0.5 rounded-full uppercase font-bold tracking-wider border transition-colors duration-500"
                  style={{
                    borderColor: activeEffectiveConfig.primaryColor,
                    color: activeEffectiveConfig.primaryColor,
                    backgroundColor: `${activeEffectiveConfig.primaryColor}20`
                  }}
                >
                  {isDynamicActive ? `ACTIVE: ${currentMood.toUpperCase()}` : 'ADAPTIVE EMOTION'}
                </span>
              </div>
              <p className="text-[10px] text-slate-300 font-mono mt-0.5">
                Automatically morphs the app's overall accent color palette to match currently detected mood.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onThemeChange('dynamic-mood')}
            className={`px-3.5 py-2 rounded-xl text-[10px] font-mono font-bold uppercase tracking-wider transition-all duration-300 shrink-0 cursor-pointer flex items-center justify-center gap-1.5 ${
              isDynamicActive 
                ? 'bg-white/15 text-white border border-white/30 shadow-inner' 
                : 'text-slate-950 hover:scale-105 active:scale-95 shadow-lg'
            }`}
            style={!isDynamicActive ? {
              backgroundColor: activeEffectiveConfig.primaryColor,
              boxShadow: `0 0 15px ${activeEffectiveConfig.glowColor}`
            } : {}}
          >
            {isDynamicActive ? (
              <>
                <CheckIcon />
                <span>Dynamic Mode Active</span>
              </>
            ) : (
              <span>Enable Dynamic Mood Theme</span>
            )}
          </button>
        </div>

        {/* Live Mood Color Shifting Trigger / Simulation bar */}
        <div className="pt-3 border-t border-white/10 space-y-2">
          <div className="flex items-center justify-between text-[9px] font-mono text-slate-400">
            <span>Live Mood Color Palettes (Click to audition emotion shift):</span>
            <span className="text-white font-bold">
              Active: <span style={{ color: activeEffectiveConfig.primaryColor }}>{currentMood}</span>
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {MOOD_SIMULATIONS.map((item) => {
              const isCurrent = currentMood === item.mood;
              return (
                <button
                  key={item.mood}
                  type="button"
                  onClick={() => {
                    if (onMoodChange) onMoodChange(item.mood);
                    if (!isDynamicActive) onThemeChange('dynamic-mood');
                  }}
                  className={`p-2 rounded-xl border text-left transition-all duration-300 flex items-center gap-2 group cursor-pointer ${
                    isCurrent && isDynamicActive 
                      ? 'bg-white/15 border-white/40 shadow-md' 
                      : 'bg-slate-950/60 hover:bg-slate-900 border-white/5 hover:border-white/20'
                  }`}
                  style={isCurrent && isDynamicActive ? { borderColor: item.color } : {}}
                >
                  <div 
                    className="w-3.5 h-3.5 rounded-full shrink-0 transition-transform group-hover:scale-125"
                    style={{ 
                      backgroundColor: item.color,
                      boxShadow: `0 0 8px ${item.color}80` 
                    }}
                  />
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-white capitalize leading-tight truncate">
                      {item.label}
                    </div>
                    <div className="text-[8px] font-mono text-slate-400 leading-tight truncate">
                      {item.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Standard & Dynamic Themes Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {themesList.map((theme: ThemeConfig) => {
          const isSelected = theme.id === currentTheme;
          const displayConfig = getEffectiveThemeConfig(theme.id, currentMood as UrfiMoodType);

          return (
            <button
              key={theme.id}
              id={`settings-theme-card-${theme.id}`}
              onClick={() => onThemeChange(theme.id)}
              className={`p-3.5 rounded-2xl text-left transition-all duration-300 relative flex flex-col justify-between overflow-hidden border cursor-pointer ${
                isSelected 
                  ? 'bg-slate-900/90 shadow-xl scale-[1.02]' 
                  : 'bg-slate-950/40 hover:bg-slate-900/50 opacity-75 hover:opacity-100'
              }`}
              style={{
                borderColor: isSelected ? displayConfig.primaryColor : 'rgba(255,255,255,0.08)',
                boxShadow: isSelected ? `0 0 20px ${displayConfig.glowColor}` : 'none'
              }}
            >
              {/* Corner Ambient Glow */}
              <div 
                className="absolute -top-10 -right-10 w-24 h-24 rounded-full blur-2xl pointer-events-none opacity-40 transition-opacity"
                style={{ backgroundColor: displayConfig.primaryColor }}
              />

              <div>
                <div className="flex items-center justify-between mb-2">
                  <div 
                    className="w-4 h-4 rounded-full flex items-center justify-center shrink-0"
                    style={{ 
                      background: `linear-gradient(135deg, ${displayConfig.primaryColor}, ${displayConfig.accentColor})`,
                      boxShadow: `0 0 10px ${displayConfig.glowColor}`
                    }}
                  />
                  <span 
                    className="text-[8px] font-mono px-2 py-0.5 rounded-full border uppercase tracking-wider font-bold"
                    style={{
                      borderColor: displayConfig.secondaryColor,
                      color: displayConfig.primaryColor,
                      backgroundColor: `${displayConfig.primaryColor}15`
                    }}
                  >
                    {theme.id === 'dynamic-mood' ? (isSelected ? `LIVE: ${currentMood.toUpperCase()}` : 'DYNAMIC') : displayConfig.badge}
                  </span>
                </div>

                <h4 className="text-xs font-bold text-white tracking-wide flex items-center gap-1.5">
                  {theme.name}
                  {theme.id === 'dynamic-mood' && <SparkleIcon />}
                </h4>
                <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                  {theme.id === 'dynamic-mood' ? displayConfig.subtitle : theme.subtitle}
                </p>

                <p className="text-[9px] text-slate-400/90 mt-2 font-mono leading-relaxed line-clamp-2">
                  {theme.personality}
                </p>
              </div>

              {/* Color Swatch Bars */}
              <div className="flex items-center gap-1.5 mt-3 pt-2.5 border-t border-white/5">
                {displayConfig.previewColors.map((col, idx) => (
                  <div 
                    key={idx} 
                    className="h-1.5 flex-1 rounded-full transition-colors duration-500"
                    style={{ backgroundColor: col }}
                  />
                ))}
                {isSelected && (
                  <span className="text-[8px] font-mono font-bold uppercase tracking-wider text-white ml-1">
                    ACTIVE
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};

