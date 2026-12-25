/**
 * ringtone.ts — Apple × Teenage Engineering Glass Marimba Ringtone Engine
 * Zero external audio assets; pure Web Audio API synthesis:
 *   - Incoming loop: 2.4s crystalline triad E5 -> G#5 -> B5 + low-pass spatial echo
 *   - Accept chime: crisp ascending two-note B5 -> E6
 *   - Decline tone: grounded soft descending E4 -> B3
 */

type AudioStateListener = (info: { ringing: boolean; muted: boolean; autoplayBlocked: boolean }) => void;

const FREQ = {
  B3: 246.94,
  E4: 329.63,
  E5: 659.25,
  GS5: 830.61,
  B5: 987.77,
  E6: 1318.51,
} as const;

class GlassMarimbaRingtone {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private delayNode: DelayNode | null = null;
  private feedbackGain: GainNode | null = null;
  private loopTimer: number | null = null;
  private ringing = false;
  private muted = false;
  private autoplayBlocked = false;
  private listeners = new Set<AudioStateListener>();

  private notify() {
    const snap = {
      ringing: this.ringing,
      muted: this.muted,
      autoplayBlocked: this.autoplayBlocked,
    };
    this.listeners.forEach((fn) => {
      try {
        fn(snap);
      } catch {
        // ignore listener errors
      }
    });
  }

  public subscribe(listener: AudioStateListener): () => void {
    this.listeners.add(listener);
    listener({
      ringing: this.ringing,
      muted: this.muted,
      autoplayBlocked: this.autoplayBlocked,
    });
    return () => {
      this.listeners.delete(listener);
    };
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.28;

      // Low-pass filter for warm glass-marimba body
      this.filterNode = this.ctx.createBiquadFilter();
      this.filterNode.type = 'lowpass';
      this.filterNode.frequency.value = 2800;
      this.filterNode.Q.value = 0.7;

      // Subtle spatial echo loop
      this.delayNode = this.ctx.createDelay(1.0);
      this.delayNode.delayTime.value = 0.26;
      this.feedbackGain = this.ctx.createGain();
      this.feedbackGain.gain.value = 0.24;

      const wetGain = this.ctx.createGain();
      wetGain.gain.value = 0.34;

      this.filterNode.connect(this.masterGain);
      this.filterNode.connect(this.delayNode);
      this.delayNode.connect(this.feedbackGain);
      this.feedbackGain.connect(this.delayNode);
      this.delayNode.connect(wetGain);
      wetGain.connect(this.masterGain);

      this.masterGain.connect(this.ctx.destination);
    }

    return this.ctx;
  }

  private triggerGlassNote(freq: number, startTime: number, duration = 0.68, peakGain = 0.42) {
    const ctx = this.ctx;
    const dest = this.filterNode;
    if (!ctx || !dest) return;

    // Fundamental pure sine (marimba core)
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, startTime);

    // Subtle glassy 2nd/3rd partial shimmer (triangle at 2x frequency, quick decay)
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, startTime);

    const env1 = ctx.createGain();
    env1.gain.setValueAtTime(0.0001, startTime);
    env1.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.012);
    env1.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    const env2 = ctx.createGain();
    env2.gain.setValueAtTime(0.0001, startTime);
    env2.gain.exponentialRampToValueAtTime(peakGain * 0.16, startTime + 0.008);
    env2.gain.exponentialRampToValueAtTime(0.0001, startTime + duration * 0.42);

    osc1.connect(env1);
    osc2.connect(env2);
    env1.connect(dest);
    env2.connect(dest);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + duration + 0.04);
    osc2.stop(startTime + duration * 0.5 + 0.04);
  }

  private playTriadPulse() {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;

    if (ctx.state === 'suspended') {
      ctx.resume()
        .then(() => {
          this.autoplayBlocked = false;
          this.notify();
          if (this.ringing && !this.muted) {
            const t = ctx.currentTime + 0.03;
            this.triggerGlassNote(FREQ.E5, t, 0.72, 0.4);
            this.triggerGlassNote(FREQ.GS5, t + 0.17, 0.76, 0.36);
            this.triggerGlassNote(FREQ.B5, t + 0.34, 0.92, 0.42);
          }
        })
        .catch(() => {
          this.autoplayBlocked = true;
          this.notify();
        });
      return;
    }

    this.autoplayBlocked = false;
    const t = ctx.currentTime + 0.02;
    this.triggerGlassNote(FREQ.E5, t, 0.72, 0.4);
    this.triggerGlassNote(FREQ.GS5, t + 0.17, 0.76, 0.36);
    this.triggerGlassNote(FREQ.B5, t + 0.34, 0.92, 0.42);
  }

  public startRingtone() {
    this.stopRingtone();
    this.ringing = true;
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      this.autoplayBlocked = true;
    }
    this.notify();
    this.playTriadPulse();
    this.loopTimer = window.setInterval(() => {
      if (this.ringing && !this.muted) {
        this.playTriadPulse();
      }
    }, 2400);
  }

  public stopRingtone() {
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    this.ringing = false;
    this.autoplayBlocked = false;
    this.notify();
  }

  public async unlockAndResume(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    try {
      await ctx.resume();
      this.autoplayBlocked = false;
      this.muted = false;
      if (this.masterGain) {
        this.masterGain.gain.setTargetAtTime(0.28, ctx.currentTime, 0.03);
      }
      this.notify();
      if (this.ringing) {
        this.playTriadPulse();
      }
      return true;
    } catch {
      this.autoplayBlocked = true;
      this.notify();
      return false;
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.28, this.ctx.currentTime, 0.03);
    }
    if (!muted && this.ringing) {
      void this.unlockAndResume();
    } else {
      this.notify();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playAcceptChime() {
    this.stopRingtone();
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const run = () => {
      const t = ctx.currentTime + 0.015;
      this.triggerGlassNote(FREQ.B5, t, 0.46, 0.34);
      this.triggerGlassNote(FREQ.E6, t + 0.13, 0.68, 0.38);
    };
    if (ctx.state === 'suspended') {
      ctx.resume().then(run).catch(() => {});
    } else {
      run();
    }
  }

  public playDeclineTone() {
    this.stopRingtone();
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const run = () => {
      const t = ctx.currentTime + 0.015;
      this.triggerGlassNote(FREQ.E4, t, 0.36, 0.28);
      this.triggerGlassNote(FREQ.B3, t + 0.13, 0.52, 0.24);
    };
    if (ctx.state === 'suspended') {
      ctx.resume().then(run).catch(() => {});
    } else {
      run();
    }
  }
}

export const ringtoneEngine = new GlassMarimbaRingtone();
