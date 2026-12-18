/**
 * URFI AI — Futuristic Sci-Fi Sound Effects Engine
 *
 * Synthesizes clean, low-latency sci-fi UI & Live Voice session audio cues
 * via the browser Web Audio API without external audio file dependencies.
 */

const SFX_STORAGE_KEY = 'urfi_sfx_enabled';

class SoundEffectsService {
  private ctx: AudioContext | null = null;
  private enabled: boolean = true;
  private lastTapAt = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(SFX_STORAGE_KEY);
        if (stored === 'false') {
          this.enabled = false;
        }
      } catch (_) {}
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(SFX_STORAGE_KEY, String(next));
      } catch (_) {}
    }
  }

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined' || !this.enabled) return null;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return null;

      if (!this.ctx || this.ctx.state === 'closed') {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch (_) {
      return null;
    }
  }

  /**
   * Subtle crisp sci-fi micro-tap for standard buttons & navigation actions.
   */
  public playButtonTap(): void {
    const nowMs = Date.now();
    if (nowMs - this.lastTapAt < 40) return;
    this.lastTapAt = nowMs;

    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const t = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1240, t);
      osc.frequency.exponentialRampToValueAtTime(1780, t + 0.036);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.065, t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.048);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.052);

      const overtone = ctx.createOscillator();
      const overGain = ctx.createGain();
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(2480, t);
      overtone.frequency.exponentialRampToValueAtTime(3100, t + 0.024);

      overGain.gain.setValueAtTime(0.0001, t);
      overGain.gain.linearRampToValueAtTime(0.022, t + 0.003);
      overGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);

      overtone.connect(overGain);
      overGain.connect(ctx.destination);
      overtone.start(t);
      overtone.stop(t + 0.034);
    } catch (_) {}
  }

  /**
   * Crisp futuristic toggle switch chirp (ascending for active, descending for inactive).
   */
  public playToggleTap(active = true): void {
    const nowMs = Date.now();
    if (nowMs - this.lastTapAt < 40) return;
    this.lastTapAt = nowMs;

    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      if (active) {
        osc.frequency.setValueAtTime(760, t);
        osc.frequency.exponentialRampToValueAtTime(1320, t + 0.065);
      } else {
        osc.frequency.setValueAtTime(1180, t);
        osc.frequency.exponentialRampToValueAtTime(680, t + 0.065);
      }

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.07, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.085);
    } catch (_) {}
  }

  /**
   * Futuristic sci-fi neural uplink sequence when starting Live Voice Session.
   */
  public playVoiceStart(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const t = ctx.currentTime;

      const subOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      subOsc.type = 'triangle';
      subOsc.frequency.setValueAtTime(175, t);
      subOsc.frequency.exponentialRampToValueAtTime(350, t + 0.16);
      subGain.gain.setValueAtTime(0.0001, t);
      subGain.gain.linearRampToValueAtTime(0.09, t + 0.03);
      subGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      subOsc.connect(subGain);
      subGain.connect(ctx.destination);
      subOsc.start(t);
      subOsc.stop(t + 0.26);

      const notes = [
        { freq: 659.25, offset: 0.01, dur: 0.14, gain: 0.095 },
        { freq: 987.77, offset: 0.075, dur: 0.16, gain: 0.105 },
        { freq: 1318.51, offset: 0.145, dur: 0.26, gain: 0.11 },
      ];

      notes.forEach(({ freq, offset, dur, gain: peak }) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq * 0.94, t + offset);
        osc.frequency.exponentialRampToValueAtTime(freq, t + offset + 0.045);

        g.gain.setValueAtTime(0.0001, t + offset);
        g.gain.linearRampToValueAtTime(peak, t + offset + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0001, t + offset + dur);

        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t + offset);
        osc.stop(t + offset + dur + 0.02);
      });
    } catch (_) {}
  }

  /**
   * Futuristic sci-fi neural downlink sequence when stopping/ending Live Voice Session.
   */
  public playVoiceStop(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const t = ctx.currentTime;

      const notes = [
        { freq: 987.77, endFreq: 740, offset: 0.0, dur: 0.13, gain: 0.095 },
        { freq: 659.25, endFreq: 440, offset: 0.07, dur: 0.16, gain: 0.09 },
        { freq: 392.0, endFreq: 220, offset: 0.14, dur: 0.24, gain: 0.08 },
      ];

      notes.forEach(({ freq, endFreq, offset, dur, gain: peak }) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t + offset);
        osc.frequency.exponentialRampToValueAtTime(endFreq, t + offset + dur);

        g.gain.setValueAtTime(0.0001, t + offset);
        g.gain.linearRampToValueAtTime(peak, t + offset + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + offset + dur);

        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t + offset);
        osc.stop(t + offset + dur + 0.02);
      });

      const lockOsc = ctx.createOscillator();
      const lockGain = ctx.createGain();
      lockOsc.type = 'triangle';
      lockOsc.frequency.setValueAtTime(280, t + 0.18);
      lockOsc.frequency.exponentialRampToValueAtTime(120, t + 0.31);
      lockGain.gain.setValueAtTime(0.0001, t + 0.18);
      lockGain.gain.linearRampToValueAtTime(0.06, t + 0.195);
      lockGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);

      lockOsc.connect(lockGain);
      lockGain.connect(ctx.destination);
      lockOsc.start(t + 0.18);
      lockOsc.stop(t + 0.33);
    } catch (_) {}
  }
}

export const sfxEngine = new SoundEffectsService();
