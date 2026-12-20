import React, { useState, useEffect, useMemo } from 'react';
import { Volume2, Sparkles, RefreshCw, Check, Search, Mic, Star, Sliders, RotateCcw } from 'lucide-react';
import { GeminiVoice, UserLanguage } from '../types';
import {
  getStoredVoices,
  fetchGeminiLiveVoices,
  playVoiceAudition,
  FEMALE_VOICES_CATALOG,
} from '../services/voiceService';
import { stopSpeaking, getStoredVoicePitch, saveStoredVoicePitch } from '../services/speechService';

interface VoiceSelectionSectionProps {
  selectedVoice: string;
  onSelectVoice: (voiceName: string) => void;
  onDisconnectLive?: () => void;
  language?: UserLanguage;
  pitch?: number;
  onPitchChange?: (pitch: number) => void;
}

export const VoiceSelectionSection: React.FC<VoiceSelectionSectionProps> = ({
  selectedVoice,
  onSelectVoice,
  onDisconnectLive,
  language = 'ur',
  pitch,
  onPitchChange,
}) => {
  const [voices, setVoices] = useState<GeminiVoice[]>(() => getStoredVoices());
  const [isFetching, setIsFetching] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'urdu' | 'pakistani-english'>('pakistani-english');
  const [previewingVoice, setPreviewingVoice] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);
  const [localPitch, setLocalPitch] = useState<number>(() => pitch ?? getStoredVoicePitch());

  useEffect(() => {
    if (typeof pitch === 'number') {
      setLocalPitch(pitch);
    }
  }, [pitch]);

  const currentPitch = typeof pitch === 'number' ? pitch : localPitch;

  const handlePitchChange = (newPitch: number) => {
    const clamped = Math.round(Math.max(0.5, Math.min(1.5, newPitch)) * 100) / 100;
    setLocalPitch(clamped);
    saveStoredVoicePitch(clamped);
    if (onPitchChange) {
      onPitchChange(clamped);
    }
  };

  const handleActivatePakistaniUrduFemale = () => {
    const targetVoice = 'Sulafat';
    handleSelect(targetVoice);
    handlePitchChange(1.02);
    stopSpeaking();
    setSyncStatus('Soft Pakistani Urdu Female Voice (Sulafat, 1.02x warm pitch) activated.');
    playVoiceAudition(
      FEMALE_VOICES_CATALOG.find((v) => v.name === 'Sulafat') || FEMALE_VOICES_CATALOG[0],
      'roman-ur',
      1.02
    );
    setTimeout(() => setSyncStatus(null), 4500);
  };

  useEffect(() => {
    try {
      const lastSync = localStorage.getItem('urfi_voices_last_fetched');
      if (!lastSync) {
        void handleFetchVoices();
      }
    } catch {
      void handleFetchVoices();
    }
  }, []);

  const handleFetchVoices = async () => {
    setIsFetching(true);
    setSyncStatus('Female voice options sync ho rahi hain...');
    try {
      const result = await fetchGeminiLiveVoices();
      setVoices(result.voices);
      setSyncStatus(`${result.voices.length} Female Voices synchronized.`);
      setTimeout(() => setSyncStatus(null), 4000);
    } catch (e) {
      console.error('Voice fetch error', e);
      setSyncStatus('Female voice catalog loaded.');
      setTimeout(() => setSyncStatus(null), 3000);
    } finally {
      setIsFetching(false);
    }
  };

  const handleAudition = (e: React.MouseEvent, voice: GeminiVoice) => {
    e.stopPropagation();
    if (previewingVoice === voice.name) {
      stopSpeaking();
      setPreviewingVoice(null);
      return;
    }
    setPreviewingVoice(voice.name);
    const lang: 'ur' | 'roman-ur' | 'en' = language === 'ur' ? 'ur' : language === 'en' ? 'en' : 'roman-ur';
    playVoiceAudition(voice, lang, currentPitch);
    setTimeout(() => {
      setPreviewingVoice(null);
    }, 4500);
  };

  const handleSelect = (voiceName: string) => {
    onSelectVoice(voiceName);
    try {
      localStorage.setItem('urfi_selected_voice', voiceName);
    } catch {}
    if (onDisconnectLive) {
      onDisconnectLive();
    }
  };

  const filteredVoices = useMemo(() => {
    return voices.filter((voice) => {
      if (voice.gender !== 'female') return false;
      if (selectedFilter === 'pakistani-english' && !voice.isUrduOptimized) return false;
      if (selectedFilter === 'urdu' && !voice.isUrduOptimized) return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        voice.name.toLowerCase().includes(q) ||
        voice.tone.toLowerCase().includes(q) ||
        (voice.toneRomanUrdu && voice.toneRomanUrdu.toLowerCase().includes(q)) ||
        voice.description.toLowerCase().includes(q)
      );
    });
  }, [voices, selectedFilter, searchQuery]);

  const activeVoiceObj =
    voices.find((v) => v.name.toLowerCase() === selectedVoice.toLowerCase()) ||
    FEMALE_VOICES_CATALOG[0];

  return (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--urfi-accent)]">
            Female Voice Selection ({voices.length} Voices)
          </h3>
          <p className="text-[11px] text-[var(--urfi-text-muted)]">
            URFI hamesha natural Pakistani female awaaz mein baat karti hain.
          </p>
        </div>

        <button
          type="button"
          onClick={handleFetchVoices}
          disabled={isFetching}
          className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--urfi-surface)] hover:border-[var(--urfi-accent)] border border-[var(--urfi-border)] text-xs text-[var(--urfi-text)] font-medium transition-colors self-start sm:self-auto disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw size={13} className={isFetching ? 'animate-spin text-[var(--urfi-accent)]' : 'text-[var(--urfi-accent)]'} />
          <span>{isFetching ? 'Syncing...' : 'Sync Voices'}</span>
        </button>
      </div>

      {syncStatus && (
        <div className="text-xs px-3 py-2 rounded-xl bg-[var(--urfi-accent-soft)] border border-[var(--urfi-accent)]/40 text-[var(--urfi-text)] flex items-center gap-2">
          <Sparkles size={13} className="text-[var(--urfi-accent)] shrink-0" />
          <span>{syncStatus}</span>
        </div>
      )}

      {/* 1-Click Pakistani Urdu Recommended Preset */}
      <div className="p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-accent)]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[var(--urfi-accent)] flex items-center gap-1.5">
              <Sparkles size={13} />
              <span>Recommended: Soft Pakistani Urdu Female</span>
            </span>
          </div>
          <p className="text-xs text-[var(--urfi-text-muted)]">
            Sulafat female neural voice · 1.02x warm pitch · Calm Roman Urdu, Urdu aur English cadence.
          </p>
        </div>

        <button
          type="button"
          onClick={handleActivatePakistaniUrduFemale}
          className="min-h-[40px] px-4 py-2 rounded-xl bg-[var(--urfi-accent)] hover:bg-[var(--urfi-accent-hover)] text-[var(--urfi-accent-contrast)] font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0"
        >
          <Check size={14} />
          <span>Apply Preset</span>
        </button>
      </div>

      {/* Active Voice Summary */}
      <div className="p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[var(--urfi-accent-soft)] border border-[var(--urfi-accent)]/40 flex items-center justify-center text-[var(--urfi-accent)] shrink-0">
            <Mic size={18} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold text-[var(--urfi-text)]">
                {activeVoiceObj.name}
              </span>
              <span className="text-[11px] text-[var(--urfi-accent)] font-medium">
                Active Female Voice
              </span>
            </div>
            <p className="text-xs text-[var(--urfi-text-muted)] truncate">
              {activeVoiceObj.tone} · {activeVoiceObj.toneRomanUrdu}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => handleAudition(e, activeVoiceObj)}
          className="min-h-[38px] px-3 rounded-xl bg-[var(--urfi-card)] hover:border-[var(--urfi-accent)] text-[var(--urfi-text)] border border-[var(--urfi-border)] transition-colors shrink-0 inline-flex items-center gap-1.5 text-xs cursor-pointer"
        >
          <Volume2 size={14} className="text-[var(--urfi-accent)]" />
          <span>{previewingVoice === activeVoiceObj.name ? 'Playing...' : 'Preview'}</span>
        </button>
      </div>

      {/* Voice Pitch Slider */}
      <div className="p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[var(--urfi-accent-soft)] flex items-center justify-center text-[var(--urfi-accent)] shrink-0">
              <Sliders size={15} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[var(--urfi-text)]">
                  Voice Pitch
                </span>
                <span className="text-xs font-mono text-[var(--urfi-accent)] font-semibold">
                  {currentPitch.toFixed(2)}x
                </span>
              </div>
              <p className="text-[11px] text-[var(--urfi-text-muted)]">
                {currentPitch < 0.85
                  ? 'Deep & Calm'
                  : currentPitch > 1.15
                  ? 'Bright & Expressive'
                  : 'Natural & Warm Female Balance'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => handleAudition(e, activeVoiceObj)}
              className={`min-h-[36px] px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                previewingVoice === activeVoiceObj.name
                  ? 'bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] font-semibold'
                  : 'bg-[var(--urfi-card)] text-[var(--urfi-text)] border border-[var(--urfi-border)] hover:border-[var(--urfi-accent)]'
              }`}
            >
              <Volume2 size={13} />
              <span>{previewingVoice === activeVoiceObj.name ? 'Playing...' : 'Test Pitch'}</span>
            </button>

            {currentPitch !== 1.0 && (
              <button
                type="button"
                onClick={() => handlePitchChange(1.0)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl bg-[var(--urfi-card)] text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] border border-[var(--urfi-border)] cursor-pointer"
                title="Reset pitch to 1.00x"
              >
                <RotateCcw size={13} />
              </button>
            )}
          </div>
        </div>

        <input
          type="range"
          min="0.5"
          max="1.5"
          step="0.05"
          value={currentPitch}
          onChange={(e) => handlePitchChange(parseFloat(e.target.value))}
          className="w-full accent-[var(--urfi-accent)] cursor-pointer"
        />

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { label: 'Warm (0.90x)', value: 0.9 },
            { label: 'Natural (1.05x)', value: 1.05 },
            { label: 'Bright (1.20x)', value: 1.2 },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => handlePitchChange(preset.value)}
              className={`min-h-[34px] px-3 rounded-lg text-xs transition-colors shrink-0 cursor-pointer ${
                Math.abs(currentPitch - preset.value) < 0.03
                  ? 'bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] font-semibold'
                  : 'bg-[var(--urfi-card)] text-[var(--urfi-text-muted)] border border-[var(--urfi-border)]'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Search & Female-Only Filters */}
      <div className="space-y-2">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--urfi-accent)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Female awaaz search karein (e.g. Kore, Aoede, Zephyr, Sulafat)..."
            className="w-full bg-[var(--urfi-input)] border border-[var(--urfi-border)] rounded-xl pl-9 pr-14 py-2.5 text-xs text-[var(--urfi-text)] placeholder:text-[var(--urfi-text-muted)] focus:outline-none focus:border-[var(--urfi-accent)]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--urfi-accent)] cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {[
            { id: 'pakistani-english', label: `Urdu & PK Best (${voices.filter((v) => v.gender === 'female' && v.isUrduOptimized).length})` },
            { id: 'all', label: `All Female (${voices.filter((v) => v.gender === 'female').length})` },
            { id: 'urdu', label: 'Urdu Recommended' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedFilter(tab.id as any)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors shrink-0 cursor-pointer ${
                selectedFilter === tab.id
                  ? 'bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] font-semibold'
                  : 'bg-[var(--urfi-surface)] text-[var(--urfi-text-muted)] border border-[var(--urfi-border)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Female Voice Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
        {filteredVoices.map((voice) => {
          const isSelected = selectedVoice.toLowerCase() === voice.name.toLowerCase();
          const isPlaying = previewingVoice === voice.name;

          return (
            <div
              key={voice.name}
              onClick={() => handleSelect(voice.name)}
              className={`p-3 rounded-2xl border transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                isSelected
                  ? 'bg-[var(--urfi-accent-soft)] border-[var(--urfi-accent)]'
                  : 'bg-[var(--urfi-surface)] border-[var(--urfi-border)] hover:border-[var(--urfi-accent)]/60'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs sm:text-sm font-semibold text-[var(--urfi-text)] truncate">
                    {voice.name}
                  </span>
                  {voice.name === 'Sulafat' && (
                    <span className="text-[10px] font-medium text-[var(--urfi-accent)] inline-flex items-center gap-0.5">
                      <Star size={10} /> Default
                    </span>
                  )}
                </div>

                {isSelected && (
                  <span className="w-5 h-5 rounded-full bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] flex items-center justify-center shrink-0">
                    <Check size={12} strokeWidth={2.5} />
                  </span>
                )}
              </div>

              <div className="text-xs text-[var(--urfi-text-muted)] leading-snug">
                <span className="text-[var(--urfi-text)] font-medium">{voice.tone}</span>
                {voice.toneRomanUrdu && (
                  <span className="block text-[11px] opacity-85 mt-0.5">
                    {voice.toneRomanUrdu}
                  </span>
                )}
              </div>

              <div className="pt-1.5 border-t border-[var(--urfi-border-subtle)] flex items-center justify-between">
                <span className="text-[11px] text-[var(--urfi-text-muted)]">
                  Female Voice · {voice.isUrduOptimized ? 'Urdu & EN' : 'English'}
                </span>

                <button
                  type="button"
                  onClick={(e) => handleAudition(e, voice)}
                  className={`min-h-[34px] px-2.5 rounded-lg text-xs inline-flex items-center gap-1 transition-colors cursor-pointer ${
                    isPlaying
                      ? 'bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] font-semibold'
                      : 'bg-[var(--urfi-card)] text-[var(--urfi-text)] border border-[var(--urfi-border)] hover:border-[var(--urfi-accent)]'
                  }`}
                >
                  <Volume2 size={12} />
                  <span>{isPlaying ? 'Playing' : 'Sample'}</span>
                </button>
              </div>
            </div>
          );
        })}

        {filteredVoices.length === 0 && (
          <div className="col-span-full py-8 text-center text-[var(--urfi-text-muted)] text-xs">
            Aisi koi awaaz nahi mili. Search clear karke check karein.
          </div>
        )}
      </div>
    </section>
  );
};

export default VoiceSelectionSection;
