import React, { useEffect, useState } from 'react';
import {
  sendAuthCode,
  updateAuthTwin,
  verifyAuthCode,
} from '../api/platform';
import {
  IconArrowRight,
  IconCheck,
  IconLock,
  IconMail,
  IconSpark,
  LokaBrandMark,
} from './Icons';
import { ParticleOrb } from './ParticleOrb';

export const JOURNEY_STORAGE_KEY = 'loka.web.journey.v1';

export interface LokaJourneyProfile {
  accountId: string;
  email?: string;
  username?: string;
  name: string; // 1:1 Twin name (compatible with ExperienceIdentity.tsx)
  twinId?: string;
  sessionToken?: string;
  identityMode?: 'platform' | 'local' | 'privy';
  onboardedAt?: number;
}

const TWIN_SUGGESTIONS = ['Nora', 'Atlas', 'Sora', 'Lyra'] as const;

export function readJourneyProfile(): LokaJourneyProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(JOURNEY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LokaJourneyProfile>;
    if (parsed && typeof parsed === 'object' && parsed.accountId && parsed.name && parsed.name.trim()) {
      return {
        accountId: String(parsed.accountId),
        email: typeof parsed.email === 'string' ? parsed.email : undefined,
        username: typeof parsed.username === 'string' ? parsed.username : undefined,
        name: parsed.name.trim(),
        twinId: typeof parsed.twinId === 'string' ? parsed.twinId : undefined,
        sessionToken: typeof parsed.sessionToken === 'string' ? parsed.sessionToken : undefined,
        identityMode: parsed.identityMode || 'platform',
        onboardedAt: typeof parsed.onboardedAt === 'number' ? parsed.onboardedAt : Date.now(),
      };
    }
  } catch {
    // ignore malformed storage
  }
  return null;
}

export function writeJourneyProfile(profile: LokaJourneyProfile) {
  if (typeof window === 'undefined') return;
  try {
    const existingRaw = window.localStorage.getItem(JOURNEY_STORAGE_KEY);
    const existing = existingRaw ? (JSON.parse(existingRaw) as Record<string, unknown>) : {};
    const merged = {
      ...existing,
      ...profile,
    };
    window.localStorage.setItem(JOURNEY_STORAGE_KEY, JSON.stringify(merged));
    window.localStorage.setItem('lokachat_twin_name', profile.name);
  } catch {
    // ignore storage quota errors
  }
}

export function clearJourneyProfile() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(JOURNEY_STORAGE_KEY);
  } catch {
    // ignore
  }
}

interface OnboardingGateProps {
  onComplete: (profile: LokaJourneyProfile) => void;
}

