/**
 * URFI ILYAS — ADVANCED VOICE LISTENING SYSTEM
 * 
 * Production-grade Real-Time Voice Listening & Conversational System:
 * - Real-time Voice Activity Detection (VAD) & Web Audio RMS analysis
 * - Hardware Echo Cancellation, Noise Suppression & Auto Gain Control
 * - Multi-lingual Streaming Speech Recognition (Pakistani Urdu 'ur-PK', Roman Urdu, English)
 * - Immediate Voice Barge-In / Interruption handling ("Ruk jao", "Bas", "Band karo", "Cancel", "Stop")
 * - Smart Voice Commands ("Dobara bolo", "Sunno Ilyas", "Hey Urfi")
 * - Smart Listening States: IDLE, LISTENING, PROCESSING, THINKING, SPEAKING, INTERRUPTED, ERROR
 * - High-Quality Feminine Pakistani Urdu TTS delivery with natural cadence
 * - Synchronized Multi-Turn Conversation Context Memory
 */

import { SmartVoiceState, UserLanguage, Message } from '../types';
import { ttsEngine, cleanTextForTTS } from './ttsEngine';
import { speakText, stopSpeaking, isSpeaking, subscribeToSpeakingStatus } from './speechService';
import { playWakeChime, matchesWakeWord, extractCommandAfterWakeWord } from './wakeWordService';

export interface VoiceSystemConfig {
  language: UserLanguage;
  voiceName: string;
  speechRate: number;
  voicePitch: number;
  wakeWordEnabled: boolean;
  wakeWordPhrase: string;
  handsFreeContinuous: boolean;
  silenceTimeoutMs: number; // Configurable silence timeout (default 1500ms)
}

export interface VoiceSystemEvents {
  onStateChange: (state: SmartVoiceState) => void;
  onAudioLevel: (level: number) => void;
  onTranscript: (transcript: string, isFinal: boolean) => void;
  onAssistantResponse: (response: string) => void;
  onError: (errorMessage: string) => void;
  onWakeWord: (phrase: string) => void;
}

// Interruption voice commands
const INTERRUPT_PATTERNS = [
  /\b(ruk\s*jao|ruk|ruko|bas|band\s*karo|chup|khamosh|stop|cancel|halt|pause|thehro)\b/i,
  /\b(روک|رک جاؤ|بس|بند کرو|چپ|خاموش|ٹھہرو)\b/,
];

// Repeat voice commands
const REPEAT_PATTERNS = [
  /\b(dobara\s*bolo|phir\s*se\s*bolo|repeat|ek\s*baar\s*phir|dobara\s*batao)\b/i,
  /\b(دوبارہ بولو|پھر سے بولو|دوبارہ بتاؤ)\b/,
];

export class VoiceListeningSystem {
  private config: VoiceSystemConfig;
  private events: VoiceSystemEvents;
  private getSystemPrompt: () => string;
  private getConversationHistory: () => Message[];

  private state: SmartVoiceState = 'IDLE';
  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private analyserNode: AnalyserNode | null = null;
  private animFrameId: number | null = null;

  private recognition: any = null;
  private isRecognitionRunning = false;
  private silenceTimer: any = null;
  private currentTranscript = '';
  private interimTranscript = '';
  private lastAssistantResponse = '';
  private isSpeechActive = false;
  private hasSpokenInTurn = false;
  private isManualStop = false;
  private unsubscribeTTS: (() => void) | null = null;

  constructor(
    config: VoiceSystemConfig,
    events: VoiceSystemEvents,
    getSystemPrompt: () => string,
    getConversationHistory: () => Message[]
  ) {
    this.config = config;
    this.events = events;
    this.getSystemPrompt = getSystemPrompt;
    this.getConversationHistory = getConversationHistory;

    // Listen to central TTS state
    this.unsubscribeTTS = subscribeToSpeakingStatus((speaking) => {
      if (speaking && this.state !== 'SPEAKING') {
        this.setState('SPEAKING');
      } else if (!speaking && this.state === 'SPEAKING') {
        if (this.config.handsFreeContinuous && !this.isManualStop) {
          // In hands-free continuous mode, smoothly resume listening for user reply
          setTimeout(() => {
            if (this.state === 'SPEAKING' || this.state === 'IDLE') {
              this.startListeningSession();
            }
          }, 350);
        } else {
          this.setState('IDLE');
        }
      }
    });
  }

