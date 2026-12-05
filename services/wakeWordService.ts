/**
 * Wake Word Detection Service for Urfi Assistant
 * Uses local browser SpeechRecognition / webkitSpeechRecognition API
 * without sending continuous background audio to external servers.
 */

import { WakeWordConfig } from '../types';

export const DEFAULT_WAKE_WORD_CONFIG: WakeWordConfig = {
  enabled: false,
  phrase: 'Hey Urfi',
  autoConnectLive: true,
  playChime: true,
  sensitivity: 'standard'
};

export const POPULAR_WAKE_WORDS = [
  { phrase: 'Jarvis', label: 'Jarvis', tag: 'Classic' },
  { phrase: 'Hey Urfi', label: 'Hey Urfi', tag: 'Standard' },
  { phrase: 'Urfi Ilyas', label: 'Urfi Ilyas', tag: 'Full Name' },
  { phrase: 'Suno Urfi', label: 'Suno Urfi', tag: 'Urdu / سنیں' },
  { phrase: 'Salam Urfi', label: 'Salam Urfi', tag: 'Adab / سلام' },
  { phrase: 'Urfi', label: 'Urfi', tag: 'Quick' },
  { phrase: 'Hello Urfi', label: 'Hello Urfi', tag: 'Casual' },
];

const URFI_PHONETIC_VARIANTS = ['urfi', 'orfi', 'arfi', 'urfee', 'orfee', 'erfi', 'aarfi', 'orphi', 'urphi'];
const JARVIS_PHONETIC_VARIANTS = ['jarvis', 'jarvas', 'jarvish', 'jarves', 'javis', 'jervis', 'garvis'];

/**
 * Check if the browser environment supports local SpeechRecognition
 */
export function isLocalSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
}

/**
 * Synthesizes an elegant 2-tone futuristic chime using browser Web Audio API
 */
export function playWakeChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // First note: C5 (523.25 Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(523.25, now);
    gain1.gain.setValueAtTime(0, now);
    gain1.gain.linearRampToValueAtTime(0.18, now + 0.03);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.36);

    // Second note: G5 (783.99 Hz)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(783.99, now + 0.12);
    gain2.gain.setValueAtTime(0, now + 0.12);
    gain2.gain.linearRampToValueAtTime(0.22, now + 0.15);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.12);
    osc2.stop(now + 0.56);

    // Clean up AudioContext after sound finishes
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 800);
  } catch (err) {
    console.warn('Audio chime playback failed:', err);
  }
}

/**
 * Normalizes strings for robust wake word phonetic & substring matching
 */
