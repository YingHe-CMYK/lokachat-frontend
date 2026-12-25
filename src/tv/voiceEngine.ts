/**
 * voiceEngine.ts — Natural Human Voice Engine for LokaChat (Broadcast & Live Voice Room)
 *
 * Guarantees:
 *  1. Hard blacklist of ALL macOS / OS novelty, robotic, and eerie voices
 *     (Albert, Bad News, Bahh, Bells, Boing, Bubbles, Cellos, Deranged, Fred, Good News,
 *      Hysterical, Jester, Organ, Ralph, Superstar, Trinoids, Whisper, Wobble, Zarvox,
 *      Eddy, Flo, Grandma, Grandpa, Reed, Rocko, Sandy, Shelley, Junior, Kathy).
 *  2. Strict natural human whitelist priority:
 *     Chrome Neural (Google US English, Google UK English Female/Male)
 *     > macOS HD Human (Samantha, Daniel, Karen, Moira, Serena, Alex, Ava, Allison, Zoe, Aaron, Nicky, Tessa).
 *  3. Natural human vocal bounds strictly clamped: pitch [0.97, 1.04], rate [0.96, 1.02].
 *  4. Sequential zero-overlap speech queue with real-time speaker halo callbacks & <150ms interruption.
 */

export interface VoiceProfile {
  pitch: number;
  rate: number;
  voiceHint?: 'male' | 'female';
  preferredVoices?: string[];
}

export interface QueuedSpeechTurn {
  id: string;
  speakerName: string;
  text: string;
  voice?: VoiceProfile;
  onStart?: () => void;
  onEnd?: () => void;
}

type EngineStateListener = (state: {
  enabled: boolean;
  speaking: boolean;
  currentSpeaker: string | null;
}) => void;

const NOVELTY_VOICE_BLACKLIST = [
  'albert',
  'bad news',
  'bahh',
  'bells',
  'boing',
  'bubbles',
  'cellos',
  'deranged',
  'fred',
  'good news',
  'hysterical',
  'jester',
  'organ',
  'ralph',
  'superstar',
  'trinoids',
  'whisper',
  'wobble',
  'zarvox',
  'eddy',
  'flo',
  'grandma',
  'grandpa',
  'reed',
  'rocko',
  'sandy',
  'shelley',
  'junior',
  'kathy',
] as const;

const NATURAL_FEMALE_WHITELIST = [
  'Google US English',
  'Google UK English Female',
  'Samantha',
  'Ava',
  'Allison',
  'Zoe',
  'Karen',
  'Moira',
  'Serena',
  'Nicky',
  'Tessa',
];

const NATURAL_MALE_WHITELIST = [
  'Google UK English Male',
  'Google US English',
  'Daniel',
  'Alex',
  'Aaron',
  'Samantha',
  'Karen',
];

const ALL_NATURAL_WHITELIST = [
  'Google US English',
  'Google UK English Female',
  'Google UK English Male',
  'Samantha',
  'Daniel',
  'Karen',
  'Moira',
  'Serena',
  'Alex',
  'Ava',
  'Allison',
  'Zoe',
  'Aaron',
  'Nicky',
  'Tessa',
];

function clampPitch(raw: number | undefined): number {
  const val = typeof raw === 'number' && Number.isFinite(raw) ? raw : 1.0;
  return Math.max(0.97, Math.min(1.04, Number(val.toFixed(2))));
}

function clampRate(raw: number | undefined): number {
  const val = typeof raw === 'number' && Number.isFinite(raw) ? raw : 0.99;
  return Math.max(0.96, Math.min(1.02, Number(val.toFixed(2))));
}

function isBlacklistedVoice(voiceName: string): boolean {
  const lower = voiceName.toLowerCase();
  return NOVELTY_VOICE_BLACKLIST.some((bad) => lower.includes(bad));
}

