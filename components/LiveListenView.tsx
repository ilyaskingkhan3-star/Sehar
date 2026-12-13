import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  AudioLines,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  Repeat,
  Send,
  Sparkles,
  UserCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SmartVoiceState, UrfiMoodType } from '../types';
import { VoiceCaptureEngine } from '../services/voiceListeningSystem';
import { AnimatedUrfiAvatar } from './AnimatedUrfiAvatar';
import { AudioWaveform } from './AudioWaveform';

export interface LiveConversationTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
}

interface LiveListenViewProps {
  portraitUrl: string;
  userName: string;
  voiceState: SmartVoiceState;
  captureEngine: VoiceCaptureEngine;
  audioLevel: number;
  transcript: string;
  reply: string;
  liveTurns?: LiveConversationTurn[];
  error: string | null;
  micMuted: boolean;
  speakerMuted: boolean;
  continuousVoice: boolean;
  activeMood?: UrfiMoodType;
  selectedVoice: string;
  onStart: () => void;
  onStop: () => void;
  onToggleMicMute: () => void;
  onToggleSpeakerMute: () => void;
  onToggleContinuous: () => void;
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
  liveTurns = [],
  error,
  micMuted,
  speakerMuted,
  continuousVoice,
  activeMood = 'neutral',
  selectedVoice,
  onStart,
  onStop,
  onToggleMicMute,
  onToggleSpeakerMute,
  onToggleContinuous,
  onSubmitNow,
  onInterrupt,
  onSwitchEngine,
  onSendVoiceText,
  onOpenChat,
  onBackHome,
}) => {
  const [quickText, setQuickText] = useState('');
  const [avatarDisplayMode, setAvatarDisplayMode] = useState<'animated' | 'portrait'>('animated');
  const turnsEndRef = useRef<HTMLDivElement>(null);

  const isListening = voiceState === 'LISTENING';
  const isSpeaking = voiceState === 'SPEAKING';
  const isBusy = voiceState === 'PROCESSING' || voiceState === 'THINKING';
  const isActive = isListening || isBusy || isSpeaking;

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  useEffect(() => {
    turnsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [liveTurns.length, transcript, reply]);

  const statusText =
    micMuted && isActive
      ? 'Mic muted — Unmute karke baat karein'
      : voiceState === 'LISTENING'
      ? captureEngine === 'audio-recorder'
        ? 'Sun rahi hoon (Direct Clip) — Boliye aur Send tap karein'
        : 'Sun rahi hoon — Aap bol sakte hain'
      : voiceState === 'PROCESSING'
      ? 'Awaaz samajh rahi hoon…'
      : voiceState === 'THINKING'
      ? 'URFI soch rahi hain…'
      : voiceState === 'SPEAKING'
      ? speakerMuted
        ? 'URFI bol rahi hain (Speaker Muted)'
        : 'URFI bol rahi hain…'
      : voiceState === 'INTERRUPTED'
      ? 'Guftagu rok di gayi…'
      : voiceState === 'ERROR'
      ? 'Microphone permission ya setup check karein'
      : 'Voice Call ke liye tayyar';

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
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackHome}
            className="min-h-[44px] px-3.5 rounded-xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)] text-xs font-medium text-[var(--urfi-text)] inline-flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[var(--urfi-accent)]" />
            <span>Home</span>
          </button>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl p-1 bg-[var(--urfi-card)] border border-[var(--urfi-border)] text-[11px]">
              <button
                type="button"
                onClick={() => setAvatarDisplayMode('animated')}
                className={`min-h-[34px] px-2.5 rounded-lg font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  avatarDisplayMode === 'animated'
                    ? 'bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)]'
                    : 'text-[var(--urfi-text-muted)]'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span>Animated</span>
              </button>
              <button
                type="button"
                onClick={() => setAvatarDisplayMode('portrait')}
                className={`min-h-[34px] px-2.5 rounded-lg font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  avatarDisplayMode === 'portrait'
                    ? 'bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)]'
                    : 'text-[var(--urfi-text-muted)]'
                }`}
              >
                <UserCheck className="w-3 h-3" />
                <span>Portrait</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenChat}
              className="min-h-[44px] px-3.5 rounded-xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)] text-xs font-medium text-[var(--urfi-text)] inline-flex items-center gap-2 cursor-pointer"
            >
              <MessageSquare className="w-4 h-4 text-[var(--urfi-accent)]" />
              <span className="hidden sm:inline">Text Chat</span>
            </button>
          </div>
        </div>

        {/* Animated Lip-Sync Female Companion Stage */}
        <div className="rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-5 sm:p-7 flex flex-col items-center text-center space-y-5 shadow-xl">
          {/* Active Listening & Speaking Neural Orb Container */}
          <div
            data-testid="neural-orb-container"
            className={`relative flex items-center justify-center rounded-full p-3 sm:p-4 transition-all duration-300 ${
              (isListening && !micMuted) || isSpeaking
                ? 'bg-[radial-gradient(circle,var(--urfi-accent-soft)_0%,transparent_72%)] ring-1 ring-[var(--urfi-accent)]/40 shadow-[0_0_32px_var(--urfi-accent-soft)]'
                : isBusy
                ? 'bg-[radial-gradient(circle,rgba(147,197,253,0.14)_0%,transparent_72%)] ring-1 ring-sky-400/35'
                : ''
            }`}
          >
            <AnimatedUrfiAvatar
              portraitUrl={portraitUrl}
              voiceState={voiceState}
              micAudioLevel={audioLevel}
              micMuted={micMuted}
              speakerMuted={speakerMuted}
              mood={activeMood}
              displayMode={avatarDisplayMode}
            />

            {/* Embedded AudioWaveform inside active listening & speaking neural orb */}
            {((isListening && !micMuted) || isSpeaking) && (
              <div className="absolute bottom-1 sm:bottom-1.5 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
                <AudioWaveform
                  voiceState={voiceState}
                  audioLevel={audioLevel}
                  micMuted={micMuted}
                  speakerMuted={speakerMuted}
                  variant="orb"
                />
              </div>
            )}
          </div>

          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-semibold text-[var(--urfi-text)] tracking-tight">
              URFI Female Companion
            </h1>
            <p className="text-[11px] text-[var(--urfi-text-muted)]">
              Voice: {selectedVoice} (Female) · Pakistani Urdu / Roman Urdu / English
            </p>
            <p
              className={`pt-1 text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 ${
                voiceState === 'ERROR'
                  ? 'text-rose-400'
                  : isActive
                  ? 'text-[var(--urfi-accent)]'
                  : 'text-[var(--urfi-text-muted)]'
              }`}
            >
              {micMuted && isActive ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              <span>{statusText}</span>
            </p>
          </div>

          {/* Engine & Continuous Voice Toggles */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <div className="inline-flex items-center rounded-xl p-1 bg-[var(--urfi-surface)] border border-[var(--urfi-border)] text-xs">
              <button
                type="button"
                disabled={!speechSupported}
                onClick={() => onSwitchEngine('speech-recognition')}
                className={`min-h-[34px] px-3 rounded-lg font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  captureEngine === 'speech-recognition'
                    ? 'bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)]'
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
                    ? 'bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)]'
                    : 'text-[var(--urfi-text-muted)]'
                }`}
              >
                Direct Clip
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleContinuous}
              aria-pressed={continuousVoice}
              className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                continuousVoice
                  ? 'bg-[var(--urfi-accent-soft)] border-[var(--urfi-accent)] text-[var(--urfi-text)]'
                  : 'bg-[var(--urfi-surface)] border-[var(--urfi-border)] text-[var(--urfi-text-muted)]'
              }`}
            >
              <Repeat className="w-3.5 h-3.5 text-[var(--urfi-accent)]" />
              <span>Continuous: {continuousVoice ? 'On' : 'Off'}</span>
            </button>
          </div>

          <p className="text-[11px] text-[var(--urfi-text-muted)]">
            Microphone sirf aap ke Start tap karne ke baad hi on hoga
          </p>

          {/* Call Controls: Start, Mic Mute, Speaker Mute, Interrupt, Send, End Call */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            {!isActive ? (
              <button
                type="button"
                onClick={onStart}
                className="min-h-[52px] px-7 rounded-2xl bg-[var(--urfi-accent)] hover:bg-[var(--urfi-accent-hover)] text-[var(--urfi-accent-contrast)] font-semibold text-sm inline-flex items-center gap-2.5 active:scale-[0.98] transition-all cursor-pointer shadow-md"
              >
                <AudioLines className="w-5 h-5" />
                <span>{voiceState === 'ERROR' ? 'Retry Microphone' : 'Start Voice Call'}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onToggleMicMute}
                  aria-label={micMuted ? 'Unmute Microphone' : 'Mute Microphone'}
                  className={`min-h-[48px] px-4 rounded-2xl border font-medium text-xs sm:text-sm inline-flex items-center gap-2 active:scale-[0.98] transition-all cursor-pointer ${
                    micMuted
                      ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                      : 'bg-[var(--urfi-surface)] border-[var(--urfi-border)] text-[var(--urfi-text)] hover:border-[var(--urfi-accent)]'
                  }`}
                >
                  {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4 text-[var(--urfi-accent)]" />}
                  <span>{micMuted ? 'Unmute Mic' : 'Mute Mic'}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleSpeakerMute}
                  aria-label={speakerMuted ? 'Unmute Speaker' : 'Mute Speaker'}
                  className={`min-h-[48px] px-4 rounded-2xl border font-medium text-xs sm:text-sm inline-flex items-center gap-2 active:scale-[0.98] transition-all cursor-pointer ${
                    speakerMuted
                      ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                      : 'bg-[var(--urfi-surface)] border-[var(--urfi-border)] text-[var(--urfi-text)] hover:border-[var(--urfi-accent)]'
                  }`}
                >
                  {speakerMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-[var(--urfi-accent)]" />}
                  <span>{speakerMuted ? 'Speaker Off' : 'Speaker On'}</span>
                </button>

                {isListening && !micMuted && (
                  <button
                    type="button"
                    onClick={onSubmitNow}
                    className="min-h-[48px] px-4 rounded-2xl bg-[var(--urfi-accent)] hover:bg-[var(--urfi-accent-hover)] text-[var(--urfi-accent-contrast)] font-semibold text-xs sm:text-sm inline-flex items-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>Send Voice</span>
                  </button>
                )}

                {isSpeaking && (
                  <button
                    type="button"
                    onClick={onInterrupt}
                    className="min-h-[48px] px-4 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-accent)] text-[var(--urfi-text)] font-semibold text-xs sm:text-sm inline-flex items-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <VolumeX className="w-4 h-4 text-[var(--urfi-accent)]" />
                    <span>Interrupt</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onStop}
                  className="min-h-[48px] px-5 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs sm:text-sm inline-flex items-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <PhoneOff className="w-4 h-4" />
                  <span>End Call</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Permission & Error Notice */}
        {error && (
          <div className="rounded-2xl p-4 bg-[var(--urfi-card)] border border-rose-500/45 text-xs sm:text-sm text-[var(--urfi-text)] leading-relaxed space-y-2">
            <p className="font-medium text-rose-400">{error}</p>
            <p className="text-[11px] text-[var(--urfi-text-muted)]">
              Browser address bar se microphone permission allow karein, ya &ldquo;Direct Clip&rdquo; select karke bole aur &ldquo;Send Voice&rdquo; tap karein.
            </p>
          </div>
        )}

        {/* Live Conversation Text Feed */}
        {(liveTurns.length > 0 || transcript || reply) && (
          <div className="rounded-2xl p-4 sm:p-5 bg-[var(--urfi-card)] border border-[var(--urfi-border)] space-y-3 max-h-72 overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[var(--urfi-border-subtle)] pb-2">
              <span className="text-xs font-semibold text-[var(--urfi-accent)] uppercase tracking-wider">
                Live Conversation Text
              </span>
              <span className="text-[11px] text-[var(--urfi-text-muted)]">
                {liveTurns.length > 0 ? `${liveTurns.length} messages` : 'Active turn'}
              </span>
            </div>

            {liveTurns.map((turn) => (
              <div
                key={turn.id}
                className={`p-3 rounded-xl text-sm leading-relaxed ${
                  turn.role === 'user'
                    ? 'bg-[var(--urfi-surface)] border border-[var(--urfi-border-subtle)] text-[var(--urfi-text)]'
                    : 'bg-[var(--urfi-accent-soft)] border border-[var(--urfi-accent)]/30 text-[var(--urfi-text)]'
                }`}
              >
                <span
                  className={`block text-[10px] font-semibold uppercase tracking-wider mb-1 ${
                    turn.role === 'user' ? 'text-[var(--urfi-text-muted)]' : 'text-[var(--urfi-accent)]'
                  }`}
                >
                  {turn.role === 'user' ? userName || 'Ilyas' : 'URFI'}
                </span>
                <p>{turn.text}</p>
              </div>
            ))}

            {transcript && (!liveTurns.length || liveTurns[liveTurns.length - 1]?.text !== transcript) && (
              <div className="p-3 rounded-xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] text-sm text-[var(--urfi-text)]">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--urfi-text-muted)] mb-1">
                  {userName || 'Ilyas'} (Live)
                </span>
                <p>{transcript}</p>
              </div>
            )}

            {liveTurns.length === 0 && reply && (
              <div className="p-3 rounded-xl bg-[var(--urfi-accent-soft)] border border-[var(--urfi-accent)]/30 text-sm text-[var(--urfi-text)]">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--urfi-accent)] mb-1">
                  URFI
                </span>
                <p>{reply}</p>
              </div>
            )}
            <div ref={turnsEndRef} />
          </div>
        )}

        {/* Quick Voice Text Input */}
        <form
          onSubmit={handleQuickSubmit}
          className="flex items-center gap-2 p-2 rounded-2xl bg-[var(--urfi-input)] border border-[var(--urfi-border)] focus-within:border-[var(--urfi-accent)]"
        >
          <input
            type="text"
            value={quickText}
            onChange={(e) => setQuickText(e.target.value)}
            placeholder="Ya yahan likh kar URFI se awaaz mein jawab sunein…"
            className="flex-1 min-h-[44px] px-3 bg-transparent text-sm text-[var(--urfi-text)] placeholder:text-[var(--urfi-text-muted)] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!quickText.trim() || isBusy}
            className="min-h-[44px] px-4 rounded-xl bg-[var(--urfi-accent)] hover:bg-[var(--urfi-accent-hover)] text-[var(--urfi-accent-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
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
