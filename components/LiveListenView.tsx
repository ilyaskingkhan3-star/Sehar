import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AudioLines,
  Bluetooth,
  CheckCircle2,
  Headphones,
  Keyboard,
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  RefreshCw,
  Send,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  LiveActiveTransport,
  LiveTransportMode,
  SmartVoiceState,
  TTSState,
  UrfiMoodType,
  UserLanguage,
} from '../types';
import { LiveToolActivity, VoiceCaptureEngine } from '../services/voiceListeningSystem';
import { ensureNativeCameraPermission, NativeVoiceAudioStatus } from '../services/androidBridgeService';
import { ttsEngine } from '../services/ttsEngine';
import { LiveVoiceOrbCanvas } from './LiveVoiceOrbCanvas';

export interface LiveConversationTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
}

interface LiveListenViewProps {
  portraitUrl?: string;
  userName?: string;
  voiceState: SmartVoiceState;
  captureEngine: VoiceCaptureEngine;
  activeTransport?: LiveActiveTransport;
  liveTransportMode?: LiveTransportMode;
  audioRouteStatus?: NativeVoiceAudioStatus | null;
  audioLevel: number;
  getMicFrequencyData?: (target?: Uint8Array) => Uint8Array | null;
  transcript: string;
  reply: string;
  liveTurns?: LiveConversationTurn[];
  error: string | null;
  micMuted: boolean;
  speakerMuted: boolean;
  continuousVoice?: boolean;
  activeMood?: UrfiMoodType;
  selectedVoice: string;
  language?: UserLanguage;
  toolActivity?: LiveToolActivity | null;
  cameraCommand?: { action: 'on' | 'off' | 'flip'; seq: number } | null;
  onSendLiveVideoFrame?: (base64Jpeg: string) => void;
  onRegisterCameraFrameProvider?: (provider: (() => string | null) | null) => void;
  onStart: () => void;
  onStop: () => void;
  onToggleMicMute: () => void;
  onToggleSpeakerMute: () => void;
  onToggleContinuous?: () => void;
  onSubmitNow: () => void;
  onInterrupt: () => void;
  onSwitchEngine: (engine: VoiceCaptureEngine) => void;
  onChangeLiveTransportMode?: (mode: LiveTransportMode) => void;
  onOpenSoundSettings?: () => void;
  onChangeLanguage?: (lang: UserLanguage) => void;
  onSelectVoice?: (voiceName: string) => void;
  onSendVoiceText: (text: string) => void;
  onOpenChat?: () => void;
  onBackHome: () => void;
}

