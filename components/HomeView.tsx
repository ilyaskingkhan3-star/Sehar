import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowUp,
  AudioLines,
  Battery,
  BatteryCharging,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  MessageCircle,
  MessageSquare,
  Mic,
  MicOff,
  Phone,
  Play,
  ShieldCheck,
  Smartphone,
  Sparkles,
  VolumeX,
  X,
} from 'lucide-react';
import { MobileActionLog, SmartVoiceState, UrfiMoodType, UserProfile } from '../types';
import { LiveVoiceOrbCanvas } from './LiveVoiceOrbCanvas';
import { AudioWaveform } from './AudioWaveform';
import { MoodPresetChips } from './MoodPresetChips';
import {
  getMoodDisplayLabel,
  MoodPresetId,
  resolveActivePresetId,
} from '../services/moodPresets';
import { createSpeechRecognizer } from '../services/speechService';
import { isNativeAndroidApk } from '../services/androidBridgeService';

interface BatteryManagerLike extends EventTarget {
  level: number;
  charging: boolean;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

interface HomeViewProps {
  profile: UserProfile;
  voiceState: SmartVoiceState;
  audioLevel: number;
  micMuted?: boolean;
  getMicFrequencyData?: (target?: Uint8Array) => Uint8Array | null;
  transcript: string;
  reply: string;
  voiceError: string | null;
  activeMood?: UrfiMoodType;
  actionLogs?: MobileActionLog[];
  onSelectMoodPreset?: (presetId: MoodPresetId) => void;
  onToggleVoiceOrb: () => void;
  onOpenLiveListen?: () => void;
  onOpenChats?: () => void;
  onToggleMicMute?: () => void;
  onClearVoiceError: () => void;
  onOpenSmartControl?: () => void;
  onSubmitHomePrompt: (prompt: string) => void;
}

const QUICK_COMMANDS = [
  { id: 'call', label: 'Call', command: 'Call', icon: Phone },
  { id: 'whatsapp', label: 'WhatsApp', command: 'WhatsApp kholo', icon: MessageCircle },
  { id: 'youtube', label: 'YouTube', command: 'YouTube kholo', icon: Play },
  { id: 'camera', label: 'Camera', command: 'Camera kholo', icon: Camera },
] as const;

function formatActivityTime(ts: number): string {
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return 'Abhi';
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  return new Date(ts).toLocaleDateString([], { day: 'numeric', month: 'short' });
}

export const HomeView: React.FC<HomeViewProps> = ({
  profile,
  voiceState,
  audioLevel,
  micMuted = false,
  getMicFrequencyData,
  transcript,
  reply,
  voiceError,
  activeMood = 'neutral',
  actionLogs = [],
  onSelectMoodPreset,
  onToggleVoiceOrb,
  onOpenLiveListen,
  onOpenChats,
  onToggleMicMute,
  onClearVoiceError,
  onOpenSmartControl,
  onSubmitHomePrompt,
}) => {
  const [homeDraft, setHomeDraft] = useState('');
  const [isDictating, setIsDictating] = useState(false);
  const [dictateError, setDictateError] = useState<string | null>(null);
  const [batteryState, setBatteryState] = useState<{
    supported: boolean;
    level: number | null;
    charging: boolean;
  }>({ supported: false, level: null, charging: false });
  const [activitiesOpen, setActivitiesOpen] = useState(false);
  const [moodDrawerOpen, setMoodDrawerOpen] = useState(false);
  const recognizerRef = useRef<any>(null);

  const isApk = isNativeAndroidApk();

  useEffect(() => {
    let active = true;
    let batteryRef: BatteryManagerLike | null = null;
    const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryManagerLike> };

    if (typeof nav.getBattery !== 'function') {
      return;
    }

    const syncBattery = () => {
      if (!active || !batteryRef) return;
      setBatteryState({
        supported: true,
        level: Math.round(Math.max(0, Math.min(1, batteryRef.level)) * 100),
        charging: Boolean(batteryRef.charging),
      });
    };

    nav
      .getBattery()
      .then((bat) => {
        if (!active) return;
        batteryRef = bat;
        syncBattery();
        bat.addEventListener('levelchange', syncBattery);
        bat.addEventListener('chargingchange', syncBattery);
      })
      .catch(() => {
        if (!active) return;
        setBatteryState({ supported: false, level: null, charging: false });
      });

    return () => {
      active = false;
      if (batteryRef) {
        batteryRef.removeEventListener('levelchange', syncBattery);
        batteryRef.removeEventListener('chargingchange', syncBattery);
      }
    };
  }, []);

  const greetingText = useMemo(() => {
    if (profile.language === 'ur') {
      return 'السلام علیکم! میں عرفی ہوں آپ کی پرسنل اسسٹنٹ';
    }
    return 'Assalamualaikum mein urfi hu apki personal assistant !';
  }, [profile.language]);

