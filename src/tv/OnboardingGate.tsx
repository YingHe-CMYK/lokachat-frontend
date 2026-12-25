import React, { useEffect, useState } from 'react';
import { DIRECT_PROVIDER_PRESETS } from '../api/directLlm';
import {
  checkHealth,
  readByokConfig,
  readServerUrl,
  sendAuthCode,
  updateAuthTwin,
  verifyAuthCode,
  writeByokConfig,
} from '../api/platform';
import { nostrClient } from '../nostr/nostrClient';
import {
  IconArrowRight,
  IconCheck,
  IconKey,
  IconLock,
  IconMail,
  IconRefresh,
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
  nostrNpub?: string;
  identityMode?: 'platform' | 'privy' | 'standalone';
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
        nostrNpub: typeof parsed.nostrNpub === 'string' ? parsed.nostrNpub : undefined,
        identityMode:
          parsed.identityMode === 'privy'
            ? 'privy'
            : parsed.identityMode === 'standalone'
              ? 'standalone'
              : 'platform',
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
  const [deliveryStatus, setDeliveryStatus] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const isStaticHostedStandalone =
    typeof window !== 'undefined' &&
    !readServerUrl() &&
    /(github\.io|pages\.dev|netlify\.app|vercel\.app)$/i.test(window.location.hostname);

  const [error, setError] = useState('');
  const [backendUnreachable, setBackendUnreachable] = useState(false);
  const [backendOnline, setBackendOnline] = useState<boolean | null>(() =>
    isStaticHostedStandalone ? false : null,
  );
  const [standaloneHandle, setStandaloneHandle] = useState('');
  const [privyReady, setPrivyReady] = useState(false);
  // Optional fast API key setup inside Step 2
  const [quickApiOpen, setQuickApiOpen] = useState(false);
  const [quickPresetId, setQuickPresetId] = useState<string>('openai');
  const [quickApiKey, setQuickApiKey] = useState<string>(() => readByokConfig().apiKey);

  // Verified session data carried into Step 2
  const [verifiedAccount, setVerifiedAccount] = useState<{
    accountId: string;
    email: string;
    username?: string;
    sessionToken?: string;
    nostrNpub?: string;
    identityMode?: 'platform' | 'standalone';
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
            nostrNpub: parsed.nostrNpub,
            identityMode: parsed.identityMode === 'standalone' ? 'standalone' : 'platform',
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

  useEffect(() => {
    if (isStaticHostedStandalone) {
      setBackendOnline(false);
      return;
    }
    let alive = true;
    void checkHealth().then((h) => {
      if (!alive) return;
      setBackendOnline(h.ok);
      if (h.ok) {
        fetch('/api/config')
          .then((r) => (r.ok ? r.json() : null))
          .then((cfg: { ready?: boolean } | null) => {
            if (alive && cfg?.ready === true) {
              setPrivyReady(true);
            }
          })
          .catch(() => {});
      }
    });
    return () => {
      alive = false;
    };
  }, [isStaticHostedStandalone]);

  const handleStartStandalone = async () => {
    setBusy(true);
    setError('');
    try {
      // If user optionally plugged in an API key right inside Step 2, save it live immediately!
      const chosenPreset =
        DIRECT_PROVIDER_PRESETS.find((p) => p.id === quickPresetId) || DIRECT_PROVIDER_PRESETS[0];
      if (quickApiOpen && (quickApiKey.trim() || chosenPreset.provider === 'ollama')) {
        writeByokConfig({
          provider: chosenPreset.provider,
          apiKey: quickApiKey.trim(),
          baseUrl: chosenPreset.baseUrl,
          model: chosenPreset.model,
        });
      }

      await nostrClient.ensureReady();
      const id = nostrClient.getIdentity();
      const rawHandle = (standaloneHandle || email).trim();
      const isEmail = rawHandle.includes('@');
      const username = isEmail
        ? rawHandle.split('@')[0]
        : rawHandle || `founder_${id.pubkeyHex.slice(0, 6)}`;
      const acct = {
        accountId: `local_${id.pubkeyHex.slice(0, 12)}`,
        email: isEmail ? rawHandle.toLowerCase() : '',
        username,
        nostrNpub: id.npub,
        identityMode: 'standalone' as const,
      };
      setVerifiedAccount(acct);
      try {
        window.localStorage.setItem(
          JOURNEY_STORAGE_KEY,
          JSON.stringify({
            accountId: acct.accountId,
            email: acct.email,
            username: acct.username,
            nostrNpub: acct.nostrNpub,
            identityMode: 'standalone',
          }),
        );
      } catch {
        // ignore
      }
      setStep(2);
    } finally {
      setBusy(false);
    }
  };

  const handleSendCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    setBusy(true);
    setError('');
    setBackendUnreachable(false);
    try {
      const res = await sendAuthCode(cleanEmail);
      if (!res.ok) {
        setBackendUnreachable(!res.fromBackend);
        setError(res.error || 'Could not send verification code. Please retry.');
        return;
      }
      setCodeSent(true);
      setDevCode(res.devCode || null);
      setDeliveryStatus(res.deliveryStatus || '');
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
    setBackendUnreachable(false);
    try {
      // If user optionally plugged in an API key right inside Step 2, save it live immediately!
      const chosenPreset =
        DIRECT_PROVIDER_PRESETS.find((p) => p.id === quickPresetId) || DIRECT_PROVIDER_PRESETS[0];
      if (quickApiOpen && (quickApiKey.trim() || chosenPreset.provider === 'ollama')) {
        writeByokConfig({
          provider: chosenPreset.provider,
          apiKey: quickApiKey.trim(),
          baseUrl: chosenPreset.baseUrl,
          model: chosenPreset.model,
        });
      }

      await nostrClient.ensureReady();
      const nostrPubkey = nostrClient.getIdentity().pubkeyHex;
      const res = await verifyAuthCode(email, cleanCode, nostrPubkey);
      if (!res.ok) {
        setBackendUnreachable(!res.fromBackend);
        setError(res.error || 'Verification failed. Please retry.');
        return;
      }
      const acct = {
        accountId: res.accountId,
        email: res.email,
        username: res.username || res.email.split('@')[0],
        sessionToken: res.sessionToken,
      };
      setVerifiedAccount(acct);

      try {
        window.localStorage.setItem(
          JOURNEY_STORAGE_KEY,
          JSON.stringify({
            accountId: acct.accountId,
            email: acct.email,
            username: acct.username,
            sessionToken: acct.sessionToken,
            identityMode: 'platform',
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
    if (!verifiedAccount?.accountId) {
      setError('Session expired — please sign in again.');
      setStep(1);
      return;
    }
    setBusy(true);
    setError('');
    setBackendUnreachable(false);
    try {
      // If user optionally plugged in an API key right inside Step 2, save it live immediately!
      const chosenPreset =
        DIRECT_PROVIDER_PRESETS.find((p) => p.id === quickPresetId) || DIRECT_PROVIDER_PRESETS[0];
      if (quickApiOpen && (quickApiKey.trim() || chosenPreset.provider === 'ollama')) {
        writeByokConfig({
          provider: chosenPreset.provider,
          apiKey: quickApiKey.trim(),
          baseUrl: chosenPreset.baseUrl,
          model: chosenPreset.model,
        });
      }

      await nostrClient.ensureReady();
      const id = nostrClient.getIdentity();
      const nostrPubkey = id.pubkeyHex;

      if (verifiedAccount.identityMode === 'standalone' || backendOnline === false) {
        const finalProfile: LokaJourneyProfile = {
          accountId: verifiedAccount.accountId,
          email: verifiedAccount.email || undefined,
          username: verifiedAccount.username,
          name: cleanName,
          twinId: `twin_${verifiedAccount.accountId}`,
          nostrNpub: verifiedAccount.nostrNpub || id.npub,
          identityMode: 'standalone',
          onboardedAt: Date.now(),
        };
        writeJourneyProfile(finalProfile);
        onComplete(finalProfile);
        return;
      }

      const res = await updateAuthTwin(cleanName, {
        sessionToken: verifiedAccount.sessionToken,
        accountId: verifiedAccount.accountId,
        email: verifiedAccount.email,
        nostrPubkey,
      });
      if (!res.ok) {
        if (!res.fromBackend) {
          // Backend went offline mid-step -> save cleanly as local Nostr standalone profile
          const fallbackProfile: LokaJourneyProfile = {
            accountId: verifiedAccount.accountId,
            email: verifiedAccount.email || undefined,
            username: verifiedAccount.username,
            name: cleanName,
            twinId: `twin_${verifiedAccount.accountId}`,
            nostrNpub: id.npub,
            identityMode: 'standalone',
            onboardedAt: Date.now(),
          };
          writeJourneyProfile(fallbackProfile);
          onComplete(fallbackProfile);
          return;
        }
        setBackendUnreachable(false);
        setError(res.error || 'Could not persist Twin name to backend.');
        return;
      }

      const finalProfile: LokaJourneyProfile = {
        accountId: res.accountId || verifiedAccount.accountId,
        email: verifiedAccount.email,
        username: verifiedAccount.username,
        name: res.twinName || cleanName,
        twinId: res.twinId,
        sessionToken: verifiedAccount.sessionToken,
        nostrNpub: id.npub,
        identityMode: 'platform',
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
  const isDevModeDelivery = deliveryStatus === 'dev_mode_no_email_provider';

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

        {/* ==================== STEP 01: STANDALONE OR SERVER SIGN IN ==================== */}
        {step === 1 && (
          <div className="tv-onboard-body">
            <div className="tv-onboard-head">
              <div className="tv-eyebrow">
                {backendOnline === false
                  ? 'Step 01 · Standalone Mode (Local Nostr Identity)'
                  : 'Step 01 · Sign In or Start Standalone'}
              </div>
              <h1>Claim your encrypted workspace.</h1>
              <p>
                {backendOnline === false
                  ? 'Run 100% standalone with a local WebCrypto Nostr identity + your own LLM API key. No backend server required.'
                  : 'Sign in with email for SQLite server sync, or launch immediately in standalone mode with your own API key.'}
              </p>
            </div>

            {backendOnline === false ? (
              <div className="tv-stack">
                <label className="tv-field">
                  <span>Display name or email (optional)</span>
                  <input
                    type="text"
                    className="tv-input"
                    autoFocus
                    placeholder="e.g. Alex or you@domain.com"
                    value={standaloneHandle}
                    onChange={(e) => setStandaloneHandle(e.target.value)}
                  />
                </label>

                <button
                  type="button"
                  className="tv-btn-primary tv-btn-lg tv-btn-full"
                  disabled={busy}
                  onClick={() => void handleStartStandalone()}
                >
                  <IconKey size={14} />
                  <span>{busy ? 'Generating Nostr Identity…' : 'Start Standalone (Local Nostr Identity)'}</span>
                  <IconArrowRight size={14} />
                </button>

                <div className="tv-onboard-dev-notice">
                  Local Nostr Identity · Standalone — keys stay on your device; connect any LLM API key inside <strong>Models &amp; API</strong>.
                </div>
              </div>
            ) : !codeSent ? (
              <div className="tv-stack">
                <form className="tv-stack" onSubmit={(e) => void handleSendCode(e)}>
                  <label className="tv-field">
                    <span>Email address (Loka Server sync)</span>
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
                      <div className="tv-row-between">
                        <span>{error}</span>
                        {backendUnreachable && (
                          <button
                            type="button"
                            className="tv-btn-ghost tv-btn-xs"
                            onClick={() => void handleSendCode()}
                          >
                            <IconRefresh size={11} />
                            <span>Retry</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <button type="submit" className="tv-btn-primary tv-btn-lg tv-btn-full" disabled={busy}>
                    <IconMail size={14} />
                    <span>{busy ? 'Sending code…' : 'Send Code'}</span>
                    <IconArrowRight size={14} />
                  </button>
                </form>

                <div className="tv-onboard-divider">
                  <span>or run without server</span>
                </div>

                <button
                  type="button"
                  className="tv-btn-ghost tv-btn-full"
                  disabled={busy}
                  onClick={() => void handleStartStandalone()}
                >
                  <IconKey size={13} />
                  <span>Start Standalone (Local Nostr Identity)</span>
                </button>
              </div>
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
                      setDeliveryStatus('');
                      setError('');
                    }}
                  >
                    Change
                  </button>
                </div>

                {isDevModeDelivery ? (
                  <div className="tv-onboard-dev-notice">
                    Local Dev Mode · No email provider configured (set <code>RESEND_API_KEY</code> or{' '}
                    <code>SMTP_HOST</code> for real email delivery).
                  </div>
                ) : deliveryStatus ? (
                  <div className="tv-onboard-dev-notice is-sent">
                    Verification email sent via {deliveryStatus === 'sent_via_resend' ? 'Resend' : 'SMTP'}.
                  </div>
                ) : null}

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
                        title="Click to autofill dev verification code"
                      >
                        <IconSpark size={11} />
                        <span>
                          Dev code: <code>{devCode}</code>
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
                <span>
                  {backendOnline === false
                    ? 'Local WebCrypto Nostr Identity · Direct API Ready'
                    : 'HMAC-SHA256 OTP · Local Nostr E2EE'}
                </span>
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

            <div className="tv-onboard-orb-wrap">
              <ParticleOrb size={64} speaking={Boolean(twinDraft.trim())} label="Your 1:1 AI Twin Core" />
            </div>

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
                  {verifiedAccount?.identityMode === 'standalone'
                    ? `Local Nostr Identity · Standalone (${verifiedAccount.nostrNpub?.slice(0, 14) || verifiedAccount.accountId}…)`
                    : `Owned by ${verifiedAccount?.email || email} · Persisted to SQLite`}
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

              {/* Optional Collapsible 15-Second API Key Setup */}
              <div className="tv-onboard-quick-api">
                <button
                  type="button"
                  className="tv-link-btn"
                  onClick={() => setQuickApiOpen((o) => !o)}
                >
                  {quickApiOpen
                    ? 'Hide Model API Key'
                    : 'Plug in Model API Key (Optional — or set later in Models)'}
                </button>
                {quickApiOpen && (
                  <div className="tv-stack" style={{ marginTop: 8 }}>
                    <div className="tv-grid-2">
                      <label className="tv-field">
                        <span>Provider</span>
                        <select
                          className="tv-input"
                          value={quickPresetId}
                          onChange={(e) => setQuickPresetId(e.target.value)}
                        >
                          {DIRECT_PROVIDER_PRESETS.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.model})
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="tv-field">
                        <span>API Key (browser-only)</span>
                        <input
                          type="password"
                          className="tv-input"
                          placeholder={
                            (
                              DIRECT_PROVIDER_PRESETS.find((p) => p.id === quickPresetId) ||
                              DIRECT_PROVIDER_PRESETS[0]
                            ).placeholder
                          }
                          value={quickApiKey}
                          onChange={(e) => setQuickApiKey(e.target.value)}
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>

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
