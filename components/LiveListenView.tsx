import React, { useState } from 'react';
import {
  ArrowLeft,
  AudioLines,
  MessageSquare,
  Send,
  Square,
  VolumeX,
} from 'lucide-react';
import { SmartVoiceState } from '../types';
import { VoiceCaptureEngine } from '../services/voiceListeningSystem';

interface LiveListenViewProps {
  portraitUrl: string;
  userName: string;
  voiceState: SmartVoiceState;
  captureEngine: VoiceCaptureEngine;
  audioLevel: number;
  transcript: string;
  reply: string;
  error: string | null;
  onStart: () => void;
  onStop: () => void;
  onSubmitNow: () => void;
  onInterrupt: () => void;
  onSwitchEngine: (engine: VoiceCaptureEngine) => void;
  onSendVoiceText: (text: string) => void;
  onOpenChat: () => void;
  onBackHome: () => void;
}

export const LiveListenView: React.FC<LiveListenViewProps> = ({
  portraitUrl,
  userName,
  voiceState,
  captureEngine,
  audioLevel,
  transcript,
  reply,
  error,
  onStart,
  onStop,
  onSubmitNow,
  onInterrupt,
  onSwitchEngine,
  onSendVoiceText,
  onOpenChat,
  onBackHome,
}) => {
  const [quickText, setQuickText] = useState('');

  const isListening = voiceState === 'LISTENING';
  const isSpeaking = voiceState === 'SPEAKING';
  const isBusy = voiceState === 'PROCESSING' || voiceState === 'THINKING';
  const isActive = isListening || isBusy || isSpeaking;

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  const statusText =
    voiceState === 'LISTENING'
      ? captureEngine === 'audio-recorder'
        ? 'Listening (Direct Voice) — Boliye, phir Send Voice tap karein'
        : 'Listening — Aap bol sakte hain'
      : voiceState === 'PROCESSING'
      ? 'Processing audio…'
      : voiceState === 'THINKING'
      ? 'URFI soch rahi hain…'
      : voiceState === 'SPEAKING'
      ? 'URFI bol rahi hain…'
      : voiceState === 'INTERRUPTED'
      ? 'Stopped speaking…'
      : voiceState === 'ERROR'
      ? 'Microphone check required'
      : 'Ready to listen';

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = quickText.trim();
    if (!val) return;
    setQuickText('');
    onSendVoiceText(val);
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackHome}
            className="min-h-[42px] px-3 rounded-xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] text-xs font-medium text-[var(--urfi-text)] inline-flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[var(--urfi-gold)]" />
            <span>Back Home</span>
          </button>

          <button
            type="button"
            onClick={onOpenChat}
            className="min-h-[42px] px-3.5 rounded-xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] text-xs font-medium text-[var(--urfi-text)] inline-flex items-center gap-2 cursor-pointer"
          >
            <MessageSquare className="w-4 h-4 text-[var(--urfi-gold)]" />
            <span>Open Text Chat</span>
          </button>
        </div>

        {/* Crystal-clear Portrait & Real-Time Audio Meter Card */}
        <div className="rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-5 sm:p-8 flex flex-col items-center text-center space-y-5 shadow-2xl">
          <div className="relative">
            <div
              className={`w-32 h-32 sm:w-44 sm:h-44 rounded-full overflow-hidden border-2 transition-all duration-300 ${
                isActive ? 'border-[var(--urfi-gold)]' : 'border-[var(--urfi-border)]'
              }`}
              style={{
                boxShadow: isActive
                  ? `0 0 ${18 + Math.round(audioLevel * 28)}px rgba(214, 183, 121, 0.35)`
                  : '0 12px 30px rgba(0,0,0,0.35)',
              }}
            >
              <img
                src={portraitUrl}
                alt="URFI"
                className="w-full h-full object-cover object-[50%_14%]"
              />
            </div>
          </div>

          <div className="space-y-1">
            <h1
              className="text-2xl sm:text-3xl font-semibold text-[var(--urfi-text)]"
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
            >
              Live Listen with URFI
            </h1>
            <p className="text-xs sm:text-sm font-medium text-[var(--urfi-gold)]">
              {statusText}
            </p>
          </div>

          {/* Voice Engine Selector (Live Speech vs Direct Voice Clip) */}
          <div className="inline-flex items-center rounded-xl p-1 bg-black/25 border border-[var(--urfi-border-subtle)] text-xs">
            <button
              type="button"
              disabled={!speechSupported}
              onClick={() => onSwitchEngine('speech-recognition')}
              className={`min-h-[34px] px-3 rounded-lg font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                captureEngine === 'speech-recognition'
                  ? 'bg-[var(--urfi-olive)] text-[#F5F0E8]'
                  : 'text-[var(--urfi-text-muted)]'
              }`}
            >
              Live Speech
            </button>
            <button
              type="button"
              onClick={() => onSwitchEngine('audio-recorder')}
              className={`min-h-[34px] px-3 rounded-lg font-medium transition-colors cursor-pointer ${
                captureEngine === 'audio-recorder'
                  ? 'bg-[var(--urfi-olive)] text-[#F5F0E8]'
                  : 'text-[var(--urfi-text-muted)]'
              }`}
            >
              Direct Voice Clip
            </button>
          </div>

          {/* Real Audio RMS Meter */}
          <div className="w-full max-w-sm space-y-1.5">
            <div className="w-full h-2.5 rounded-full bg-black/35 overflow-hidden border border-white/10">
              <div
                className="h-full rounded-full transition-all duration-75"
                style={{
                  width: isListening ? `${Math.max(8, Math.round(audioLevel * 100))}%` : isActive ? '35%' : '0%',
                  background: 'linear-gradient(90deg, #496649 0%, #D6B779 100%)',
                }}
              />
            </div>
            <p className="text-[11px] text-[var(--urfi-text-muted)]">
              Urdu, Roman Urdu, Hindi, Sindhi ya English mein baat karein
            </p>
          </div>

          {/* Primary Action Controls */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {!isActive ? (
              <button
                type="button"
                onClick={onStart}
                className="min-h-[52px] px-7 rounded-2xl bg-[var(--urfi-gold)] text-[#111114] font-semibold text-sm inline-flex items-center gap-2.5 shadow-lg active:scale-[0.98] transition-transform cursor-pointer"
              >
                <AudioLines className="w-5 h-5" />
                <span>{voiceState === 'ERROR' ? 'Retry Microphone' : 'Start Listening'}</span>
              </button>
            ) : (
              <>
                {isListening && (
                  <button
                    type="button"
                    onClick={onSubmitNow}
                    className="min-h-[50px] px-5 rounded-2xl bg-[var(--urfi-gold)] text-[#111114] font-semibold text-sm inline-flex items-center gap-2 shadow-lg active:scale-[0.98] transition-transform cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>Send Voice Now</span>
                  </button>
                )}

                {isSpeaking && (
                  <button
                    type="button"
                    onClick={onInterrupt}
                    className="min-h-[50px] px-5 rounded-2xl bg-[var(--urfi-gold)] text-[#111114] font-semibold text-sm inline-flex items-center gap-2 shadow-lg active:scale-[0.98] transition-transform cursor-pointer"
                  >
                    <VolumeX className="w-4 h-4" />
                    <span>Interrupt</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onStop}
                  className="min-h-[50px] px-6 rounded-2xl bg-[var(--urfi-olive)] border border-[var(--urfi-gold)]/45 text-[#F5F0E8] font-semibold text-sm inline-flex items-center gap-2 shadow-lg active:scale-[0.98] transition-transform cursor-pointer"
                >
                  <Square className="w-4 h-4 fill-current text-[#D6B779]" />
                  <span>Stop</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Error Notice */}
        {error && (
          <div className="rounded-2xl p-4 bg-[var(--urfi-card)] border border-rose-400/40 text-xs sm:text-sm text-[var(--urfi-text)] leading-relaxed space-y-2">
            <p>{error}</p>
            <p className="text-[11px] text-[var(--urfi-text-muted)]">
              Tip: Agar Live Speech mobile par kaam na kare to upar &ldquo;Direct Voice Clip&rdquo; select karke bole aur &ldquo;Send Voice Now&rdquo; tap karein.
            </p>
          </div>
        )}

        {/* Live Transcript & URFI Reply */}
        {(transcript || reply) && (
          <div className="rounded-2xl p-4 sm:p-5 bg-[var(--urfi-card)] border border-[var(--urfi-border)] space-y-3">
            {transcript && (
              <div className="space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--urfi-text-muted)]">
                  {userName || 'Ilyas'}
                </span>
                <p className="text-sm text-[var(--urfi-text)] leading-relaxed">{transcript}</p>
              </div>
            )}
            {reply && (
              <div className="pt-3 border-t border-[var(--urfi-border-subtle)] space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--urfi-gold)]">
                  URFI
                </span>
                <p className="text-sm text-[var(--urfi-text)] leading-relaxed">{reply}</p>
              </div>
            )}
          </div>
        )}

        {/* Quick Voice Text Input (Always responds with spoken female audio) */}
        <form
          onSubmit={handleQuickSubmit}
          className="flex items-center gap-2 p-2 rounded-2xl bg-[var(--urfi-card)] border border-[var(--urfi-border-subtle)]"
        >
          <input
            type="text"
            value={quickText}
            onChange={(e) => setQuickText(e.target.value)}
            placeholder="Ya yahan likh kar bolne ke liye bhejein…"
            className="flex-1 min-h-[42px] px-3 bg-transparent text-sm text-[var(--urfi-text)] placeholder:text-[var(--urfi-text-muted)] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!quickText.trim() || isBusy}
            className="min-h-[42px] px-4 rounded-xl bg-[var(--urfi-gold)] text-[#111114] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Speak Reply</span>
          </button>
        </form>
      </div>
    </div>
  );
};

export default LiveListenView;