export function normalizePhrase(text: string): string {
  return text
    .toLowerCase()
    .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?"'۔،؟]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Evaluates whether transcript contains or matches the wake word
 */
export function matchesWakeWord(
  transcript: string,
  targetPhrase: string,
  sensitivity: 'loose' | 'standard' | 'strict' = 'standard'
): boolean {
  const normTrans = normalizePhrase(transcript);
  const normTarget = normalizePhrase(targetPhrase);

  if (!normTrans || !normTarget) return false;

  // 1. Strict exact match
  if (sensitivity === 'strict') {
    return normTrans === normTarget;
  }

  // 2. Standard substring match (word boundary aware for short single words)
  const targetWords = normTarget.split(' ');
  const transWords = normTrans.split(' ');
  if (targetWords.length === 1) {
    if (transWords.includes(normTarget)) return true;
  } else if (normTrans.includes(normTarget)) {
    return true;
  }

  // Phonetic transliterations for "Jarvis"
  const isJarvisTarget = targetWords.some((w) => JARVIS_PHONETIC_VARIANTS.includes(w));
  if (isJarvisTarget) {
    const prefixWords = targetWords.filter((w) => !JARVIS_PHONETIC_VARIANTS.includes(w));
    const hasJarvisVariant = transWords.some((tw) => JARVIS_PHONETIC_VARIANTS.includes(tw));
    if (prefixWords.length === 0) {
      if (hasJarvisVariant) return true;
    } else if (prefixWords.every((pw) => normTrans.includes(pw)) && hasJarvisVariant) {
      return true;
    }
  }

  // Common phonetic transliterations for "Urfi" in English STT models
  const isUrfiTarget = targetWords.some((w) => ['urfi', 'orfi', 'urfee'].includes(w));
  if (isUrfiTarget) {
    const prefixWords = targetWords.filter((w) => !['urfi', 'orfi', 'urfee'].includes(w));
    const hasUrfiVariant = transWords.some((tw) => URFI_PHONETIC_VARIANTS.includes(tw));

    if (prefixWords.length === 0) {
      if (hasUrfiVariant) return true;
    } else {
      const hasPrefix = prefixWords.every((pw) => normTrans.includes(pw));
      if (hasPrefix && hasUrfiVariant) return true;
    }
  }

  // 3. Loose sensitivity: match if at least 75% of key target words are present
  if (sensitivity === 'loose' && targetWords.length > 1) {
    let matchedCount = 0;
    for (const tw of targetWords) {
      if (normTrans.includes(tw)) matchedCount++;
    }
    if (matchedCount / targetWords.length >= 0.75) {
      return true;
    }
  }

  return false;
}

/**
 * Extracts any voice command spoken immediately after the detected wake word
 * (e.g., "Jarvis open my tasks" -> "open my tasks")
 */
export function extractCommandAfterWakeWord(transcript: string, wakeWord: string = 'Jarvis'): string {
  if (!transcript) return '';
  const trimmed = transcript.trim();
  const normTarget = normalizePhrase(wakeWord);
  const candidates = Array.from(
    new Set([
      normTarget,
      ...(normTarget === 'jarvis' ? JARVIS_PHONETIC_VARIANTS : []),
      ...(normTarget.includes('urfi') ? URFI_PHONETIC_VARIANTS : []),
    ])
  ).filter(Boolean);

  for (const candidate of candidates) {
    const escaped = candidate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    const regex = new RegExp(`(?:^|\\b)${escaped}(?:\\b|[,.:;!?\\s]+)(.+)$`, 'i');
    const match = trimmed.match(regex);
    if (match && match[1]) {
      return match[1].trim();
    }
  }
  return '';
}

export type WakeWordStatus = 'idle' | 'listening' | 'detected' | 'unsupported' | 'error' | 'paused';

export interface WakeWordDetectionPayload {
  wakeWord: string;
  transcript: string;
  command: string;
}

export interface ListenForWakeWordOptions {
  language?: string;
  sensitivity?: 'loose' | 'standard' | 'strict';
  additionalWakeWords?: string[];
  cooldownMs?: number;
  isBusy?: () => boolean;
  onStatusChange?: (status: WakeWordStatus, message?: string) => void;
}

export interface WakeWordListenerController {
  stop: () => void;
  pause: () => void;
  resume: () => void;
  isListening: () => boolean;
}

/**
 * Continuously listens via browser SpeechRecognition API for a specific wake word (e.g. "Jarvis").
 * When detected, invokes `onWakeWordDetected` with the matched wake word, full transcript,
 * and any trailing spoken command, and returns a controller to pause/resume/stop listening.
 */
export function listenForWakeWord(
  wakeWord: string = 'Jarvis',
  onWakeWordDetected: (payload: WakeWordDetectionPayload) => void,
  options: ListenForWakeWordOptions = {}
): WakeWordListenerController {
  const {
    language = 'en-IN',
    sensitivity = 'standard',
    additionalWakeWords = [],
    cooldownMs = 2000,
    isBusy,
    onStatusChange,
  } = options;

  if (!isLocalSpeechRecognitionSupported()) {
    onStatusChange?.('unsupported', 'Local Speech Recognition is not supported by your browser.');
    return {
      stop: () => {},
      pause: () => {},
      resume: () => {},
      isListening: () => false,
    };
  }

  const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  const targets = Array.from(
    new Set([wakeWord, ...additionalWakeWords].map((w) => w.trim()).filter(Boolean))
  );

  let recognition: any = null;
  let shouldRun = true;
  let running = false;
  let restartTimer: any = null;
  let consecutiveErrors = 0;
  let lastTriggerAt = 0;

  const startRecognition = () => {
    if (!shouldRun || running) return;
    if (isBusy && isBusy()) {
      onStatusChange?.('paused', 'Paused during active conversation');
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 3;
      rec.lang = language === 'ur' ? 'ur-PK' : language === 'en' ? 'en-US' : language;

      rec.onstart = () => {
        running = true;
        consecutiveErrors = 0;
        onStatusChange?.('listening', `Listening for "${wakeWord}"`);
      };

      rec.onresult = (event: any) => {
        if (!shouldRun || (isBusy && isBusy())) return;
        const now = Date.now();
        if (now - lastTriggerAt < cooldownMs) return;

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const result = event.results[i];
          const altCount = Math.min(result.length || 1, 3);

          for (let altIdx = 0; altIdx < altCount; altIdx++) {
            const transcript = result[altIdx]?.transcript || '';
            if (!transcript) continue;

            const matchedTarget = targets.find((phrase) =>
              matchesWakeWord(transcript, phrase, sensitivity)
            );

            if (matchedTarget) {
              lastTriggerAt = now;
              const command = extractCommandAfterWakeWord(transcript, matchedTarget);
              onStatusChange?.('detected', `Wake word "${matchedTarget}" detected!`);

              // Pause immediately so voice command capture can claim the mic cleanly
              pause();
              onWakeWordDetected({
                wakeWord: matchedTarget,
                transcript,
                command,
              });
              return;
            }
          }
        }
      };

      rec.onerror = (event: any) => {
        if (event.error === 'no-speech' || event.error === 'aborted') {
          return;
        }
        consecutiveErrors++;
        console.warn('WakeWord recognition error:', event.error);

        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          shouldRun = false;
          running = false;
          onStatusChange?.('error', 'Microphone access denied for wake word detection.');
        } else {
          onStatusChange?.('error', `Speech error: ${event.error}`);
        }
      };

      rec.onend = () => {
        running = false;
        if (shouldRun && (!isBusy || !isBusy())) {
          const delay = Math.min(300 + consecutiveErrors * 400, 3000);
          clearTimeout(restartTimer);
          restartTimer = setTimeout(() => {
            if (shouldRun) startRecognition();
          }, delay);
        } else if (!shouldRun) {
          onStatusChange?.('idle', 'Wake word listener stopped');
        } else {
          onStatusChange?.('paused', 'Wake word listener paused');
        }
      };

      recognition = rec;
      rec.start();
    } catch (err) {
      running = false;
      console.warn('WakeWord recognition failed to start:', err);
      onStatusChange?.('error', 'Could not initialize wake word listener');
    }
  };

  const pause = () => {
    clearTimeout(restartTimer);
    if (recognition) {
      try {
        recognition.onend = null;
        recognition.stop();
      } catch (_) {}
      recognition = null;
    }
    running = false;
    onStatusChange?.('paused', 'Wake word listening paused');
  };

  const resume = () => {
    shouldRun = true;
    if (!running) {
      startRecognition();
    }
  };

  const stop = () => {
    shouldRun = false;
    clearTimeout(restartTimer);
    if (recognition) {
      try {
        recognition.onend = null;
        recognition.abort();
      } catch (_) {}
      recognition = null;
    }
    running = false;
    onStatusChange?.('idle', 'Wake word listener stopped');
  };

  startRecognition();

  return {
    stop,
    pause,
    resume,
    isListening: () => running,
  };
}

