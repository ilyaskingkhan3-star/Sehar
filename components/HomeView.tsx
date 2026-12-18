import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUp,
  Mic,
  MicOff,
  X,
} from 'lucide-react';
import { SmartVoiceState, UrfiMoodType, UserProfile } from '../types';
import { LiveVoiceOrbCanvas } from './LiveVoiceOrbCanvas';
import { MoodPresetChips } from './MoodPresetChips';
import { MoodPresetId } from '../services/moodPresets';
import { createSpeechRecognizer } from '../services/speechService';

interface HomeViewProps {
  profile: UserProfile;
  voiceState: SmartVoiceState;
  audioLevel: number;
  getMicFrequencyData?: (target?: Uint8Array) => Uint8Array | null;
  transcript: string;
  reply: string;
  voiceError: string | null;
  activeMood?: UrfiMoodType;
  onSelectMoodPreset?: (presetId: MoodPresetId) => void;
  onToggleVoiceOrb: () => void;
  onClearVoiceError: () => void;
  onSubmitHomePrompt: (prompt: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  profile,
  voiceState,
  audioLevel,
  getMicFrequencyData,
  transcript,
  reply,
  voiceError,
  activeMood = 'neutral',
  onSelectMoodPreset,
  onToggleVoiceOrb,
  onClearVoiceError,
  onSubmitHomePrompt,
}) => {
  const [homeDraft, setHomeDraft] = useState('');
  const [isDictating, setIsDictating] = useState(false);
  const [dictateError, setDictateError] = useState<string | null>(null);
  const recognizerRef = useRef<any>(null);

  const activeStatusLabel = useMemo(() => {
    switch (voiceState) {
      case 'LISTENING':
        return profile.language === 'ur' ? 'سن رہی ہوں...' : 'Listening...';
      case 'PROCESSING':
      case 'THINKING':
        return profile.language === 'ur' ? 'سوچ رہی ہوں...' : 'Thinking...';
      case 'SPEAKING':
        return profile.language === 'ur' ? 'بول رہی ہوں...' : 'Speaking...';
      case 'INTERRUPTED':
        return 'Interrupted';
      case 'ERROR':
        return 'Tap orb to retry';
      default:
        return '';
    }
  }, [voiceState, profile.language]);

  const handleToggleDictate = () => {
    setDictateError(null);
    if (isDictating) {
      try {
        recognizerRef.current?.stop();
      } catch {}
      recognizerRef.current = null;
      setIsDictating(false);
      return;
    }

    const rec = createSpeechRecognizer(
      profile.language,
      (text) => setHomeDraft(text),
      (err) => {
        setIsDictating(false);
        recognizerRef.current = null;
        if (err === 'not-allowed' || err === 'service-not-allowed') {
          setDictateError('Microphone permission allow karein.');
        } else if (err === 'network' || err === 'audio-capture') {
          onToggleVoiceOrb();
        }
      },
      () => {
        setIsDictating(false);
        recognizerRef.current = null;
      }
    );

    if (!rec) {
      onToggleVoiceOrb();
      return;
    }

    try {
      recognizerRef.current = rec;
      rec.start();
      setIsDictating(true);
    } catch {
      setIsDictating(false);
      onToggleVoiceOrb();
    }
  };

  const handleSendFromHome = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const text = homeDraft.trim();
    if (!text) return;
    if (isDictating) {
      try {
        recognizerRef.current?.stop();
      } catch {}
      recognizerRef.current = null;
      setIsDictating(false);
    }
    setHomeDraft('');
    onSubmitHomePrompt(text);
  };

  const isVoiceBusy = voiceState !== 'IDLE';

  return (
    <main
      data-testid="home-oled-view"
      className="relative flex-1 min-h-0 flex flex-col justify-between overflow-hidden bg-[#000000] text-white px-4 sm:px-6 pt-2 pb-3 sm:pb-5 select-none"
    >
      {/* Subtle Futuristic Atmospheric Depth (Blue, Violet & Cyan on Pure OLED #000000) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute left-1/2 top-[45%] -translate-x-1/2 -translate-y-1/2 w-[360px] sm:w-[500px] h-[360px] sm:h-[500px] rounded-full blur-3xl opacity-30 transition-opacity duration-500"
          style={{
            background:
              'radial-gradient(circle, rgba(56,189,248,0.22) 0%, rgba(139,92,246,0.16) 40%, rgba(34,211,238,0.08) 66%, transparent 78%)',
          }}
        />
        <div
          className="absolute left-1/2 top-[45%] -translate-x-1/2 -translate-y-1/2 w-[268px] sm:w-[320px] h-[268px] sm:h-[320px] rounded-full border border-cyan-400/[0.07]"
          style={{
            boxShadow: 'inset 0 0 36px rgba(56, 189, 248, 0.04)',
          }}
        />
      </div>

      {/* Exact Center Futuristic Living 3D AI Orb & Open Stage */}
      <section className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center w-full max-w-2xl mx-auto">
        <LiveVoiceOrbCanvas
          sizeVariant="fullscreen"
          voiceState={voiceState}
          micAudioLevel={audioLevel}
          getMicFrequencyData={getMicFrequencyData}
          onPress={onToggleVoiceOrb}
          ariaLabel={activeStatusLabel || 'Tap orb to speak with URFI'}
        />

        {/* Minimal Live Status & Captions (only rendered when active or showing voice error) */}
        <div className="mt-3 w-full max-w-md min-h-[48px] max-h-[112px] overflow-y-auto px-2 text-center space-y-1.5 no-scrollbar">
          {voiceError ? (
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-300">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="text-left">{voiceError}</span>
              <button
                type="button"
                onClick={onClearVoiceError}
                className="p-0.5 text-rose-300/80 hover:text-rose-200 cursor-pointer"
                aria-label="Dismiss voice error"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <>
              {activeStatusLabel && (
                <p
                  data-testid="home-voice-status"
                  className={`text-xs font-medium tracking-wider uppercase ${
                    voiceState === 'ERROR'
                      ? 'text-rose-300'
                      : voiceState === 'THINKING' || voiceState === 'PROCESSING'
                      ? 'text-violet-300'
                      : voiceState === 'SPEAKING'
                      ? 'text-blue-300'
                      : 'text-cyan-300'
                  }`}
                >
                  {activeStatusLabel}
                </p>
              )}

              {transcript && (
                <p className="text-sm text-zinc-200 leading-snug break-words">
                  “{transcript}”
                </p>
              )}

              {reply && (
                <p className="text-xs sm:text-[13px] text-cyan-100/85 leading-relaxed break-words">
                  {reply}
                </p>
              )}

              {!isVoiceBusy && !transcript && !reply && (
                <p className="text-[11px] tracking-wide text-zinc-500">
                  Tap orb to speak
                </p>
              )}
            </>
          )}
        </div>
      </section>

      {/* Fixed Bottom ChatGPT-Style OLED Message Input */}
      <footer className="relative z-10 w-full max-w-2xl mx-auto pt-1 space-y-1">
        {onSelectMoodPreset && (
          <div className="px-0.5 flex sm:justify-center">
            <MoodPresetChips
              pinnedMood={profile.pinnedMood}
              activeMood={activeMood}
              onSelectPreset={onSelectMoodPreset}
              variant="oled"
              testIdPrefix="home-mood-chip"
            />
          </div>
        )}
        <form
          onSubmit={handleSendFromHome}
          className="flex items-center gap-2 rounded-[28px] bg-[#0B0E17]/90 border border-white/[0.12] px-3 py-1.5 backdrop-blur-xl focus-within:border-cyan-400/45 transition-colors shadow-[0_8px_32px_rgba(0,0,0,0.65)]"
        >
          <input
            type="text"
            value={homeDraft}
            onChange={(e) => setHomeDraft(e.target.value)}
            data-testid="home-message-input"
            placeholder={isDictating ? 'Listening...' : 'Message URFI'}
            className="flex-1 min-h-[44px] bg-transparent pl-2 pr-1 text-sm sm:text-[15px] text-white placeholder:text-zinc-500 outline-none min-w-0"
          />

          <button
            type="button"
            onClick={handleToggleDictate}
            data-testid="home-input-mic"
            aria-label={isDictating ? 'Stop voice dictation' : 'Voice dictation'}
            title={isDictating ? 'Stop voice dictation' : 'Voice dictation'}
            className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full transition-colors cursor-pointer shrink-0 ${
              isDictating
                ? 'bg-rose-500/20 text-rose-300'
                : 'text-zinc-400 hover:text-cyan-300 hover:bg-white/[0.06]'
            }`}
          >
            {isDictating ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <button
            type="submit"
            disabled={!homeDraft.trim()}
            data-testid="home-input-send"
            aria-label="Send message"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full bg-gradient-to-tr from-blue-600 via-cyan-500 to-violet-500 text-white disabled:opacity-25 hover:brightness-110 transition-all cursor-pointer shrink-0 shadow-[0_0_16px_rgba(56,189,248,0.28)]"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
        </form>

        {dictateError && (
          <p className="text-[11px] text-rose-400 text-center mt-1.5">{dictateError}</p>
        )}
      </footer>
    </main>
  );
};

export default HomeView;
