import { UserLanguage } from '../types';
import { ttsEngine, cleanTextForTTS, TTSOptions } from './ttsEngine';

export { ttsEngine, cleanTextForTTS };

type SpeakingListener = (speaking: boolean, text?: string) => void;

/**
 * Subscribes to the central TTS engine speaking status.
 */
export function subscribeToSpeakingStatus(listener: SpeakingListener): () => void {
  return ttsEngine.subscribe((state) => {
    listener(state.isSpeaking, state.activeText);
  });
}

/**
 * Stops any active speech output immediately.
 */
export function stopSpeaking(): void {
  ttsEngine.stop();
}

/**
 * Returns true if TTS is currently speaking through the device speakers.
 */
export function isSpeaking(): boolean {
  return ttsEngine.isSpeaking();
}

/**
 * Pauses active speech playback.
 */
export function pauseSpeaking(): void {
  ttsEngine.pause();
}

/**
 * Resumes paused speech playback.
 */
export function resumeSpeaking(): void {
  ttsEngine.resume();
}

/**
 * Returns true if TTS is paused.
 */
export function isSpeakingPaused(): boolean {
  return ttsEngine.isPaused();
}

/**
 * Pre-load and cache browser voices for fallback.
 */
export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  return window.speechSynthesis.getVoices() || [];
}

const PITCH_STORAGE_KEY = 'urfi_voice_pitch';

export function getStoredVoicePitch(): number {
  if (typeof window === 'undefined') return 1.05;
  try {
    const val = localStorage.getItem(PITCH_STORAGE_KEY);
    if (val) {
      const parsed = parseFloat(val);
      if (!isNaN(parsed) && parsed >= 0.5 && parsed <= 1.5) {
        return parsed;
      }
    }
  } catch (e) {}
  return 1.05;
}

export function saveStoredVoicePitch(pitch: number): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PITCH_STORAGE_KEY, String(pitch));
    ttsEngine.setVoicePitch(pitch);
  } catch (e) {}
}

/**
 * Strips markdown, emojis, asterisks, URLs, and code blocks for clean, articulate speech synthesis.
 */
export function cleanTextForSpeech(rawText: string): string {
  return cleanTextForTTS(rawText);
}

/**
 * Speaks text using the high-fidelity TTS engine (Gemini 3.8 Flash Lite TTS + browser fallback).
 * Plays back natural-sounding speech through the user's device speakers.
 */
export function speakText(
  text: string,
  language: UserLanguage = 'ur',
  voiceName?: string,
  rate = 1.0,
  pitchOrOnEnd?: number | (() => void),
  onEnd?: () => void
): void {
  const cb = typeof pitchOrOnEnd === 'function' ? pitchOrOnEnd : onEnd;
  const pitch = typeof pitchOrOnEnd === 'number' ? pitchOrOnEnd : getStoredVoicePitch();

  ttsEngine.speak(text, {
    voice: voiceName,
    language,
    rate,
    pitch,
    onEnd: cb,
    onError: cb,
  }).catch((err) => {
    console.warn('speakText error:', err);
    if (cb) cb();
  });
}

/**
 * STT Recognition Helper for voice input
 */
export function createSpeechRecognizer(
  language: UserLanguage,
  onResult: (transcript: string, isFinal: boolean) => void,
  onError: (err: any) => void,
  onEnd: () => void
) {
  if (typeof window === 'undefined') return null;

  const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  if (!SpeechRecognition) {
    return null;
  }

  try {
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    
    // Set speech recognition language
    if (language === 'ur') {
      recognition.lang = 'ur-PK';
    } else if (language === 'roman-ur') {
      recognition.lang = 'en-IN'; // Works very well for Roman Urdu phonetics
    } else {
      recognition.lang = 'en-US';
    }

    recognition.onresult = (event: any) => {
      let interim = '';
      let final = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          final += event.results[i][0].transcript;
        } else {
          interim += event.results[i][0].transcript;
        }
      }
      onResult(final || interim, Boolean(final));
    };

    recognition.onerror = (event: any) => {
      onError(event.error);
    };

    recognition.onend = () => {
      onEnd();
    };

    return recognition;
  } catch (e) {
    console.error('Speech recognition init error:', e);
    return null;
  }
}