export interface WakeWordListenerOptions {
  config: WakeWordConfig;
  language?: string;
  onWake: (detectedPhrase: string, fullTranscript: string, trailingCommand?: string) => void;
  onStatusChange?: (status: WakeWordStatus, message?: string) => void;
  isBusy?: () => boolean; // returns true if Live session is connected or TTS is active
}

/**
 * Controller class to manage continuous local background wake-word listening
 */
export class WakeWordManager {
  private controller: WakeWordListenerController | null = null;
  private isRunning: boolean = false;
  private shouldRun: boolean = false;
  private options: WakeWordListenerOptions;
  private restartTimer: any = null;

  constructor(options: WakeWordListenerOptions) {
    this.options = options;
  }

  public updateOptions(newOptions: Partial<WakeWordListenerOptions>) {
    const prevPhrase = this.options.config.phrase;
    const prevSens = this.options.config.sensitivity;
    const prevLang = this.options.language;
    this.options = { ...this.options, ...newOptions };

    if (!this.options.config.enabled && this.isRunning) {
      this.stop();
    } else if (
      this.options.config.enabled &&
      this.isRunning &&
      (prevPhrase !== this.options.config.phrase ||
        prevSens !== this.options.config.sensitivity ||
        prevLang !== this.options.language)
    ) {
      this.stop();
      this.start();
    } else if (this.options.config.enabled && !this.isRunning) {
      this.start();
    }
  }

