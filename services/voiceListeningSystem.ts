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

import { SmartVoiceState, UserLanguage, Message } from '../types';
import { ttsEngine, cleanTextForTTS } from './ttsEngine';
import { playWakeChime, matchesWakeWord, extractCommandAfterWakeWord } from './wakeWordService';
import {
  withPermanentFemalePersona,
  enforceFeminineSelfReferences,
  normalizeFemaleVoiceName,
} from './femalePersona';

export type VoiceCaptureEngine = 'speech-recognition' | 'audio-recorder';

export interface VoiceSystemConfig {
  language: UserLanguage;
  voiceName: string;
  speechRate: number;
  voicePitch: number;
  wakeWordEnabled: boolean;
  wakeWordPhrase: string;
  handsFreeContinuous: boolean;
  silenceTimeoutMs: number;
}

export interface VoiceSystemEvents {
  onStateChange: (state: SmartVoiceState) => void;
  onAudioLevel: (level: number) => void;
  onTranscript: (transcript: string, isFinal: boolean) => void;
  onAssistantResponse: (response: string) => void;
  onError: (errorMessage: string) => void;
  onWakeWord: (phrase: string) => void;
  onEngineChange?: (engine: VoiceCaptureEngine) => void;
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
  private speechRecognitionUnsupported = false;

  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private analyserNode: AnalyserNode | null = null;
  private animFrameId: number | null = null;

  // Engine 1: Web Speech API
  private recognition: any = null;
  private isRecognitionRunning = false;
  private recStartedAt = 0;
  private recHadResult = false;
  private consecutiveFastDrops = 0;
  private committedTranscript = '';
  private sessionFinalTranscript = '';
  private interimTranscript = '';

  // Engine 2: MediaRecorder Fallback
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private recorderStartedAt = 0;
  private recorderMimeType = 'audio/webm';
  private recorderFinalizing = false;

  // Turn lifecycle
  private silenceTimer: any = null;
  private sessionStartedAt = 0;
  private hasSpokenInTurn = false;
  private isManualStop = false;
  private isMicMuted = false;
  private lastAssistantResponse = '';
  private sessionSeq = 0;