export const LiveListenView: React.FC<LiveListenViewProps> = ({
  voiceState,
  captureEngine,
  activeTransport = 'duplex-live',
  audioRouteStatus,
  audioLevel,
  getMicFrequencyData,
  transcript,
  reply,
  error,
  micMuted,
  speakerMuted,
  selectedVoice,
  language = 'roman-ur',
  toolActivity = null,
  cameraCommand = null,
  onSendLiveVideoFrame,
  onRegisterCameraFrameProvider,
  onStart,
  onStop,
  onToggleMicMute,
  onToggleSpeakerMute,
  onSubmitNow,
  onInterrupt,
  onSwitchEngine,
  onOpenSoundSettings,
  onSendVoiceText,
  onBackHome,
}) => {
  const [showTextInput, setShowTextInput] = useState(false);
  const [quickText, setQuickText] = useState('');
  const [ttsState, setTtsState] = useState<TTSState>(() => ttsEngine.getState());
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const onSendLiveVideoFrameRef = useRef(onSendLiveVideoFrame);
  const onRegisterCameraFrameProviderRef = useRef(onRegisterCameraFrameProvider);
  const lastCameraCmdSeqRef = useRef<number>(0);

  useEffect(() => {
    onSendLiveVideoFrameRef.current = onSendLiveVideoFrame;
  }, [onSendLiveVideoFrame]);

  useEffect(() => {
    onRegisterCameraFrameProviderRef.current = onRegisterCameraFrameProvider;
  }, [onRegisterCameraFrameProvider]);

  useEffect(() => {
    const unsub = ttsEngine.subscribe((st) => setTtsState(st));
    return unsub;
  }, []);

  const stopCameraStream = useCallback(() => {
    onRegisterCameraFrameProviderRef.current?.(null);
    if (streamRef.current) {
      try {
        streamRef.current.getTracks().forEach((t) => t.stop());
      } catch (_) {}
      streamRef.current = null;
    }
    if (videoRef.current) {
      try {
        videoRef.current.srcObject = null;
      } catch (_) {}
    }
  }, []);

  const captureCurrentFrameBase64 = useCallback((): string | null => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
      return null;
    }
    const maxEdge = 512;
    const scale = Math.min(1, maxEdge / Math.max(video.videoWidth, video.videoHeight));
    const width = Math.max(1, Math.round(video.videoWidth * scale));
    const height = Math.max(1, Math.round(video.videoHeight * scale));

    let canvas = canvasRef.current;
    if (!canvas && typeof document !== 'undefined') {
      canvas = document.createElement('canvas');
      canvasRef.current = canvas;
    }
    if (!canvas) return null;

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, width, height);
    try {
      const dataUrl = canvas.toDataURL('image/jpeg', 0.65);
      const comma = dataUrl.indexOf(',');
      return comma >= 0 ? dataUrl.slice(comma + 1) : null;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    if (!cameraEnabled) {
      stopCameraStream();
      return;
    }

    let cancelled = false;
    let initialFrameTimer: number | null = null;
    let frameInterval: number | null = null;

    const startCamera = async () => {
      setCameraError(null);
      const perm = await ensureNativeCameraPermission();
      if (cancelled) return;
      if (!perm.granted) {
        setCameraError(perm.deniedMessage || 'Camera permission allow nahi hai.');
        setCameraEnabled(false);
        return;
      }

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraError('Is device ya browser mein live camera support mojood nahi hai.');
        setCameraEnabled(false);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 640 },
            height: { ideal: 480 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        stopCameraStream();
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
        onRegisterCameraFrameProviderRef.current?.(captureCurrentFrameBase64);

        const pushFrame = () => {
          if (cancelled || !streamRef.current) return;
          const b64 = captureCurrentFrameBase64();
          if (b64) {
            onSendLiveVideoFrameRef.current?.(b64);
          }
        };

        initialFrameTimer = window.setTimeout(pushFrame, 420);
        frameInterval = window.setInterval(pushFrame, 1000);
      } catch (err: any) {
        if (cancelled) return;
        const name = err?.name || '';
        const msg =
          name === 'NotAllowedError' || name === 'PermissionDeniedError'
            ? 'Camera permission allow nahi hai. Browser/App Settings mein Camera allow karein.'
            : name === 'NotFoundError' || name === 'DevicesNotFoundError'
            ? 'Is device par koi camera nahi mila.'
            : name === 'NotReadableError'
            ? 'Camera kisi aur app mein busy hai.'
            : err?.message || 'Camera open nahi ho saka.';
        setCameraError(msg);
        setCameraEnabled(false);
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      if (initialFrameTimer !== null) window.clearTimeout(initialFrameTimer);
      if (frameInterval !== null) window.clearInterval(frameInterval);
      stopCameraStream();
    };
  }, [cameraEnabled, facingMode, stopCameraStream, captureCurrentFrameBase64]);

  useEffect(() => {
    if (!cameraCommand || cameraCommand.seq === lastCameraCmdSeqRef.current) return;
    lastCameraCmdSeqRef.current = cameraCommand.seq;
    if (cameraCommand.action === 'on') {
      setCameraError(null);
      setCameraEnabled(true);
    } else if (cameraCommand.action === 'off') {
      setCameraEnabled(false);
    } else if (cameraCommand.action === 'flip') {
      setCameraError(null);
      setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
      setCameraEnabled(true);
    }
  }, [cameraCommand]);

  useEffect(() => {
    if (showTextInput) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(id);
    }
  }, [showTextInput]);

  const isListening = voiceState === 'LISTENING';
  const isSpeaking = voiceState === 'SPEAKING' || ttsState.isSpeaking;
  const isBusy = voiceState === 'PROCESSING' || voiceState === 'THINKING';
  const isInterrupted = voiceState === 'INTERRUPTED';
  const isActive = isListening || isBusy || isSpeaking || isInterrupted;

  const effectiveVoiceState: SmartVoiceState =
    isSpeaking && voiceState === 'IDLE' ? 'SPEAKING' : voiceState;

  const statusDisplay = useMemo(() => {
    if (voiceState === 'ERROR') {
      return {
        label: 'Mic unavailable',
        dotClass: 'bg-rose-400',
        textClass: 'text-rose-300/90',
      };
    }
    if (isInterrupted) {
      return {
        label: 'Interrupted',
        dotClass: 'bg-cyan-300 animate-ping',
        textClass: 'text-cyan-200',
      };
    }
    if (isSpeaking) {
      return {
        label: speakerMuted ? 'Speaking (Audio Muted)' : 'Speaking...',
        dotClass: 'bg-blue-400 animate-pulse',
        textClass: 'text-blue-200',
      };
    }
    if (isBusy) {
      return {
        label: 'Thinking...',
        dotClass: 'bg-violet-400 animate-ping',
        textClass: 'text-violet-200',
      };
    }
    if (isListening) {
      if (micMuted) {
        return {
          label: 'Mic muted',
          dotClass: 'bg-amber-400',
          textClass: 'text-amber-200/90',
        };
      }
      return {
        label: 'Listening...',
        dotClass: 'bg-cyan-400 animate-pulse',
        textClass: 'text-cyan-200',
      };
    }
    return {
      label: 'Connected',
      dotClass: 'bg-blue-400/75',
      textClass: 'text-zinc-400',
    };
  }, [voiceState, isInterrupted, isSpeaking, speakerMuted, isBusy, isListening, micMuted]);

  const activeCaptionText = useMemo(() => {
    if (isSpeaking) {
      return (ttsState.activeText || reply || '').trim();
    }
    if (isBusy && reply.trim()) {
      return reply.trim();
    }
    if (isListening && !micMuted && transcript.trim()) {
      return transcript.trim();
    }
    if (voiceState === 'IDLE' && reply.trim()) {
      return reply.trim();
    }
    return '';
  }, [isSpeaking, isBusy, ttsState.activeText, reply, isListening, micMuted, transcript, voiceState]);

  const spokenWordSlices = useMemo(() => {
    if (!isSpeaking || !activeCaptionText) return null;
    const words = activeCaptionText.split(/\s+/).filter(Boolean);
    if (words.length === 0) return null;
    const rawProgress = ttsState.playbackProgress ?? 0;
    // During streaming Duplex PCM, words stream in live so highlight up to active tip cleanly
    const progress = rawProgress <= 0 ? 1 : Math.max(0, Math.min(1, rawProgress));
    const activeCount = Math.max(1, Math.ceil(words.length * progress));
    return { words, activeCount };
  }, [isSpeaking, activeCaptionText, ttsState.playbackProgress]);

  const handleOrbPress = () => {
    ttsEngine.unlockAudio();
    if (isSpeaking) {
      onInterrupt();
      return;
    }
    if (isListening) {
      if (captureEngine === 'audio-recorder' && !micMuted) {
        onSubmitNow();
      } else {
        onStop();
      }
      return;
    }
    if (isBusy) {
      onStop();
      return;
    }
    onStart();
  };

  const handleMicButton = () => {
    ttsEngine.unlockAudio();
    if (!isActive || voiceState === 'ERROR') {
      onStart();
      return;
    }
    onToggleMicMute();
  };

  const handleEndConversation = () => {
    setCameraEnabled(false);
    stopCameraStream();
    onStop();
    onBackHome();
  };

  const handleToggleCamera = () => {
    ttsEngine.unlockAudio();
    setCameraError(null);
    setCameraEnabled((prev) => !prev);
  };

  const handleFlipCamera = () => {
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = quickText.trim();
    if (!val) return;
    setQuickText('');
    setShowTextInput(false);
    ttsEngine.unlockAudio();
    onSendVoiceText(val);
  };

  const handleReplayLastReply = () => {
    const text = (reply || activeCaptionText || '').trim();
    if (!text) return;
    ttsEngine.unlockAudio();
    const isUrduScript = /[\u0600-\u06FF]/.test(text);
    const speakLang: UserLanguage = isUrduScript ? 'ur' : language === 'en' ? 'en' : 'roman-ur';
    void ttsEngine.speak(text, {
      voice: selectedVoice,
      language: speakLang,
    });
  };

  return (
    <main
      data-testid="live-voice-fullscreen"
      className="relative flex-1 min-h-0 h-full w-full bg-[#000000] text-white flex flex-col justify-between overflow-hidden pt-safe pb-safe select-none"
    >
      {/* Pure Atmospheric Radial Depth (Blue + Violet + Cyan only on OLED #000000) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(56, 189, 248, 0.08) 0%, rgba(139, 92, 246, 0.07) 34%, rgba(15, 23, 42, 0.04) 58%, rgba(0, 0, 0, 1) 78%)',
        }}
      />

      {/* Minimal Top Bar: Small URFI Logo, LIVE Indicator, Minimal Close Button */}
      <header className="relative z-20 w-full max-w-3xl mx-auto px-5 sm:px-8 pt-4 pb-2 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div
            className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-500/20 via-blue-500/20 to-violet-500/25 border border-cyan-400/25 flex items-center justify-center shadow-[0_0_18px_rgba(56,189,248,0.18)]"
            aria-hidden="true"
          >
            <svg viewBox="0 0 32 32" className="w-4 h-4 text-cyan-300" fill="none">
              <path
                d="M16 3.5L26.8 9.75V22.25L16 28.5L5.2 22.25V9.75L16 3.5Z"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              <circle cx="16" cy="16" r="4.2" fill="currentColor" />
            </svg>
          </div>
          <span className="text-sm font-semibold tracking-wider text-zinc-100">
            URFI
          </span>
        </div>

        <div
          data-testid="live-status-pill"
          className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08]"
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isActive && !micMuted
                ? 'bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.9)] animate-pulse'
                : 'bg-blue-400/70'
            }`}
          />
          <span className="text-[11px] font-semibold tracking-[0.16em] text-zinc-200 uppercase">
            {activeTransport === 'duplex-live' ? 'LIVE • DUPLEX' : 'LIVE • HD'}
          </span>
          {audioRouteStatus?.supported && (
            <span className="inline-flex items-center gap-1 pl-1.5 border-l border-white/10 text-[10px] text-cyan-300/85">
              {audioRouteStatus.route === 'bluetooth' ? (
                <Bluetooth className="w-3 h-3" aria-hidden="true" />
              ) : audioRouteStatus.route === 'wired' ? (
                <Headphones className="w-3 h-3" aria-hidden="true" />
              ) : (
                <Volume2 className="w-3 h-3" aria-hidden="true" />
              )}
              <span className="capitalize">{audioRouteStatus.route}</span>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleEndConversation}
          data-testid="live-close-button"
          aria-label="Close Live Voice Mode"
          className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-300 hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </header>

      {/* Exact Center Stage: Living 3D Animated Orb + Minimal PiP Camera Vision + Tool Pill + Subtitles */}
      <section className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center px-5 text-center">
        {cameraEnabled && (
          <div
            data-testid="live-camera-pip"
            className="absolute top-2 right-4 sm:right-8 z-30 w-28 h-36 sm:w-32 sm:h-40 rounded-2xl overflow-hidden border border-cyan-400/35 bg-zinc-950/90 shadow-[0_10px_32px_rgba(6,182,212,0.22)] backdrop-blur-md"
          >
            <video
              ref={(node) => {
                videoRef.current = node;
                if (node && streamRef.current && node.srcObject !== streamRef.current) {
                  node.srcObject = streamRef.current;
                  void node.play().catch(() => {});
                }
              }}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover ${
                facingMode === 'user' ? 'scale-x-[-1]' : ''
              }`}
            />
            <div className="pointer-events-none absolute inset-x-0 top-0 p-2 flex items-center justify-between bg-gradient-to-b from-black/70 to-transparent">
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-black/55 border border-cyan-400/30 text-[9px] font-semibold tracking-wider text-cyan-200 uppercase">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                Vision
              </span>
            </div>
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between px-0.5 bg-gradient-to-t from-black/75 via-black/35 to-transparent">
              <button
                type="button"
                onClick={handleFlipCamera}
                data-testid="live-camera-flip"
                aria-label="Flip camera"
                title="Switch front/back camera"
                className="min-h-[48px] min-w-[48px] flex items-center justify-center cursor-pointer"
              >
                <span className="w-7 h-7 rounded-full bg-black/60 border border-white/20 text-zinc-100 flex items-center justify-center hover:bg-white/20 transition-colors">
                  <RefreshCw className="w-3.5 h-3.5" />
                </span>
              </button>
              <button
                type="button"
                onClick={() => setCameraEnabled(false)}
                data-testid="live-camera-close"
                aria-label="Close camera"
                title="Turn off camera"
                className="min-h-[48px] min-w-[48px] flex items-center justify-center cursor-pointer"
              >
                <span className="w-7 h-7 rounded-full bg-black/60 border border-white/20 text-rose-200 flex items-center justify-center hover:bg-rose-500/35 transition-colors">
                  <X className="w-3.5 h-3.5" />
                </span>
              </button>
            </div>
          </div>
        )}

        <LiveVoiceOrbCanvas
          sizeVariant="fullscreen"
          voiceState={effectiveVoiceState}
          micAudioLevel={micMuted ? 0 : audioLevel}
          getMicFrequencyData={micMuted ? undefined : getMicFrequencyData}
          onPress={handleOrbPress}
          ariaLabel={statusDisplay.label}
        />

        {/* Minimal State Indicator & Live Tool Pill */}
        <div className="mt-3 flex flex-col items-center gap-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/[0.03] border border-white/[0.07]">
            <span className={`w-1.5 h-1.5 rounded-full ${statusDisplay.dotClass}`} />
            <span
              data-testid="live-voice-status-text"
              className={`text-xs sm:text-sm font-medium tracking-wide ${statusDisplay.textClass}`}
            >
              {statusDisplay.label}
            </span>
          </div>

          {toolActivity && (
            <div
              data-testid="live-tool-activity-pill"
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-medium backdrop-blur-md transition-all ${
                toolActivity.status === 'running'
                  ? 'bg-cyan-500/12 border-cyan-400/35 text-cyan-200'
                  : toolActivity.status === 'error'
                  ? 'bg-rose-500/14 border-rose-400/35 text-rose-200'
                  : 'bg-blue-500/14 border-blue-400/35 text-blue-100'
              }`}
            >
              {toolActivity.status === 'running' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : toolActivity.status === 'error' ? (
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{toolActivity.label}</span>
            </div>
          )}

          {cameraError && (
            <button
              type="button"
              onClick={() => setCameraError(null)}
              className="min-h-[48px] px-3.5 py-1 rounded-full bg-rose-500/15 border border-rose-400/35 text-xs text-rose-200 hover:bg-rose-500/25 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <VideoOff className="w-3.5 h-3.5 shrink-0" />
              <span>{cameraError}</span>
            </button>
          )}

          {audioRouteStatus?.supported &&
            (audioRouteStatus.isMuted || audioRouteStatus.mediaVolumePercent < 10) &&
            !error && (
              <button
                type="button"
                onClick={onOpenSoundSettings}
                className="min-h-[48px] px-3.5 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/35 text-xs text-amber-200 hover:bg-amber-500/25 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <VolumeX className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {audioRouteStatus.isMuted
                    ? 'Device audio muted — Tap for Sound settings'
                    : `Low media volume (${audioRouteStatus.mediaVolumePercent}%) — Tap to adjust`}
                </span>
              </button>
            )}

          {voiceState === 'IDLE' && !error && (
            <button
              type="button"
              onClick={handleOrbPress}
              className="min-h-[48px] px-3 text-[11px] text-zinc-500 hover:text-cyan-300 transition-colors cursor-pointer"
            >
              Tap the orb to start speaking
            </button>
          )}
        </div>

        {/* Distraction-Free Floating Caption / Error Area */}
        <div
          aria-live="polite"
          className="mt-4 w-full max-w-lg min-h-[56px] max-h-[104px] overflow-y-auto px-2 no-scrollbar flex flex-col items-center justify-start"
        >
          {error ? (
            <div className="flex flex-col items-center gap-2 text-center">
              <p className="text-xs sm:text-sm text-rose-300/90 leading-relaxed max-w-md">
                {error}
              </p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onStart}
                  className="min-h-[48px] px-4 rounded-full bg-blue-500/20 border border-blue-400/35 text-xs font-medium text-blue-200 hover:bg-blue-500/30 transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  <AudioLines className="w-3.5 h-3.5" />
                  <span>Retry Mic</span>
                </button>
                {captureEngine === 'speech-recognition' && (
                  <button
                    type="button"
                    onClick={() => onSwitchEngine('audio-recorder')}
                    className="min-h-[48px] px-4 rounded-full bg-white/[0.05] border border-white/10 text-xs text-zinc-300 hover:text-white transition-colors cursor-pointer"
                  >
                    Use Direct Audio
                  </button>
                )}
              </div>
            </div>
          ) : spokenWordSlices ? (
            <p className="text-sm sm:text-base leading-relaxed font-normal max-w-md">
              {spokenWordSlices.words.map((word, idx) => (
                <span
                  key={`${idx}-${word}`}
                  className={
                    idx < spokenWordSlices.activeCount
                      ? 'text-zinc-100 transition-colors duration-150'
                      : 'text-zinc-500/80 transition-colors duration-150'
                  }
                >
                  {word}
                  {idx < spokenWordSlices.words.length - 1 ? ' ' : ''}
                </span>
              ))}
            </p>
          ) : activeCaptionText ? (
            <div className="flex flex-col items-center gap-1.5">
              <p
                className={`text-sm sm:text-base leading-relaxed max-w-md ${
                  isListening ? 'text-cyan-100/95' : 'text-zinc-300/90'
                }`}
              >
                {isListening ? `“${activeCaptionText}”` : activeCaptionText}
              </p>
              {voiceState === 'IDLE' && reply && (
                <button
                  type="button"
                  onClick={handleReplayLastReply}
                  className="text-[11px] text-blue-300/80 hover:text-cyan-300 inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Volume2 className="w-3 h-3" />
                  <span>Replay</span>
                </button>
              )}
            </div>
          ) : isListening && !micMuted ? (
            <p className="text-xs text-zinc-500">
              {captureEngine === 'audio-recorder'
                ? 'Speak naturally — pauses send automatically, or tap orb'
                : 'Speak naturally in Urdu, Roman Urdu, or English'}
            </p>
          ) : null}
        </div>
      </section>

      {/* Bottom Minimal Controls Dock */}
      <footer className="relative z-20 w-full max-w-xl mx-auto px-5 pb-6 pt-2 flex flex-col items-center gap-3.5">
        {/* Optional Collapsible Text Input */}
        {showTextInput && (
          <form
            onSubmit={handleQuickSubmit}
            className="w-full flex items-center gap-2 rounded-full bg-white/[0.06] border border-white/15 px-2.5 py-1.5 focus-within:border-cyan-400/50 backdrop-blur-md"
          >
            <input
              ref={inputRef}
              type="text"
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              placeholder="Type a message to URFI..."
              className="flex-1 min-h-[40px] px-2.5 bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none min-w-0"
            />
            <button
              type="submit"
              disabled={!quickText.trim() || isBusy}
              aria-label="Send message"
              className="min-h-[40px] min-w-[40px] rounded-full bg-gradient-to-tr from-cyan-500 via-blue-500 to-violet-500 text-white flex items-center justify-center disabled:opacity-35 cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        )}

        {/* Primary Bottom Action Pills */}
        <div className="flex items-center justify-center gap-3 sm:gap-5">
          {/* Mic Mute / Unmute */}
          <button
            type="button"
            onClick={handleMicButton}
            data-testid="live-mic-toggle"
            aria-pressed={micMuted}
            aria-label={
              !isActive || voiceState === 'ERROR'
                ? 'Start microphone'
                : micMuted
                ? 'Unmute microphone'
                : 'Mute microphone'
            }
            title={
              !isActive || voiceState === 'ERROR'
                ? 'Start microphone'
                : micMuted
                ? 'Unmute microphone'
                : 'Mute microphone'
            }
            className={`w-[52px] h-[52px] sm:w-14 sm:h-14 rounded-full flex items-center justify-center border transition-all active:scale-95 cursor-pointer ${
              !isActive || voiceState === 'ERROR'
                ? 'bg-gradient-to-tr from-blue-600/35 to-cyan-500/35 border-cyan-400/40 text-cyan-200 hover:brightness-110'
                : micMuted
                ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                : 'bg-white/[0.08] border-white/15 text-white hover:bg-white/[0.14]'
            }`}
          >
            {micMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          {/* Speaker / Audio Control */}
          <button
            type="button"
            onClick={onToggleSpeakerMute}
            data-testid="live-speaker-toggle"
            aria-pressed={speakerMuted}
            aria-label={speakerMuted ? 'Unmute speaker' : 'Mute speaker'}
            title={speakerMuted ? 'Unmute speaker' : 'Mute speaker'}
            className={`w-[52px] h-[52px] sm:w-14 sm:h-14 rounded-full flex items-center justify-center border transition-all active:scale-95 cursor-pointer ${
              speakerMuted
                ? 'bg-violet-500/25 border-violet-400/50 text-violet-200'
                : 'bg-white/[0.08] border-white/15 text-white hover:bg-white/[0.14]'
            }`}
          >
            {speakerMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>

          {/* Live Camera Vision Toggle */}
          <button
            type="button"
            onClick={handleToggleCamera}
            data-testid="live-camera-toggle"
            aria-pressed={cameraEnabled}
            aria-label={cameraEnabled ? 'Turn off live camera' : 'Turn on live camera vision'}
            title={cameraEnabled ? 'Turn off live camera' : 'Show URFI via camera'}
            className={`w-[52px] h-[52px] sm:w-14 sm:h-14 rounded-full flex items-center justify-center border transition-all active:scale-95 cursor-pointer ${
              cameraEnabled
                ? 'bg-cyan-500/25 border-cyan-400/55 text-cyan-200 shadow-[0_0_18px_rgba(34,211,238,0.22)]'
                : 'bg-white/[0.08] border-white/15 text-white hover:bg-white/[0.14]'
            }`}
          >
            {cameraEnabled ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
          </button>

          {/* Text Input Option */}
          <button
            type="button"
            onClick={() => setShowTextInput((v) => !v)}
            data-testid="live-text-toggle"
            aria-pressed={showTextInput}
            aria-label="Toggle text input"
            title="Type instead of speaking"
            className={`w-[52px] h-[52px] sm:w-14 sm:h-14 rounded-full flex items-center justify-center border transition-all active:scale-95 cursor-pointer ${
              showTextInput
                ? 'bg-blue-500/25 border-blue-400/50 text-blue-200'
                : 'bg-white/[0.08] border-white/15 text-white hover:bg-white/[0.14]'
            }`}
          >
            <Keyboard className="w-5 h-5" />
          </button>

          {/* End Conversation */}
          <button
            type="button"
            data-sfx="voice-stop"
            data-testid="live-end-button"
            onClick={handleEndConversation}
            aria-label="End live conversation"
            title="End conversation"
            className="w-[52px] h-[52px] sm:w-14 sm:h-14 rounded-full flex items-center justify-center bg-rose-600/90 hover:bg-rose-500 text-white shadow-[0_0_24px_rgba(225,29,72,0.35)] transition-all active:scale-95 cursor-pointer"
          >
            <PhoneOff className="w-5 h-5" />
          </button>
        </div>
      </footer>
    </main>
  );
};

export default LiveListenView;