  const activeMoodLabel = useMemo(() => {
    const selectedId = resolveActivePresetId(profile.pinnedMood);
    if (selectedId === 'auto') {
      return activeMood && activeMood !== 'neutral'
        ? getMoodDisplayLabel(activeMood as UrfiMoodType)
        : 'Auto';
    }
    return selectedId.charAt(0).toUpperCase() + selectedId.slice(1);
  }, [profile.pinnedMood, activeMood]);

  const activeStatusLabel = useMemo(() => {
    if (micMuted && voiceState === 'IDLE') {
      return profile.language === 'ur' ? 'مائیک میوٹ ہے' : 'Mic Muted';
    }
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
  }, [voiceState, profile.language, micMuted]);

  const recentLogs = useMemo(() => actionLogs.slice(0, 3), [actionLogs]);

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
  const inputPlaceholder =
    isDictating
      ? 'Listening...'
      : profile.language === 'ur'
      ? 'عرفی کو پیغام لکھیں...'
      : 'Roman Urdu mein URFI se baat karein...';

  return (
    <main
      data-testid="home-oled-view"
      className="relative flex-1 min-h-0 flex flex-col overflow-y-auto overflow-x-hidden bg-[#000000] text-white px-4 sm:px-6 pt-2 pb-3 sm:pb-5 select-none no-scrollbar"
    >
      {/* Subtle Futuristic Atmospheric Depth on Pure OLED #000000 */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div
          className="absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2 w-[360px] sm:w-[500px] h-[360px] sm:h-[500px] rounded-full blur-3xl opacity-30 transition-opacity duration-500"
          style={{
            background:
              'radial-gradient(circle, rgba(56,189,248,0.22) 0%, rgba(139,92,246,0.16) 40%, rgba(34,211,238,0.08) 66%, transparent 78%)',
          }}
        />
        <div
          className="absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2 w-[268px] sm:w-[320px] h-[268px] sm:h-[320px] rounded-full border border-cyan-400/[0.07]"
          style={{
            boxShadow: 'inset 0 0 36px rgba(56, 189, 248, 0.04)',
          }}
        />
      </div>

      {/* Top Greeting + Honest Device Status Strip */}
      <header className="relative z-10 w-full max-w-2xl mx-auto flex flex-col items-center gap-2 pt-1">
        <p
          data-testid="home-greeting"
          className="text-center text-sm sm:text-[15px] font-medium tracking-tight text-cyan-50/95 leading-snug px-3"
        >
          {greetingText}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={onOpenSmartControl}
            data-testid="home-mobile-control-status"
            className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] text-[11px] font-medium text-zinc-200 transition-colors cursor-pointer"
          >
            {isApk ? (
              <ShieldCheck className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            ) : (
              <Smartphone className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            )}
            <span>{isApk ? 'Mobile Control: APK Active' : 'Mobile Control: Browser Mode'}</span>
          </button>

          <div
            data-testid="home-battery-status"
            className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.1] text-[11px] font-medium text-zinc-200"
            title={
              batteryState.supported
                ? batteryState.charging
                  ? 'Charging'
                  : 'Battery level'
                : 'Battery API is browser ya device mein dastiyab nahi'
            }
          >
            {batteryState.charging ? (
              <BatteryCharging className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            ) : (
              <Battery
                className={`w-3.5 h-3.5 shrink-0 ${
                  batteryState.level !== null && batteryState.level <= 20
                    ? 'text-rose-400'
                    : 'text-zinc-300'
                }`}
              />
            )}
            <span>
              {batteryState.supported && batteryState.level !== null
                ? `${batteryState.level}%${batteryState.charging ? ' · Charging' : ''}`
                : 'Battery: N/A'}
            </span>
          </div>
        </div>
      </header>

      {/* Center Futuristic Living 3D AI Orb + Live Waveform + Mic Control */}
      <section className="relative z-10 flex-1 min-h-[248px] flex flex-col items-center justify-center w-full max-w-2xl mx-auto py-2">
        <LiveVoiceOrbCanvas
          sizeVariant="fullscreen"
          voiceState={voiceState}
          micAudioLevel={micMuted ? 0 : audioLevel}
          getMicFrequencyData={micMuted ? undefined : getMicFrequencyData}
          onPress={onToggleVoiceOrb}
          ariaLabel={activeStatusLabel || 'Tap orb to speak with URFI'}
        />

        {/* Live Voice Waveform */}
        <div
          data-testid="home-voice-waveform"
          className="mt-1 flex items-center justify-center w-full max-w-[260px]"
        >
          <AudioWaveform
            voiceState={voiceState}
            audioLevel={audioLevel}
            micMuted={micMuted}
            variant="orb"
          />
        </div>

