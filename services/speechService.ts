import { UserLanguage } from '../types';
import {
  computePhoneticProsody,
  detectSpeechScript,
  getVoicesReady,
  preparePhoneticSpeechText,
  selectOptimalBrowserVoice,
  splitIntoSpeechChunks,
} from './urduPhonetics';

let currentUtterance: SpeechSynthesisUtterance | null = null;
let playbackToken = 0;
let isQueuePlaying = false;
let keepAliveTimer: ReturnType<typeof setInterval> | null = null;
const speakingListeners = new Set<(speaking: boolean) => void>();

function clearKeepAlive(): void {
  if (keepAliveTimer) {
    clearInterval(keepAliveTimer);
    keepAliveTimer = null;
  }
}

function startKeepAlive(token: number): void {
  clearKeepAlive();
  keepAliveTimer = setInterval(() => {
    if (
      token === playbackToken &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      window.speechSynthesis.speaking
    ) {
      try {
        window.speechSynthesis.pause();
        window.speechSynthesis.resume();
      } catch {
        // Ignore browser-specific pause/resume quirks
      }
    } else {
      clearKeepAlive();
    }
  }, 8000);
}

function notifySpeakingStatus(speaking: boolean): void {
  speakingListeners.forEach((listener) => {
    try {
      listener(speaking);
    } catch {
      // Ignore listener errors
    }
  });
}

export function subscribeToSpeakingStatus(
  listener: (speaking: boolean) => void
): () => void {
  speakingListeners.add(listener);
  listener(isSpeaking());
  return () => {
    speakingListeners.delete(listener);
  };
}

export function stopSpeaking(): void {
  playbackToken += 1;
  isQueuePlaying = false;
  clearKeepAlive();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore cancellation errors
    }
    currentUtterance = null;
  }
  notifySpeakingStatus(false);
}

export function isSpeaking(): boolean {
  if (isQueuePlaying) return true;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    return window.speechSynthesis.speaking;
  }
  return false;
}

const PITCH_STORAGE_KEY = 'urfi_voice_pitch';

export function getStoredVoicePitch(): number {
  if (typeof window === 'undefined') return 1.02;
  try {
    const val = localStorage.getItem(PITCH_STORAGE_KEY);
    if (val) {
      const parsed = parseFloat(val);
      if (!isNaN(parsed) && parsed >= 0.5 && parsed <= 1.5) {
        return parsed;
      }
    }
  } catch (e) {}
  return 1.02;
}

export function saveStoredVoicePitch(pitch: number): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PITCH_STORAGE_KEY, String(pitch));
  } catch (e) {}
}

export function speakText(
  text: string,
  language: UserLanguage = 'ur',
  voiceName?: string,
  rate = 0.94,
  pitchOrOnEnd?: number | (() => void),
  onEnd?: () => void
): void {
  const cb = typeof pitchOrOnEnd === 'function' ? pitchOrOnEnd : onEnd;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    if (cb) cb();
    return;
  }

  stopSpeaking();
  const activeToken = playbackToken;

  // Strip markdown symbols, code blocks, URLs, and emojis for cleaner speech
  const cleanText = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[#*_~`>[\]()|\\]/g, ' ')
    .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleanText) {
    if (cb) cb();
    return;
  }

  const effectivePitch = typeof pitchOrOnEnd === 'number' ? pitchOrOnEnd : getStoredVoicePitch();
  const script = detectSpeechScript(cleanText, language);
  const prosody = computePhoneticProsody(script, rate, effectivePitch);

  const startPlayback = async () => {
    const voices = await getVoicesReady(220);
    if (activeToken !== playbackToken) return;

    const chosenVoice = selectOptimalBrowserVoice(voices, script, voiceName);
    const { spokenText, utteranceLang } = preparePhoneticSpeechText(
      cleanText,
      script,
      chosenVoice?.lang
    );

    const chunks = splitIntoSpeechChunks(spokenText, 175);
    if (chunks.length === 0) {
      if (cb) cb();
      return;
    }

    isQueuePlaying = true;
    notifySpeakingStatus(true);
    startKeepAlive(activeToken);

    let index = 0;
    const speakNextChunk = () => {
      if (activeToken !== playbackToken) return;
      if (index >= chunks.length) {
        currentUtterance = null;
        isQueuePlaying = false;
        clearKeepAlive();
        notifySpeakingStatus(false);
        if (cb) cb();
        return;
      }

      const utterance = new SpeechSynthesisUtterance(chunks[index]);
      currentUtterance = utterance;
      utterance.rate = prosody.rate;
      utterance.pitch = prosody.pitch;
      utterance.lang = utteranceLang;
      if (chosenVoice) {
        utterance.voice = chosenVoice;
      }

      utterance.onstart = () => {
        if (activeToken === playbackToken) {
          notifySpeakingStatus(true);
        }
      };

      utterance.onend = () => {
        if (activeToken !== playbackToken) return;
        index += 1;
        speakNextChunk();
      };

      utterance.onerror = (e) => {
        if (activeToken !== playbackToken) return;
        console.warn('SpeechSynthesis error:', e);
        currentUtterance = null;
        isQueuePlaying = false;
        clearKeepAlive();
        notifySpeakingStatus(false);
        if (cb) cb();
      };

      try {
        window.speechSynthesis.speak(utterance);
      } catch (err) {
        console.warn('window.speechSynthesis.speak failed:', err);
        currentUtterance = null;
        isQueuePlaying = false;
        clearKeepAlive();
        notifySpeakingStatus(false);
        if (cb) cb();
      }
    };

    speakNextChunk();
  };

  void startPlayback();
}

// STT Recognition Helper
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
