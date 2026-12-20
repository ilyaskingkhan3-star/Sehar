/**
 * URFI AI — DUAL-ENGINE VOICE LISTENING SYSTEM
 *
 * Reliable Real-Time Voice Listening for Desktop & Mobile (Android Chrome, iOS Safari, WebViews):
 * - Engine 1: Native Web SpeechRecognition (with Android Chrome de-duplication & fast-drop guard)
 * - Engine 2: Automatic MediaRecorder + VAD + Gemini Multimodal Audio Understanding fallback
 *   when SpeechRecognition is unsupported or blocked (network / audio-capture / iframe / mobile)
 * - Clean mic-release before TTS playback so Android speaker volume never drops to earpiece mode
 * - Synchronized with TTSEngine (Gemini natural female voice + browser fallback + mobile unlock)
 */

import {
  SmartVoiceState,
  UserLanguage,
  Message,
  LiveTransportMode,
  LiveActiveTransport,
} from '../types';
import { ttsEngine, cleanTextForTTS } from './ttsEngine';
import { playWakeChime, matchesWakeWord, extractCommandAfterWakeWord } from './wakeWordService';
import { downsampleFloat32ToInt16Base64 } from './audioUtils';
import {
  ensureNativeMicPermission,
  prepareNativeVoiceAudio,
  releaseNativeVoiceAudio,
  NativeVoiceAudioStatus,
} from './androidBridgeService';
import {
  withPermanentFemalePersona,
  enforceFeminineSelfReferences,
  normalizeFemaleVoiceName,
} from './femalePersona';

export type VoiceCaptureEngine = 'speech-recognition' | 'audio-recorder';

export interface LiveToolActivity {
  label: string;
  status: 'running' | 'done' | 'error';
}

export interface LiveToolExecutionResult {
  ok: boolean;
  label: string;
  result: Record<string, any>;
}

export interface VoiceSystemConfig {
  language: UserLanguage;
  voiceName: string;
  speechRate: number;
  voicePitch: number;
  wakeWordEnabled: boolean;
  wakeWordPhrase: string;
  handsFreeContinuous: boolean;
  silenceTimeoutMs: number;
  liveTransportMode?: LiveTransportMode;
}

export interface VoiceSystemEvents {
  onStateChange: (state: SmartVoiceState) => void;
  onAudioLevel: (level: number) => void;
  onTranscript: (transcript: string, isFinal: boolean) => void;
  onAssistantStream?: (partialResponse: string) => void;
  onAssistantResponse: (response: string) => void;
  onError: (errorMessage: string) => void;
  onWakeWord: (phrase: string) => void;
  onEngineChange?: (engine: VoiceCaptureEngine) => void;
  onTransportChange?: (transport: LiveActiveTransport) => void;
  onAudioRouteChange?: (status: NativeVoiceAudioStatus) => void;
  onToolActivity?: (activity: LiveToolActivity | null) => void;
  onLiveToolCall?: (name: string, args: Record<string, any>) => Promise<LiveToolExecutionResult>;
  onInterceptCommand?: (transcript: string) => string | null | Promise<string | null>;
}

const INTERRUPT_PATTERNS = [
  /\b(ruk\s*jao|ruko|band\s*karo|chup|khamosh|stop|cancel|halt|pause|thehro)\b/i,
  /\b(روک|رک جاؤ|بند کرو|چپ|خاموش|ٹھہرو)\b/,
];

const REPEAT_PATTERNS = [
  /\b(dobara\s*bolo|phir\s*se\s*bolo|repeat|ek\s*baar\s*phir|dobara\s*batao)\b/i,
  /\b(دوبارہ بولو|پھر سے بولو|دوبارہ بتاؤ)\b/,
];

function getSupportedAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
  ];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch (_) {}
  }
  return '';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(reader.error || new Error('Failed to encode audio'));
    reader.readAsDataURL(blob);
  });
}

export class VoiceListeningSystem {
  private config: VoiceSystemConfig;
  private events: VoiceSystemEvents;
  private getSystemPrompt: () => string;
  private getConversationHistory: () => Message[];

  private state: SmartVoiceState = 'IDLE';
  private captureEngine: VoiceCaptureEngine = 'speech-recognition';
  private activeTransport: LiveActiveTransport = 'hd-turn';
  private speechRecognitionUnsupported = false;

  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private analyserNode: AnalyserNode | null = null;
  private animFrameId: number | null = null;

  // Engine 0: Real-Time Duplex Live WebSocket Audio (/api/live -> gemini-4-live)
  private liveWs: WebSocket | null = null;
  private liveSetupReady = false;
  private livePingTimer: any = null;
  private liveWorkletNode: AudioWorkletNode | null = null;
  private liveScriptNode: ScriptProcessorNode | null = null;
  private liveMicSourceNode: MediaStreamAudioSourceNode | null = null;
  private liveMuteGainNode: GainNode | null = null;
  private liveInputTranscript = '';
  private liveOutputTranscript = '';
  private liveUserCommittedForTurn = false;
  private liveAssistantCommittedForTurn = false;
  private liveTurnIntercepted = false;
  private liveToolInvokedForTurn = false;
  private liveConnectAttempts = 0;
  private cameraFrameProvider: (() => string | null) | null = null;
  private toolActivityTimer: any = null;

  // Engine 1: Web Speech API
  private recognition: any = null;
  private isRecognitionRunning = false;
  private recStartedAt = 0;
  private recHadResult = false;
  private consecutiveFastDrops = 0;
  private committedTranscript = '';
  private sessionFinalTranscript = '';
  private interimTranscript = '';

  // Engine 2: MediaRecorder Fallback & Silent-SR Safety Buffer
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private recorderStartedAt = 0;
  private recorderMimeType = 'audio/webm';
  private recorderFinalizing = false;
  private backupRecorder: MediaRecorder | null = null;
  private backupChunks: Blob[] = [];
  private backupMimeType = 'audio/webm';
  private backupStartedAt = 0;

  // Turn lifecycle & Adaptive VAD
  private silenceTimer: any = null;
  private sessionStartedAt = 0;
  private hasSpokenInTurn = false;
  private speechDetectedAt = 0;
  private lastSpeechFrameAt = 0;
  private consecutiveSpeechFrames = 0;
  private noiseFloor = 0.025;
  private isManualStop = false;
  private isMicMuted = false;
  private hasMicPermission = false;
  private lastAssistantResponse = '';
  private sessionSeq = 0;
  private activeResponseAbort: AbortController | null = null;

  // Real-time acoustic barge-in monitor while AI is speaking
  private bargeInStream: MediaStream | null = null;
  private bargeInAnalyser: AnalyserNode | null = null;
  private bargeInRafId: number | null = null;
  private bargeInSettleTimer: any = null;
  private bargeInConsecutiveHits = 0;