  public start(): void {
    if (!isLocalSpeechRecognitionSupported()) {
      this.options.onStatusChange?.('unsupported', 'Local Speech Recognition is not supported by your browser.');
      return;
    }

    if (!this.options.config.enabled) {
      this.options.onStatusChange?.('idle', 'Wake word detection is disabled.');
      return;
    }

    this.shouldRun = true;
    this.initAndStart();
  }

  private initAndStart(): void {
    if (this.isRunning) return;

    if (this.options.isBusy && this.options.isBusy()) {
      this.options.onStatusChange?.('paused', 'Paused during active conversation');
      return;
    }

    const lang = this.options.language === 'ur' ? 'ur-PK' : 'en-IN';
    const primaryPhrase = this.options.config.phrase || 'Jarvis';
    const additionalWakeWords = primaryPhrase.toLowerCase() === 'jarvis' ? [] : ['Jarvis'];

    this.isRunning = true;
    this.controller = listenForWakeWord(
      primaryPhrase,
      ({ wakeWord, transcript, command }) => {
        this.isRunning = false;
        if (this.options.config.playChime) {
          playWakeChime();
        }
        this.options.onWake(wakeWord, transcript, command);
      },
      {
        language: lang,
        sensitivity: this.options.config.sensitivity,
        additionalWakeWords,
        isBusy: this.options.isBusy,
        onStatusChange: (status, msg) => {
          if (status === 'error' || status === 'unsupported' || status === 'idle') {
            if (status !== 'idle' || !this.shouldRun) {
              this.isRunning = false;
            }
          }
          this.options.onStatusChange?.(status, msg);
        },
      }
    );
  }

  public stopTemporary(durationMs: number = 2000): void {
    this.pause();
    if (this.shouldRun) {
      this.restartTimer = setTimeout(() => {
        if (this.shouldRun && (!this.options.isBusy || !this.options.isBusy())) {
          this.initAndStart();
        }
      }, durationMs);
    }
  }

  public pause(): void {
    clearTimeout(this.restartTimer);
    if (this.controller) {
      this.controller.stop();
      this.controller = null;
    }
    this.isRunning = false;
    this.options.onStatusChange?.('paused', 'Wake word listening paused');
  }

  public resume(): void {
    if (this.shouldRun && !this.isRunning) {
      this.initAndStart();
    }
  }

  public stop(): void {
    this.shouldRun = false;
    clearTimeout(this.restartTimer);
    if (this.controller) {
      this.controller.stop();
      this.controller = null;
    }
    this.isRunning = false;
    this.options.onStatusChange?.('idle', 'Wake word listener stopped');
  }
}

