import { UserLanguage, TTSEngineMode, TTSState } from '../types';
import { normalizeFemaleVoiceName } from './femalePersona';
import { pcm16Base64ToFloat32 } from './audioUtils';
import {
  computePhoneticProsody,
  detectSpeechScript,
  getVoicesReady,
  preparePhoneticSpeechText,
  selectOptimalBrowserVoice,
  splitIntoSpeechChunks,
} from './urduPhonetics';

export interface TTSOptions {
  messageId?: string;
  voice?: string;
  language?: UserLanguage;
  rate?: number;
  pitch?: number;
  volume?: number;
  engineMode?: TTSEngineMode;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (err: any) => void;
}

/**
 * Strips markdown, emojis, asterisks, URLs, code blocks and JSON
 * to ensure clean, articulate, human-like speech synthesis without reciting syntax tokens.
 */
export function cleanTextForTTS(rawText: string): string {
  if (!rawText) return '';
  return rawText
    // Remove code blocks
    .replace(/```[\s\S]*?```/g, ' ')
    // Remove inline code
    .replace(/`([^`]+)`/g, '$1')
    // Remove markdown links [title](url) -> title
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    // Remove bare URLs
    .replace(/https?:\/\/\S+/gi, '')
    // Remove Markdown headers (# Header)
    .replace(/^#+\s+/gm, '')
    // Remove markdown symbols #, *, _, ~, >, |, [, ]
    .replace(/[#*_~`>[\]()|\\]/g, ' ')
    // Replace bullet points or dashes with clean sentence pauses
    .replace(/^\s*[-•*]\s+/gm, '. ')
    // Remove common emojis & pictographs
    .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '')
    // Normalize spaces and multiple punctuation
    .replace(/\s+/g, ' ')
    .replace(/\.{2,}/g, '.')
    .trim();
}

/**
 * Text-to-Speech Engine that converts assistant text responses into natural-sounding speech
 * and plays it back directly through the user's device speakers.
 * 
 * Supports:
 * 1. AI Natural Speech via Gemini 3.8 Flash Lite TTS (gemini-3.8-flash-lite-tts)
 * 2. Instant Browser Web Speech API fallback
 * 3. Real-time audio waveform / amplitude visualization
 * 4. Playback controls (play, pause, resume, stop)
 * 5. Audio caching for zero-latency repeated phrases
 */
class TTSEngine {
  private audioElement: HTMLAudioElement | null = null;
  private audioContext: AudioContext | null = null;
  private analyserNode: AnalyserNode | null = null;
  private audioSourceNode: MediaElementAudioSourceNode | null = null;
  private masterInputNode: AudioNode | null = null;
  private masterGainNode: GainNode | null = null;
  private compressorNode: DynamicsCompressorNode | null = null;
  private analyserFailed = false;
  private ttsFreqBuffer: Uint8Array | null = null;
  private ttsTimeBuffer: Uint8Array | null = null;
  private liveAudioLevel = 0;
  private browserSpeechPulse = 0;
  private browserHasBoundaryEvents = false;
  private animFrameId: number | null = null;

  // Gapless Live PCM Stream Scheduler (Duplex Live Mode)
  private liveStreamActive = false;
  private liveNextStartTime = 0;
  private liveScheduledSources = new Set<AudioBufferSourceNode>();
  private liveTurnComplete = false;
  private liveChunkCount = 0;
  private liveStreamDrainCallbacks = new Set<() => void>();

  private state: TTSState = {
    isSpeaking: false,
    isPaused: false,
    activeText: undefined,
    activeMessageId: undefined,
    engineMode: 'idle',
    voice: 'Sulafat',
    audioLevel: 0,
    playbackProgress: 0,
    playbackDurationMs: 0,
  };

  private listeners = new Set<(state: TTSState) => void>();
  private audioCache = new Map<string, string>(); // cacheKey -> Object URL
  private pendingSyntheses = new Map<string, Promise<string>>();
  private maxCacheSize = 40;

  // Settings
  private enginePreference: TTSEngineMode = 'auto';
  private voiceName: string = 'Sulafat';
  private speechRate: number = 0.94;
  private voicePitch: number = 1.02;
  private volume: number = 1.0;
  private isMutedFlag: boolean = false;

  // Browser speech synthesis fallback tracker
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private keepAliveTimer: any = null;
  private chunkWatchdogTimer: any = null;
  private browserPlaybackToken: number = 0;
  private audioUnlocked = false;

  constructor() {
    this.loadStoredSettings();
    if (typeof window !== 'undefined') {
      this.initAudioElement();
    }
  }

  private activePlaybackAbort: (() => void) | null = null;