        {/* Status, Captions & Mic Mute/Unmute */}
        <div className="mt-1.5 w-full max-w-md min-h-[38px] max-h-[88px] overflow-y-auto px-2 text-center space-y-1 no-scrollbar">
          {voiceError ? (
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-300">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="text-left">{voiceError}</span>
              <button
                type="button"
                onClick={onClearVoiceError}
                className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center text-rose-300/80 hover:text-rose-200 cursor-pointer"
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
                    voiceState === 'ERROR' || (micMuted && voiceState === 'IDLE')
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

              {!isVoiceBusy && !transcript && !reply && !micMuted && (
                <p className="text-[11px] tracking-wide text-zinc-500">
                  Orb par tap karke baat karein
                </p>
              )}
            </>
          )}
        </div>

        {/* Dedicated Mic Mute / Unmute Button */}
        {onToggleMicMute && (
          <div className="mt-2 flex items-center justify-center">
            <button
              type="button"
              onClick={onToggleMicMute}
              data-testid="home-mic-mute-button"
              aria-pressed={micMuted}
              aria-label={micMuted ? 'Unmute microphone' : 'Mute microphone'}
              className={`min-h-[48px] px-5 rounded-full border inline-flex items-center gap-2 text-xs font-semibold transition-all cursor-pointer ${
                micMuted
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-200 hover:bg-rose-500/25'
                  : 'bg-white/[0.05] border-white/[0.12] text-cyan-100 hover:bg-white/[0.1] hover:border-cyan-400/40'
              }`}
            >
              {micMuted ? (
                <>
                  <VolumeX className="w-4 h-4 text-rose-300 shrink-0" />
                  <span>Mic Muted · Unmute</span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4 text-cyan-300 shrink-0" />
                  <span>Mic Active · Mute</span>
                </>
              )}
            </button>
          </div>
        )}
      </section>

      {/* Bottom Hub: Left AI Mood | Center Live Listen | Right Chats + Quick Commands + Input */}
      <footer className="relative z-10 w-full max-w-2xl mx-auto pt-1 space-y-2.5">
        {/* Primary 3-Slot Hub: Left AI Mood, Center Live Listen, Right Chats */}
        <div
          data-testid="home-primary-hub"
          className="grid grid-cols-3 items-center gap-2 px-1"
        >
          {/* Left: AI Mood */}
          <button
            type="button"
            data-testid="home-hub-ai-mood"
            aria-expanded={moodDrawerOpen}
            onClick={() => setMoodDrawerOpen((v) => !v)}
            className={`min-h-[54px] rounded-2xl border flex flex-col items-center justify-center gap-1 px-2 py-2 transition-all cursor-pointer ${
              moodDrawerOpen
                ? 'bg-violet-500/15 border-violet-400/50 text-violet-200'
                : 'bg-[#0B0E17]/85 hover:bg-[#13192A] border-white/[0.1] text-zinc-200'
            }`}
          >
            <Sparkles className="w-4 h-4 text-violet-300 shrink-0" />
            <span className="text-[11px] font-semibold leading-none truncate">
              AI Mood
            </span>
            <span className="text-[10px] text-zinc-400 leading-none truncate max-w-full">
              {activeMoodLabel}
            </span>
          </button>

          {/* Center: Live Listen */}
          <button
            type="button"
            data-testid="home-hub-live-listen"
            onClick={onOpenLiveListen || onToggleVoiceOrb}
            className="min-h-[64px] rounded-3xl bg-gradient-to-tr from-blue-600 via-cyan-500 to-violet-500 text-white flex flex-col items-center justify-center gap-1 px-2 py-2 shadow-[0_0_24px_rgba(56,189,248,0.35)] border border-white/20 hover:brightness-110 transition-all cursor-pointer"
          >
            <AudioLines className="w-5 h-5 shrink-0" />
            <span className="text-[11px] font-bold tracking-wide leading-none">
              Live Listen
            </span>
          </button>

          {/* Right: Chats */}
          <button
            type="button"
            data-testid="home-hub-chats"
            onClick={onOpenChats}
            className="min-h-[54px] rounded-2xl bg-[#0B0E17]/85 hover:bg-[#13192A] border border-white/[0.1] hover:border-cyan-400/40 text-zinc-200 flex flex-col items-center justify-center gap-1 px-2 py-2 transition-all cursor-pointer"
          >
            <MessageSquare className="w-4 h-4 text-cyan-300 shrink-0" />
            <span className="text-[11px] font-semibold leading-none truncate">
              Chats
            </span>
            <span className="text-[10px] text-zinc-400 leading-none truncate">
              Roman Urdu
            </span>
          </button>
        </div>