  constructor(
    config: VoiceSystemConfig,
    events: VoiceSystemEvents,
    getSystemPrompt: () => string,
    getConversationHistory: () => Message[]
  ) {
    this.config = {
      liveTransportMode: 'duplex-auto',
      ...config,
      voiceName: normalizeFemaleVoiceName(config.voiceName),
    };
    this.events = events;
    this.getSystemPrompt = getSystemPrompt;
    this.getConversationHistory = getConversationHistory;

    if (typeof window !== 'undefined') {
      const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SR) {
        this.speechRecognitionUnsupported = true;
        this.captureEngine = 'audio-recorder';
      }
    }
  }

  public getState(): SmartVoiceState {
    return this.state;
  }

  public getFrequencyData(target?: Uint8Array): Uint8Array | null {
    if (!this.analyserNode || this.state !== 'LISTENING' || this.isMicMuted) {
      return null;
    }
    const binCount = this.analyserNode.frequencyBinCount;
    const out = target && target.length >= binCount ? target : new Uint8Array(binCount);
    this.analyserNode.getByteFrequencyData(out);
    return out;
  }

  public getMicMuted(): boolean {
    return this.isMicMuted;
  }

  public isHandsFreeContinuous(): boolean {
    return this.config.handsFreeContinuous;
  }

  public setMicMuted(muted: boolean): void {
    this.isMicMuted = muted;
    if (this.mediaStream) {
      try {
        this.mediaStream.getAudioTracks().forEach((track) => {
          track.enabled = !muted;
        });
      } catch (_) {}
    }
    if (muted) {
      this.stopBargeInMonitor();
      if (this.silenceTimer) {
        clearTimeout(this.silenceTimer);
        this.silenceTimer = null;
      }
      this.events.onAudioLevel(0);
      if (this.recognition && this.isRecognitionRunning) {
        try {
          this.recognition.abort();
        } catch (_) {}
      }
      if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
        try {
          this.mediaRecorder.pause();
        } catch (_) {}
      }
    } else if (this.state === 'LISTENING' && !this.isManualStop) {
      if (this.activeTransport === 'duplex-live') {
        return;
      }
      if (this.captureEngine === 'audio-recorder' && this.mediaRecorder?.state === 'paused') {
        try {
          this.mediaRecorder.resume();
        } catch (_) {}
      } else if (this.captureEngine === 'speech-recognition' && !this.isRecognitionRunning) {
        this.startNativeSpeechRecognition(this.sessionSeq);
      }
    }
  }

  public getCaptureEngine(): VoiceCaptureEngine {
    return this.captureEngine;
  }

  public async setCaptureEngine(engine: VoiceCaptureEngine): Promise<void> {
    if (engine === 'speech-recognition' && this.speechRecognitionUnsupported) {
      return;
    }
    this.captureEngine = engine;
    this.events.onEngineChange?.(engine);
    if (this.state === 'LISTENING') {
      await this.startListeningSession();
    }
  }

  public updateConfig(newConfig: Partial<VoiceSystemConfig>) {
    const langChanged = Boolean(newConfig.language && newConfig.language !== this.config.language);
    this.config = {
      ...this.config,
      ...newConfig,
      voiceName: normalizeFemaleVoiceName(newConfig.voiceName ?? this.config.voiceName),
    };
    if (langChanged && this.recognition) {
      this.updateRecognitionLanguage(this.config.language);
      if (
        this.state === 'LISTENING' &&
        this.activeTransport !== 'duplex-live' &&
        this.captureEngine === 'speech-recognition'
      ) {
        void this.startListeningSession();
      }
    }
  }

  public getActiveTransport(): LiveActiveTransport {
    return this.activeTransport;
  }

  public setCameraFrameProvider(provider: (() => string | null) | null): void {
    this.cameraFrameProvider = provider;
  }

  public sendLiveVideoFrame(base64Jpeg: string): boolean {
    if (
      !base64Jpeg ||
      this.activeTransport !== 'duplex-live' ||
      !this.liveWs ||
      this.liveWs.readyState !== WebSocket.OPEN ||
      !this.liveSetupReady ||
      this.isManualStop
    ) {
      return false;
    }
    try {
      this.liveWs.send(
        JSON.stringify({
          type: 'video',
          video: {
            data: base64Jpeg,
            mimeType: 'image/jpeg',
          },
        })
      );
      return true;
    } catch {
      return false;
    }
  }

  private emitToolActivity(activity: LiveToolActivity | null, autoClearMs = 0) {
    if (this.toolActivityTimer) {
      clearTimeout(this.toolActivityTimer);
      this.toolActivityTimer = null;
    }
    this.events.onToolActivity?.(activity);
    if (activity && autoClearMs > 0) {
      this.toolActivityTimer = setTimeout(() => {
        this.toolActivityTimer = null;
        this.events.onToolActivity?.(null);
      }, autoClearMs);
    }
  }

  private setActiveTransport(transport: LiveActiveTransport) {
    if (this.activeTransport === transport) return;
    this.activeTransport = transport;
    this.events.onTransportChange?.(transport);
  }

  private setState(newState: SmartVoiceState) {
    if (this.state === newState) return;
    this.state = newState;
    this.events.onStateChange(newState);
  }

  private setCaptureEngineInternal(engine: VoiceCaptureEngine) {
    if (this.captureEngine === engine) return;
    this.captureEngine = engine;
    this.events.onEngineChange?.(engine);
  }

  /**
   * Acquires device microphone cleanly (no strict sampleRate constraints that fail on Android).
   */
  private async initAudioStream(): Promise<boolean> {
    if (this.mediaStream && this.mediaStream.active) {
      return true;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.events.onError('Is browser mein microphone capture support nahi hai.');
      this.setState('ERROR');
      return false;
    }

    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch (err: any) {
      if (err?.name === 'OverconstrainedError' || err?.name === 'ConstraintNotSatisfiedError') {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch (fallbackErr: any) {
          this.handleMicError(fallbackErr);
          return false;
        }
      } else {
        this.handleMicError(err);
        return false;
      }
    }

    this.mediaStream = stream;
    this.hasMicPermission = true;

    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        if (!this.audioContext || this.audioContext.state === 'closed') {
          this.audioContext = new AudioCtx();
        }
        if (this.audioContext.state === 'suspended') {
          await this.audioContext.resume();
        }

        const source = this.audioContext.createMediaStreamSource(stream);
        const analyser = this.audioContext.createAnalyser();
        analyser.fftSize = 512;
        analyser.smoothingTimeConstant = 0.4;
        source.connect(analyser);
        this.analyserNode = analyser;
      }
    } catch (audioCtxErr) {
      console.warn('AudioContext analyser notice:', audioCtxErr);
    }

    return true;
  }

  private handleMicError(err: any) {
    console.warn('Microphone access error:', err);
    const name = err?.name || '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      this.events.onError(
        'Microphone permission allow nahi hai. Browser address bar ke lock icon par tap karke Microphone "Allow" karein, ya text chat use karein.'
      );
    } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      this.events.onError('Device par koi active microphone nahi mila.');
    } else if (name === 'NotReadableError' || name === 'TrackStartError') {
      this.events.onError('Microphone kisi aur app mein busy hai. Usay band karke dubara koshish karein.');
    } else {
      this.events.onError(`Microphone connect nahi ho saka: ${err?.message || 'Unknown error'}`);
    }
    this.setState('ERROR');
  }

  private stopDuplexLivePipeline(closeSocket = true) {
    if (this.livePingTimer) {
      clearInterval(this.livePingTimer);
      this.livePingTimer = null;
    }

    if (this.liveWorkletNode) {
      try {
        this.liveWorkletNode.port.onmessage = null;
        this.liveWorkletNode.disconnect();
      } catch (_) {}
      this.liveWorkletNode = null;
    }

    if (this.liveScriptNode) {
      try {
        this.liveScriptNode.onaudioprocess = null;
        this.liveScriptNode.disconnect();
      } catch (_) {}
      this.liveScriptNode = null;
    }

    if (this.liveMicSourceNode) {
      try {
        this.liveMicSourceNode.disconnect();
      } catch (_) {}
      this.liveMicSourceNode = null;
    }

    if (this.liveMuteGainNode) {
      try {
        this.liveMuteGainNode.disconnect();
      } catch (_) {}
      this.liveMuteGainNode = null;
    }

    if (closeSocket && this.liveWs) {
      try {
        this.liveWs.onopen = null;
        this.liveWs.onmessage = null;
        this.liveWs.onerror = null;
        this.liveWs.onclose = null;
        if (this.liveWs.readyState === WebSocket.OPEN || this.liveWs.readyState === WebSocket.CONNECTING) {
          this.liveWs.close();
        }
      } catch (_) {}
      this.liveWs = null;
    }
    this.liveSetupReady = false;
  }

  /**
   * Releases microphone tracks cleanly so Android speaker playback stays loud & crisp without echo loops.
   */
  private releaseMicCaptureOnly() {
    this.stopDuplexLivePipeline(true);
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }

    if (this.recognition) {
      try {
        this.recognition.onresult = null;
        this.recognition.onerror = null;
        this.recognition.onend = null;
        this.recognition.abort();
      } catch (_) {}
      this.recognition = null;
      this.isRecognitionRunning = false;
    }

    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.onstop = null;
        this.mediaRecorder.ondataavailable = null;
        this.mediaRecorder.stop();
      } catch (_) {}
    }
    this.mediaRecorder = null;
    this.stopBackupRecorder(true);

    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    this.analyserNode = null;

    if (this.mediaStream) {
      try {
        this.mediaStream.getTracks().forEach((t) => t.stop());
      } catch (_) {}
      this.mediaStream = null;
    }
    this.events.onAudioLevel(0);
  }

  private startBackupRecorder() {
    this.stopBackupRecorder(true);
    if (!this.mediaStream || !this.mediaStream.active || typeof MediaRecorder === 'undefined') {
      return;
    }
    try {
      const mimeType = getSupportedAudioMimeType();
      this.backupMimeType = mimeType || 'audio/webm';
      this.backupChunks = [];
      const rec = mimeType
        ? new MediaRecorder(this.mediaStream, { mimeType })
        : new MediaRecorder(this.mediaStream);
      rec.ondataavailable = (ev: BlobEvent) => {
        if (ev.data && ev.data.size > 0) {
          this.backupChunks.push(ev.data);
          // Cap safety buffer to recent ~35s (at 250ms/chunk)
          if (this.backupChunks.length > 140) {
            this.backupChunks.shift();
          }
        }
      };
      rec.onerror = () => {};
      rec.start(250);
      this.backupRecorder = rec;
      this.backupStartedAt = Date.now();
    } catch (_) {
      this.backupRecorder = null;
      this.backupChunks = [];
    }
  }

  private stopBackupRecorder(discard: boolean) {
    if (this.backupRecorder && this.backupRecorder.state !== 'inactive') {
      try {
        this.backupRecorder.onstop = null;
        this.backupRecorder.ondataavailable = null;
        this.backupRecorder.stop();
      } catch (_) {}
    }
    this.backupRecorder = null;
    if (discard) {
      this.backupChunks = [];
    }
  }

  private stopBargeInMonitor() {
    if (this.bargeInSettleTimer) {
      clearTimeout(this.bargeInSettleTimer);
      this.bargeInSettleTimer = null;
    }
    if (this.bargeInRafId) {
      cancelAnimationFrame(this.bargeInRafId);
      this.bargeInRafId = null;
    }
    this.bargeInAnalyser = null;
    this.bargeInConsecutiveHits = 0;
    if (this.bargeInStream) {
      try {
        this.bargeInStream.getTracks().forEach((t) => t.stop());
      } catch (_) {}
      this.bargeInStream = null;
    }
  }

  private startBargeInMonitor(activeSeq: number) {
    this.stopBargeInMonitor();
    if (
      !this.hasMicPermission ||
      !this.config.handsFreeContinuous ||
      this.isMicMuted ||
      this.isManualStop ||
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      return;
    }

    // Brief acoustic settle window so initial speaker playback transient doesn't false-trigger
    this.bargeInSettleTimer = setTimeout(async () => {
      if (
        activeSeq !== this.sessionSeq ||
        this.state !== 'SPEAKING' ||
        this.isManualStop ||
        this.isMicMuted
      ) {
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });

        if (
          activeSeq !== this.sessionSeq ||
          this.state !== 'SPEAKING' ||
          this.isManualStop ||
          this.isMicMuted
        ) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        if (!this.audioContext || this.audioContext.state === 'closed') {
          this.audioContext = new AudioCtx();
        }
        if (this.audioContext.state === 'suspended') {
          await this.audioContext.resume();
        }

        const source = this.audioContext.createMediaStreamSource(stream);
        const analyser = this.audioContext.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.3;
        source.connect(analyser);

        this.bargeInStream = stream;
        this.bargeInAnalyser = analyser;
        this.bargeInConsecutiveHits = 0;

        const timeData = new Uint8Array(analyser.frequencyBinCount);
        let lastCheck = 0;

        const monitorLoop = (now: number) => {
          if (
            activeSeq !== this.sessionSeq ||
            this.state !== 'SPEAKING' ||
            this.isManualStop ||
            this.isMicMuted ||
            !this.bargeInAnalyser
          ) {
            return;
          }

          if (now - lastCheck >= 45) {
            lastCheck = now;
            this.bargeInAnalyser.getByteTimeDomainData(timeData);
            let sum = 0;
            for (let i = 0; i < timeData.length; i++) {
              const s = (timeData[i] - 128) / 128;
              sum += s * s;
            }
            const rms = Math.sqrt(sum / timeData.length);
            const ttsLevel = ttsEngine.getLiveAudioLevel();
            const threshold =
              ttsEngine.isMuted() || ttsLevel < 0.06
                ? 0.075
                : Math.max(0.11, 0.075 + ttsLevel * 0.14);

            if (rms > threshold) {
              this.bargeInConsecutiveHits += 1;
              if (this.bargeInConsecutiveHits >= 5) {
                this.interruptAssistant();
                return;
              }
            } else if (this.bargeInConsecutiveHits > 0) {
              this.bargeInConsecutiveHits -= 1;
            }
          }

          this.bargeInRafId = requestAnimationFrame(monitorLoop);
        };

        this.bargeInRafId = requestAnimationFrame(monitorLoop);
      } catch {
        // Silently ignore if device forbids concurrent AEC capture during playback
      }
    }, 650);
  }

  private startAudioLevelAnalysis(activeSeq: number) {
    if (this.animFrameId) cancelAnimationFrame(this.animFrameId);
    if (!this.analyserNode) return;

    const dataArray = new Uint8Array(this.analyserNode.frequencyBinCount);
    this.noiseFloor = 0.025;
    this.consecutiveSpeechFrames = 0;

    const checkLevel = () => {
      if (
        !this.analyserNode ||
        activeSeq !== this.sessionSeq ||
        this.state !== 'LISTENING' ||
        this.isMicMuted
      ) {
        this.events.onAudioLevel(0);
        if (
          activeSeq === this.sessionSeq &&
          this.state === 'LISTENING' &&
          this.isMicMuted
        ) {
          this.animFrameId = requestAnimationFrame(checkLevel);
        }
        return;
      }

      this.analyserNode.getByteTimeDomainData(dataArray);
      let sum = 0;
      for (let i = 0; i < dataArray.length; i++) {
        const val = (dataArray[i] - 128) / 128;
        sum += val * val;
      }
      const rms = Math.sqrt(sum / dataArray.length);
      const normalizedLevel = Math.min(1, rms * 4.5);

      this.events.onAudioLevel(normalizedLevel);

      const now = Date.now();
      if (normalizedLevel < 0.14) {
        this.noiseFloor = Math.max(0.015, Math.min(0.11, this.noiseFloor * 0.94 + normalizedLevel * 0.06));
      }
      const speechThreshold = Math.max(0.075, this.noiseFloor * 2.15);

      if (now - this.sessionStartedAt > 300 && normalizedLevel > speechThreshold) {
        this.consecutiveSpeechFrames += 1;
        if (this.consecutiveSpeechFrames >= 2 || normalizedLevel > 0.15) {
          if (!this.speechDetectedAt) {
            this.speechDetectedAt = now;
          }
          this.lastSpeechFrameAt = now;
          if (this.captureEngine === 'audio-recorder') {
            this.hasSpokenInTurn = true;
            this.resetSilenceTimer();
          }
        }
      } else {
        this.consecutiveSpeechFrames = 0;
      }

      // Rescue silent/blocked Web SpeechRecognition if user spoke into the mic and paused without any onresult
      if (
        this.captureEngine === 'speech-recognition' &&
        !this.recHadResult &&
        this.speechDetectedAt > 0
      ) {
        const sinceFirstSpeech = now - this.speechDetectedAt;
        const sinceLastSpeech = now - this.lastSpeechFrameAt;
        if ((sinceLastSpeech >= 850 && sinceFirstSpeech >= 1200) || sinceFirstSpeech >= 4500) {
          console.info('SpeechRecognition produced no transcript after speech activity; promoting backup audio capture.');
          void this.promoteBackupAudioToRecorderAndSubmit(activeSeq);
          return;
        }
      }

      this.animFrameId = requestAnimationFrame(checkLevel);
    };

    this.animFrameId = requestAnimationFrame(checkLevel);
  }

  /**
   * Engine 1: Native Web SpeechRecognition with Android duplicate-result protection and auto-fallback
   */
  private startNativeSpeechRecognition(activeSeq: number): boolean {
    if (typeof window === 'undefined') return false;
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      this.speechRecognitionUnsupported = true;
      return false;
    }

    try {
      if (this.recognition) {
        try {
          this.recognition.onresult = null;
          this.recognition.onerror = null;
          this.recognition.onend = null;
          this.recognition.abort();
        } catch (_) {}
      }

      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      this.updateRecognitionLanguage(this.config.language, rec);

      rec.onstart = () => {
        if (activeSeq !== this.sessionSeq) return;
        this.isRecognitionRunning = true;
        this.recStartedAt = Date.now();
        this.recHadResult = false;
        this.setState('LISTENING');
      };

      rec.onresult = (event: any) => {
        if (activeSeq !== this.sessionSeq || this.state !== 'LISTENING') return;
        this.recHadResult = true;
        this.consecutiveFastDrops = 0;
        this.stopBackupRecorder(true);

        // Rebuild current recognition instance transcript from index 0 to prevent Android Chrome duplication
        let sessionFinal = '';
        let sessionInterim = '';
        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i];
          const chunk = res?.[0]?.transcript || '';
          if (res.isFinal) {
            sessionFinal += (sessionFinal ? ' ' : '') + chunk.trim();
          } else {
            sessionInterim += (sessionInterim ? ' ' : '') + chunk.trim();
          }
        }

        this.sessionFinalTranscript = sessionFinal.trim();
        const combined = [this.committedTranscript, this.sessionFinalTranscript, sessionInterim.trim()]
          .filter(Boolean)
          .join(' ')
          .trim();

        this.interimTranscript = combined;
        this.events.onTranscript(combined, false);

        if (this.checkForVoiceCommands(combined)) {
          return;
        }

        if (combined) {
          this.hasSpokenInTurn = true;
          const endedWithFinalSentence =
            Boolean(sessionFinal.trim()) &&
            !sessionInterim.trim() &&
            combined.split(/\s+/).length >= 2;
          this.resetSilenceTimer(endedWithFinalSentence ? 580 : undefined);
        }
      };

      rec.onerror = (event: any) => {
        if (activeSeq !== this.sessionSeq) return;
        const errCode = String(event?.error || '');
        console.warn('SpeechRecognition error:', errCode);

        if (errCode === 'aborted') {
          return;
        }

        if (errCode === 'no-speech') {
          if (this.speechDetectedAt > 0 && !this.recHadResult) {
            console.info('SpeechRecognition returned no-speech despite mic voice activity; switching to Direct Audio Capture.');
            void this.promoteBackupAudioToRecorderAndSubmit(activeSeq);
          }
          return;
        }

        if (errCode === 'not-allowed') {
          // If getUserMedia mic stream is active, iframe/WebView blocked cloud SpeechRecognition -> switch to Direct Audio Capture
          if (this.mediaStream && this.mediaStream.active) {
            console.info('SpeechRecognition blocked while mic active; switching to Direct Audio Capture.');
            void this.switchToAudioRecorderFallback(activeSeq);
            return;
          }
          this.releaseMicCaptureOnly();
          this.events.onError('Microphone permission allow nahi hai. Mic allow karke dubara try karein.');
          this.setState('ERROR');
          return;
        }

        // Network, service-not-allowed, audio-capture, or language-not-supported -> seamless MediaRecorder fallback
        if (
          errCode === 'network' ||
          errCode === 'service-not-allowed' ||
          errCode === 'audio-capture' ||
          errCode === 'language-not-supported'
        ) {
          console.info(`Switching Live Listen to Direct Audio Capture due to SpeechRecognition "${errCode}"`);
          if (this.speechDetectedAt > 0 && !this.recHadResult) {
            void this.promoteBackupAudioToRecorderAndSubmit(activeSeq);
          } else {
            void this.switchToAudioRecorderFallback(activeSeq);
          }
        }
      };

      rec.onend = () => {
        this.isRecognitionRunning = false;
        if (activeSeq !== this.sessionSeq || this.isManualStop || this.state !== 'LISTENING' || this.isMicMuted) {
          return;
        }

        if (this.speechDetectedAt > 0 && !this.recHadResult) {
          console.info('SpeechRecognition ended with no result after voice activity; switching to Direct Audio Capture.');
          void this.promoteBackupAudioToRecorderAndSubmit(activeSeq);
          return;
        }

        // Commit finalized segment before restart
        if (this.sessionFinalTranscript) {
          this.committedTranscript = [this.committedTranscript, this.sessionFinalTranscript]
            .filter(Boolean)
            .join(' ')
            .trim();
          this.sessionFinalTranscript = '';
        }

        const runDuration = Date.now() - this.recStartedAt;
        if (!this.recHadResult && runDuration < 900) {
          this.consecutiveFastDrops += 1;
        } else {
          this.consecutiveFastDrops = 0;
        }

        // If browser keeps dropping SpeechRecognition immediately (common on Android WebView / iframe)
        if (this.consecutiveFastDrops >= 2) {
          console.info('SpeechRecognition dropped repeatedly; falling back to Direct Audio Capture.');
          void this.switchToAudioRecorderFallback(activeSeq);
          return;
        }

        try {
          rec.start();
        } catch (restartErr) {
          console.warn('SpeechRecognition restart failed, switching to audio recorder:', restartErr);
          this.switchToAudioRecorderFallback(activeSeq);
        }
      };

      this.recognition = rec;
      this.recStartedAt = Date.now();
      this.startBackupRecorder();
      rec.start();
      this.setCaptureEngineInternal('speech-recognition');
      this.setState('LISTENING');
      this.startAudioLevelAnalysis(activeSeq);
      return true;
    } catch (e) {
      console.warn('SpeechRecognition start failed:', e);
      this.stopBackupRecorder(true);
      return false;
    }
  }

  private async promoteBackupAudioToRecorderAndSubmit(activeSeq: number) {
    if (activeSeq !== this.sessionSeq || this.isManualStop || this.state !== 'LISTENING') return;

    if (this.recognition) {
      try {
        this.recognition.onresult = null;
        this.recognition.onerror = null;
        this.recognition.onend = null;
        this.recognition.abort();
      } catch (_) {}
      this.recognition = null;
      this.isRecognitionRunning = false;
    }

    this.setCaptureEngineInternal('audio-recorder');

    if (this.backupRecorder && this.backupChunks.length > 0) {
      const rec = this.backupRecorder;
      this.backupRecorder = null;
      this.mediaRecorder = rec;
      this.recordedChunks = [...this.backupChunks];
      this.backupChunks = [];
      this.recorderMimeType = this.backupMimeType || 'audio/webm';
      this.recorderStartedAt = this.speechDetectedAt || this.backupStartedAt || this.sessionStartedAt;
      this.recorderFinalizing = false;
      this.hasSpokenInTurn = true;
      rec.ondataavailable = (ev: BlobEvent) => {
        if (ev.data && ev.data.size > 0) {
          this.recordedChunks.push(ev.data);
        }
      };
      await this.submitCurrentTurn(true);
      return;
    }

    this.stopBackupRecorder(true);
    await this.switchToAudioRecorderFallback(activeSeq);
  }

  private async switchToAudioRecorderFallback(activeSeq: number) {
    if (activeSeq !== this.sessionSeq || this.isManualStop) return;
    if (this.recognition) {
      try {
        this.recognition.onresult = null;
        this.recognition.onerror = null;
        this.recognition.onend = null;
        this.recognition.abort();
      } catch (_) {}
      this.recognition = null;
      this.isRecognitionRunning = false;
    }
    this.stopBackupRecorder(true);
    this.setCaptureEngineInternal('audio-recorder');
    const started = this.startMediaRecorderCapture(activeSeq);
    if (!started) {
      this.releaseMicCaptureOnly();
      this.events.onError('Is device/browser par live voice recording start nahi ho saki.');
      this.setState('ERROR');
    }
  }

  /**
   * Engine 2: MediaRecorder Direct Audio Capture -> Gemini Audio Understanding
   */
  private startMediaRecorderCapture(activeSeq: number): boolean {
    if (!this.mediaStream || !this.mediaStream.active || typeof MediaRecorder === 'undefined') {
      return false;
    }

    try {
      const mimeType = getSupportedAudioMimeType();
      this.recorderMimeType = mimeType || 'audio/webm';
      this.recordedChunks = [];
      this.recorderFinalizing = false;

      const recorder = mimeType
        ? new MediaRecorder(this.mediaStream, { mimeType })
        : new MediaRecorder(this.mediaStream);

      recorder.ondataavailable = (ev: BlobEvent) => {
        if (ev.data && ev.data.size > 0) {
          this.recordedChunks.push(ev.data);
        }
      };

      recorder.onerror = (ev: any) => {
        console.warn('MediaRecorder error:', ev);
      };

      recorder.start(250);
      this.mediaRecorder = recorder;
      this.recorderStartedAt = Date.now();
      this.setCaptureEngineInternal('audio-recorder');
      this.setState('LISTENING');
      this.startAudioLevelAnalysis(activeSeq);

      // Safety max clip cap (25s) so a single continuous stream auto-submits instead of growing forever
      setTimeout(() => {
        if (
          activeSeq === this.sessionSeq &&
          this.state === 'LISTENING' &&
          this.captureEngine === 'audio-recorder' &&
          this.mediaRecorder === recorder &&
          recorder.state === 'recording'
        ) {
          void this.submitCurrentTurn(true);
        }
      }, 25000);

      return true;
    } catch (err) {
      console.warn('MediaRecorder start failed:', err);
      return false;
    }
  }

  private updateRecognitionLanguage(lang: UserLanguage, targetRec?: any) {
    const rec = targetRec || this.recognition;
    if (!rec) return;

    if (lang === 'ur' || lang === 'sd' || lang === 'ps') {
      rec.lang = 'ur-PK';
    } else if (lang === 'hi') {
      rec.lang = 'hi-IN';
    } else if (lang === 'roman-ur') {
      rec.lang = 'en-IN';
    } else {
      rec.lang = 'en-US';
    }
  }

  private resetSilenceTimer(overrideMs?: number) {
    if (this.silenceTimer) clearTimeout(this.silenceTimer);
    if (!this.hasSpokenInTurn) return;

    const baseTimeout = Math.max(1250, this.config.silenceTimeoutMs || 1550);
    const timeout = overrideMs ? Math.min(baseTimeout, overrideMs) : baseTimeout;
    this.silenceTimer = setTimeout(() => {
      if (this.state === 'LISTENING' && this.hasSpokenInTurn) {
        void this.submitCurrentTurn(false);
      }
    }, timeout);
  }

  private checkForVoiceCommands(text: string): boolean {
    const normalized = text.toLowerCase().trim();

    for (const pattern of INTERRUPT_PATTERNS) {
      if (pattern.test(normalized)) {
        this.interruptAssistant();
        this.committedTranscript = '';
        this.sessionFinalTranscript = '';
        this.interimTranscript = '';
        this.hasSpokenInTurn = false;
        return true;
      }
    }

    for (const pattern of REPEAT_PATTERNS) {
      if (pattern.test(normalized)) {
        this.committedTranscript = '';
        this.sessionFinalTranscript = '';
        this.interimTranscript = '';
        this.hasSpokenInTurn = false;
        if (this.lastAssistantResponse) {
          void this.speakAloud(this.lastAssistantResponse);
        }
        return true;
      }
    }

    const activeWakePhrase = matchesWakeWord(text, 'Jarvis')
      ? 'Jarvis'
      : matchesWakeWord(text, this.config.wakeWordPhrase || 'Hey Urfi')
      ? (this.config.wakeWordPhrase || 'Hey Urfi')
      : null;

    if (activeWakePhrase) {
      const trailing = extractCommandAfterWakeWord(text, activeWakePhrase);
      this.events.onWakeWord(activeWakePhrase);
      if (!trailing) {
        playWakeChime();
        return true;
      }
    }

    return false;
  }

  private abortActiveResponse() {
    if (this.activeResponseAbort) {
      try {
        this.activeResponseAbort.abort();
      } catch (_) {}
      this.activeResponseAbort = null;
    }
  }

  public interruptAssistant() {
    if (this.activeTransport === 'duplex-live' && this.liveWs && this.liveWs.readyState === WebSocket.OPEN) {
      ttsEngine.flushLivePcmStream();
      ttsEngine.stop();
      this.liveOutputTranscript = '';
      this.liveAssistantCommittedForTurn = false;
      this.setState('INTERRUPTED');
      setTimeout(() => {
        if (this.state === 'INTERRUPTED' && !this.isManualStop) {
          this.setState('LISTENING');
        }
      }, 150);
      return;
    }

    this.sessionSeq += 1;
    this.abortActiveResponse();
    this.stopBargeInMonitor();
    ttsEngine.stop();
    this.setState('INTERRUPTED');
    setTimeout(() => {
      if (this.state === 'INTERRUPTED') {
        if (!this.isManualStop) {
          void this.startListeningSession();
        } else {
          this.setState('IDLE');
        }
      }
    }, 180);
  }

  /**
   * Finalizes current speech turn (works for both SpeechRecognition and MediaRecorder fallback).
   * Can be triggered automatically by silence detection or manually via UI "Send Now" button.
   */
  public async submitCurrentTurn(forceSubmit = false): Promise<void> {
    if (this.state !== 'LISTENING') return;

    if (this.activeTransport === 'duplex-live' && this.liveWs && this.liveWs.readyState === WebSocket.OPEN) {
      try {
        this.liveWs.send(JSON.stringify({ type: 'audio_end' }));
      } catch (_) {}
      return;
    }

    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }

    if (this.captureEngine === 'audio-recorder') {
      await this.finalizeRecordedAudioTurn(forceSubmit);
      return;
    }

    const speechText = [this.committedTranscript, this.sessionFinalTranscript, this.interimTranscript]
      .find((v) => v && v.trim())
      ? (this.interimTranscript || [this.committedTranscript, this.sessionFinalTranscript].filter(Boolean).join(' ')).trim()
      : '';

    this.committedTranscript = '';
    this.sessionFinalTranscript = '';
    this.interimTranscript = '';
    this.hasSpokenInTurn = false;

    if (!speechText) {
      return;
    }

    // Release mic cleanly before speaking/processing
    this.releaseMicCaptureOnly();
    this.events.onTranscript(speechText, true);

    const interceptedReply = await Promise.resolve(this.events.onInterceptCommand?.(speechText));
    if (interceptedReply) {
      const femReply = enforceFeminineSelfReferences(interceptedReply);
      this.lastAssistantResponse = femReply;
      this.events.onAssistantResponse(femReply);
      await this.speakAloud(femReply);
      return;
    }

    this.setState('PROCESSING');

    const isUrduScript = /[\u0600-\u06FF]/.test(speechText);
    const wantsEnglish = /\b(speak in english|reply in english|in english please)\b/i.test(speechText);

    this.setState('THINKING');
    await this.generateAndSpeakResponse(speechText, wantsEnglish, isUrduScript);
  }

  private async finalizeRecordedAudioTurn(forceSubmit: boolean): Promise<void> {
    if (this.recorderFinalizing) return;
    const recorder = this.mediaRecorder;
    if (!recorder || recorder.state === 'inactive') {
      return;
    }

    const elapsed = Date.now() - this.recorderStartedAt;
    if (!forceSubmit && elapsed < 500) {
      return;
    }

    this.recorderFinalizing = true;
    this.hasSpokenInTurn = false;
    this.setState('PROCESSING');

    const blob: Blob = await new Promise((resolve) => {
      const chunks = this.recordedChunks;
      let resolved = false;
      const done = () => {
        if (resolved) return;
        resolved = true;
        const type = recorder.mimeType || this.recorderMimeType || 'audio/webm';
        resolve(new Blob(chunks, { type }));
      };
      const safetyTimer = setTimeout(done, 700);
      recorder.onstop = () => {
        clearTimeout(safetyTimer);
        done();
      };
      try {
        if (recorder.state === 'recording' && typeof recorder.requestData === 'function') {
          recorder.requestData();
        }
        recorder.stop();
      } catch (_) {
        clearTimeout(safetyTimer);
        done();
      }
    });

    // Release mic right away so TTS playback uses full speaker channel
    this.releaseMicCaptureOnly();

    if (blob.size < 500) {
      // Too short / empty audio clip -> resume listening smoothly
      this.recorderFinalizing = false;
      if (!this.isManualStop && this.config.handsFreeContinuous) {
        await this.startListeningSession();
      } else {
        this.setState('IDLE');
      }
      return;
    }

    try {
      this.setState('THINKING');
      const base64Audio = await blobToBase64(blob);
      const cleanMime = (blob.type || 'audio/webm').split(';')[0].trim() || 'audio/webm';
      await this.generateAndSpeakFromAudio(base64Audio, cleanMime);
    } catch (err: any) {
      console.error('Recorded audio processing error:', err);
      this.events.onError(err?.message || 'Voice clip process karne mein masla aya.');
      this.setState('ERROR');
    } finally {
      this.recorderFinalizing = false;
    }
  }

  private async generateAndSpeakFromAudio(base64Audio: string, mimeType: string) {
    this.abortActiveResponse();
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    this.activeResponseAbort = controller;
    const activeSeq = this.sessionSeq;

    try {
      const baseSystemPrompt = this.getSystemPrompt();
      const preferRomanUrdu = this.config.language === 'roman-ur';
      const preferUrduScript = this.config.language === 'ur';
      const preferEnglish = this.config.language === 'en';

      const replyLangRule = preferEnglish
        ? `URFI's natural, concise, caring female response in clear English (1-3 crisp sentences)`
        : preferUrduScript
        ? `URFI's natural, friendly, concise feminine response in Urdu (1-3 easy sentences with feminine grammar like 'میں کرتی ہوں', 'میں سمجھ گئی')`
        : `URFI's natural, friendly, concise Pakistani female response in clean ROMAN URDU (English letters ONLY, 1-3 crisp sentences, feminine grammar like 'Main karti hoon', 'Main samajh gayi', 'Main sun rahi hoon')`;

      const audioPromptInstruction =
        `${baseSystemPrompt}\n` +
        `The user just spoke directly to you in an audio clip (likely Urdu, Roman Urdu, English, Hindi, or Sindhi).\n` +
        `IMPORTANT OUTPUT FORMAT:\n` +
        `Line 1: USER_SAID: <concise accurate transcription of what the user said${preferRomanUrdu ? ' written cleanly in Roman Urdu or English' : ''}>\n` +
        `Line 2+: URFI_REPLY: <${replyLangRule}>\n` +
        `If the audio is silent or unintelligible, write USER_SAID: (inaudible) and kindly ask Ilyas to speak again clearly in Roman Urdu.`;

      const systemInstruction = withPermanentFemalePersona(audioPromptInstruction);

      const history = this.getConversationHistory().slice(-4);
      const contents: any[] = history.map((msg) => {
        const raw = String(msg?.text || '').trim();
        return {
          role: msg.role === 'user' ? 'user' : 'model',
          parts: [{ text: raw.length > 450 ? `${raw.slice(0, 450).trimEnd()}…` : raw }],
        };
      });

      const activeCameraFrame = this.cameraFrameProvider?.() || null;
      const turnParts: any[] = [{ inlineData: { data: base64Audio, mimeType } }];
      if (activeCameraFrame) {
        turnParts.push({ inlineData: { data: activeCameraFrame, mimeType: 'image/jpeg' } });
      }
      turnParts.push({
        text: activeCameraFrame
          ? 'Listen to this spoken audio carefully while also looking at the attached live camera frame, and reply in the exact USER_SAID / URFI_REPLY format.'
          : 'Listen to this spoken audio carefully and reply in the exact USER_SAID / URFI_REPLY format.',
      });

      contents.push({
        role: 'user',
        parts: turnParts,
      });

      let rawText = '';
      let streamedOk = false;
      let transcriptEmitted = false;
      let firstSentencePrefetched = false;
      let lastStreamUiAt = 0;

      const targetVoice = this.config.voiceName || 'Sulafat';
      const defaultSpeechLang: UserLanguage = preferEnglish
        ? 'en'
        : preferUrduScript
        ? 'ur'
        : 'roman-ur';

      try {
        const streamRes = await fetch('/api/gemini/generate-stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller?.signal,
          body: JSON.stringify({
            contents,
            systemInstruction,
            voiceLatency: true,
            maxOutputTokens: 260,
          }),
        });

        if (streamRes.ok && streamRes.body) {
          const reader = streamRes.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (activeSeq !== this.sessionSeq || this.isManualStop) {
              try {
                await reader.cancel();
              } catch (_) {}
              return;
            }

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() ?? '';

            for (const rawLine of lines) {
              const line = rawLine.trim();
              if (!line.startsWith('data:')) continue;
              const jsonStr = line.slice(5).trim();
              if (!jsonStr) continue;

              let event: any;
              try {
                event = JSON.parse(jsonStr);
              } catch {
                continue;
              }

              if (event.error) {
                throw new Error(event.error);
              }
              if (event.text) {
                streamedOk = true;
                rawText += event.text;

                if (!transcriptEmitted) {
                  const completedUserLine = rawText.match(/USER_SAID:\s*([^\r\n]+)\r?\n/i);
                  if (completedUserLine?.[1]) {
                    const candidateTranscript = completedUserLine[1].trim();
                    if (candidateTranscript && !/^\(inaudible\)$/i.test(candidateTranscript)) {
                      transcriptEmitted = true;
                      this.events.onTranscript(candidateTranscript, true);
                    }
                  }
                }

                const partialReplyMatch = rawText.match(/URFI_REPLY:\s*([\s\S]+)/i);
                if (partialReplyMatch?.[1]) {
                  const partialReply = enforceFeminineSelfReferences(partialReplyMatch[1].trim());
                  const now = Date.now();
                  if (now - lastStreamUiAt >= 75) {
                    lastStreamUiAt = now;
                    this.events.onAssistantStream?.(partialReply);
                  }
                  if (!firstSentencePrefetched) {
                    const firstSentence = partialReply.match(/^[\s\S]{12,}?[.!?۔\n]+(?=\s|$)/);
                    if (firstSentence?.[0]) {
                      const cleanFirst = cleanTextForTTS(firstSentence[0].trim());
                      if (cleanFirst) {
                        firstSentencePrefetched = true;
                        const segLang: UserLanguage = /[\u0600-\u06FF]/.test(cleanFirst)
                          ? 'ur'
                          : defaultSpeechLang;
                        void ttsEngine.prefetch(cleanFirst, { voice: targetVoice, language: segLang });
                      }
                    }
                  }
                }
              }
            }
          }
        }
      } catch (streamErr: any) {
        if (streamErr?.name === 'AbortError' || controller?.signal.aborted || activeSeq !== this.sessionSeq) {
          return;
        }
        const msg = String(streamErr?.message || '');
        if (msg.includes('403') || msg.includes('429') || msg.includes('503') || msg.includes('API_KEY_INVALID')) {
          this.events.onError(msg);
          this.setState('ERROR');
          return;
        }
        if (!streamedOk) {
          rawText = '';
        }
      }

      if (activeSeq !== this.sessionSeq || this.isManualStop) {
        return;
      }

      if (!rawText.trim()) {
        const res = await fetch('/api/gemini/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller?.signal,
          body: JSON.stringify({
            contents,
            systemInstruction,
            voiceLatency: true,
            maxOutputTokens: 260,
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          this.events.onError(data?.error || 'Voice response service temporarily unavailable.');
          this.setState('ERROR');
          return;
        }
        rawText = String(data?.text || '').trim();
      }

      if (activeSeq !== this.sessionSeq || this.isManualStop) {
        return;
      }

      let userTranscript = 'Voice message';
      let replyText = rawText.trim();

      const userMatch = rawText.match(/USER_SAID:\s*(.+)/i);
      const replyMatch = rawText.match(/URFI_REPLY:\s*([\s\S]+)/i);
      if (userMatch && userMatch[1]) {
        userTranscript = userMatch[1].trim();
      }
      if (replyMatch && replyMatch[1]) {
        replyText = replyMatch[1].trim();
      } else if (userMatch) {
        replyText = rawText.replace(/USER_SAID:.*$/im, '').trim();
      }

      if (!replyText) {
        replyText = 'Main aap ki baat samajh gayi hoon, Ilyas. Dubara batayein main kya madad kar sakti hoon?';
      }

      if (userTranscript && !/^\(inaudible\)$/i.test(userTranscript)) {
        if (!transcriptEmitted) {
          this.events.onTranscript(userTranscript, true);
        }
        const interceptedReply = await Promise.resolve(
          this.events.onInterceptCommand?.(userTranscript)
        );
        if (interceptedReply) {
          replyText = interceptedReply;
        }
      }

      if (activeSeq !== this.sessionSeq || this.isManualStop) {
        return;
      }

      replyText = enforceFeminineSelfReferences(replyText);
      this.lastAssistantResponse = replyText;
      this.events.onAssistantResponse(replyText);

      const isUrduScript = /[\u0600-\u06FF]/.test(replyText);
      const looksEnglish =
        !isUrduScript &&
        this.config.language === 'en' &&
        !/\b(hoon|hai|hain|karti|samajh|aap|main|ji|shukriya)\b/i.test(replyText);
      await this.speakAloud(replyText, isUrduScript ? 'ur' : looksEnglish ? 'en' : 'roman-ur');
    } catch (err: any) {
      if (err?.name === 'AbortError' || controller?.signal.aborted || activeSeq !== this.sessionSeq) {
        return;
      }
      throw err;
    } finally {
      if (this.activeResponseAbort === controller) {
        this.activeResponseAbort = null;
      }
    }
  }

  private async generateAndSpeakResponse(userQuery: string, wantsEnglish: boolean, isUrduScript: boolean) {
    this.abortActiveResponse();
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    this.activeResponseAbort = controller;
    const activeSeq = this.sessionSeq;

    try {
      const baseSystemPrompt = this.getSystemPrompt();
      const useEnglish = wantsEnglish || (this.config.language === 'en' && !isUrduScript);
      const useUrduNastaliq =
        !useEnglish && (this.config.language === 'ur' || (isUrduScript && this.config.language !== 'roman-ur'));

      const spokenVoiceInstruction = useEnglish
        ? ' Respond in clear, concise, natural spoken English with a warm female companion tone (1-3 crisp sentences).'
        : useUrduNastaliq
        ? " مختصر اور قدرتی اردو میں جواب دیں (1 سے 3 آسان جملے)۔ انداز دوستانہ اور نسوانی ہو ('کرتی ہوں'، 'سمجھتی ہوں')۔"
        : " Saaf, qudrati aur mukhtasar ROMAN URDU (sirf English letters, 1-3 crisp spoken jumlay) mein jawab dein. Female grammar: 'karti hoon', 'samajhti hoon', 'bataungi'.";

      const systemInstruction = withPermanentFemalePersona(`${baseSystemPrompt}\n${spokenVoiceInstruction}`);

      const history = this.getConversationHistory().slice(-4);
      const contents: any[] = history.map((msg) => {
        const raw = String(msg?.text || '').trim();
        return {
          role: msg.role === 'user' ? 'user' : 'model',
          parts: [{ text: raw.length > 450 ? `${raw.slice(0, 450).trimEnd()}…` : raw }],
        };
      });
      const activeCameraFrame = this.cameraFrameProvider?.() || null;
      const queryParts: any[] = [];
      if (activeCameraFrame) {
        queryParts.push({ inlineData: { data: activeCameraFrame, mimeType: 'image/jpeg' } });
      }
      queryParts.push({ text: userQuery });

      contents.push({
        role: 'user',
        parts: queryParts,
      });

      const targetVoice = this.config.voiceName || 'Sulafat';
      const targetSpeechLang: UserLanguage = useEnglish
        ? 'en'
        : useUrduNastaliq
        ? 'ur'
        : 'roman-ur';

      const sentenceQueue: string[] = [];
      let streamFinished = false;
      let wakeLoop: (() => void) | null = null;
      let playbackPromise: Promise<void> | null = null;

      const notifyQueue = () => {
        if (wakeLoop) {
          const fn = wakeLoop;
          wakeLoop = null;
          fn();
        }
      };

      const waitForQueue = () =>
        new Promise<void>((resolve) => {
          if (sentenceQueue.length > 0 || streamFinished || activeSeq !== this.sessionSeq) {
            resolve();
            return;
          }
          wakeLoop = resolve;
        });

      const runPipelinedPlayback = async () => {
        this.setState('SPEAKING');
        this.startBargeInMonitor(activeSeq);
        try {
          while (!streamFinished || sentenceQueue.length > 0) {
            if (activeSeq !== this.sessionSeq || this.isManualStop || controller?.signal.aborted) {
              return;
            }
            if (sentenceQueue.length === 0) {
              await waitForQueue();
              continue;
            }
            const nextChunk = sentenceQueue.shift()!;
            if (sentenceQueue.length > 0) {
              void ttsEngine.prefetch(sentenceQueue[0], {
                voice: targetVoice,
                language: targetSpeechLang,
              });
            }
            const chunkLang: UserLanguage = /[\u0600-\u06FF]/.test(nextChunk)
              ? 'ur'
              : targetSpeechLang;
            await ttsEngine.speak(nextChunk, {
              voice: targetVoice,
              language: chunkLang,
              rate: this.config.speechRate || 0.94,
              pitch: this.config.voicePitch || 1.02,
            });
          }
        } catch {
          // Ignore playback interruption errors
        } finally {
          this.stopBargeInMonitor();
        }
      };

      const enqueueSpokenSegment = (segmentText: string) => {
        const cleanSeg = cleanTextForTTS(enforceFeminineSelfReferences(segmentText));
        if (!cleanSeg) return;
        const segLang: UserLanguage = /[\u0600-\u06FF]/.test(cleanSeg) ? 'ur' : targetSpeechLang;
        void ttsEngine.prefetch(cleanSeg, { voice: targetVoice, language: segLang });
        sentenceQueue.push(cleanSeg);
        if (!playbackPromise) {
          playbackPromise = runPipelinedPlayback();
        }
        notifyQueue();
      };

      let accumulated = '';
      let spokenOffset = 0;
      let lastStreamUiAt = 0;

      const tryFlushCompleteSentences = () => {
        while (true) {
          const pending = accumulated.slice(spokenOffset);
          if (pending.length < 12) break;

          // Match sentence boundary (. ! ? ۔ or newline) when segment is meaningful
          const match = pending.match(/^[\s\S]{10,}?[.!?۔\n]+(?=\s|$)/);
          if (match) {
            const candidate = match[0].trim();
            spokenOffset += match[0].length;
            if (candidate) enqueueSpokenSegment(candidate);
            continue;
          }

          // For the very first chunk, split early around 72 chars at comma/space so speech starts fast
          if (spokenOffset === 0 && pending.length >= 72) {
            const commaIdx = pending.lastIndexOf(',', 72);
            const spaceIdx = pending.lastIndexOf(' ', 72);
            const splitAt = commaIdx >= 28 ? commaIdx + 1 : spaceIdx >= 36 ? spaceIdx : -1;
            if (splitAt > 0) {
              const firstChunk = pending.slice(0, splitAt).trim();
              spokenOffset += splitAt;
              if (firstChunk) enqueueSpokenSegment(firstChunk);
              continue;
            }
          }
          break;
        }
      };

      let streamedOk = false;
      try {
        const streamRes = await fetch('/api/gemini/generate-stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller?.signal,
          body: JSON.stringify({
            contents,
            systemInstruction,
            voiceLatency: true,
            maxOutputTokens: 280,
          }),
        });

        if (streamRes.ok && streamRes.body) {
          const reader = streamRes.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (activeSeq !== this.sessionSeq || this.isManualStop) {
              try {
                await reader.cancel();
              } catch (_) {}
              return;
            }

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() ?? '';

            for (const rawLine of lines) {
              const line = rawLine.trim();
              if (!line.startsWith('data:')) continue;
              const jsonStr = line.slice(5).trim();
              if (!jsonStr) continue;

              let event: any;
              try {
                event = JSON.parse(jsonStr);
              } catch {
                continue;
              }

              if (event.error) {
                throw new Error(event.error);
              }
              if (event.text) {
                streamedOk = true;
                accumulated += event.text;
                const now = Date.now();
                if (now - lastStreamUiAt >= 75) {
                  lastStreamUiAt = now;
                  this.events.onAssistantStream?.(enforceFeminineSelfReferences(accumulated));
                }
                tryFlushCompleteSentences();
              }
            }
          }
        }
      } catch (streamErr: any) {
        if (streamErr?.name === 'AbortError' || controller?.signal.aborted || activeSeq !== this.sessionSeq) {
          return;
        }
        const msg = String(streamErr?.message || '');
        if (msg.includes('403') || msg.includes('429') || msg.includes('503') || msg.includes('API_KEY_INVALID')) {
          this.events.onError(msg);
          this.setState('ERROR');
          return;
        }
        // Otherwise fall back cleanly to non-streaming /api/gemini/generate below
        if (!streamedOk) {
          accumulated = '';
        }
      }

      if (activeSeq !== this.sessionSeq || this.isManualStop) {
        return;
      }

      if (!accumulated.trim()) {
        const res = await fetch('/api/gemini/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller?.signal,
          body: JSON.stringify({
            contents,
            systemInstruction,
            voiceLatency: true,
            maxOutputTokens: 280,
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok && (res.status === 403 || res.status === 429 || res.status === 503)) {
          this.events.onError(data?.error || 'AI service temporarily unavailable.');
          this.setState('ERROR');
          return;
        }
        accumulated = String(data?.text || '');
      }

      let responseText = accumulated.trim();
      if (!responseText) {
        responseText = useUrduNastaliq
          ? 'جی، میں آپ کی بات سمجھ گئی ہوں۔ فرمائیے میں آپ کی مزید کیا مدد کر سکتی ہوں؟'
          : 'Ji Ilyas, main aap ki baat samajh gayi hoon. Batayein main aap ki mazeed kya madad kar sakti hoon?';
      }

      responseText = enforceFeminineSelfReferences(responseText);
      this.lastAssistantResponse = responseText;
      this.events.onAssistantResponse(responseText);

      // Flush remaining trailing sentence into playback queue
      const remaining = accumulated.slice(spokenOffset).trim();
      if (remaining) {
        enqueueSpokenSegment(remaining);
      } else if (!playbackPromise) {
        enqueueSpokenSegment(responseText);
      }

      streamFinished = true;
      notifyQueue();

      if (playbackPromise) {
        await playbackPromise;
      }

      if (activeSeq !== this.sessionSeq || this.isManualStop) {
        if (this.state === 'SPEAKING') this.setState('IDLE');
        return;
      }

      if (this.state === 'SPEAKING') {
        if (this.config.handsFreeContinuous && !this.isManualStop) {
          setTimeout(() => {
            if (
              activeSeq === this.sessionSeq &&
              !this.isManualStop &&
              (this.state === 'SPEAKING' || this.state === 'IDLE')
            ) {
              void this.startListeningSession();
            }
          }, 180);
        } else {
          this.setState('IDLE');
        }
      }
    } catch (err: any) {
      if (err?.name === 'AbortError' || controller?.signal.aborted || activeSeq !== this.sessionSeq) {
        return;
      }
      console.error('Voice response generation error:', err);
      this.events.onError(err?.message || 'AI rabte mein masla pesh aya.');
      this.setState('ERROR');
    } finally {
      if (this.activeResponseAbort === controller) {
        this.activeResponseAbort = null;
      }
    }
  }

  /**
   * Speaks response aloud via central TTSEngine (Gemini natural female voice + browser fallback)
   */
  private async speakAloud(text: string, language?: UserLanguage) {
    this.setState('SPEAKING');
    const clean = cleanTextForTTS(text);
    const lang = language || this.config.language;
    const seqAtSpeak = this.sessionSeq;

    const finishSpeaking = () => {
      this.stopBargeInMonitor();
      if (seqAtSpeak !== this.sessionSeq || this.isManualStop) {
        if (this.state === 'SPEAKING') this.setState('IDLE');
        return;
      }
      if (this.state === 'SPEAKING') {
        if (this.config.handsFreeContinuous && !this.isManualStop) {
          setTimeout(() => {
            if (seqAtSpeak === this.sessionSeq && !this.isManualStop && (this.state === 'SPEAKING' || this.state === 'IDLE')) {
              void this.startListeningSession();
            }
          }, 180);
        } else {
          this.setState('IDLE');
        }
      }
    };

    this.startBargeInMonitor(seqAtSpeak);

    try {
      await ttsEngine.speak(clean, {
        voice: this.config.voiceName || 'Sulafat',
        language: lang,
        rate: this.config.speechRate || 0.94,
        pitch: this.config.voicePitch || 1.02,
        onEnd: finishSpeaking,
        onError: finishSpeaking,
      });
    } catch (_) {
      finishSpeaking();
    }
  }

  public async processDirectCommand(commandText: string): Promise<void> {
    const cleanCmd = commandText.trim();
    if (!cleanCmd) {
      await this.startListeningSession();
      return;
    }

    this.isManualStop = false;
    this.events.onTranscript(cleanCmd, true);

    const interceptedReply = await Promise.resolve(this.events.onInterceptCommand?.(cleanCmd));
    if (interceptedReply) {
      this.releaseMicCaptureOnly();
      const femReply = enforceFeminineSelfReferences(interceptedReply);
      this.lastAssistantResponse = femReply;
      this.events.onAssistantResponse(femReply);
      await this.speakAloud(femReply);
      return;
    }

    // If an active Duplex Live session is already connected, inject text turn directly for instant audio reply
    if (
      this.activeTransport === 'duplex-live' &&
      this.liveWs &&
      this.liveWs.readyState === WebSocket.OPEN &&
      this.liveSetupReady
    ) {
      this.liveInputTranscript = '';
      this.liveOutputTranscript = '';
      this.liveUserCommittedForTurn = true;
      this.liveAssistantCommittedForTurn = false;
      this.liveTurnIntercepted = false;
      this.liveToolInvokedForTurn = false;
      this.setState('THINKING');
      try {
        const frame = this.cameraFrameProvider?.();
        if (frame) {
          this.sendLiveVideoFrame(frame);
        }
        this.liveWs.send(JSON.stringify({ type: 'text', text: cleanCmd }));
        return;
      } catch (_) {}
    }

    this.releaseMicCaptureOnly();
    this.setState('THINKING');

    const isUrduScript = /[\u0600-\u06FF]/.test(cleanCmd);
    const wantsEnglish = /\b(speak in english|reply in english|in english please)\b/i.test(cleanCmd);

    await this.generateAndSpeakResponse(cleanCmd, wantsEnglish, isUrduScript);
  }

  private resolveLiveWebSocketUrl(): string | null {
    if (typeof window === 'undefined' || typeof WebSocket === 'undefined') return null;

    let overrideBase = '';
    try {
      overrideBase = localStorage.getItem('urfi_backend_url') || '';
    } catch (_) {}
    const envBase = ((import.meta as any).env?.VITE_API_BASE_URL as string) || '';
    const customBase = (overrideBase || envBase).trim();

    if (customBase) {
      try {
        const parsed = new URL(customBase);
        const wsProto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
        return `${wsProto}//${parsed.host}/api/live`;
      } catch (_) {}
    }

    const proto = window.location.protocol;
    if (proto === 'http:' || proto === 'https:') {
      const wsProto = proto === 'https:' ? 'wss:' : 'ws:';
      return `${wsProto}//${window.location.host}/api/live`;
    }
    return null;
  }

  private parsePcmSampleRate(mimeType?: string): number {
    if (!mimeType) return 24000;
    const match = mimeType.match(/rate=(\d+)/i);
    if (!match?.[1]) return 24000;
    const rate = parseInt(match[1], 10);
    return Number.isFinite(rate) && rate >= 8000 && rate <= 48000 ? rate : 24000;
  }

  private async attachDuplexAudioUplink(activeSeq: number): Promise<boolean> {
    if (!this.mediaStream || !this.audioContext) return false;
    const ctx = this.audioContext;
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }

    const source = ctx.createMediaStreamSource(this.mediaStream);
    const silentGain = ctx.createGain();
    silentGain.gain.value = 0;
    silentGain.connect(ctx.destination);

    this.liveMicSourceNode = source;
    this.liveMuteGainNode = silentGain;

    const sendFloatFrame = (samples: Float32Array) => {
      if (
        activeSeq !== this.sessionSeq ||
        this.isManualStop ||
        this.isMicMuted ||
        !this.liveWs ||
        this.liveWs.readyState !== WebSocket.OPEN ||
        !this.liveSetupReady
      ) {
        return;
      }

      const { data, mimeType, rms } = downsampleFloat32ToInt16Base64(samples, ctx.sampleRate, 16000);
      const normalizedLevel = Math.min(1, rms * 4.6);
      if (this.state === 'LISTENING') {
        this.events.onAudioLevel(normalizedLevel);
      }

      if (!data) return;
      try {
        this.liveWs.send(JSON.stringify({ type: 'audio', audio: { data, mimeType } }));
      } catch (_) {}
    };

    if (typeof AudioWorkletNode !== 'undefined' && ctx.audioWorklet) {
      try {
        const workletCode = `
          class UrfiPcmUplinkProcessor extends AudioWorkletProcessor {
            constructor() {
              super();
              this._buf = new Float32Array(1024);
              this._idx = 0;
            }
            process(inputs) {
              const input = inputs[0]?.[0];
              if (!input) return true;
              for (let i = 0; i < input.length; i++) {
                this._buf[this._idx++] = input[i];
                if (this._idx >= this._buf.length) {
                  this.port.postMessage(this._buf);
                  this._buf = new Float32Array(1024);
                  this._idx = 0;
                }
              }
              return true;
            }
          }
          registerProcessor('urfi-pcm-uplink-processor', UrfiPcmUplinkProcessor);
        `;
        const blob = new Blob([workletCode], { type: 'application/javascript' });
        const blobUrl = URL.createObjectURL(blob);
        try {
          await ctx.audioWorklet.addModule(blobUrl);
        } finally {
          URL.revokeObjectURL(blobUrl);
        }

        if (activeSeq !== this.sessionSeq || this.isManualStop) {
          return false;
        }

        const workletNode = new AudioWorkletNode(ctx, 'urfi-pcm-uplink-processor');
        workletNode.port.onmessage = (ev: MessageEvent) => {
          if (ev.data instanceof Float32Array) {
            sendFloatFrame(ev.data);
          }
        };
        source.connect(workletNode);
        workletNode.connect(silentGain);
        this.liveWorkletNode = workletNode;
        return true;
      } catch (workletErr) {
        console.info('AudioWorklet fallback to ScriptProcessor:', workletErr);
      }
    }

    // Fallback for WebViews without AudioWorklet support
    try {
      const scriptNode = ctx.createScriptProcessor(2048, 1, 1);
      scriptNode.onaudioprocess = (ev: AudioProcessingEvent) => {
        const ch = ev.inputBuffer.getChannelData(0);
        sendFloatFrame(new Float32Array(ch));
      };
      source.connect(scriptNode);
      scriptNode.connect(silentGain);
      this.liveScriptNode = scriptNode;
      return true;
    } catch (procErr) {
      console.warn('ScriptProcessor audio uplink failed:', procErr);
      return false;
    }
  }

  private async startDuplexLiveSession(activeSeq: number): Promise<boolean> {
    const wsUrl = this.resolveLiveWebSocketUrl();
    if (!wsUrl) return false;

    this.stopDuplexLivePipeline(true);
    this.liveInputTranscript = '';
    this.liveOutputTranscript = '';
    this.liveUserCommittedForTurn = false;
    this.liveAssistantCommittedForTurn = false;
    this.liveTurnIntercepted = false;
    this.liveToolInvokedForTurn = false;

    return new Promise((resolve) => {
      let settled = false;
      let opened = false;
      const finishInit = (ok: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(connectTimer);
        resolve(ok);
      };

      const ws = new WebSocket(wsUrl);
      this.liveWs = ws;

      const connectTimer = setTimeout(() => {
        if (!opened) {
          console.info('Duplex Live WebSocket handshake timed out, falling back to HD Turn mode.');
          this.stopDuplexLivePipeline(true);
          finishInit(false);
        }
      }, 2800);

      ws.onopen = () => {
        if (activeSeq !== this.sessionSeq || this.isManualStop) {
          this.stopDuplexLivePipeline(true);
          finishInit(false);
          return;
        }
        try {
          ws.send(
            JSON.stringify({
              type: 'setup',
              voice: normalizeFemaleVoiceName(this.config.voiceName || 'Sulafat'),
              language: this.config.language || 'roman-ur',
              systemInstruction: this.getSystemPrompt(),
              useSearch: true,
              enableAlarmTool: true,
              enableReminderTool: true,
              enableThemeTool: true,
              enableDeviceTool: true,
            })
          );
        } catch {
          this.stopDuplexLivePipeline(true);
          finishInit(false);
        }
      };

      ws.onmessage = async (event) => {
        if (activeSeq !== this.sessionSeq || this.isManualStop) return;
        let payload: any;
        try {
          payload = JSON.parse(String(event.data || '{}'));
        } catch {
          return;
        }

        if (payload.type === 'pong') return;

        if (payload.type === 'open') {
          if (opened) return;
          opened = true;
          this.liveSetupReady = true;
          this.liveConnectAttempts = 0;

          const uplinkReady = await this.attachDuplexAudioUplink(activeSeq);
          if (!uplinkReady || activeSeq !== this.sessionSeq) {
            this.stopDuplexLivePipeline(true);
            finishInit(false);
            return;
          }

          this.livePingTimer = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) {
              try {
                ws.send(JSON.stringify({ type: 'ping' }));
              } catch (_) {}
            }
          }, 18000);

          await ttsEngine.beginLivePcmStream({
            voice: normalizeFemaleVoiceName(this.config.voiceName || 'Sulafat'),
          });
          this.setActiveTransport('duplex-live');
          this.setState('LISTENING');
          finishInit(true);
          return;
        }

        if (payload.type === 'error') {
          console.warn('Duplex Live server error:', payload.error);
          if (!opened) {
            this.stopDuplexLivePipeline(true);
            finishInit(false);
            return;
          }
          // Mid-session fatal quota/key error -> surface cleanly; transient drop -> fallback
          const msg = String(payload.error || '');
          if (payload.status === 403 || payload.status === 429) {
            this.stopDuplexLivePipeline(true);
            this.releaseMicCaptureOnly();
            this.events.onError(msg);
            this.setState('ERROR');
          } else {
            this.stopDuplexLivePipeline(true);
            void this.fallbackFromDuplexToHdTurn(activeSeq);
          }
          return;
        }

        if (payload.type === 'close') {
          if (!opened) {
            this.stopDuplexLivePipeline(true);
            finishInit(false);
            return;
          }
          if (!this.isManualStop && activeSeq === this.sessionSeq && this.state !== 'ERROR') {
            this.stopDuplexLivePipeline(true);
            void this.fallbackFromDuplexToHdTurn(activeSeq);
          }
          return;
        }

        if (payload.type !== 'live_message' || !payload.message) return;

        // Handle Gemini Live native function calls (Alarms, Reminders, Themes, Device Controls)
        const toolCalls = payload.message.toolCall?.functionCalls;
        if (Array.isArray(toolCalls) && toolCalls.length > 0) {
          this.liveToolInvokedForTurn = true;
          const functionResponses: any[] = [];
          for (const fc of toolCalls) {
            const fnName = String(fc?.name || '');
            const fnArgs = (fc?.args && typeof fc.args === 'object' ? fc.args : {}) as Record<string, any>;
            this.emitToolActivity({ label: `Running ${fnName}...`, status: 'running' });
            try {
              if (this.events.onLiveToolCall) {
                const execRes = await this.events.onLiveToolCall(fnName, fnArgs);
                this.emitToolActivity(
                  { label: execRes.label, status: execRes.ok ? 'done' : 'error' },
                  4200
                );
                functionResponses.push({
                  id: fc.id,
                  name: fnName,
                  response: execRes.result,
                });
              } else {
                functionResponses.push({
                  id: fc.id,
                  name: fnName,
                  response: { ok: false, error: 'Tool handler unavailable' },
                });
              }
            } catch (toolErr: any) {
              this.emitToolActivity({ label: `${fnName} failed`, status: 'error' }, 4200);
              functionResponses.push({
                id: fc.id,
                name: fnName,
                response: { ok: false, error: toolErr?.message || 'Tool execution failed' },
              });
            }
          }
          if (ws.readyState === WebSocket.OPEN && functionResponses.length > 0) {
            try {
              ws.send(JSON.stringify({ type: 'tool_response', functionResponses }));
            } catch (_) {}
          }
          return;
        }

        const sc = payload.message.serverContent;
        if (!sc) return;

        if (sc.interrupted) {
          ttsEngine.flushLivePcmStream();
          if (this.liveOutputTranscript.trim() && !this.liveAssistantCommittedForTurn) {
            const partial = enforceFeminineSelfReferences(this.liveOutputTranscript.trim());
            this.liveAssistantCommittedForTurn = true;
            this.lastAssistantResponse = partial;
            this.events.onAssistantResponse(partial);
          }
          this.liveInputTranscript = '';
          this.liveOutputTranscript = '';
          this.liveUserCommittedForTurn = false;
          this.liveAssistantCommittedForTurn = false;
          this.liveTurnIntercepted = false;
          this.liveToolInvokedForTurn = false;
          this.setState('LISTENING');
          return;
        }

        if (sc.inputTranscription?.text) {
          const piece = String(sc.inputTranscription.text);
          this.liveInputTranscript = (this.liveInputTranscript + piece).replace(/\s+/g, ' ').trimStart();
          if (this.liveInputTranscript.trim()) {
            this.events.onTranscript(this.liveInputTranscript.trim(), false);
            if (this.state === 'SPEAKING') {
              ttsEngine.flushLivePcmStream();
              this.setState('LISTENING');
            }
          }
        }

        if (sc.outputTranscription?.text) {
          const outPiece = String(sc.outputTranscription.text);
          this.liveOutputTranscript = enforceFeminineSelfReferences(this.liveOutputTranscript + outPiece);
          const cleanOut = this.liveOutputTranscript.trim();
          if (cleanOut) {
            this.events.onAssistantStream?.(cleanOut);
            ttsEngine.updateLiveActiveText(cleanOut);
          }
        }

        const parts = sc.modelTurn?.parts;
        if (Array.isArray(parts)) {
          // Commit finalized user transcript once when model starts responding
          if (!this.liveUserCommittedForTurn && this.liveInputTranscript.trim()) {
            this.liveUserCommittedForTurn = true;
            const userQuery = this.liveInputTranscript.trim();
            this.events.onTranscript(userQuery, true);

            // Check if spoken request triggers local Smart Device Control / Alarm / Reminder (when not already handled by native Live tool)
            if (!this.liveToolInvokedForTurn) {
              const intercepted = await Promise.resolve(this.events.onInterceptCommand?.(userQuery));
              if (intercepted) {
                this.liveTurnIntercepted = true;
                ttsEngine.flushLivePcmStream();
                this.releaseMicCaptureOnly();
                const femReply = enforceFeminineSelfReferences(intercepted);
                this.liveAssistantCommittedForTurn = true;
                this.lastAssistantResponse = femReply;
                this.events.onAssistantResponse(femReply);
                await this.speakAloud(femReply);
                return;
              }
            }
          }

          if (this.liveTurnIntercepted) return;

          for (const part of parts) {
            const audioData = part?.inlineData?.data;
            const mime = String(part?.inlineData?.mimeType || '');
            if (audioData && (mime.includes('pcm') || mime.includes('audio') || !mime)) {
              if (this.state !== 'SPEAKING') {
                this.setState('SPEAKING');
              }
              await ttsEngine.enqueueLivePcmChunk(
                audioData,
                this.parsePcmSampleRate(mime),
                this.liveOutputTranscript.trim() || undefined
              );
            }
          }
        }

        if (sc.turnComplete) {
          if (!this.liveUserCommittedForTurn && this.liveInputTranscript.trim()) {
            this.liveUserCommittedForTurn = true;
            const userQuery = this.liveInputTranscript.trim();
            this.events.onTranscript(userQuery, true);
          }

          if (!this.liveTurnIntercepted && this.liveOutputTranscript.trim() && !this.liveAssistantCommittedForTurn) {
            this.liveAssistantCommittedForTurn = true;
            const finalReply = enforceFeminineSelfReferences(this.liveOutputTranscript.trim());
            this.lastAssistantResponse = finalReply;
            this.events.onAssistantResponse(finalReply);
          }

          const resetTurnBuffers = () => {
            this.liveInputTranscript = '';
            this.liveOutputTranscript = '';
            this.liveUserCommittedForTurn = false;
            this.liveAssistantCommittedForTurn = false;
            this.liveTurnIntercepted = false;
            this.liveToolInvokedForTurn = false;
            if (
              activeSeq === this.sessionSeq &&
              !this.isManualStop &&
              this.liveWs &&
              this.liveWs.readyState === WebSocket.OPEN
            ) {
              this.setState(this.config.handsFreeContinuous ? 'LISTENING' : 'IDLE');
              if (!this.config.handsFreeContinuous) {
                this.stopListeningSession();
              }
            }
          };

          if (ttsEngine.isLiveStreamPlaying()) {
            ttsEngine.markLivePcmTurnComplete(resetTurnBuffers);
          } else {
            resetTurnBuffers();
          }
        }
      };

      ws.onerror = () => {
        if (!opened) {
          this.stopDuplexLivePipeline(true);
          finishInit(false);
        }
      };

      ws.onclose = () => {
        if (!opened) {
          this.stopDuplexLivePipeline(true);
          finishInit(false);
        } else if (
          !this.isManualStop &&
          activeSeq === this.sessionSeq &&
          this.state !== 'ERROR' &&
          this.state !== 'IDLE'
        ) {
          ttsEngine.flushLivePcmStream();
          this.stopDuplexLivePipeline(true);
          void this.fallbackFromDuplexToHdTurn(activeSeq);
        }
      };
    });
  }

  private async fallbackFromDuplexToHdTurn(activeSeq: number): Promise<void> {
    if (activeSeq !== this.sessionSeq || this.isManualStop) return;
    this.setActiveTransport('hd-turn');
    if (!this.mediaStream || !this.mediaStream.active) {
      const ok = await this.initAudioStream();
      if (!ok || activeSeq !== this.sessionSeq) return;
    }
    if (!this.speechRecognitionUnsupported && this.captureEngine === 'speech-recognition') {
      if (this.startNativeSpeechRecognition(activeSeq)) return;
    }
    if (this.startMediaRecorderCapture(activeSeq)) return;
    this.releaseMicCaptureOnly();
    this.events.onError('Aap ke device par live audio capture start nahi ho saka.');
    this.setState('ERROR');
  }

  /**
   * Starts Live Listen session (tries Duplex Live audio first if enabled, with HD Turn fallback + mobile audio unlock)
   */
  public async startListeningSession(): Promise<boolean> {
    this.sessionSeq += 1;
    const activeSeq = this.sessionSeq;

    this.isManualStop = false;
    this.isMicMuted = false;
    this.committedTranscript = '';
    this.sessionFinalTranscript = '';
    this.interimTranscript = '';
    this.hasSpokenInTurn = false;
    this.speechDetectedAt = 0;
    this.lastSpeechFrameAt = 0;
    this.consecutiveSpeechFrames = 0;
    this.consecutiveFastDrops = 0;
    this.sessionStartedAt = Date.now();

    // Stop any previous TTS playback BEFORE unlocking audio so silent-unlock isn't aborted by stop()
    ttsEngine.stop();
    ttsEngine.unlockAudio();
    this.abortActiveResponse();
    this.stopBargeInMonitor();
    this.releaseMicCaptureOnly();

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.events.onError('Internet rabta munqata hai (Offline Mode). Barah-e-karam internet connect karein.');
      this.setState('ERROR');
      return false;
    }

    // Native Android APK runtime permission & AudioFocus + speaker routing guard
    const nativePerm = await ensureNativeMicPermission();
    if (!nativePerm.granted) {
      this.events.onError(nativePerm.deniedMessage || 'Microphone permission allow nahi hai.');
      this.setState('ERROR');
      return false;
    }
    if (activeSeq !== this.sessionSeq) return false;

    const audioStatus = await prepareNativeVoiceAudio();
    this.events.onAudioRouteChange?.(audioStatus);
    if (activeSeq !== this.sessionSeq) return false;

    const streamReady = await this.initAudioStream();
    if (!streamReady || activeSeq !== this.sessionSeq) {
      return false;
    }

    // Try Engine 0: Real-Time Duplex Live Streaming when preferred
    const transportPref = this.config.liveTransportMode || 'duplex-auto';
    if (transportPref === 'duplex-auto' && this.liveConnectAttempts < 3) {
      const duplexOk = await this.startDuplexLiveSession(activeSeq);
      if (duplexOk) {
        return true;
      }
      this.liveConnectAttempts += 1;
      if (activeSeq !== this.sessionSeq || this.isManualStop) return false;
    }

    this.setActiveTransport('hd-turn');

    // Try Engine 1 (SpeechRecognition) if supported and selected, otherwise use Engine 2 (MediaRecorder)
    if (!this.speechRecognitionUnsupported && this.captureEngine === 'speech-recognition') {
      const srStarted = this.startNativeSpeechRecognition(activeSeq);
      if (srStarted) {
        return true;
      }
    }

    // Engine 2 Fallback: Direct Audio Capture (works on iOS Safari, Firefox, WebViews, iframes)
    const recStarted = this.startMediaRecorderCapture(activeSeq);
    if (recStarted) {
      return true;
    }

    this.releaseMicCaptureOnly();
    this.events.onError('Aap ke browser par live audio recording support nahi ho saki. Text Chat use karein.');
    this.setState('ERROR');
    return false;
  }

  public stopListeningSession() {
    this.sessionSeq += 1;
    this.isManualStop = true;
    this.hasSpokenInTurn = false;
    this.committedTranscript = '';
    this.sessionFinalTranscript = '';
    this.interimTranscript = '';
    this.liveConnectAttempts = 0;

    this.abortActiveResponse();
    this.stopBargeInMonitor();
    this.releaseMicCaptureOnly();
    this.emitToolActivity(null);
    ttsEngine.stop();
    void releaseNativeVoiceAudio();
    this.setState('IDLE');
  }

  public destroy() {
    this.stopListeningSession();
    if (this.audioContext && this.audioContext.state !== 'closed') {
      try {
        this.audioContext.close();
      } catch (_) {}
      this.audioContext = null;
    }
  }
}
