import React, { useState, useEffect, useRef } from 'react';
import { WakeWordConfig } from '../types';
import { 
  isLocalSpeechRecognitionSupported, 
  POPULAR_WAKE_WORDS, 
  playWakeChime, 
  matchesWakeWord,
  normalizePhrase
} from '../services/wakeWordService';

interface WakeWordSettingsSectionProps {
  config: WakeWordConfig;
  onChangeConfig: (newConfig: WakeWordConfig) => void;
  isListeningNow?: boolean;
  onTestTrigger?: () => void;
  language?: 'ur' | 'en' | 'roman-ur';
}

export const WakeWordSettingsSection: React.FC<WakeWordSettingsSectionProps> = ({
  config,
  onChangeConfig,
  isListeningNow = false,
  language = 'roman-ur'
}) => {
  const [customInput, setCustomInput] = useState(config.phrase);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<'idle' | 'listening' | 'success' | 'miss'>('idle');
  const [lastHeardSpeech, setLastHeardSpeech] = useState<string>('');
  const [testCountdown, setTestCountdown] = useState<number>(0);
  const testRecognitionRef = useRef<any>(null);
  const countdownTimerRef = useRef<any>(null);

  const isSupported = isLocalSpeechRecognitionSupported();

  useEffect(() => {
    setCustomInput(config.phrase);
  }, [config.phrase]);

  // Clean up any ongoing test on unmount
  useEffect(() => {
    return () => {
      stopTest();
    };
  }, []);

  const handleToggleEnable = () => {
    const updated = { ...config, enabled: !config.enabled };
    onChangeConfig(updated);
  };

  const handleApplyPhrase = (phrase: string) => {
    const trimmed = phrase.trim();
    if (!trimmed) return;
    setCustomInput(trimmed);
    onChangeConfig({ ...config, phrase: trimmed });
  };

  const startTest = () => {
    if (!isSupported) return;
    stopTest();

    setIsTesting(true);
    setTestResult('listening');
    setLastHeardSpeech('');
    setTestCountdown(8);

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) return;

    try {
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = language === 'ur' ? 'ur-PK' : 'en-IN';

      rec.onresult = (event: any) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          transcript += event.results[i][0].transcript;
        }
        setLastHeardSpeech(transcript);

        if (matchesWakeWord(transcript, config.phrase, config.sensitivity)) {
          setTestResult('success');
          if (config.playChime) playWakeChime();
          stopTest(true);
        }
      };

      rec.onerror = (e: any) => {
        console.warn('Wake word test error:', e);
      };

      rec.start();
      testRecognitionRef.current = rec;

      // Countdown interval
      countdownTimerRef.current = setInterval(() => {
        setTestCountdown(prev => {
          if (prev <= 1) {
            clearInterval(countdownTimerRef.current);
            stopTest(false);
            setTestResult(curr => curr === 'success' ? 'success' : 'miss');
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } catch (err) {
      console.warn('Could not start test speech recognizer:', err);
      setIsTesting(false);
      setTestResult('idle');
    }
  };

  const stopTest = (preserveResult = false) => {
    if (testRecognitionRef.current) {
      try {
        testRecognitionRef.current.stop();
      } catch (_) {}
      testRecognitionRef.current = null;
    }
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setIsTesting(false);
    if (!preserveResult) {
      setTestCountdown(0);
    }
  };

  return (
    <section className="space-y-4 pt-4 border-t border-[var(--urfi-border-subtle)]">
      {/* Header and Toggle */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${config.enabled ? 'bg-emerald-400 animate-ping' : 'bg-zinc-600'}`} />
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <h3 className="text-xs text-[var(--urfi-accent)] tracking-wider uppercase font-bold flex items-center gap-1.5">
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-[var(--urfi-accent)]">
                  <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                  <line x1="12" y1="19" x2="12" y2="22"/>
                </svg>
                Wake Word Trigger (Opt-In)
              </h3>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--urfi-accent-soft)] text-[var(--urfi-accent)] font-mono">
                Mic Permission Required
              </span>
            </div>
            <span className="text-[11px] text-[var(--urfi-text-muted)] mt-0.5">
              Default band rehta hai — sirf Mic permission aur aap ke opt-in ke baad "Hey Urfi" sunegi
            </span>
          </div>
        </div>

        {/* Switch */}
        <button
          type="button"
          onClick={handleToggleEnable}
          disabled={!isSupported}
          className={`w-11 h-6 rounded-full transition-all relative p-0.5 shrink-0 cursor-pointer ${
            !isSupported
              ? 'opacity-40 cursor-not-allowed bg-zinc-800'
              : config.enabled
                ? 'bg-[var(--urfi-accent)] shadow-[0_0_12px_var(--theme-glow)]'
                : 'bg-zinc-800 hover:bg-zinc-700'
          }`}
          title={!isSupported ? 'Browser does not support local speech recognition' : 'Toggle wake word listener'}
          aria-label="Toggle Wake Word"
        >
          <div
            className={`w-5 h-5 rounded-full bg-white transition-all shadow-md transform ${
              config.enabled ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      {/* Browser Support Alert */}
      {!isSupported && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[10px] flex items-start gap-2.5">
          <span className="text-sm shrink-0">⚠️</span>
          <div className="space-y-1">
            <div className="font-bold">Local Speech Recognition Unavailable</div>
            <p className="text-amber-200/70 text-[10px] leading-relaxed">
              Is browser mein continuous wake-word speech recognition available nahi hai. Android Chrome ya Android APK mein yeh feature chal sakta hai; abhi aap central Voice button use kar sakte hain.
            </p>
          </div>
        </div>
      )}

      {/* Main Configuration Card when enabled or available */}
      {isSupported && (
        <div className={`space-y-4 rounded-2xl p-3.5 border transition-all ${
          config.enabled
            ? 'bg-[var(--urfi-surface)] border-[var(--urfi-accent)]/40 shadow-inner'
            : 'bg-[var(--urfi-surface)] border-[var(--urfi-border)] opacity-85'
        }`}>
          {/* Custom Trigger Phrase Input */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[10px] text-[var(--urfi-accent)] font-bold uppercase tracking-wider flex items-center gap-1.5">
                <span>Custom Trigger Phrase</span>
                <span className="text-[var(--urfi-text-muted)] font-normal text-[9px]">(Urdu / Roman Urdu / English)</span>
              </label>
              <span className="text-[9px] text-[var(--urfi-text-muted)] font-mono">
                Active: <span className="text-[var(--urfi-accent)] font-bold">"{config.phrase}"</span>
              </span>
            </div>

            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleApplyPhrase(customInput);
                  }}
                  placeholder="e.g., Hey Urfi, Suno Urfi, Jarvis..."
                  className="w-full bg-[var(--urfi-input)] border border-[var(--urfi-border)] rounded-xl px-3 py-2 text-xs font-mono text-[var(--urfi-text)] focus:outline-none focus:border-[var(--urfi-accent)] transition-all placeholder:text-[var(--urfi-text-muted)]"
                />
                {customInput && customInput !== config.phrase && (
                  <span className="absolute right-2.5 top-2.5 text-[9px] text-amber-400 font-mono">
                    Unsaved
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => handleApplyPhrase(customInput)}
                disabled={!customInput.trim() || customInput.trim() === config.phrase}
                className="px-3.5 py-2 rounded-xl bg-[var(--urfi-accent)] hover:bg-[var(--urfi-accent-hover)] disabled:opacity-40 text-[var(--urfi-accent-contrast)] text-[10px] font-bold tracking-wider uppercase transition-all active:scale-95 shrink-0 cursor-pointer"
              >
                Save
              </button>
            </div>
          </div>

          {/* Quick Presets */}
          <div>
            <div className="text-[9px] text-[var(--urfi-text-muted)] uppercase font-bold mb-1.5">
              Quick Suggestions (Tayyar Alfaaz)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {POPULAR_WAKE_WORDS.map((item) => {
                const isActive = normalizePhrase(config.phrase) === normalizePhrase(item.phrase);
                return (
                  <button
                    type="button"
                    key={item.phrase}
                    onClick={() => handleApplyPhrase(item.phrase)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-mono transition-all flex items-center gap-1.5 border cursor-pointer ${
                      isActive
                        ? 'bg-[var(--urfi-accent-soft)] border-[var(--urfi-accent)] text-[var(--urfi-text)] shadow-sm'
                        : 'bg-[var(--urfi-card)] border-[var(--urfi-border)] text-[var(--urfi-text-muted)] hover:border-[var(--urfi-accent)]/50 hover:text-[var(--urfi-text)]'
                    }`}
                  >
                    <span>{item.label}</span>
                    <span className={`text-[8px] px-1 py-0.2 rounded ${
                      isActive ? 'bg-[var(--urfi-accent)]/20 text-[var(--urfi-accent)]' : 'bg-white/5 text-[var(--urfi-text-muted)]'
                    }`}>
                      {item.tag}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sensitivity & Matching Behavior */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--urfi-border-subtle)]">
            <div>
              <label className="text-[9px] text-[var(--urfi-text-muted)] uppercase font-bold mb-1 block">
                Detection Sensitivity
              </label>
              <div className="grid grid-cols-3 gap-1">
                {(['loose', 'standard', 'strict'] as const).map((mode) => (
                  <button
                    type="button"
                    key={mode}
                    onClick={() => onChangeConfig({ ...config, sensitivity: mode })}
                    className={`py-1.5 text-[10px] uppercase font-bold rounded-lg border transition-all cursor-pointer ${
                      config.sensitivity === mode
                        ? 'bg-[var(--urfi-accent-soft)] border-[var(--urfi-accent)] text-[var(--urfi-accent)] shadow-sm'
                        : 'bg-[var(--urfi-card)] border-[var(--urfi-border)] text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)]'
                    }`}
                  >
                    {mode === 'loose' ? 'Phonetic' : mode === 'standard' ? 'Standard' : 'Strict'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[9px] text-[var(--urfi-text-muted)] uppercase font-bold mb-1 block">
                Sound Feedback (Chime)
              </label>
              <div className="flex items-center justify-between p-1.5 px-2.5 rounded-lg bg-[var(--urfi-card)] border border-[var(--urfi-border)]">
                <span className="text-[10px] text-[var(--urfi-text)]">Play Sci-Fi Chime</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => playWakeChime()}
                    className="text-[9px] text-[var(--urfi-accent)] hover:underline p-0.5 uppercase cursor-pointer"
                    title="Preview Chime Sound"
                  >
                    Audition
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeConfig({ ...config, playChime: !config.playChime })}
                    className={`w-8 h-4 rounded-full transition-all relative cursor-pointer ${
                      config.playChime ? 'bg-[var(--urfi-accent)]' : 'bg-zinc-700'
                    }`}
                    aria-label="Toggle Play Chime"
                  >
                    <div className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all ${
                      config.playChime ? 'left-4' : 'left-0.5'
                    }`} />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Trigger Action */}
          <div className="flex items-center justify-between pt-2 border-t border-[var(--urfi-border-subtle)]">
            <div className="flex flex-col">
              <span className="text-[10px] text-[var(--urfi-accent)] font-bold uppercase tracking-wider">
                Action on Wake Word
              </span>
              <span className="text-[10px] text-[var(--urfi-text-muted)]">
                Automatically initiate real-time Live Voice call
              </span>
            </div>
            <button
              type="button"
              onClick={() => onChangeConfig({ ...config, autoConnectLive: !config.autoConnectLive })}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold uppercase border transition-all cursor-pointer ${
                config.autoConnectLive
                  ? 'bg-[var(--urfi-accent-soft)] text-[var(--urfi-accent)] border-[var(--urfi-accent)]/40'
                  : 'bg-[var(--urfi-card)] text-[var(--urfi-text-muted)] border-[var(--urfi-border)]'
              }`}
            >
              {config.autoConnectLive ? 'Auto Live Call' : 'Alert Only'}
            </button>
          </div>

          {/* Live Microphone Audition / Test Box */}
          <div className="pt-2 border-t border-[var(--urfi-border-subtle)]">
            <div className="p-3 rounded-xl bg-[var(--urfi-input)] border border-[var(--urfi-border)] space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${
                    isTesting ? 'bg-rose-500 animate-ping' : isListeningNow ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-600'
                  }`} />
                  <span className="text-[10px] text-[var(--urfi-accent)] font-bold uppercase font-mono">
                    {isTesting ? `Say "${config.phrase}" (${testCountdown}s)` : 'Wake Word Test Bench'}
                  </span>
                </div>

                {!isTesting ? (
                  <button
                    type="button"
                    onClick={startTest}
                    className="px-2.5 py-1 rounded-lg bg-[var(--urfi-accent-soft)] hover:bg-[var(--urfi-accent)]/25 text-[var(--urfi-accent)] border border-[var(--urfi-accent)]/40 text-[10px] font-bold uppercase tracking-wider transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="5 3 19 12 5 21 5 3"/>
                    </svg>
                    Test Wake Word
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => stopTest()}
                    className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer"
                  >
                    Stop Test
                  </button>
                )}
              </div>

              {/* Live Wave Feedback during test */}
              {isTesting && (
                <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[var(--urfi-card)] border border-rose-500/20">
                  <div className="flex items-center gap-1">
                    <span className="w-1 h-3 bg-rose-400 rounded-full animate-pulse" />
                    <span className="w-1 h-5 bg-rose-400 rounded-full animate-pulse delay-75" />
                    <span className="w-1 h-2 bg-rose-400 rounded-full animate-pulse delay-150" />
                    <span className="w-1 h-4 bg-rose-400 rounded-full animate-pulse delay-100" />
                    <span className="text-[10px] text-rose-300 font-mono ml-1">Listening locally...</span>
                  </div>
                  {lastHeardSpeech && (
                    <span className="text-[10px] text-[var(--urfi-text-muted)] truncate max-w-[140px] font-mono italic">
                      "{lastHeardSpeech}"
                    </span>
                  )}
                </div>
              )}

              {/* Test Outcomes */}
              {testResult === 'success' && (
                <div className="p-2 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[10px] flex items-center gap-2">
                  <span className="text-emerald-400 font-bold text-xs">✓ Verified:</span>
                  <span>Trigger phrase matched perfectly! Urfi detected "{config.phrase}".</span>
                </div>
              )}

              {testResult === 'miss' && (
                <div className="p-2 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[10px] flex items-center gap-2">
                  <span>⏱️ Timed out without trigger phrase. Try pronouncing clearly or select "Phonetic" sensitivity.</span>
                </div>
              )}

              {/* Status Note */}
              <div className="flex items-center justify-between text-[9px] text-[var(--urfi-text-muted)] font-mono pt-1">
                <span>Standby Audio: Local browser only (No Cloud Recording)</span>
                <span className={config.enabled ? 'text-[var(--urfi-accent)]' : 'text-zinc-500'}>
                  {config.enabled ? '● Ready on Standby' : '○ Standby Inactive'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default WakeWordSettingsSection;