        {/* Expandable AI Mood Preset Strip (Left button toggles this) */}
        {moodDrawerOpen && onSelectMoodPreset && (
          <div
            data-testid="home-mood-drawer"
            className="rounded-2xl bg-[#0B0E17]/90 border border-violet-400/25 px-2.5 py-2 flex sm:justify-center"
          >
            <MoodPresetChips
              pinnedMood={profile.pinnedMood}
              activeMood={activeMood}
              onSelectPreset={(id) => {
                onSelectMoodPreset(id);
                setMoodDrawerOpen(false);
              }}
              variant="oled"
              testIdPrefix="home-mood-chip"
            />
          </div>
        )}

        {/* Quick Commands: Call, WhatsApp, YouTube, Camera */}
        <div
          data-testid="home-quick-commands"
          className="grid grid-cols-4 gap-2"
        >
          {QUICK_COMMANDS.map((cmd) => {
            const Icon = cmd.icon;
            return (
              <button
                key={cmd.id}
                type="button"
                data-testid={`home-quick-cmd-${cmd.id}`}
                onClick={() => onSubmitHomePrompt(cmd.command)}
                className="min-h-[48px] flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 rounded-2xl bg-[#0B0E17]/85 hover:bg-[#13192A] border border-white/[0.1] hover:border-cyan-400/40 px-2 py-2 text-[11px] sm:text-xs font-medium text-zinc-100 transition-colors cursor-pointer"
              >
                <Icon className="w-4 h-4 text-cyan-300 shrink-0" />
                <span className="truncate">{cmd.label}</span>
              </button>
            );
          })}
        </div>

        {/* Compact Recent Activities Strip (Real actionLogs only) */}
        <div
          data-testid="home-recent-activities"
          className="rounded-2xl bg-[#0B0E17]/75 border border-white/[0.08] overflow-hidden"
        >
          <button
            type="button"
            onClick={() => setActivitiesOpen((v) => !v)}
            className="w-full min-h-[40px] flex items-center justify-between gap-2 px-3.5 py-2 text-left cursor-pointer hover:bg-white/[0.03] transition-colors"
            aria-expanded={activitiesOpen}
          >
            <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
              <Activity className="w-3.5 h-3.5 text-cyan-400" />
              <span>Recent Activities</span>
              {actionLogs.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-200 text-[10px]">
                  {actionLogs.length}
                </span>
              )}
            </span>
            {activitiesOpen ? (
              <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5 text-zinc-400" />
            )}
          </button>

          {activitiesOpen && (
            <div className="px-3.5 pb-2.5 space-y-1.5 border-t border-white/[0.06]">
              {recentLogs.length === 0 ? (
                <p className="text-[11px] text-zinc-500 pt-2">
                  Abhi koi recent activity nahi — upar quick command ya voice command dein.
                </p>
              ) : (
                recentLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-2 pt-2 text-[11px]"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0 text-zinc-200">
                      {log.outcome === 'failed' || log.outcome === 'cancelled' ? (
                        <AlertCircle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      )}
                      <span className="truncate">{log.summary || log.target}</span>
                    </span>
                    <span className="text-[10px] text-zinc-500 shrink-0">
                      {formatActivityTime(log.timestamp)}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Roman Urdu Chat Input */}
        <form
          onSubmit={handleSendFromHome}
          className="flex items-center gap-2 rounded-[28px] bg-[#0B0E17]/90 border border-white/[0.12] px-3 py-1.5 backdrop-blur-xl focus-within:border-cyan-400/45 transition-colors shadow-[0_8px_32px_rgba(0,0,0,0.65)]"
        >
          <input
            type="text"
            value={homeDraft}
            onChange={(e) => setHomeDraft(e.target.value)}
            data-testid="home-message-input"
            placeholder={inputPlaceholder}
            className="flex-1 min-h-[44px] bg-transparent pl-2 pr-1 text-sm sm:text-[15px] text-white placeholder:text-zinc-500 outline-none min-w-0"
          />

          <button
            type="button"
            onClick={handleToggleDictate}
            data-testid="home-input-mic"
            aria-label={isDictating ? 'Stop voice dictation' : 'Voice dictation'}
            title={isDictating ? 'Stop voice dictation' : 'Voice dictation'}
            className={`min-h-[48px] min-w-[48px] flex items-center justify-center rounded-full transition-colors cursor-pointer shrink-0 ${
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
            className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-full bg-gradient-to-tr from-blue-600 via-cyan-500 to-violet-500 text-white disabled:opacity-25 hover:brightness-110 transition-all cursor-pointer shrink-0 shadow-[0_0_16px_rgba(56,189,248,0.28)]"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
        </form>

        {dictateError && (
          <p className="text-[11px] text-rose-400 text-center mt-1">{dictateError}</p>
        )}
      </footer>
    </main>
  );
};

export default HomeView;
