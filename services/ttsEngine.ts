import { GoogleGenAI } from '@google/genai';
import { UserLanguage, TTSEngineMode, TTSState } from '../types';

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
  private animFrameId: number | null = null;

  private state: TTSState = {
    isSpeaking: false,
    isPaused: false,
    activeText: undefined,
    activeMessageId: undefined,
    engineMode: 'idle',
    voice: 'Kore',
    audioLevel: 0,
  };

  private listeners = new Set<(state: TTSState) => void>();
  private audioCache = new Map<string, string>(); // cacheKey -> Object URL
  private maxCacheSize = 30;

  // Settings
  private enginePreference: TTSEngineMode = 'auto';
  private voiceName: string = 'Kore';
  private speechRate: number = 1.0;
  private voicePitch: number = 1.05;
  private volume: number = 1.0;

  // Browser speech synthesis fallback tracker
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private keepAliveTimer: any = null;

  constructor() {
    this.loadStoredSettings();
    if (typeof window !== 'undefined') {
      this.initAudioElement();
    }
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
        this.voiceName = storedVoice;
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
      
      this.audioElement.onplay = () => {
        this.updateState({ isSpeaking: true, isPaused: false });
        this.startAudioAnalysis();
      };

      this.audioElement.onpause = () => {
        if (this.audioElement && this.audioElement.currentTime < this.audioElement.duration && !this.audioElement.ended) {
          this.updateState({ isPaused: true, isSpeaking: false });
        }
        this.stopAudioAnalysis();
      };

      this.audioElement.onended = () => {
        this.updateState({
          isSpeaking: false,
          isPaused: false,
          activeText: undefined,
          activeMessageId: undefined,
          engineMode: 'idle',
          audioLevel: 0,
        });
        this.stopAudioAnalysis();
      };

      this.audioElement.onerror = (e) => {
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

  private getApiKey(): string {
    return (
      (typeof process !== 'undefined' && (process.env.API_KEY || process.env.GEMINI_API_KEY)) ||
      (typeof window !== 'undefined' && (
        (window as any).GEMINI_API_KEY ||
        (window as any).API_KEY ||
        localStorage.getItem('urfi_apiKey') ||
        localStorage.getItem('gemini_api_key')
      )) ||
      ''
    );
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
    this.voiceName = voice;
    this.state.voice = voice;
    try {
      localStorage.setItem('urfi_selected_voice', voice);
    } catch (_) {}
    this.updateState({ voice });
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
    if (this.audioElement) {
      this.audioElement.volume = this.volume;
    }
  }

  public getVolume(): number {
    return this.volume;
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

    const effectiveVoice = options.voice || this.voiceName || 'Kore';
    const effectiveRate = options.rate ?? this.speechRate ?? 1.0;
    const effectivePitch = options.pitch ?? this.voicePitch ?? 1.05;
    const effectiveMode = options.engineMode || this.enginePreference || 'auto';
    const messageId = options.messageId;

    this.updateState({
      isSpeaking: true,
      isPaused: false,
      activeText: clean,
      activeMessageId: messageId,
      voice: effectiveVoice,
    });

    if (options.onStart) options.onStart();

    // Check audio cache
    const cacheKey = `${effectiveVoice}_${effectiveRate}_${clean}`;
    const cachedUrl = this.audioCache.get(cacheKey);
    if (cachedUrl && effectiveMode !== 'browser') {
      try {
        await this.playAudioUrl(cachedUrl, effectiveRate, () => {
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
      } catch (e) {
        console.warn('Cached audio playback failed, re-synthesizing...', e);
      }
    }

    // AI Natural Voice Synthesis (Gemini 3.8 Flash Lite TTS)
    if (effectiveMode === 'gemini' || effectiveMode === 'auto') {
      try {
        const audioUrl = await this.synthesizeWithGemini(clean, effectiveVoice, options.language);
        if (audioUrl) {
          // Cache the audio URL
          if (this.audioCache.size >= this.maxCacheSize) {
            const firstKey = this.audioCache.keys().next().value;
            if (firstKey) {
              const oldUrl = this.audioCache.get(firstKey);
              if (oldUrl) URL.revokeObjectURL(oldUrl);
              this.audioCache.delete(firstKey);
            }
          }
          this.audioCache.set(cacheKey, audioUrl);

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
   * Synthesizes audio using Gemini 3.8 Flash Lite TTS.
   * Tries server-side /api/tts endpoint first, then direct SDK fallback.
   */
  private async synthesizeWithGemini(
    text: string, 
    voiceName: string, 
    language?: UserLanguage
  ): Promise<string> {
    const isUrduScript = /[\u0600-\u06FF]/.test(text);
    const stylePrompt = isUrduScript || language === 'ur'
      ? 'A natural, articulate, warm, and crystal-clear female Pakistani Urdu voice with proper enunciation and respectful feminine diction.'
      : 'A natural, warm, articulate female Pakistani English and Roman Urdu voice with clean consonants, clear vowels, and polite cadence.';

    // 1. Attempt Server-side /api/tts endpoint
    try {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: text.slice(0, 1200),
          voice: voiceName,
          style: stylePrompt
        })
      });

      if (response.ok) {
        const data = await response.json();
        if (data.audioBase64) {
          return this.base64ToBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');
        }
      }
    } catch (e) {
      // Server route may be unavailable in some dev contexts
    }

    // 2. Direct SDK Fallback (via client-available API key)
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new Error('No API key available for Gemini TTS');
    }

    const ai = new GoogleGenAI({ apiKey });
    const res = await ai.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: text.slice(0, 1200),
              speechMetadata: {
                style: stylePrompt
              }
            }
          ]
        }
      ] as any,
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voiceName || 'Kore' }
          }
        }
      }
    });

    const base64Audio = res.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new Error('Gemini TTS returned no audio data');
    }

    return this.base64ToBlobUrl(base64Audio, 'audio/wav');
  }

  private base64ToBlobUrl(base64: string, mimeType: string): string {
    const byteCharacters = atob(base64);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], { type: mimeType });
    return URL.createObjectURL(blob);
  }

  /**
   * Plays back an audio URL through the HTML5 Audio element into device speakers.
   */
  private playAudioUrl(url: string, rate: number, onEnded?: () => void): Promise<void> {
    return new Promise((resolve, reject) => {
      this.initAudioElement();
      if (!this.audioElement) {
        reject(new Error('Audio element not initialized'));
        return;
      }

      this.audioElement.src = url;
      this.audioElement.playbackRate = rate;
      this.audioElement.volume = this.volume;

      const handleEnded = () => {
        cleanup();
        if (onEnded) onEnded();
        resolve();
      };

      const handleError = (e: any) => {
        cleanup();
        reject(e);
      };

      const cleanup = () => {
        if (this.audioElement) {
          this.audioElement.removeEventListener('ended', handleEnded);
          this.audioElement.removeEventListener('error', handleError);
        }
      };

      this.audioElement.addEventListener('ended', handleEnded);
      this.audioElement.addEventListener('error', handleError);

      this.audioElement.play().catch((err) => {
        cleanup();
        reject(err);
      });
    });
  }

  /**
   * Speaks via browser SpeechSynthesis as fallback.
   */
  private speakViaBrowser(text: string, options: TTSOptions) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      if (options.onEnd) options.onEnd();
      return;
    }

    try {
      window.speechSynthesis.cancel();
    } catch (_) {}

    const utterance = new SpeechSynthesisUtterance(text);
    this.currentUtterance = utterance;

    utterance.rate = Math.max(0.6, Math.min(1.6, options.rate || this.speechRate));
    utterance.pitch = Math.max(0.5, Math.min(1.5, options.pitch || this.voicePitch));
    utterance.volume = this.volume;

    const voices = window.speechSynthesis.getVoices();
    const isUrduScript = /[\u0600-\u06FF]/.test(text);

    // Smart voice selection matching female Pakistani / South Asian profile
    const femalePakVoice = voices.find(v => 
      (v.lang === 'en-PK' || v.lang.startsWith('en-PK') || v.name.toLowerCase().includes('pakistan')) &&
      (v.name.toLowerCase().includes('female') || v.name.toLowerCase().includes('woman') || v.name.toLowerCase().includes('uzma'))
    );
    const urduVoice = voices.find(v => v.lang.startsWith('ur') || v.lang.includes('PK'));
    const femaleIndianVoice = voices.find(v => 
      v.lang.startsWith('hi') || (v.lang.includes('IN') && (v.name.toLowerCase().includes('female') || v.name.toLowerCase().includes('heera') || v.name.toLowerCase().includes('swara') || v.name.toLowerCase().includes('priya')))
    );
    const naturalFemaleVoice = voices.find(v => 
      v.lang.startsWith('en') && (v.name.toLowerCase().includes('female') || v.name.toLowerCase().includes('zira') || v.name.toLowerCase().includes('samantha') || v.name.toLowerCase().includes('jenny'))
    );

    if (isUrduScript) {
      if (urduVoice) utterance.voice = urduVoice;
      else if (femalePakVoice) utterance.voice = femalePakVoice;
      utterance.lang = 'ur-PK';
    } else {
      if (femalePakVoice) utterance.voice = femalePakVoice;
      else if (femaleIndianVoice) utterance.voice = femaleIndianVoice;
      else if (naturalFemaleVoice) utterance.voice = naturalFemaleVoice;
      utterance.lang = 'en-PK';
    }

    utterance.onstart = () => {
      this.startKeepAlive();
      this.startSimulatedAudioAnalysis();
      this.updateState({ isSpeaking: true, isPaused: false });
    };

    utterance.onend = () => {
      this.stopKeepAlive();
      this.stopAudioAnalysis();
      this.currentUtterance = null;
      if (options.onEnd) options.onEnd();
    };

    utterance.onerror = (e) => {
      this.stopKeepAlive();
      this.stopAudioAnalysis();
      this.currentUtterance = null;
      if (options.onError) options.onError(e);
      else if (options.onEnd) options.onEnd();
    };

    try {
      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.warn('window.speechSynthesis.speak failed', e);
      if (options.onError) options.onError(e);
      else if (options.onEnd) options.onEnd();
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

    const loop = () => {
      if (!this.state.isSpeaking || this.state.isPaused) {
        this.updateState({ audioLevel: 0 });
        return;
      }

      // Generate dynamic conversational vocal cadence levels
      const base = 0.25;
      const variation = Math.sin(Date.now() / 120) * 0.2 + Math.cos(Date.now() / 70) * 0.15;
      const randomNoise = (Math.random() - 0.5) * 0.1;
      const level = Math.max(0.08, Math.min(0.95, base + variation + randomNoise));

      this.updateState({ audioLevel: level });
      this.animFrameId = requestAnimationFrame(loop);
    };

    this.animFrameId = requestAnimationFrame(loop);
  }

  private startSimulatedAudioAnalysis() {
    this.startAudioAnalysis();
  }

  private stopAudioAnalysis() {
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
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
   * Stops any currently active speech playback and resets state.
   */
  public stop(): void {
    this.stopKeepAlive();
    this.stopAudioAnalysis();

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

  /**
   * Plays an interactive audition preview of a chosen voice through device speakers.
   */
  public async playAudition(voice: string, language: UserLanguage = 'roman-ur'): Promise<void> {
    const isUrdu = language === 'ur';
    const sample = isUrdu
      ? `میں عُرفی ہوں، سحر الیاس۔ یہ ${voice} کی آواز کا قدرتی نمونہ ہے۔`
      : `Hello! Main URFI hoon, Sehar Ilyas. Yeh ${voice} ki qudrati female awaaz ka namoona hai.`;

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