  public getState(): SmartVoiceState {
    return this.state;
  }

  public updateConfig(newConfig: Partial<VoiceSystemConfig>) {
    this.config = { ...this.config, ...newConfig };
    if (this.recognition && newConfig.language) {
      this.updateRecognitionLanguage(newConfig.language);
    }
  }

  private setState(newState: SmartVoiceState) {
    if (this.state === newState) return;
    this.state = newState;
    this.events.onStateChange(newState);
  }

  /**
   * Initializes microphone stream with echo cancellation & noise suppression
   */
  private async initAudioStream(): Promise<boolean> {
    if (this.mediaStream && this.mediaStream.active) {
      return true;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.events.onError("Browser audio stream capture is not supported in this environment.");
      this.setState('ERROR');
      return false;
    }

    try {
      const constraints: MediaStreamConstraints = {
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
          sampleRate: 16000,
        }
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      this.mediaStream = stream;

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

        this.startAudioLevelAnalysis();
      }

      return true;
    } catch (err: any) {
      console.warn("Microphone access initialization error:", err);
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        this.events.onError("Microphone ki permission allow nahi ki gayi. Barah-e-karam browser address bar mein 🔒 icon par click karke mic allow karein.");
      } else if (name === 'NotFoundError') {
        this.events.onError("Aap ke system par working microphone nahi mila.");
      } else {
        this.events.onError("Microphone connect karne mein masla aya: " + (err.message || 'Check mic settings.'));
      }
      this.setState('ERROR');
      return false;
    }
  }

  /**
   * Real-time audio level loop (VAD + Visualizer + Barge-in detection)
   */
  private startAudioLevelAnalysis() {
    if (this.animFrameId) cancelAnimationFrame(this.animFrameId);
    if (!this.analyserNode) return;

    const dataArray = new Uint8Array(this.analyserNode.frequencyBinCount);

    const checkLevel = () => {
      if (!this.analyserNode) return;

      this.analyserNode.getByteTimeDomainData(dataArray);

      // Compute RMS
      let sum = 0;
      for (let i = 0; i < dataArray.length; i++) {
        const val = (dataArray[i] - 128) / 128;
        sum += val * val;
      }
      const rms = Math.sqrt(sum / dataArray.length);
      const normalizedLevel = Math.min(1, rms * 4.5);

      this.events.onAudioLevel(normalizedLevel);

      // Voice Activity Detection (VAD)
      const isVoiceDetected = normalizedLevel > 0.05;

      if (isVoiceDetected) {
        // User speaking while assistant is speaking -> BARGE-IN INTERRUPTION!
        if (this.state === 'SPEAKING' || isSpeaking()) {
          console.log("[VAD Barge-In] User spoke during assistant speech. Promptly halting output.");
          this.interruptAssistant();
        }

        this.hasSpokenInTurn = true;
        this.resetSilenceTimer();
      }

      this.animFrameId = requestAnimationFrame(checkLevel);
    };

    this.animFrameId = requestAnimationFrame(checkLevel);
  }

  /**
   * Sets up or updates the Speech Recognition engine
   */
  private setupSpeechRecognition(): boolean {
    if (typeof window === 'undefined') return false;

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      console.warn("SpeechRecognition not natively supported in this browser.");
      return false;
    }

    try {
      if (this.recognition) {
        try {
          this.recognition.abort();
        } catch (_) {}
      }

      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 3;

      this.updateRecognitionLanguage(this.config.language, rec);

      rec.onstart = () => {
        this.isRecognitionRunning = true;
        if (this.state === 'IDLE' || this.state === 'PROCESSING') {
          this.setState('LISTENING');
        }
      };

      rec.onresult = (event: any) => {
        let finalChunk = '';
        let interimChunk = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const res = event.results[i];
          const transcriptText = res[0].transcript;
          if (res.isFinal) {
            finalChunk += transcriptText;
          } else {
            interimChunk += transcriptText;
          }
        }

        const combinedInterim = (this.currentTranscript + ' ' + finalChunk + ' ' + interimChunk).trim();
        this.interimTranscript = combinedInterim;
        this.events.onTranscript(combinedInterim, false);

        // Check if user is issuing an immediate control/interruption command
        if (this.checkForVoiceCommands(combinedInterim)) {
          return;
        }

        if (finalChunk.trim()) {
          this.currentTranscript = (this.currentTranscript + ' ' + finalChunk).trim();
          this.hasSpokenInTurn = true;
          this.resetSilenceTimer();
        } else if (interimChunk.trim()) {
          this.hasSpokenInTurn = true;
          this.resetSilenceTimer();
        }
      };

      rec.onerror = (event: any) => {
        console.warn("SpeechRecognition event notice:", event.error);
        if (event.error === 'no-speech') {
          // Common in continuous listening; ignore unless user has finished speaking
          return;
        }
        if (event.error === 'not-allowed') {
          this.events.onError("Microphone access denied. Please grant microphone permission.");
          this.setState('ERROR');
        }
      };

      rec.onend = () => {
        this.isRecognitionRunning = false;
        // If still in listening session and not explicitly stopped, auto-restart to maintain link
        if (this.state === 'LISTENING' && !this.isManualStop) {
          try {
            rec.start();
          } catch (_) {}
        }
      };

      this.recognition = rec;
      return true;
    } catch (e) {
      console.warn("Speech recognition initialization failed:", e);
      return false;
    }
  }

  private updateRecognitionLanguage(lang: UserLanguage, targetRec?: any) {
    const rec = targetRec || this.recognition;
    if (!rec) return;

    if (lang === 'ur') {
      rec.lang = 'ur-PK';
    } else if (lang === 'roman-ur') {
      // 'en-IN' provides outstanding phonetic accuracy for Roman Urdu speech
      rec.lang = 'en-IN';
    } else {
      rec.lang = 'en-US';
    }
  }

  /**
   * Resets and starts silence countdown before finalizing turn
   */
  private resetSilenceTimer() {
    if (this.silenceTimer) clearTimeout(this.silenceTimer);

    if (!this.hasSpokenInTurn) return;

    const timeout = Math.max(1200, this.config.silenceTimeoutMs || 1500);

    this.silenceTimer = setTimeout(() => {
      // User has stopped speaking
      if (this.state === 'LISTENING' && this.hasSpokenInTurn) {
        this.finalizeUserSpeech();
      }
    }, timeout);
  }

  /**
   * Checks for instant voice commands (Ruk jao, Bas, Cancel, Dobara bolo, Wake words)
   */
  private checkForVoiceCommands(text: string): boolean {
    const normalized = text.toLowerCase().trim();

    // 1. Interruption commands: "Ruk jao", "Bas", "Band karo", "Stop", "Cancel"
    for (const pattern of INTERRUPT_PATTERNS) {
      if (pattern.test(normalized)) {
        console.log("[Voice Command] Interrupt pattern matched:", text);
        this.interruptAssistant();
        this.currentTranscript = '';
        this.interimTranscript = '';
        this.hasSpokenInTurn = false;
        return true;
      }
    }

    // 2. Repeat command: "Dobara bolo", "Phir se bolo", "Repeat"
    for (const pattern of REPEAT_PATTERNS) {
      if (pattern.test(normalized)) {
        console.log("[Voice Command] Repeat pattern matched:", text);
        this.currentTranscript = '';
        this.interimTranscript = '';
        this.hasSpokenInTurn = false;
        if (this.lastAssistantResponse) {
          this.speakAloud(this.lastAssistantResponse);
        }
        return true;
      }
    }

    // 3. Wake Word: "Jarvis", "Sunno Ilyas", "Hey Urfi", "Urfi"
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
      // If user spoke a command immediately after the wake word, let normal capture handle the command
    }

    return false;
  }

  /**
   * Instantly stops any speech output and halts assistant speaking
   */
  public interruptAssistant() {
    stopSpeaking();
    ttsEngine.stop();
    this.setState('INTERRUPTED');
    setTimeout(() => {
      if (this.state === 'INTERRUPTED') {
        this.setState(this.config.handsFreeContinuous ? 'LISTENING' : 'IDLE');
      }
    }, 400);
  }

  /**
   * Finalizes user speech and triggers AI processing
   */
  private async finalizeUserSpeech() {
    const speechText = (this.currentTranscript || this.interimTranscript).trim();
    this.currentTranscript = '';
    this.interimTranscript = '';
    this.hasSpokenInTurn = false;

    if (this.silenceTimer) clearTimeout(this.silenceTimer);

    if (!speechText) {
      return;
    }

    // Emit final transcript
    this.events.onTranscript(speechText, true);

    // Transition: PROCESSING -> THINKING
    this.setState('PROCESSING');

    // Auto-detect language
    const isUrduScript = /[\u0600-\u06FF]/.test(speechText);
    const wantsEnglish = /\b(speak in english|reply in english|in english please)\b/i.test(speechText);

    setTimeout(() => {
      if (this.state === 'PROCESSING') {
        this.setState('THINKING');
        this.generateAndSpeakResponse(speechText, wantsEnglish, isUrduScript);
      }
    }, 150);
  }

  /**
   * Queries server-side Gemini endpoint with full multi-turn conversation memory and synthesizes natural response
   */
  private async generateAndSpeakResponse(userQuery: string, wantsEnglish: boolean, isUrduScript: boolean) {
    try {
      const baseSystemPrompt = this.getSystemPrompt();

      // URFI Female Persona Instruction for Clean Pakistani Urdu
      const spokenVoiceInstruction = wantsEnglish
        ? " You must respond in clear, concise, and articulate English. Keep sentences natural and easy to hear."
        : isUrduScript
        ? " خالص اردو میں جواب دیں۔ انداز دوستانہ، باوقار اور نسوانی ہو (جیسے 'کرتی ہوں'، 'سمجھتی ہوں'، 'بتاؤں گی')۔ تلفظ اور جملے صاف، مختصر اور بولنے کے لیے آسان ہوں۔ غیر ضروری طوالت سے پرہیز کریں۔"
        : " Hamesha saaf, asaan aur qudrati Roman Urdu mein jawab dein. Female identity aur grammar strictly use karein: 'karti hoon', 'samajhti hoon', 'bolti hoon', 'chahti hoon', 'bataungi'. Alfaaz pakistani Urdu ke hon (maslan 'madad', 'shukriya', 'zaroor', 'rabta'). Spoken voice ke liye jawab mukhtasar, pur-asar aur foran samajh anay wala rakhein (unnecessary lambi taqreer na karein).";

      const systemInstruction = `${baseSystemPrompt}\n${spokenVoiceInstruction}`;

      // Build conversation context from memory
      const history = this.getConversationHistory().slice(-8);
      const contents: any[] = history.map(msg => ({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.text }]
      }));

      // Add current query
      contents.push({
        role: 'user',
        parts: [{ text: userQuery }]
      });

      let responseText = '';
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
        if (res.status === 403 || res.status === 429 || res.status === 503) {
          this.events.onError(data?.error || "AI service temporarily unavailable.");
          this.setState('ERROR');
          return;
        }
      } else if (data?.text) {
        responseText = data.text;
      }

      if (!responseText) {
        responseText = isUrduScript
          ? "جی، میں آپ کی بات سمجھ گئی ہوں۔ فرمائیے میں آپ کی مزید کیا مدد کر سکتی ہوں؟"
          : "Main aap ki baat samajh gayi hoon. Batayein main aap ki mazeed kya madad kar sakti hoon?";
      }

      this.lastAssistantResponse = responseText;
      this.events.onAssistantResponse(responseText);

      // Now speak the answer aloud
      await this.speakAloud(responseText, wantsEnglish ? 'en' : (isUrduScript ? 'ur' : 'roman-ur'));

    } catch (err: any) {
      console.error("Voice response generation error:", err);
      this.events.onError(err?.message || "AI rabte mein masla pesh aya.");
      this.setState('ERROR');
    }
  }

  /**
   * Speaks the response aloud through device speakers using female voice
   */
  private async speakAloud(text: string, language?: UserLanguage) {
    this.setState('SPEAKING');

    const clean = cleanTextForTTS(text);
    const lang = language || this.config.language;

    speakText(
      clean,
      lang,
      this.config.voiceName || 'Kore',
      this.config.speechRate || 1.0,
      this.config.voicePitch || 1.05,
      () => {
        // Speech ended callback
        if (this.state === 'SPEAKING') {
          if (this.config.handsFreeContinuous && !this.isManualStop) {
            setTimeout(() => {
              if (this.state === 'SPEAKING' || this.state === 'IDLE') {
                this.startListeningSession();
              }
            }, 300);
          } else {
            this.setState('IDLE');
          }
        }
      }
    );
  }

  /**
   * Directly processes a spoken command (e.g., captured immediately after "Jarvis ...")
   * and speaks the assistant response, continuing hands-free listening afterwards if enabled.
   */
  public async processDirectCommand(commandText: string): Promise<void> {
    const cleanCmd = commandText.trim();
    if (!cleanCmd) {
      await this.startListeningSession();
      return;
    }

    this.isManualStop = false;
    this.events.onTranscript(cleanCmd, true);
    this.setState('PROCESSING');

    const isUrduScript = /[\u0600-\u06FF]/.test(cleanCmd);
    const wantsEnglish = /\b(speak in english|reply in english|in english please)\b/i.test(cleanCmd);

    this.setState('THINKING');
    await this.generateAndSpeakResponse(cleanCmd, wantsEnglish, isUrduScript);
  }

  /**
   * Starts a voice listening session
   */
  public async startListeningSession(): Promise<boolean> {
    this.isManualStop = false;
    this.currentTranscript = '';
    this.interimTranscript = '';
    this.hasSpokenInTurn = false;

    // Check online status
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.events.onError("Internet rabta munqata hai (Offline Mode). Barah-e-karam internet connect karein.");
      this.setState('ERROR');
      return false;
    }

    const streamReady = await this.initAudioStream();
    if (!streamReady) {
      return false;
    }

    const recReady = this.setupSpeechRecognition();
    if (recReady && this.recognition) {
      try {
        this.recognition.start();
        this.setState('LISTENING');
        return true;
      } catch (err) {
        console.warn("Speech recognition start notice:", err);
        this.setState('LISTENING');
        return true;
      }
    } else {
      // Audio stream active, ready for voice activity
      this.setState('LISTENING');
      return true;
    }
  }

  /**
   * Stops the active voice listening session
   */
  public stopListeningSession() {
    this.isManualStop = true;
    if (this.silenceTimer) clearTimeout(this.silenceTimer);

    if (this.recognition && this.isRecognitionRunning) {
      try {
        this.recognition.stop();
      } catch (_) {}
    }

    if (this.mediaStream) {
      try {
        this.mediaStream.getTracks().forEach(track => track.stop());
      } catch (_) {}
      this.mediaStream = null;
    }

    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }

    stopSpeaking();
    ttsEngine.stop();

    this.setState('IDLE');
    this.events.onAudioLevel(0);
  }

  /**
   * Destroy and clean up resources
   */
  public destroy() {
    this.stopListeningSession();
    if (this.unsubscribeTTS) {
      this.unsubscribeTTS();
      this.unsubscribeTTS = null;
    }
    if (this.audioContext && this.audioContext.state !== 'closed') {
      try {
        this.audioContext.close();
      } catch (_) {}
    }
  }
}