  constructor(
    config: VoiceSystemConfig,
    events: VoiceSystemEvents,
    getSystemPrompt: () => string,
    getConversationHistory: () => Message[]
  ) {
    this.config = {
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
      if (this.state === 'LISTENING' && this.captureEngine === 'speech-recognition') {
        void this.startListeningSession();
      }
    }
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

  /**
   * Releases microphone tracks cleanly so Android speaker playback stays loud & crisp without echo loops.
   */
  private releaseMicCaptureOnly() {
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

  private startAudioLevelAnalysis() {
    if (this.animFrameId) cancelAnimationFrame(this.animFrameId);
    if (!this.analyserNode) return;

    const dataArray = new Uint8Array(this.analyserNode.frequencyBinCount);

    const checkLevel = () => {
      if (!this.analyserNode || this.state !== 'LISTENING' || this.isMicMuted) {
        this.events.onAudioLevel(0);
        if (this.state === 'LISTENING' && this.isMicMuted) {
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

      // VAD only drives silence timer in audio-recorder mode after brief startup settle (400ms)
      if (
        this.captureEngine === 'audio-recorder' &&
        Date.now() - this.sessionStartedAt > 400 &&
        normalizedLevel > 0.055
      ) {
        this.hasSpokenInTurn = true;
        this.resetSilenceTimer();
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
          this.resetSilenceTimer();
        }
      };

      rec.onerror = (event: any) => {
        if (activeSeq !== this.sessionSeq) return;
        const errCode = String(event?.error || '');
        console.warn('SpeechRecognition error:', errCode);

        if (errCode === 'no-speech' || errCode === 'aborted') {
          return;
        }

        if (errCode === 'not-allowed') {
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
          this.switchToAudioRecorderFallback(activeSeq);
        }
      };

      rec.onend = () => {
        this.isRecognitionRunning = false;
        if (activeSeq !== this.sessionSeq || this.isManualStop || this.state !== 'LISTENING' || this.isMicMuted) {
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
          this.switchToAudioRecorderFallback(activeSeq);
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
      rec.start();
      this.setCaptureEngineInternal('speech-recognition');
      this.setState('LISTENING');
      this.startAudioLevelAnalysis();
      return true;
    } catch (e) {
      console.warn('SpeechRecognition start failed:', e);
      return false;
    }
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
      this.startAudioLevelAnalysis();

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

  private resetSilenceTimer() {
    if (this.silenceTimer) clearTimeout(this.silenceTimer);
    if (!this.hasSpokenInTurn) return;

    const timeout = Math.max(1300, this.config.silenceTimeoutMs || 1600);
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

  public interruptAssistant() {
    ttsEngine.stop();
    this.setState('INTERRUPTED');
    setTimeout(() => {
      if (this.state === 'INTERRUPTED') {
        if (this.config.handsFreeContinuous && !this.isManualStop) {
          void this.startListeningSession();
        } else {
          this.setState('IDLE');
        }
      }
    }, 300);
  }

  /**
   * Finalizes current speech turn (works for both SpeechRecognition and MediaRecorder fallback).
   * Can be triggered automatically by silence detection or manually via UI "Send Now" button.
   */
  public async submitCurrentTurn(forceSubmit = false): Promise<void> {
    if (this.state !== 'LISTENING') return;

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
      recorder.onstop = () => {
        const type = recorder.mimeType || this.recorderMimeType || 'audio/webm';
        resolve(new Blob(chunks, { type }));
      };
      try {
        recorder.stop();
      } catch (_) {
        resolve(new Blob(chunks, { type: this.recorderMimeType || 'audio/webm' }));
      }
    });

    // Release mic right away so TTS playback uses full speaker channel
    this.releaseMicCaptureOnly();

    if (blob.size < 1200) {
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
    const baseSystemPrompt = this.getSystemPrompt();
    const audioPromptInstruction =
      `${baseSystemPrompt}\n` +
      `The user just spoke directly to you in an audio clip (likely Urdu, Roman Urdu, English, Hindi, or Sindhi).\n` +
      `IMPORTANT OUTPUT FORMAT:\n` +
      `Line 1: USER_SAID: <concise accurate transcription of what the user said in Urdu/Roman Urdu/English>\n` +
      `Line 2+: URFI_REPLY: <URFI's natural, friendly, concise feminine response in the matching language using strictly feminine grammar like 'Main karti hoon', 'Main samajh gayi'>\n` +
      `If the audio is silent or unintelligible, write USER_SAID: (inaudible) and kindly ask Ilyas to speak again clearly in Roman Urdu.`;

    const systemInstruction = withPermanentFemalePersona(audioPromptInstruction);

    const history = this.getConversationHistory().slice(-6);
    const contents: any[] = history.map((msg) => ({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.text }],
    }));

    contents.push({
      role: 'user',
      parts: [
        { inlineData: { data: base64Audio, mimeType } },
        { text: 'Listen to this spoken audio carefully and reply in the exact USER_SAID / URFI_REPLY format.' },
      ],
    });

    const res = await fetch('/api/gemini/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents,
        systemInstruction,
        voiceLatency: true,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      this.events.onError(data?.error || 'Voice response service temporarily unavailable.');
      this.setState('ERROR');
      return;
    }

    const rawText = String(data?.text || '').trim();
    let userTranscript = 'Voice message';
    let replyText = rawText;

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
      this.events.onTranscript(userTranscript, true);
    }

    replyText = enforceFeminineSelfReferences(replyText);
    this.lastAssistantResponse = replyText;
    this.events.onAssistantResponse(replyText);

    const isUrduScript = /[\u0600-\u06FF]/.test(replyText);
    const looksEnglish = !isUrduScript && !/\b(hoon|hai|hain|karti|samajh|aap|main|ji|shukriya)\b/i.test(replyText);
    await this.speakAloud(replyText, isUrduScript ? 'ur' : looksEnglish ? 'en' : 'roman-ur');
  }

  private async generateAndSpeakResponse(userQuery: string, wantsEnglish: boolean, isUrduScript: boolean) {
    try {
      const baseSystemPrompt = this.getSystemPrompt();
      const spokenVoiceInstruction = wantsEnglish
        ? ' You must respond in clear, concise, and articulate English. Keep sentences natural and easy to hear.'
        : isUrduScript
        ? " خالص اردو میں جواب دیں۔ انداز دوستانہ، باوقار اور نسوانی ہو (جیسے 'کرتی ہوں'، 'سمجھتی ہوں'، 'بتاؤں گی')۔ جملے مختصر اور بولنے کے لیے آسان ہوں۔"
        : " Hamesha saaf, asaan aur qudrati Roman Urdu mein jawab dein. Female grammar strictly use karein: 'karti hoon', 'samajhti hoon', 'bolti hoon', 'bataungi'. Jawab mukhtasar aur clear rakhein.";

      const systemInstruction = withPermanentFemalePersona(`${baseSystemPrompt}\n${spokenVoiceInstruction}`);

      const history = this.getConversationHistory().slice(-8);
      const contents: any[] = history.map((msg) => ({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.text }],
      }));

      contents.push({
        role: 'user',
        parts: [{ text: userQuery }],
      });

      const res = await fetch('/api/gemini/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents,
          systemInstruction,
          voiceLatency: true,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok && (res.status === 403 || res.status === 429 || res.status === 503)) {
        this.events.onError(data?.error || 'AI service temporarily unavailable.');
        this.setState('ERROR');
        return;
      }

      let responseText = data?.text || '';
      if (!responseText) {
        responseText = isUrduScript
          ? 'جی، میں آپ کی بات سمجھ گئی ہوں۔ فرمائیے میں آپ کی مزید کیا مدد کر سکتی ہوں؟'
          : 'Main aap ki baat samajh gayi hoon. Batayein main aap ki mazeed kya madad kar sakti hoon?';
      }

      responseText = enforceFeminineSelfReferences(responseText);
      this.lastAssistantResponse = responseText;
      this.events.onAssistantResponse(responseText);

      await this.speakAloud(responseText, wantsEnglish ? 'en' : isUrduScript ? 'ur' : 'roman-ur');
    } catch (err: any) {
      console.error('Voice response generation error:', err);
      this.events.onError(err?.message || 'AI rabte mein masla pesh aya.');
      this.setState('ERROR');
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
          }, 280);
        } else {
          this.setState('IDLE');
        }
      }
    };

    try {
      await ttsEngine.speak(clean, {
        voice: this.config.voiceName || 'Kore',
        language: lang,
        rate: this.config.speechRate || 1.0,
        pitch: this.config.voicePitch || 1.05,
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
    this.releaseMicCaptureOnly();
    this.events.onTranscript(cleanCmd, true);
    this.setState('THINKING');

    const isUrduScript = /[\u0600-\u06FF]/.test(cleanCmd);
    const wantsEnglish = /\b(speak in english|reply in english|in english please)\b/i.test(cleanCmd);

    await this.generateAndSpeakResponse(cleanCmd, wantsEnglish, isUrduScript);
  }

  /**
   * Starts Live Listen session (with automatic dual-engine fallback and mobile audio unlock)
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
    this.consecutiveFastDrops = 0;
    this.sessionStartedAt = Date.now();

    // Unlock speaker audio playback inside user gesture context
    ttsEngine.unlockAudio();
    ttsEngine.stop();
    this.releaseMicCaptureOnly();

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.events.onError('Internet rabta munqata hai (Offline Mode). Barah-e-karam internet connect karein.');
      this.setState('ERROR');
      return false;
    }

    const streamReady = await this.initAudioStream();
    if (!streamReady || activeSeq !== this.sessionSeq) {
      return false;
    }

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

    this.releaseMicCaptureOnly();
    ttsEngine.stop();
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