class LiveVoiceEngine {
  private enabled = true;
  private queue: QueuedSpeechTurn[] = [];
  private activeTurn: QueuedSpeechTurn | null = null;
  private watchdogTimer: number | null = null;
  private cachedVoices: SpeechSynthesisVoice[] = [];
  private listeners = new Set<EngineStateListener>();
  private audioCtx: AudioContext | null = null;
  private sessionEpoch = 0;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.refreshVoices();
      try {
        window.speechSynthesis.addEventListener('voiceschanged', () => this.refreshVoices());
      } catch {
        window.speechSynthesis.onvoiceschanged = () => this.refreshVoices();
      }
    }
  }

  private refreshVoices() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const voices = window.speechSynthesis.getVoices();
      if (voices && voices.length > 0) {
        this.cachedVoices = voices;
      }
    } catch {
      // ignore
    }
  }

  private notify() {
    const snap = {
      enabled: this.enabled,
      speaking: Boolean(this.activeTurn),
      currentSpeaker: this.activeTurn?.speakerName || null,
    };
    this.listeners.forEach((fn) => {
      try {
        fn(snap);
      } catch {
        // ignore
      }
    });
  }

  public subscribe(listener: EngineStateListener): () => void {
    this.listeners.add(listener);
    listener({
      enabled: this.enabled,
      speaking: Boolean(this.activeTurn),
      currentSpeaker: this.activeTurn?.speakerName || null,
    });
    return () => {
      this.listeners.delete(listener);
    };
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean) {
    this.enabled = next;
    if (!next) {
      this.interruptImmediately();
    } else {
      this.notify();
    }
  }

  /**
   * Subtle 110ms warm harmonic connect tone unlocked inside user click gesture.
   */
  public playConnectChime() {
    if (!this.enabled || typeof window === 'undefined') return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.audioCtx) {
        this.audioCtx = new AudioCtx();
      }
      const ctx = this.audioCtx;
      const run = () => {
        const now = ctx.currentTime + 0.008;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now); // C5
        osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.065); // E5 warm third
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.08, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.115);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.12);
      };
      if (ctx.state === 'suspended') {
        void ctx.resume().then(run).catch(() => {});
      } else {
        run();
      }
    } catch {
      // ignore
    }
  }

  /**
   * Immediately silences current speaker & clears queued turns (< 150ms).
   */
  public interruptImmediately() {
    this.sessionEpoch += 1;
    if (this.watchdogTimer !== null) {
      window.clearTimeout(this.watchdogTimer);
      this.watchdogTimer = null;
    }
    const prev = this.activeTurn;
    this.activeTurn = null;
    this.queue = [];
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    if (prev) {
      try {
        prev.onEnd?.();
      } catch {
        // ignore
      }
    }
    this.notify();
  }

  public startRoomSession() {
    this.interruptImmediately();
    this.enabled = true;
    this.refreshVoices();
    this.playConnectChime();
    this.notify();
  }

  public stopRoomSession() {
    this.interruptImmediately();
  }

  /**
   * Pick the most natural English human voice while strictly rejecting all novelty/robotic voices.
   */
  public pickNaturalVoice(profile?: VoiceProfile): SpeechSynthesisVoice | null {
    if (this.cachedVoices.length === 0) {
      this.refreshVoices();
    }
    // Filter strictly to English voices that are NOT in the novelty/robotic blacklist
    const safeEnglish = this.cachedVoices.filter((v) => {
      const langOk = (v.lang || '').toLowerCase().startsWith('en');
      if (!langOk) return false;
      return !isBlacklistedVoice(v.name || '');
    });
    if (safeEnglish.length === 0) return null;

    const hintList =
      profile?.voiceHint === 'female' ? NATURAL_FEMALE_WHITELIST : NATURAL_MALE_WHITELIST;
    const candidates = [
      ...(profile?.preferredVoices || []),
      ...hintList,
      ...ALL_NATURAL_WHITELIST,
    ];

    for (const target of candidates) {
      if (isBlacklistedVoice(target)) continue;
      const lower = target.toLowerCase();
      // Exact match first, then substring match (handles "Samantha (Enhanced)" etc.)
      const exact = safeEnglish.find((v) => v.name.toLowerCase() === lower);
      if (exact) return exact;
      const partial = safeEnglish.find((v) => v.name.toLowerCase().includes(lower));
      if (partial) return partial;
    }

    // Last resort: prefer non-compact / local natural voice, never a blacklisted voice
    return safeEnglish.find((v) => /enhanced|premium|natural|neural/i.test(v.name)) || safeEnglish[0] || null;
  }

  /**
   * Speaks a single warm natural broadcast line using the exact same natural voice whitelist.
   */
  public speakBroadcastLine(text: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-US';
      utter.pitch = 1.01;
      utter.rate = 0.99;
      utter.volume = 1.0;
      const voice = this.pickNaturalVoice({
        pitch: 1.01,
        rate: 0.99,
        voiceHint: 'female',
        preferredVoices: NATURAL_FEMALE_WHITELIST,
      });
      if (voice) utter.voice = voice;
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore
    }
  }

  public stopBroadcastSpeech() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  public enqueueTurn(turn: Omit<QueuedSpeechTurn, 'id'>): string {
    const id = `utt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const fullTurn: QueuedSpeechTurn = { ...turn, id };
    if (!this.enabled) {
      return id;
    }
    this.queue.push(fullTurn);
    if (!this.activeTurn) {
      this.pumpNext();
    }
    return id;
  }

  private pumpNext() {
    if (this.activeTurn || this.queue.length === 0 || !this.enabled) {
      this.notify();
      return;
    }

    const turn = this.queue.shift()!;
    this.activeTurn = turn;
    const epoch = this.sessionEpoch;
    this.notify();

    const finishTurn = () => {
      if (this.sessionEpoch !== epoch) return;
      if (this.watchdogTimer !== null) {
        window.clearTimeout(this.watchdogTimer);
        this.watchdogTimer = null;
      }
      if (this.activeTurn?.id === turn.id) {
        this.activeTurn = null;
        try {
          turn.onEnd?.();
        } catch {
          // ignore
        }
        this.notify();
        window.setTimeout(() => {
          if (this.sessionEpoch === epoch) {
            this.pumpNext();
          }
        }, 280);
      }
    };

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      turn.onStart?.();
      this.watchdogTimer = globalThis.setTimeout(
        finishTurn,
        Math.min(4200, Math.max(1600, turn.text.length * 36)),
      ) as unknown as number;
      return;
    }

    try {
      const utter = new SpeechSynthesisUtterance(turn.text);
      utter.lang = 'en-US';
      utter.pitch = clampPitch(turn.voice?.pitch);
      utter.rate = clampRate(turn.voice?.rate);
      utter.volume = 1.0;

      const selectedVoice = this.pickNaturalVoice(turn.voice);
      if (selectedVoice) {
        utter.voice = selectedVoice;
      }

      let started = false;
      utter.onstart = () => {
        if (this.sessionEpoch !== epoch) return;
        started = true;
        try {
          turn.onStart?.();
        } catch {
          // ignore
        }
        this.notify();
      };

      utter.onend = () => {
        finishTurn();
      };

      utter.onerror = () => {
        finishTurn();
      };

      try {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
      } catch {
        // ignore
      }

      window.speechSynthesis.speak(utter);

      window.setTimeout(() => {
        if (!started && this.sessionEpoch === epoch && this.activeTurn?.id === turn.id) {
          started = true;
          try {
            turn.onStart?.();
          } catch {
            // ignore
          }
          this.notify();
        }
      }, 140);

      const estMs = Math.min(18000, Math.max(3600, turn.text.length * 74));
      this.watchdogTimer = window.setTimeout(finishTurn, estMs);
    } catch {
      turn.onStart?.();
      this.watchdogTimer = window.setTimeout(finishTurn, 2600);
    }
  }
}

export const voiceEngine = new LiveVoiceEngine();

/**
 * Resolve a warm, natural voice profile within [0.97..1.04] pitch & [0.96..1.02] rate.
 */
export function resolveVoiceProfile(
  speakerKey: string,
  speakerName: string,
  custom?: VoiceProfile,
): VoiceProfile {
  if (custom) {
    return {
      ...custom,
      pitch: clampPitch(custom.pitch),
      rate: clampRate(custom.rate),
    };
  }
  if (speakerKey === 'twin') {
    return {
      pitch: 1.02,
      rate: 1.0,
      voiceHint: 'female',
      preferredVoices: ['Google US English', 'Samantha', 'Ava', 'Serena', 'Karen'],
    };
  }
  let hash = 0;
  for (let i = 0; i < speakerName.length; i++) {
    hash = (hash * 31 + speakerName.charCodeAt(i)) | 0;
  }
  const abs = Math.abs(hash);
  const femaleNames = /(gauri|sherry|marie|ada|nora|lyra|sora|alice|sarah|elena|claire)/i;
  const isFemale = femaleNames.test(speakerName);
  return {
    pitch: clampPitch(isFemale ? 1.01 + (abs % 4) * 0.01 : 0.97 + (abs % 4) * 0.01),
    rate: clampRate(0.97 + (abs % 5) * 0.01),
    voiceHint: isFemale ? 'female' : 'male',
    preferredVoices: isFemale ? NATURAL_FEMALE_WHITELIST : NATURAL_MALE_WHITELIST,
  };
}