  /**
   * Unlocks HTMLAudioElement & AudioContext inside a direct user click/tap gesture
   * so asynchronous AI TTS playback is allowed on Android Chrome and iOS Safari.
   */
  public unlockAudio(): void {
    if (typeof window === 'undefined') return;
    try {
      this.initAudioElement();

      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        if (!this.audioContext || this.audioContext.state === 'closed') {
          this.audioContext = new AudioCtx();
        }
        if (this.audioContext.state === 'suspended') {
          this.audioContext.resume().catch(() => {});
        }
      }

      if (this.audioElement && !this.audioUnlocked && !this.state.isSpeaking) {
        // Minimal valid silent WAV (44 bytes)
        const silentWav =
          'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
        const prevVol = this.audioElement.volume;
        this.audioElement.volume = 0;
        this.audioElement.src = silentWav;
        const p = this.audioElement.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            try {
              if (!this.state.isSpeaking && this.audioElement?.src?.startsWith('data:audio/wav;base64,UklGRig')) {
                this.audioElement.pause();
                this.audioElement.currentTime = 0;
              }
              if (this.audioElement) {
                this.audioElement.volume = this.isMutedFlag ? 0 : (prevVol || this.volume);
              }
              this.audioUnlocked = true;
            } catch (_) {}
          }).catch(() => {
            if (this.audioElement) {
              this.audioElement.volume = this.isMutedFlag ? 0 : (prevVol || this.volume);
            }
          });
        }
      }

      if ('speechSynthesis' in window) {
        try {
          window.speechSynthesis.getVoices();
        } catch (_) {}
      }
    } catch (_) {}
  }

  private loadStoredSettings() {
    if (typeof window === 'undefined') return;
    try {
      const storedEngine = localStorage.getItem('urfi_tts_engine_mode') as TTSEngineMode;
      if (storedEngine === 'auto' || storedEngine === 'gemini' || storedEngine === 'browser') {
        this.enginePreference = storedEngine;
      }
      const storedVoice = localStorage.getItem('urfi_selected_voice');
      if (storedVoice) {
        this.voiceName = normalizeFemaleVoiceName(storedVoice);
      }
      const storedRate = localStorage.getItem('urfi_speech_rate');
      if (storedRate) {
        const parsed = parseFloat(storedRate);
        if (!isNaN(parsed) && parsed >= 0.6 && parsed <= 1.6) {
          this.speechRate = parsed;
        }
      }
      const storedPitch = localStorage.getItem('urfi_voice_pitch');
      if (storedPitch) {
        const parsed = parseFloat(storedPitch);
        if (!isNaN(parsed) && parsed >= 0.5 && parsed <= 1.5) {
          this.voicePitch = parsed;
        }
      }
    } catch (e) {
      console.warn('Could not load TTS preferences', e);
    }
  }

  private initAudioElement() {
    if (typeof window === 'undefined') return;
    if (!this.audioElement) {
      this.audioElement = new Audio();
      this.audioElement.preload = 'auto';
      (this.audioElement as any).playsInline = true;
      
      this.audioElement.onplay = () => {
        if (this.audioElement && this.audioElement.src && !this.audioElement.src.startsWith('data:audio/wav;base64,UklGRig')) {
          this.updateState({ isSpeaking: true, isPaused: false });
          this.startAudioAnalysis();
        }
      };

      this.audioElement.onpause = () => {
        if (
          this.audioElement &&
          this.audioElement.src &&
          !this.audioElement.src.startsWith('data:audio/wav;base64,UklGRig') &&
          this.audioElement.currentTime < this.audioElement.duration &&
          !this.audioElement.ended
        ) {
          this.updateState({ isPaused: true, isSpeaking: false });
        }
        this.stopAudioAnalysis();
      };

      this.audioElement.onended = () => {
        if (this.audioElement && this.audioElement.src?.startsWith('data:audio/wav;base64,UklGRig')) {
          return;
        }
        this.updateState({
          isSpeaking: false,
          isPaused: false,
          activeText: undefined,
          activeMessageId: undefined,
          engineMode: 'idle',
          audioLevel: 0,
          playbackProgress: 0,
          playbackDurationMs: 0,
        });
        this.stopAudioAnalysis();
      };

      this.audioElement.onerror = (e) => {
        if (this.audioElement && this.audioElement.src?.startsWith('data:audio/wav;base64,UklGRig')) {
          return;
        }
        console.warn('TTS Audio element error:', e);
        this.updateState({
          isSpeaking: false,
          isPaused: false,
          engineMode: 'idle',
          audioLevel: 0,
        });
        this.stopAudioAnalysis();
      };
    }
  }

  /**
   * Builds (once) the studio speech mastering bus:
   * Input -> HighPass (85Hz) -> Presence EQ (+2.4dB @ 2.8kHz) -> Compressor -> MasterGain -> Analyser -> Speakers
   */
  private async ensureMasteringGraph(): Promise<AudioContext | null> {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.audioContext || this.audioContext.state === 'closed') {
      this.audioContext = new AudioCtx();
      this.audioSourceNode = null;
      this.masterInputNode = null;
      this.masterGainNode = null;
      this.compressorNode = null;
      this.analyserNode = null;
    }

    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume().catch(() => {});
    }
    if (this.audioContext.state !== 'running') {
      return this.audioContext;
    }

    if (!this.masterInputNode) {
      const ctx = this.audioContext;
      const highPass = ctx.createBiquadFilter();
      highPass.type = 'highpass';
      highPass.frequency.value = 80;
      highPass.Q.value = 0.707;

      // Subtle low-mid warmth for a soft, mature, natural female voice body
      const warmth = ctx.createBiquadFilter();
      warmth.type = 'peaking';
      warmth.frequency.value = 240;
      warmth.Q.value = 0.8;
      warmth.gain.value = 1.4;

      // Gentle clarity boost without harsh or metallic brightness
      const presence = ctx.createBiquadFilter();
      presence.type = 'peaking';
      presence.frequency.value = 2600;
      presence.Q.value = 0.9;
      presence.gain.value = 1.0;

      // High-shelf de-harsh filter to remove metallic/sibilant edge
      const deHarsh = ctx.createBiquadFilter();
      deHarsh.type = 'highshelf';
      deHarsh.frequency.value = 6800;
      deHarsh.gain.value = -1.8;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -19;
      comp.knee.value = 16;
      comp.ratio.value = 2.6;
      comp.attack.value = 0.008;
      comp.release.value = 0.18;

      const gain = ctx.createGain();
      gain.gain.value = this.isMutedFlag ? 0 : this.volume;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.62;

      highPass.connect(warmth);
      warmth.connect(presence);
      presence.connect(deHarsh);
      deHarsh.connect(comp);
      comp.connect(gain);
      gain.connect(analyser);
      analyser.connect(ctx.destination);

      this.masterInputNode = highPass;
      this.compressorNode = comp;
      this.masterGainNode = gain;
      this.analyserNode = analyser;
      this.ttsFreqBuffer = new Uint8Array(analyser.frequencyBinCount);
      this.ttsTimeBuffer = new Uint8Array(analyser.frequencyBinCount);
    }

    return this.audioContext;
  }

  private async ensurePlaybackAnalyser(): Promise<void> {
    if (typeof window === 'undefined' || !this.audioElement || this.analyserFailed) {
      return;
    }
    try {
      const ctx = await this.ensureMasteringGraph();
      if (!ctx || ctx.state !== 'running' || !this.masterInputNode) {
        return;
      }
      if (this.audioSourceNode) {
        return;
      }
      const source = ctx.createMediaElementSource(this.audioElement);
      source.connect(this.masterInputNode);
      this.audioSourceNode = source;
    } catch (err) {
      this.analyserFailed = true;
      console.warn('Could not attach Web Audio Mastering Bus to TTS audioElement:', err);
    }
  }


  private updateState(partial: Partial<TTSState>) {
    this.state = { ...this.state, ...partial };
    this.listeners.forEach(fn => {
      try {
        fn(this.state);
      } catch (err) {
        console.warn('TTS listener error', err);
      }
    });
  }

  public getState(): TTSState {
    return { ...this.state };
  }

  public subscribe(listener: (state: TTSState) => void): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public setEngineMode(mode: TTSEngineMode) {
    this.enginePreference = mode;
    try {
      localStorage.setItem('urfi_tts_engine_mode', mode);
    } catch (_) {}
  }

  public getEngineMode(): TTSEngineMode {
    return this.enginePreference;
  }

  public setVoice(voice: string) {
    const safeVoice = normalizeFemaleVoiceName(voice);
    this.voiceName = safeVoice;
    this.state.voice = safeVoice;
    try {
      localStorage.setItem('urfi_selected_voice', safeVoice);
    } catch (_) {}
    this.updateState({ voice: safeVoice });
  }

  public getVoice(): string {
    return this.voiceName;
  }

  public setSpeechRate(rate: number) {
    this.speechRate = Math.max(0.6, Math.min(1.6, rate));
    if (this.audioElement) {
      this.audioElement.playbackRate = this.speechRate;
    }
    try {
      localStorage.setItem('urfi_speech_rate', String(this.speechRate));
    } catch (_) {}
  }

  public getSpeechRate(): number {
    return this.speechRate;
  }

  public setVoicePitch(pitch: number) {
    this.voicePitch = Math.max(0.5, Math.min(1.5, pitch));
    try {
      localStorage.setItem('urfi_voice_pitch', String(this.voicePitch));
    } catch (_) {}
  }

  public getVoicePitch(): number {
    return this.voicePitch;
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.audioElement && !this.isMutedFlag) {
      this.audioElement.volume = this.volume;
    }
    if (this.masterGainNode && this.audioContext && !this.isMutedFlag) {
      try {
        this.masterGainNode.gain.setTargetAtTime(this.volume, this.audioContext.currentTime, 0.015);
      } catch (_) {}
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public setMuted(muted: boolean) {
    this.isMutedFlag = muted;
    if (this.audioElement) {
      this.audioElement.volume = muted ? 0 : this.volume;
    }
    if (this.masterGainNode && this.audioContext) {
      try {
        this.masterGainNode.gain.setTargetAtTime(
          muted ? 0 : this.volume,
          this.audioContext.currentTime,
          0.012
        );
      } catch (_) {}
    }
    if (muted && typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.speaking) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
  }

  public isMuted(): boolean {
    return this.isMutedFlag;
  }

  /**
   * Primary method to speak text through the device speakers.
   */
  public async speak(text: string, options: TTSOptions = {}): Promise<void> {
    if (typeof window === 'undefined') return;

    // Stop any active playback first to avoid overlapping voices
    this.stop();

    const clean = cleanTextForTTS(text);
    if (!clean) {
      if (options.onEnd) options.onEnd();
      return;
    }

    const effectiveVoice = normalizeFemaleVoiceName(options.voice || this.voiceName || 'Sulafat');
    const effectiveRate = options.rate ?? this.speechRate ?? 0.94;
    const effectivePitch = options.pitch ?? this.voicePitch ?? 1.02;
    const effectiveMode = options.engineMode || this.enginePreference || 'auto';
    const messageId = options.messageId;

    this.updateState({
      isSpeaking: true,
      isPaused: false,
      activeText: clean,
      activeMessageId: messageId,
      voice: effectiveVoice,
      playbackProgress: 0,
      playbackDurationMs: 0,
    });

    if (options.onStart) options.onStart();

    // Check audio cache
    const cacheKey = `${effectiveVoice}_${options.language || 'roman-ur'}_${clean}`;
    const cachedUrl = this.audioCache.get(cacheKey);
    if (cachedUrl && effectiveMode !== 'browser') {
      try {
        this.updateState({ engineMode: 'gemini' });
        await this.playAudioUrl(cachedUrl, effectiveRate, () => {
          this.updateState({
            isSpeaking: false,
            activeText: undefined,
            activeMessageId: undefined,
            engineMode: 'idle',
            audioLevel: 0,
            playbackProgress: 0,
            playbackDurationMs: 0,
          });
          if (options.onEnd) options.onEnd();
        });
        return;
      } catch (e) {
        console.warn('Cached audio playback failed, re-synthesizing...', e);
      }
    }

    // AI Natural Voice Synthesis (Gemini TTS) when online; fast-fallback to Browser SpeechSynthesis if offline
    const isBrowserOnline = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
    if ((effectiveMode === 'gemini' || effectiveMode === 'auto') && isBrowserOnline) {
      try {
        const timeoutMs = effectiveMode === 'auto' ? 6500 : 10000;
        const audioUrl = await this.getOrSynthesizeGemini(
          clean,
          effectiveVoice,
          options.language,
          timeoutMs
        );
        if (audioUrl) {
          this.updateState({ engineMode: 'gemini' });
          await this.playAudioUrl(audioUrl, effectiveRate, () => {
            this.updateState({
              isSpeaking: false,
              activeText: undefined,
              activeMessageId: undefined,
              engineMode: 'idle',
              audioLevel: 0,
            });
            if (options.onEnd) options.onEnd();
          });
          return;
        }
      } catch (err: any) {
        console.warn('Gemini Natural TTS synthesis unavailable, falling back to Browser SpeechSynthesis:', err);
        if (effectiveMode === 'gemini') {
          // User strictly requested Gemini mode
          this.updateState({ isSpeaking: false, engineMode: 'idle', audioLevel: 0 });
          if (options.onError) options.onError(err);
          return;
        }
      }
    }

    // Fallback: Browser Web Speech API SpeechSynthesis
    this.updateState({ engineMode: 'browser' });
    this.speakViaBrowser(clean, {
      ...options,
      voice: effectiveVoice,
      rate: effectiveRate,
      pitch: effectivePitch,
      onEnd: () => {
        this.updateState({
          isSpeaking: false,
          activeText: undefined,
          activeMessageId: undefined,
          engineMode: 'idle',
          audioLevel: 0,
        });
        if (options.onEnd) options.onEnd();
      },
      onError: (err) => {
        this.updateState({
          isSpeaking: false,
          engineMode: 'idle',
          audioLevel: 0,
        });
        if (options.onError) options.onError(err);
      }
    });
  }

  /**
   * Prefetches Gemini TTS audio into memory cache ahead of playback so sequential sentences start instantly.
   */
  public async prefetch(
    text: string,
    options: Pick<TTSOptions, 'voice' | 'language'> = {}
  ): Promise<void> {
    if (typeof window === 'undefined') return;
    if (this.enginePreference === 'browser') return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    const clean = cleanTextForTTS(text);
    if (!clean) return;

    const effectiveVoice = normalizeFemaleVoiceName(options.voice || this.voiceName || 'Sulafat');
    try {
      await this.getOrSynthesizeGemini(clean, effectiveVoice, options.language, 4800);
    } catch {
      // Ignore prefetch errors; speak() handles fallback cleanly
    }
  }

  private getOrSynthesizeGemini(
    cleanText: string,
    voiceName: string,
    language?: UserLanguage,
    timeoutMs = 4800
  ): Promise<string> {
    const cacheKey = `${voiceName}_${language || 'roman-ur'}_${cleanText}`;
    const cached = this.audioCache.get(cacheKey);
    if (cached) {
      return Promise.resolve(cached);
    }

    const existingPromise = this.pendingSyntheses.get(cacheKey);
    if (existingPromise) {
      return existingPromise;
    }

    const synthPromise = this.synthesizeWithGemini(cleanText, voiceName, language, timeoutMs)
      .then((audioUrl) => {
        if (this.audioCache.size >= this.maxCacheSize) {
          const firstKey = this.audioCache.keys().next().value;
          if (firstKey) {
            const oldUrl = this.audioCache.get(firstKey);
            if (oldUrl) URL.revokeObjectURL(oldUrl);
            this.audioCache.delete(firstKey);
          }
        }
        this.audioCache.set(cacheKey, audioUrl);
        return audioUrl;
      })
      .finally(() => {
        this.pendingSyntheses.delete(cacheKey);
      });

    this.pendingSyntheses.set(cacheKey, synthPromise);
    return synthPromise;
  }

  /**
   * Synthesizes audio using Gemini 3.8 Flash Lite TTS via the server-side /api/tts endpoint.
   */
  private async synthesizeWithGemini(
    text: string,
    voiceName: string,
    language?: UserLanguage,
    timeoutMs = 4800
  ): Promise<string> {
    const isUrduScript = /[\u0600-\u06FF]/.test(text);
    const preparedText = isUrduScript
      ? text
      : text.replace(/\bURFI\b/g, 'Urfi');

    const stylePrompt = isUrduScript || language === 'ur'
      ? 'A genuine, natural, soft, sweet Pakistani female voice with a warm, gentle, confident tone and authentic Pakistani Urdu pronunciation. Calm, unhurried conversational pace with natural pauses and breathing rhythm. Smooth, mature womanly timbre—never harsh, metallic, distorted, robotic, or childish. Strictly female voice.'
      : 'A genuine, natural, soft, sweet Pakistani female voice speaking fluent Roman Urdu and natural Pakistani English with a pleasant conversational Pakistani Urdu accent. Accurate Urdu pronunciation, calm unhurried pace, natural pauses and breathing rhythm. Warm, gentle, confident, mature womanly tone—never harsh, metallic, distorted, robotic, or childish. Strictly female voice.';

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller
      ? setTimeout(() => {
          try {
            controller.abort();
          } catch (_) {}
        }, timeoutMs)
      : null;

    let response: Response;
    try {
      response = await fetch('/api/tts?format=binary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller?.signal,
        body: JSON.stringify({
          text: preparedText.slice(0, 1200),
          voice: voiceName,
          style: stylePrompt,
          language: language || 'roman-ur',
          binary: true,
        }),
      });
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }

    if (!response.ok) {
      let errMsg = `TTS server request failed (${response.status})`;
      try {
        const errData = await response.json();
        if (errData?.error) errMsg = errData.error;
      } catch (_) {}
      throw new Error(errMsg);
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('application/json')) {
      const audioBlob = await response.blob();
      if (!audioBlob || audioBlob.size === 0) {
        throw new Error('Gemini TTS returned empty audio');
      }
      return URL.createObjectURL(audioBlob);
    }

    const data = await response.json();
    if (!data.audioBase64) {
      throw new Error('Gemini TTS returned no audio data');
    }

    return this.base64ToBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');
  }

  private base64ToBlobUrl(base64: string, mimeType: string): string {
    const byteCharacters = atob(base64);
    const pcmBytes = new Uint8Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      pcmBytes[i] = byteCharacters.charCodeAt(i);
    }

    const lowerMime = (mimeType || '').toLowerCase();
    const isRawPcm = lowerMime.includes('l16') || lowerMime.includes('pcm');
    if (isRawPcm) {
      const rateMatch = lowerMime.match(/rate=(\d+)/i);
      const sampleRate = rateMatch ? Math.max(8000, Math.min(96000, parseInt(rateMatch[1], 10))) : 24000;
      const wavBuffer = new ArrayBuffer(44 + pcmBytes.length);
      const view = new DataView(wavBuffer);
      const writeAscii = (offset: number, str: string) => {
        for (let j = 0; j < str.length; j++) view.setUint8(offset + j, str.charCodeAt(j));
      };
      writeAscii(0, 'RIFF');
      view.setUint32(4, 36 + pcmBytes.length, true);
      writeAscii(8, 'WAVE');
      writeAscii(12, 'fmt ');
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true);
      view.setUint16(22, 1, true);
      view.setUint32(24, sampleRate, true);
      view.setUint32(28, sampleRate * 2, true);
      view.setUint16(32, 2, true);
      view.setUint16(34, 16, true);
      writeAscii(36, 'data');
      view.setUint32(40, pcmBytes.length, true);
      new Uint8Array(wavBuffer, 44).set(pcmBytes);
      const blob = new Blob([wavBuffer], { type: 'audio/wav' });
      return URL.createObjectURL(blob);
    }

    const blob = new Blob([pcmBytes], { type: mimeType || 'audio/wav' });
    return URL.createObjectURL(blob);
  }

  /**
   * Plays back an audio URL through the HTML5 Audio element into device speakers.
   */
  private async playAudioUrl(url: string, rate: number, onEnded?: () => void): Promise<void> {
    this.initAudioElement();
    if (!this.audioElement) {
      throw new Error('Audio element not initialized');
    }

    if (this.activePlaybackAbort) {
      this.activePlaybackAbort();
      this.activePlaybackAbort = null;
    }

    await this.ensurePlaybackAnalyser();
    if (this.audioContext && this.audioContext.state === 'suspended') {
      await this.audioContext.resume().catch(() => {});
    }

    return new Promise((resolve, reject) => {
      const el = this.audioElement;
      if (!el) {
        reject(new Error('Audio element not initialized'));
        return;
      }

      let settled = false;
      el.src = url;
      el.playbackRate = rate;
      el.volume = this.isMutedFlag ? 0 : this.volume;

      const cleanup = () => {
        el.removeEventListener('ended', handleEnded);
        el.removeEventListener('error', handleError);
        if (this.activePlaybackAbort === abortPlayback) {
          this.activePlaybackAbort = null;
        }
      };

      const handleEnded = () => {
        if (settled) return;
        settled = true;
        cleanup();
        if (onEnded) onEnded();
        resolve();
      };

      const handleError = (e: any) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(e);
      };

      const abortPlayback = () => {
        if (settled) return;
        settled = true;
        cleanup();
        try {
          el.pause();
          el.currentTime = 0;
        } catch (_) {}
        resolve();
      };

      this.activePlaybackAbort = abortPlayback;
      el.addEventListener('ended', handleEnded);
      el.addEventListener('error', handleError);

      el.play().catch((err) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(err);
      });
    });
  }

  /**
   * Speaks via browser SpeechSynthesis as primary fallback optimized for Urdu & Roman Urdu phonetics.
   */
  private speakViaBrowser(text: string, options: TTSOptions) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      if (options.onEnd) options.onEnd();
      return;
    }

    this.browserPlaybackToken += 1;
    const activeToken = this.browserPlaybackToken;

    try {
      window.speechSynthesis.cancel();
    } catch (_) {}

    const script = detectSpeechScript(text, options.language || 'roman-ur');
    const prosody = computePhoneticProsody(
      script,
      options.rate || this.speechRate,
      options.pitch || this.voicePitch
    );

    const startChunkedSpeech = async () => {
      const voices = await getVoicesReady(220);
      if (activeToken !== this.browserPlaybackToken) return;

      const chosenVoice = selectOptimalBrowserVoice(voices, script, options.voice);
      const { spokenText, utteranceLang } = preparePhoneticSpeechText(
        text,
        script,
        chosenVoice?.lang
      );

      const chunks = splitIntoSpeechChunks(spokenText, 175);
      if (chunks.length === 0) {
        if (options.onEnd) options.onEnd();
        return;
      }

      let chunkIndex = 0;
      const speakNextChunk = () => {
        this.stopChunkWatchdog();
        if (activeToken !== this.browserPlaybackToken) return;
        if (chunkIndex >= chunks.length) {
          this.stopKeepAlive();
          this.stopAudioAnalysis();
          this.currentUtterance = null;
          if (options.onEnd) options.onEnd();
          return;
        }

        const chunkText = chunks[chunkIndex];
        const utterance = new SpeechSynthesisUtterance(chunkText);
        this.currentUtterance = utterance;
        utterance.rate = prosody.rate;
        utterance.pitch = prosody.pitch;
        utterance.volume = this.isMutedFlag ? 0 : this.volume;
        utterance.lang = utteranceLang;
        if (chosenVoice) {
          utterance.voice = chosenVoice;
        }

        const armWatchdog = () => {
          this.stopChunkWatchdog();
          // Failsafe for Android Chrome when speechSynthesis.onend silently drops
          const estMs = Math.max(5500, Math.min(28000, chunkText.length * 110));
          this.chunkWatchdogTimer = setTimeout(() => {
            if (activeToken !== this.browserPlaybackToken) return;
            console.warn('SpeechSynthesis chunk watchdog triggered, advancing cleanly.');
            chunkIndex += 1;
            speakNextChunk();
          }, estMs);
        };

        utterance.onstart = () => {
          if (activeToken !== this.browserPlaybackToken) return;
          this.browserSpeechPulse = 0.65;
          if (chunkIndex === 0) {
            this.browserHasBoundaryEvents = false;
            this.startKeepAlive();
            this.startAudioAnalysis();
          }
          this.updateState({
            isSpeaking: true,
            isPaused: false,
            playbackProgress: Math.min(1, chunkIndex / Math.max(1, chunks.length)),
          });
          armWatchdog();
        };

        utterance.onboundary = (ev: SpeechSynthesisEvent) => {
          if (activeToken !== this.browserPlaybackToken) return;
          this.browserHasBoundaryEvents = true;
          this.browserSpeechPulse = 0.85;
          const len = Math.max(1, chunkText.length);
          const chunkFraction = Math.min(1, Math.max(0, (ev.charIndex || 0) / len));
          const overall = Math.min(1, (chunkIndex + chunkFraction) / Math.max(1, chunks.length));
          this.updateState({ playbackProgress: overall });
        };

        utterance.onend = () => {
          this.stopChunkWatchdog();
          if (activeToken !== this.browserPlaybackToken) return;
          chunkIndex += 1;
          this.updateState({
            playbackProgress: Math.min(1, chunkIndex / Math.max(1, chunks.length)),
          });
          if (chunkIndex < chunks.length) {
            setTimeout(() => {
              if (activeToken === this.browserPlaybackToken) {
                speakNextChunk();
              }
            }, 120);
          } else {
            speakNextChunk();
          }
        };

        utterance.onerror = (e) => {
          this.stopChunkWatchdog();
          if (activeToken !== this.browserPlaybackToken) return;
          this.stopKeepAlive();
          this.stopAudioAnalysis();
          this.currentUtterance = null;
          if (options.onError) options.onError(e);
          else if (options.onEnd) options.onEnd();
        };

        try {
          armWatchdog();
          window.speechSynthesis.speak(utterance);
        } catch (e) {
          this.stopChunkWatchdog();
          console.warn('window.speechSynthesis.speak failed', e);
          this.stopKeepAlive();
          this.stopAudioAnalysis();
          this.currentUtterance = null;
          if (options.onError) options.onError(e);
          else if (options.onEnd) options.onEnd();
        }
      };

      speakNextChunk();
    };

    void startChunkedSpeech();
  }

  private stopChunkWatchdog() {
    if (this.chunkWatchdogTimer) {
      clearTimeout(this.chunkWatchdogTimer);
      this.chunkWatchdogTimer = null;
    }
  }

  private startKeepAlive() {
    this.stopKeepAlive();
    this.keepAliveTimer = setInterval(() => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.speaking) {
        window.speechSynthesis.pause();
        window.speechSynthesis.resume();
      } else {
        this.stopKeepAlive();
      }
    }, 8000);
  }

  private stopKeepAlive() {
    if (this.keepAliveTimer) {
      clearInterval(this.keepAliveTimer);
      this.keepAliveTimer = null;
    }
  }

  private startAudioAnalysis() {
    this.stopAudioAnalysis();
    let lastStateEmit = 0;

    const loop = () => {
      if (!this.state.isSpeaking || this.state.isPaused) {
        this.liveAudioLevel = 0;
        this.browserSpeechPulse = 0;
        this.updateState({ audioLevel: 0 });
        return;
      }

      let level = 0;
      if (
        this.state.engineMode === 'gemini' &&
        this.analyserNode &&
        this.ttsTimeBuffer &&
        !this.analyserFailed
      ) {
        this.analyserNode.getByteTimeDomainData(this.ttsTimeBuffer);
        let sum = 0;
        for (let i = 0; i < this.ttsTimeBuffer.length; i++) {
          const sample = (this.ttsTimeBuffer[i] - 128) / 128;
          sum += sample * sample;
        }
        const rms = Math.sqrt(sum / this.ttsTimeBuffer.length);
        const instant = Math.min(1, rms * 4.2);
        this.liveAudioLevel = this.liveAudioLevel * 0.45 + instant * 0.55;
        level = this.liveAudioLevel;
      } else if (this.state.engineMode === 'browser') {
        // Real SpeechSynthesis word-boundary tracking + gentle speech presence floor
        this.browserSpeechPulse *= 0.9;
        const floor = this.browserHasBoundaryEvents ? 0.14 : 0.34;
        const combined = Math.min(0.95, Math.max(floor, this.browserSpeechPulse));
        this.liveAudioLevel = this.liveAudioLevel * 0.5 + combined * 0.5;
        level = this.liveAudioLevel;
      } else {
        this.liveAudioLevel = 0;
        level = 0;
      }

      let progress = this.state.playbackProgress ?? 0;
      let durationMs = this.state.playbackDurationMs ?? 0;
      if (
        this.state.engineMode === 'gemini' &&
        this.audioElement &&
        Number.isFinite(this.audioElement.duration) &&
        this.audioElement.duration > 0
      ) {
        durationMs = Math.round(this.audioElement.duration * 1000);
        progress = Math.min(1, Math.max(0, this.audioElement.currentTime / this.audioElement.duration));
      }

      const now = performance.now();
      if (now - lastStateEmit >= 48) {
        lastStateEmit = now;
        this.updateState({ audioLevel: level, playbackProgress: progress, playbackDurationMs: durationMs });
      }
      this.animFrameId = requestAnimationFrame(loop);
    };

    this.animFrameId = requestAnimationFrame(loop);
  }

  private stopAudioAnalysis() {
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    this.liveAudioLevel = 0;
    this.browserSpeechPulse = 0;
    this.updateState({ audioLevel: 0 });
  }

  /**
   * Pauses active playback.
   */
  public pause(): void {
    if (this.audioElement && !this.audioElement.paused && !this.audioElement.ended) {
      this.audioElement.pause();
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.speaking) {
      window.speechSynthesis.pause();
    }
    this.updateState({ isPaused: true, isSpeaking: false });
    this.stopAudioAnalysis();
  }

  /**
   * Resumes paused playback.
   */
  public resume(): void {
    if (this.audioElement && this.audioElement.paused && !this.audioElement.ended) {
      this.audioElement.play().catch(console.warn);
      this.updateState({ isPaused: false, isSpeaking: true });
      this.startAudioAnalysis();
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      this.updateState({ isPaused: false, isSpeaking: true });
      this.startAudioAnalysis();
    }
  }

  /**
   * Begins or resets a gapless 24kHz PCM streaming turn on the shared Speech Mastering Bus.
   */
  public async beginLivePcmStream(options?: { voice?: string; activeText?: string }): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    const ctx = await this.ensureMasteringGraph();
    if (!ctx || ctx.state !== 'running' || !this.masterInputNode) {
      return false;
    }

    if (this.masterGainNode) {
      try {
        this.masterGainNode.gain.cancelScheduledValues(ctx.currentTime);
        this.masterGainNode.gain.setValueAtTime(this.isMutedFlag ? 0 : this.volume, ctx.currentTime);
      } catch (_) {}
    }

    this.liveStreamActive = true;
    this.liveTurnComplete = false;
    this.liveChunkCount = 0;
    this.liveNextStartTime = Math.max(this.liveNextStartTime, ctx.currentTime + 0.035);

    this.updateState({
      isSpeaking: true,
      isPaused: false,
      engineMode: 'gemini',
      voice: normalizeFemaleVoiceName(options?.voice || this.voiceName),
      activeText: options?.activeText ?? this.state.activeText,
      playbackProgress: 0,
    });
    this.startAudioAnalysis();
    return true;
  }

  /**
   * Schedules a base64 PCM16 audio chunk seamlessly at the exact look-ahead sample boundary.
   */
  public async enqueueLivePcmChunk(
    base64Pcm: string,
    sampleRate = 24000,
    activeText?: string
  ): Promise<void> {
    if (!base64Pcm) return;
    const ctx = await this.ensureMasteringGraph();
    if (!ctx || ctx.state !== 'running' || !this.masterInputNode) return;

    if (!this.liveStreamActive) {
      await this.beginLivePcmStream({ activeText });
    }

    const floatSamples = pcm16Base64ToFloat32(base64Pcm);
    if (floatSamples.length === 0) return;

    // Gentle 4ms micro-fade at chunk edges to eliminate zero-crossing pops
    const fadeSamples = Math.min(Math.floor(sampleRate * 0.004), Math.floor(floatSamples.length / 4));
    if (fadeSamples > 2) {
      for (let i = 0; i < fadeSamples; i++) {
        const w = i / fadeSamples;
        floatSamples[i] *= w;
        floatSamples[floatSamples.length - 1 - i] *= w;
      }
    }

    const audioBuf = ctx.createBuffer(1, floatSamples.length, sampleRate);
    audioBuf.getChannelData(0).set(floatSamples);

    const src = ctx.createBufferSource();
    src.buffer = audioBuf;
    src.playbackRate.value = Math.max(0.75, Math.min(1.4, this.speechRate || 0.94));
    src.connect(this.masterInputNode);

    const now = ctx.currentTime;
    const startAt = Math.max(now + 0.018, this.liveNextStartTime);
    const effectiveDuration = audioBuf.duration / src.playbackRate.value;
    this.liveNextStartTime = startAt + effectiveDuration;
    this.liveChunkCount += 1;

    this.liveScheduledSources.add(src);
    src.onended = () => {
      this.liveScheduledSources.delete(src);
      try {
        src.disconnect();
      } catch (_) {}
      if (this.liveTurnComplete && this.liveScheduledSources.size === 0) {
        this.finishLivePcmStream();
      }
    };

    if (activeText !== undefined) {
      this.updateState({ activeText, isSpeaking: true, engineMode: 'gemini' });
    } else if (!this.state.isSpeaking) {
      this.updateState({ isSpeaking: true, engineMode: 'gemini' });
      this.startAudioAnalysis();
    }

    src.start(startAt);
  }

  public updateLiveActiveText(text: string): void {
    if (this.liveStreamActive || this.state.isSpeaking) {
      this.updateState({ activeText: text });
    }
  }

  public markLivePcmTurnComplete(onDrained?: () => void): void {
    if (onDrained) {
      this.liveStreamDrainCallbacks.add(onDrained);
    }
    this.liveTurnComplete = true;
    if (this.liveScheduledSources.size === 0) {
      this.finishLivePcmStream();
    }
  }

  private finishLivePcmStream(): void {
    this.liveStreamActive = false;
    this.liveTurnComplete = false;
    this.liveNextStartTime = 0;
    this.liveChunkCount = 0;
    this.stopAudioAnalysis();
    this.updateState({
      isSpeaking: false,
      isPaused: false,
      engineMode: 'idle',
      audioLevel: 0,
      playbackProgress: 1,
    });
    const callbacks = Array.from(this.liveStreamDrainCallbacks);
    this.liveStreamDrainCallbacks.clear();
    callbacks.forEach((cb) => {
      try {
        cb();
      } catch (_) {}
    });
  }

  public flushLivePcmStream(): void {
    const wasActive = this.liveStreamActive || this.liveScheduledSources.size > 0;
    this.liveStreamActive = false;
    this.liveTurnComplete = false;
    this.liveNextStartTime = 0;
    this.liveChunkCount = 0;
    this.liveStreamDrainCallbacks.clear();

    if (this.masterGainNode && this.audioContext && this.audioContext.state === 'running') {
      try {
        const now = this.audioContext.currentTime;
        this.masterGainNode.gain.cancelScheduledValues(now);
        this.masterGainNode.gain.setValueAtTime(this.masterGainNode.gain.value, now);
        this.masterGainNode.gain.linearRampToValueAtTime(0, now + 0.014);
        setTimeout(() => {
          if (this.masterGainNode && this.audioContext && this.audioContext.state === 'running') {
            this.masterGainNode.gain.setValueAtTime(
              this.isMutedFlag ? 0 : this.volume,
              this.audioContext.currentTime
            );
          }
        }, 24);
      } catch (_) {}
    }

    for (const src of Array.from(this.liveScheduledSources)) {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
      } catch (_) {}
    }
    this.liveScheduledSources.clear();

    if (wasActive) {
      this.stopAudioAnalysis();
      if (this.state.isSpeaking) {
        this.updateState({
          isSpeaking: false,
          isPaused: false,
          engineMode: 'idle',
          audioLevel: 0,
        });
      }
    }
  }

  public isLiveStreamPlaying(): boolean {
    return this.liveStreamActive || this.liveScheduledSources.size > 0;
  }

  /**
   * Stops any currently active speech playback and resets state.
   */
  public stop(): void {
    this.browserPlaybackToken += 1;
    this.stopChunkWatchdog();
    this.stopKeepAlive();
    this.stopAudioAnalysis();
    this.flushLivePcmStream();

    if (this.activePlaybackAbort) {
      this.activePlaybackAbort();
      this.activePlaybackAbort = null;
    }

    if (this.audioElement) {
      try {
        this.audioElement.pause();
        this.audioElement.currentTime = 0;
      } catch (_) {}
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }

    this.currentUtterance = null;
    this.updateState({
      isSpeaking: false,
      isPaused: false,
      activeText: undefined,
      activeMessageId: undefined,
      engineMode: 'idle',
      audioLevel: 0,
      playbackProgress: 0,
      playbackDurationMs: 0,
    });
  }

  public isSpeaking(): boolean {
    return this.state.isSpeaking;
  }

  public isPaused(): boolean {
    return this.state.isPaused;
  }

  public getAudioLevel(): number {
    return this.state.audioLevel;
  }

  public getLiveAudioLevel(): number {
    return this.liveAudioLevel;
  }

  public getFrequencyData(target?: Uint8Array): Uint8Array | null {
    if (!this.state.isSpeaking || this.state.isPaused || !this.analyserNode || this.analyserFailed) {
      return null;
    }
    const binCount = this.analyserNode.frequencyBinCount;
    const out = target && target.length >= binCount ? target : this.ttsFreqBuffer || new Uint8Array(binCount);
    this.analyserNode.getByteFrequencyData(out);
    return out;
  }

  /**
   * Plays an interactive audition preview of a chosen voice through device speakers.
   */
  public async playAudition(voice: string, language: UserLanguage = 'roman-ur'): Promise<void> {
    const isUrdu = language === 'ur';
    const sample = isUrdu
      ? `السلام علیکم الیاس! میں عُرفی ہوں۔ آپ کی پرسنل اے آئی اسسٹنٹ۔ بتائیں، آج میں آپ کی کیا مدد کر سکتی ہوں؟`
      : `Assalamualaikum Ilyas! Main URFI hoon. Aapki personal AI assistant. Batayein, aaj main aapki kya madad kar sakti hoon?`;

    await this.speak(sample, {
      voice,
      language,
      rate: this.speechRate,
      pitch: this.voicePitch,
    });
  }
}

// Export singleton instance
export const ttsEngine = new TTSEngine();