export const OnboardingGate: React.FC<OnboardingGateProps> = ({ onComplete }) => {
  // Check if user already signed in (has accountId) but hasn't named their Twin yet
  const [step, setStep] = useState<1 | 2>(() => {
    try {
      const raw = window.localStorage.getItem(JOURNEY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<LokaJourneyProfile>;
        if (parsed.accountId && !parsed.name?.trim()) return 2;
      }
    } catch {
      // ignore
    }
    return 1;
  });

  // Step 1 state
  const [email, setEmail] = useState<string>(() => {
    try {
      const raw = window.localStorage.getItem(JOURNEY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<LokaJourneyProfile>;
        if (parsed.email) return parsed.email;
      }
    } catch {
      // ignore
    }
    return '';
  });
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [codeFromBackend, setCodeFromBackend] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [privyReady, setPrivyReady] = useState(false);

  // Verified session data carried into Step 2
  const [verifiedAccount, setVerifiedAccount] = useState<{
    accountId: string;
    email: string;
    username?: string;
    sessionToken?: string;
    identityMode: 'platform' | 'local';
  } | null>(() => {
    try {
      const raw = window.localStorage.getItem(JOURNEY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<LokaJourneyProfile>;
        if (parsed.accountId) {
          return {
            accountId: parsed.accountId,
            email: parsed.email || '',
            username: parsed.username,
            sessionToken: parsed.sessionToken,
            identityMode: parsed.identityMode === 'local' ? 'local' : 'platform',
          };
        }
      }
    } catch {
      // ignore
    }
    return null;
  });

  // Step 2 state
  const [twinDraft, setTwinDraft] = useState<string>(() => {
    try {
      const saved = window.localStorage.getItem('lokachat_twin_name');
      return saved && saved.trim() ? saved.trim() : '';
    } catch {
      return '';
    }
  });

  // Check if Privy cloud auth is configured (/api/config -> { ready: true })
  useEffect(() => {
    let alive = true;
    fetch('/api/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((cfg: { ready?: boolean } | null) => {
        if (alive && cfg?.ready === true) {
          setPrivyReady(true);
        }
      })
      .catch(() => {
        // leave false
      });
    return () => {
      alive = false;
    };
  }, []);

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await sendAuthCode(cleanEmail);
      if (!res.ok) {
        setError(res.message || 'Could not send verification code. Please retry.');
        return;
      }
      setCodeSent(true);
      setDevCode(res.devCode || null);
      setCodeFromBackend(res.fromBackend);
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim();
    if (!cleanCode) {
      setError('Enter the 6-digit verification code.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await verifyAuthCode(email, cleanCode);
      if (!res.ok) {
        setError(res.error || 'Verification failed. Please retry.');
        return;
      }
      const acct = {
        accountId: res.accountId,
        email: res.email,
        username: res.username || res.email.split('@')[0],
        sessionToken: res.sessionToken,
        identityMode: (res.fromBackend ? 'platform' : 'local') as 'platform' | 'local',
      };
      setVerifiedAccount(acct);

      // Persist partial sign-in state immediately so Step 2 survives refresh
      try {
        window.localStorage.setItem(
          JOURNEY_STORAGE_KEY,
          JSON.stringify({
            accountId: acct.accountId,
            email: acct.email,
            username: acct.username,
            sessionToken: acct.sessionToken,
            identityMode: acct.identityMode,
          }),
        );
      } catch {
        // ignore
      }

      if (res.twinName && !twinDraft) {
        setTwinDraft(res.twinName);
      }
      setStep(2);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateTwin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = twinDraft.trim();
    if (!cleanName) {
      setError('Give your 1:1 AI Twin a name to continue.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const acct = verifiedAccount || {
        accountId: `local_${Date.now().toString(36)}`,
        email: email.trim() || 'founder@lokachat.ai',
        username: (email.trim() || 'founder').split('@')[0],
        identityMode: 'local' as const,
      };
      const res = await updateAuthTwin(cleanName, {
        sessionToken: acct.sessionToken,
        accountId: acct.accountId,
        email: acct.email,
      });

      const finalProfile: LokaJourneyProfile = {
        accountId: res.accountId || acct.accountId,
        email: acct.email,
        username: acct.username,
        name: res.twinName || cleanName,
        twinId: res.twinId,
        sessionToken: acct.sessionToken,
        identityMode: acct.identityMode,
        onboardedAt: Date.now(),
      };
      writeJourneyProfile(finalProfile);
      onComplete(finalProfile);
    } finally {
      setBusy(false);
    }
  };

  const previewName = twinDraft.trim() || 'Your Twin';
  const previewMonogram = previewName.slice(0, 2).toUpperCase();

  return (
    <div className="tv-root tv-onboard-backdrop" data-tone="porcelain">
      <div className="tv-onboard-card" role="dialog" aria-modal="true" aria-label="LokaChat Setup">
        {/* Nano Stepper Header */}
        <div className="tv-onboard-top">
          <div className="tv-onboard-brand">
            <LokaBrandMark size={24} />
            <span className="tv-brand-name">LokaChat</span>
          </div>

          <div className="tv-onboard-stepper" aria-label={`Step ${step} of 2`}>
            <span className="tv-onboard-step-num">0{step} / 02</span>
            <div className="tv-nano-track" aria-hidden="true">
              <div className="tv-nano-fill" style={{ width: step === 1 ? '50%' : '100%' }} />
            </div>
          </div>
        </div>

        {/* ==================== STEP 01: SIGN IN / REGISTER ==================== */}
        {step === 1 && (
          <div className="tv-onboard-body">
            <div className="tv-onboard-head">
              <div className="tv-eyebrow">Step 01 · Sign In / Register</div>
              <h1>Claim your encrypted workspace.</h1>
              <p>
                Sign in with your email to initialize your personal Nostr vault and create your 1:1 AI Twin.
              </p>
            </div>

            {!codeSent ? (
              <form className="tv-stack" onSubmit={(e) => void handleSendCode(e)}>
                <label className="tv-field">
                  <span>Email address</span>
                  <input
                    type="email"
                    className="tv-input"
                    required
                    autoFocus
                    autoComplete="email"
                    placeholder="you@domain.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>

                {error && (
                  <div className="tv-onboard-error" role="alert">
                    {error}
                  </div>
                )}

                <button type="submit" className="tv-btn-primary tv-btn-lg tv-btn-full" disabled={busy}>
                  <IconMail size={14} />
                  <span>{busy ? 'Sending code…' : 'Send Code'}</span>
                  <IconArrowRight size={14} />
                </button>
              </form>
            ) : (
              <form className="tv-stack" onSubmit={(e) => void handleVerify(e)}>
                <div className="tv-onboard-email-pill">
                  <span>{email}</span>
                  <button
                    type="button"
                    className="tv-link-subtle"
                    onClick={() => {
                      setCodeSent(false);
                      setCode('');
                      setDevCode(null);
                      setError('');
                    }}
                  >
                    Change
                  </button>
                </div>

                <div className="tv-field">
                  <div className="tv-row-between">
                    <span>Verification code</span>
                    {devCode && (
                      <button
                        type="button"
                        className="tv-dev-code-chip"
                        onClick={() => {
                          setCode(devCode);
                          setError('');
                        }}
                        title="Click to autofill verification code"
                      >
                        <IconSpark size={11} />
                        <span>
                          {codeFromBackend ? 'Dev code' : 'Local code'}: <code>{devCode}</code>
                        </span>
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    className="tv-input tv-code-input"
                    required
                    autoFocus
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={8}
                    placeholder="Enter 6-digit code"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                  />
                </div>

                {error && (
                  <div className="tv-onboard-error" role="alert">
                    {error}
                  </div>
                )}

                <button type="submit" className="tv-btn-primary tv-btn-lg tv-btn-full" disabled={busy}>
                  <IconCheck size={14} />
                  <span>{busy ? 'Verifying…' : 'Verify & Continue'}</span>
                </button>
              </form>
            )}

            <div className="tv-onboard-foot">
              <span className="tv-onboard-trust">
                <IconLock size={12} />
                <span>Local AES-256-GCM &amp; Nostr E2EE ready</span>
              </span>
              {privyReady && (
                <a className="tv-link-subtle" href="/?identity">
                  Use Privy Cloud Auth
                </a>
              )}
            </div>
          </div>
        )}

        {/* ==================== STEP 02: NAME YOUR 1:1 TWIN ==================== */}
        {step === 2 && (
          <div className="tv-onboard-body">
            <div className="tv-onboard-head is-centered">
              <div className="tv-eyebrow">Step 02 · Name Your 1:1 Twin</div>
              <h1>Give your 1:1 AI Twin a name.</h1>
              <p>
                This is your 1:1 AI Twin. Every discussion trains it to think, speak, and act like you.
              </p>
            </div>

            {/* Centered 64px Fluid Particle Orb */}
            <div className="tv-onboard-orb-wrap">
              <ParticleOrb size={64} speaking={Boolean(twinDraft.trim())} label="Your 1:1 AI Twin Core" />
            </div>

            {/* Live-Updating Porcelain Twin Nameplate Preview Card */}
            <div className="tv-twin-plate" aria-live="polite">
              <div className="tv-twin-plate-avatar">
                <span>{previewMonogram}</span>
              </div>
              <div className="tv-twin-plate-info">
                <div className="tv-twin-plate-row">
                  <strong>{previewName}</strong>
                  <span className="tv-twin-plate-badge">
                    <span className="tv-dot-live" />
                    <span>1:1 AI Twin</span>
                  </span>
                </div>
                <div className="tv-twin-plate-sub">
                  Trained by {verifiedAccount?.email || email || 'you'} · Voice &amp; Nostr E2EE active
                </div>
              </div>
            </div>

            <form className="tv-stack" onSubmit={(e) => void handleCreateTwin(e)}>
              <label className="tv-field">
                <span>Twin name</span>
                <input
                  type="text"
                  className="tv-input"
                  required
                  autoFocus
                  maxLength={24}
                  placeholder="e.g. Nora, Atlas, Sora, Lyra..."
                  value={twinDraft}
                  onChange={(e) => {
                    setTwinDraft(e.target.value);
                    if (error) setError('');
                  }}
                />
              </label>

              {/* Quick Inspiration Chips */}
              <div className="tv-onboard-chips" role="group" aria-label="Suggested twin names">
                {TWIN_SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    className={`tv-prompt-chip tv-suggest-chip ${twinDraft.trim() === suggestion ? 'is-chosen' : ''}`}
                    onClick={() => {
                      setTwinDraft(suggestion);
                      setError('');
                    }}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>

              {error && (
                <div className="tv-onboard-error" role="alert">
                  {error}
                </div>
              )}

              <button type="submit" className="tv-btn-primary tv-btn-lg tv-btn-full" disabled={busy}>
                <IconSpark size={14} />
                <span>{busy ? 'Creating Twin…' : 'Create My Twin & Enter'}</span>
                <IconArrowRight size={14} />
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
