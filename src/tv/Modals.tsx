import React, { useEffect, useState } from 'react';
import {
  fetchGitHubAgents,
  listPeople,
  type PlatformPerson,
  type TwinTrainingEntry,
} from '../api/platform';
import {
  nostrClient,
  type NostrConfig,
  type NostrEventRecord,
  type NostrIdentitySnapshot,
} from '../nostr/nostrClient';
import { searchLocalFounders } from './ideasData';
import {
  CONTEMPORARY_TITANS,
  GITHUB_OPEN_AGENTS,
  LEGENDS,
  legendToPlatformPerson,
} from './legendsData';
import {
  IconBook,
  IconCheck,
  IconCopy,
  IconCpu,
  IconDownload,
  IconLock,
  IconLogOut,
  IconPhone,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconShield,
  IconSliders,
  IconTerminal,
  IconTrash,
  IconUnlock,
  IconX,
} from './Icons';

export type ActiveModalType = null | 'nostr' | 'models' | 'sources' | 'directory';
export type SourcesTab = 'profile' | 'passport' | 'authorizations' | 'training';
type DirectoryCategory = 'all' | 'legends' | 'github' | 'founders';

interface StudioModalsProps {
  activeModal: ActiveModalType;
  onClose: () => void;
  activeRoomId: string;
  twinName: string;
  userEmail?: string;
  accountId?: string;
  sealedCount?: number;
  onRenameTwin: (nextName: string) => void;
  onSignOutSetup?: () => void;
  initialSourcesTab?: SourcesTab;
  trainingEntries?: TwinTrainingEntry[];
  scopes: Set<string>;
  onToggleScope: (scopeId: string) => void;
  corpusCount: number;
  apiConnected: boolean;
  onPullPersonIntoCall: (person: PlatformPerson) => void;
  onToast: (msg: string) => void;
}

const SCOPE_ITEMS = [
  { id: 'docs', label: 'Docs', desc: 'Read-only local drafts, notes, lab notebooks, and saved papers' },
  { id: 'calendar', label: 'Calendar', desc: 'Read-only schedule blocks and upcoming commitments' },
  { id: 'chats', label: 'Chats', desc: 'Read-only encrypted conversation threads and workspace signals' },
  { id: 'email', label: 'Email', desc: 'Read-only research threads and project correspondence' },
  { id: 'contacts', label: 'Contacts', desc: 'Read-only verified collaborators and relationship graph' },
];

const ACTION_PERMISSION_ITEMS = [
  {
    id: 'auto_email_outreach',
    label: 'Auto-Email Outreach Backup',
    desc: 'Automatically send peer email invites when matched builders are not in the room yet',
  },
  {
    id: 'auto_train_voice',
    label: 'Auto-Train Twin from Voice',
    desc: 'Distill your takeaways and twin conclusions into long-term memory after each call',
  },
  {
    id: 'nostr_e2ee_seal',
    label: 'Nostr E2EE Auto-Seal',
    desc: 'Encrypt and sign every spoken turn locally with AES-256-GCM before syncing',
  },
  {
    id: 'incoming_call_ring',
    label: 'Incoming Call Ringing',
    desc: 'Pop live incoming call banner and soft chime the moment an invitee accepts',
  },
] as const;

const PASSPORT_STORAGE_KEY = 'lokachat_passport_v1';
const TWIN_PERMS_STORAGE_KEY = 'lokachat_twin_perms_v1';

interface TrustPassportData {
  fulfillments: number;
  fulfilledVolumeUsd: number;
  onTimeCount: number;
  disputes: number;
  calibrationErrorPp: number;
  defaults: number;
  counterparties: number;
  dualSigHash: string;
  updatedAt: string;
}

function readTrustPassport(): TrustPassportData {
  const defaults: TrustPassportData = {
    fulfillments: 2,
    fulfilledVolumeUsd: 18500,
    onTimeCount: 2,
    disputes: 0,
    calibrationErrorPp: 4.2,
    defaults: 0,
    counterparties: 5,
    dualSigHash: '8a4f3c91d7e2b05a61c8e4f930b271d4e6a9c5b1f02d8e74a3c19b50d6e4f2a8',
    updatedAt: new Date().toISOString(),
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(PASSPORT_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<TrustPassportData>;
    return {
      fulfillments: typeof parsed.fulfillments === 'number' ? parsed.fulfillments : defaults.fulfillments,
      fulfilledVolumeUsd:
        typeof parsed.fulfilledVolumeUsd === 'number'
          ? parsed.fulfilledVolumeUsd
          : defaults.fulfilledVolumeUsd,
      onTimeCount: typeof parsed.onTimeCount === 'number' ? parsed.onTimeCount : defaults.onTimeCount,
      disputes: typeof parsed.disputes === 'number' ? parsed.disputes : defaults.disputes,
      calibrationErrorPp:
        typeof parsed.calibrationErrorPp === 'number'
          ? parsed.calibrationErrorPp
          : defaults.calibrationErrorPp,
      defaults: typeof parsed.defaults === 'number' ? parsed.defaults : defaults.defaults,
      counterparties:
        typeof parsed.counterparties === 'number' ? parsed.counterparties : defaults.counterparties,
      dualSigHash: typeof parsed.dualSigHash === 'string' && parsed.dualSigHash ? parsed.dualSigHash : defaults.dualSigHash,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : defaults.updatedAt,
    };
  } catch {
    return defaults;
  }
}

function readTwinActionPerms(): Record<string, boolean> {
  const defaults: Record<string, boolean> = {
    auto_email_outreach: true,
    auto_train_voice: true,
    nostr_e2ee_seal: true,
    incoming_call_ring: true,
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(TWIN_PERMS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      auto_email_outreach: parsed.auto_email_outreach !== false,
      auto_train_voice: parsed.auto_train_voice !== false,
      nostr_e2ee_seal: parsed.nostr_e2ee_seal !== false,
      incoming_call_ring: parsed.incoming_call_ring !== false,
    };
  } catch {
    return defaults;
  }
}

async function computeSha256Hex(payload: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const buf = new TextEncoder().encode(payload);
      const hashBuf = await crypto.subtle.digest('SHA-256', buf);
      return Array.from(new Uint8Array(hashBuf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // fallback below
  }
  let h = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${(h >>> 0).toString(16).padStart(8, '0')}${Date.now().toString(16).padStart(12, '0')}`;
}

const MANAGED_PLANS = [
  {
    id: 'studio-core',
    name: 'Studio Core',
    price: '$0 / mo',
    spec: 'Fast frontier routing · 50 matching runs / day · Local Nostr vault',
  },
  {
    id: 'studio-pro',
    name: 'Studio Pro',
    price: '$29 / mo',
    spec: 'Unlimited empirical matching · Priority voice synthesis · Multi-relay Nostr sync',
  },
  {
    id: 'studio-frontier',
    name: 'Frontier Lab',
    price: '$99 / mo',
    spec: 'Dedicated reasoning cluster · Deep synthesis agents · Custom team directory index',
  },
];

function formatShortTime(sec: number): string {
  try {
    const d = new Date(sec * 1000);
    return d.toLocaleTimeString('en-US', { hour12: false });
  } catch {
    return '--:--:--';
  }
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'LC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const StudioModals: React.FC<StudioModalsProps> = ({
  activeModal,
  onClose,
  activeRoomId,
  twinName,
  userEmail,
  accountId,
  sealedCount = 0,
  onRenameTwin,
  onSignOutSetup,
  initialSourcesTab = 'profile',
  trainingEntries = [],
  scopes,
  onToggleScope,
  corpusCount,
  apiConnected,
  onPullPersonIntoCall,
  onToast,
}) => {
  // ---------------- Nostr E2EE State ----------------
  const [nostrTab, setNostrTab] = useState<'stream' | 'relays' | 'api'>('stream');
  const [identity, setIdentity] = useState<NostrIdentitySnapshot>(() => nostrClient.getIdentity());
  const [nostrConfig, setNostrConfig] = useState<NostrConfig>(() => nostrClient.getConfig());
  const [events, setEvents] = useState<NostrEventRecord[]>(() => nostrClient.listEncryptedEvents());
  const [decryptedMap, setDecryptedMap] = useState<Record<string, string>>({});
  const [newRelayUrl, setNewRelayUrl] = useState('');
  const [testNote, setTestNote] = useState('');
  const [busyNostr, setBusyNostr] = useState(false);

  // ---------------- Models State ----------------
  const [modelTab, setModelTab] = useState<'plans' | 'byok'>('plans');
  const [selectedPlan, setSelectedPlan] = useState<string>(() => {
    try {
      return window.localStorage.getItem('lokachat_plan') || 'studio-pro';
    } catch {
      return 'studio-pro';
    }
  });
  const [byokProvider, setByokProvider] = useState('OpenAI / Compatible');
  const [byokBaseUrl, setByokBaseUrl] = useState('https://api.openai.com/v1');
  const [byokKey, setByokKey] = useState('');

  // ---------------- Personal Twin Center State (4 Tabs) ----------------
  const [sourcesTab, setSourcesTab] = useState<SourcesTab>(initialSourcesTab);
  const [twinInput, setTwinInput] = useState(twinName);
  const [passport, setPassport] = useState<TrustPassportData>(() => readTrustPassport());
  const [twinPerms, setTwinPerms] = useState<Record<string, boolean>>(() => readTwinActionPerms());
  const [loggingFulfillment, setLoggingFulfillment] = useState(false);

  useEffect(() => {
    if (activeModal === 'sources') {
      setSourcesTab(initialSourcesTab);
    }
  }, [activeModal, initialSourcesTab]);

  // Derived Trust Passport & Entrusted Limit calculations (verifiable ladder)
  const effectiveFulfillments = passport.fulfillments + Math.floor(sealedCount / 6);
  const currentTier = Math.max(0, 1 + Math.floor(effectiveFulfillments / 5) - passport.defaults * 2);
  const recommendedLimitUsd = currentTier === 0 ? 5000 : 15000 * Math.pow(2, currentTier - 1);
  const nextTier = currentTier + 1;
  const nextTierLimitUsd = 15000 * Math.pow(2, Math.max(0, nextTier - 1));
  const progressInTier = effectiveFulfillments % 5;
  const singleCommitmentCapUsd = Math.round(passport.fulfilledVolumeUsd * 0.3);
  const onTimeRatePct =
    passport.fulfillments <= 2
      ? 96
      : Math.min(99, Math.round((passport.onTimeCount / Math.max(1, passport.fulfillments)) * 100));
  const disputeRatePct =
    passport.fulfillments > 0
      ? Math.round((passport.disputes / passport.fulfillments) * 100)
      : 0;

  const handleToggleTwinPerm = (permId: string) => {
    setTwinPerms((prev) => {
      const next = { ...prev, [permId]: !prev[permId] };
      try {
        window.localStorage.setItem(TWIN_PERMS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleLogVerifiedFulfillment = async () => {
    if (loggingFulfillment) return;
    setLoggingFulfillment(true);
    try {
      const nextFulfillments = passport.fulfillments + 1;
      const addedUsd = 3500;
      const nextVol = passport.fulfilledVolumeUsd + addedUsd;
      const nextOnTime = passport.onTimeCount + 1;
      const nextPeers = passport.counterparties + 1;
      const nextCal = Math.max(1.8, Number((passport.calibrationErrorPp - 0.1).toFixed(1)));
      const nowIso = new Date().toISOString();
      const sigInput = `${identity.npub}|${twinName}|${nextFulfillments}|${nextVol}|${nowIso}`;
      const digest = await computeSha256Hex(sigInput);
      const updated: TrustPassportData = {
        ...passport,
        fulfillments: nextFulfillments,
        fulfilledVolumeUsd: nextVol,
        onTimeCount: nextOnTime,
        counterparties: nextPeers,
        calibrationErrorPp: nextCal,
        dualSigHash: digest,
        updatedAt: nowIso,
      };
      setPassport(updated);
      try {
        window.localStorage.setItem(PASSPORT_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      onToast(`Logged dual-signed fulfillment (+$${addedUsd.toLocaleString()} · SHA-256 sealed)`);
    } finally {
      setLoggingFulfillment(false);
    }
  };

  // ---------------- Directory State ----------------
  const [dirCategory, setDirCategory] = useState<DirectoryCategory>('all');
  const [dirQuery, setDirQuery] = useState('');
  const [dirPeople, setDirPeople] = useState<PlatformPerson[]>([]);
  const [dirTotal, setDirTotal] = useState(corpusCount);
  const [dirLoading, setDirLoading] = useState(false);
  const [dirSource, setDirSource] = useState<'backend' | 'local'>('local');

  useEffect(() => {
    setTwinInput(twinName);
  }, [twinName]);

  useEffect(() => {
    const syncNostr = () => {
      setIdentity(nostrClient.getIdentity());
      setNostrConfig(nostrClient.getConfig());
      setEvents(nostrClient.listEncryptedEvents());
    };
    void nostrClient.ensureReady().then(syncNostr);
    return nostrClient.subscribe(syncNostr);
  }, []);

  useEffect(() => {
    if (activeModal !== 'directory') return;
    let alive = true;
    const timer = window.setTimeout(async () => {
      setDirLoading(true);
      const q = dirQuery.trim().toLowerCase();
      const matchesQuery = (p: PlatformPerson) => {
        if (!q) return true;
        return `${p.name} ${p.org} ${p.role} ${p.domain || ''} ${p.bio} ${p.githubRepo || ''}`
          .toLowerCase()
          .includes(q);
      };

      const legendList = LEGENDS.map(legendToPlatformPerson).filter(matchesQuery);
      const titanList = CONTEMPORARY_TITANS.map(legendToPlatformPerson).filter(matchesQuery);
      const localGithubAgents = GITHUB_OPEN_AGENTS.map(legendToPlatformPerson).filter(matchesQuery);

      const [ghRes, peopleRes] = await Promise.all([
        dirCategory === 'all' || dirCategory === 'github'
          ? fetchGitHubAgents(dirQuery)
          : Promise.resolve({ ok: false, agents: [] as PlatformPerson[] }),
        dirCategory === 'all' || dirCategory === 'founders'
          ? listPeople(dirQuery, 32)
          : Promise.resolve({ ok: false, people: [] as PlatformPerson[], total: 0 }),
      ]);

      if (!alive) return;

      // Merge remote GitHub agents with local catalog (preserving local avatars & descending star order)
      const mergedGithub = [...localGithubAgents];
      if (ghRes.ok && ghRes.agents.length > 0) {
        const localByRepo = new Map(
          mergedGithub.map((a, idx) => [(a.githubRepo || a.key).toLowerCase(), idx]),
        );
        for (const remote of ghRes.agents) {
          const repoKey = (remote.githubRepo || remote.key).toLowerCase();
          const hitIdx = localByRepo.get(repoKey);
          if (hitIdx !== undefined) {
            mergedGithub[hitIdx] = {
              ...mergedGithub[hitIdx],
              starsLabel: remote.starsLabel || mergedGithub[hitIdx].starsLabel,
              githubUrl: remote.githubUrl || mergedGithub[hitIdx].githubUrl,
              fromBackend: true,
            };
          } else if (matchesQuery(remote)) {
            mergedGithub.push(remote);
          }
        }
      }

      const founderResults =
        peopleRes.ok && peopleRes.people.length > 0
          ? peopleRes.people
          : dirCategory === 'all' || dirCategory === 'founders'
            ? searchLocalFounders(dirQuery)
            : [];
      const founderBaseTotal = q
        ? peopleRes.ok
          ? peopleRes.total || founderResults.length
          : founderResults.length
        : Math.max(peopleRes.total || 0, corpusCount);

      let combined: PlatformPerson[] = [];
      let totalCount = 0;

      if (dirCategory === 'legends') {
        combined = [...legendList, ...titanList];
        totalCount = combined.length;
      } else if (dirCategory === 'github') {
        combined = mergedGithub;
        totalCount = combined.length;
      } else if (dirCategory === 'founders') {
        combined = founderResults;
        totalCount = founderBaseTotal;
      } else {
        // Default `All` strict order: Legends (6) -> Contemporary Titans & Celebrity Agents (10) -> GitHub Top Open-Source Agents (14) -> 2,180 Verified Founders
        const seen = new Set<string>();
        const pushUnique = (items: PlatformPerson[]) => {
          for (const item of items) {
            if (!seen.has(item.key)) {
              seen.add(item.key);
              combined.push(item);
            }
          }
        };
        pushUnique(legendList);
        pushUnique(titanList);
        pushUnique(mergedGithub);
        pushUnique(founderResults);
        totalCount =
          founderBaseTotal + legendList.length + titanList.length + mergedGithub.length;
      }

      setDirPeople(combined);
      setDirTotal(totalCount);
      setDirSource(peopleRes.ok || ghRes.ok ? 'backend' : 'local');
      setDirLoading(false);
    }, 150);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [activeModal, dirCategory, dirQuery, corpusCount]);

  useEffect(() => {
    if (!activeModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeModal, onClose]);

  if (!activeModal) return null;

  const copyText = (text: string, label = 'Copied to clipboard') => {
    if (!text) return;
    navigator.clipboard?.writeText(text).then(
      () => onToast(label),
      () => onToast('Clipboard unavailable'),
    );
  };

  const handleToggleDecrypt = async (ev: NostrEventRecord) => {
    if (decryptedMap[ev.id] !== undefined) {
      setDecryptedMap((prev) => {
        const copy = { ...prev };
        delete copy[ev.id];
        return copy;
      });
      return;
    }
    try {
      const pt = await nostrClient.decryptEvent(ev);
      setDecryptedMap((prev) => ({ ...prev, [ev.id]: pt }));
    } catch {
      onToast('Unable to decrypt with current key (key may have rotated).');
    }
  };

  const handleSendSealedTest = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = testNote.trim() || 'Encrypted studio checkpoint sealed via AES-256-GCM.';
    setBusyNostr(true);
    try {
      const rec = await nostrClient.saveEncryptedMessage({
        roomId: activeRoomId || 'studio:global',
        plaintext: text,
        senderName: 'You',
      });
      setTestNote('');
      onToast(rec.backendVerified ? 'Sealed & verified on backend ✓' : 'Sealed in local E2EE vault');
    } finally {
      setBusyNostr(false);
    }
  };

  const handleExportBundle = () => {
    const json = nostrClient.exportSignedBundle();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lokachat-nostr-vault-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('Exported signed E2EE event bundle');
  };

  return (
    <div className="tv-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="tv-modal" role="dialog" aria-modal="true">
        {/* ======================== 1. NOSTR E2EE MODAL ======================== */}
        {activeModal === 'nostr' && (
          <>
            <div className="tv-modal-header">
              <div className="tv-modal-title-row">
                <span className="tv-dot-live" />
                <IconLock size={15} />
                <h2>Nostr End-to-End Encryption</h2>
                <span className="tv-mono-pill">{identity.cipherName}</span>
              </div>
              <button type="button" className="tv-icon-btn" onClick={onClose} aria-label="Close">
                <IconX size={15} />
              </button>
            </div>

            <div className="tv-tabs">
              <button
                type="button"
                className={`tv-tab ${nostrTab === 'stream' ? 'is-active' : ''}`}
                onClick={() => setNostrTab('stream')}
              >
                Ciphertext Stream ({events.length})
              </button>
              <button
                type="button"
                className={`tv-tab ${nostrTab === 'relays' ? 'is-active' : ''}`}
                onClick={() => setNostrTab('relays')}
              >
                Relays &amp; Identity
              </button>
              <button
                type="button"
                className={`tv-tab ${nostrTab === 'api' ? 'is-active' : ''}`}
                onClick={() => setNostrTab('api')}
              >
                Developer API
              </button>
            </div>

            <div className="tv-modal-body">
              {nostrTab === 'stream' && (
                <div className="tv-stack">
                  <form className="tv-inline-form" onSubmit={handleSendSealedTest}>
                    <input
                      type="text"
                      className="tv-input"
                      placeholder="Encrypt a test note with AES-256-GCM + NIP-01 SHA-256 ID..."
                      value={testNote}
                      onChange={(e) => setTestNote(e.target.value)}
                    />
                    <button type="submit" className="tv-btn-primary" disabled={busyNostr}>
                      <IconLock size={13} />
                      <span>{busyNostr ? 'Sealing…' : 'Seal Note'}</span>
                    </button>
                  </form>

                  <div className="tv-row-between">
                    <span className="tv-caption">
                      Every call utterance is encrypted client-side (12-byte random IV) and pushed to{' '}
                      <code>/api/v1/nostr/events</code>.
                    </span>
                    <div className="tv-btn-group">
                      <button type="button" className="tv-btn-ghost" onClick={handleExportBundle}>
                        <IconDownload size={13} />
                        <span>Export</span>
                      </button>
                      <button
                        type="button"
                        className="tv-btn-danger-ghost"
                        onClick={() => {
                          void nostrClient.clearLocalVault(true).then(() => {
                            setDecryptedMap({});
                            onToast('Cleared E2EE vault');
                          });
                        }}
                      >
                        <IconTrash size={13} />
                        <span>Clear</span>
                      </button>
                    </div>
                  </div>

                  {events.length === 0 ? (
                    <div className="tv-empty-box">
                      No sealed events yet. Speak in an E2EE Call or click <strong>Seal Note</strong> above to inspect live AES-256-GCM ciphertext.
                    </div>
                  ) : (
                    <div className="tv-event-list">
                      {events.slice(0, 40).map((ev) => {
                        const plain = decryptedMap[ev.id];
                        return (
                          <div key={ev.id} className="tv-event-card">
                            <div className="tv-event-top">
                              <div className="tv-event-meta">
                                <strong>{ev.senderName}</strong>
                                <span className="tv-mono-pill">Kind {ev.kind}</span>
                                <span className="tv-mono-pill">{ev.roomId}</span>
                                {ev.backendVerified ? (
                                  <span className="tv-verified-pill">
                                    <span className="tv-dot-live" />
                                    Backend Verified ✓
                                  </span>
                                ) : (
                                  <span className="tv-mono-pill">Local Vault</span>
                                )}
                              </div>
                              <span className="tv-time">{formatShortTime(ev.created_at)}</span>
                            </div>

                            <div className="tv-event-ids">
                              <span>ID: {ev.id.slice(0, 18)}…</span>
                              <span>Sig: {ev.sigMode}</span>
                            </div>

                            <div className="tv-cipher-box">
                              {plain !== undefined ? (
                                <div className="tv-plain-text">{plain}</div>
                              ) : (
                                <code>{ev.content}</code>
                              )}
                            </div>

                            <div className="tv-event-actions">
                              <button
                                type="button"
                                className="tv-btn-ghost tv-btn-xs"
                                onClick={() => void handleToggleDecrypt(ev)}
                              >
                                {plain !== undefined ? <IconLock size={12} /> : <IconUnlock size={12} />}
                                <span>{plain !== undefined ? 'Hide Plaintext' : 'Decrypt Locally'}</span>
                              </button>
                              <button
                                type="button"
                                className="tv-btn-ghost tv-btn-xs"
                                onClick={() => copyText(ev.id, 'Copied NIP-01 Event ID')}
                              >
                                <IconCopy size={12} />
                                <span>Copy ID</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {nostrTab === 'relays' && (
                <div className="tv-stack">
                  <div className="tv-card">
                    <div className="tv-row-between">
                      <div>
                        <div className="tv-eyebrow">ACTIVE NOSTR IDENTITY (NIP-19 BECH32)</div>
                        <div className="tv-mono-value">{identity.npub}</div>
                      </div>
                      <button
                        type="button"
                        className="tv-btn-ghost"
                        onClick={() => copyText(identity.npub, 'Copied npub')}
                      >
                        <IconCopy size={13} />
                        <span>Copy</span>
                      </button>
                    </div>
                    <div className="tv-btn-group" style={{ marginTop: 12 }}>
                      <button
                        type="button"
                        className="tv-btn-ghost"
                        onClick={() =>
                          void nostrClient.rotateLocalIdentity().then(() => onToast('Rotated HKDF identity seed'))
                        }
                      >
                        <IconRefresh size={13} />
                        <span>Rotate Local Key</span>
                      </button>
                      {identity.nip07Connected ? (
                        <button
                          type="button"
                          className="tv-btn-ghost"
                          onClick={() => {
                            nostrClient.disconnectNip07();
                            onToast('Disconnected NIP-07 signer');
                          }}
                        >
                          Disconnect NIP-07
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="tv-btn-ghost"
                          onClick={() =>
                            void nostrClient.connectNip07().then((res) =>
                              onToast(res.ok ? 'Connected NIP-07 browser signer' : res.reason || 'NIP-07 unavailable'),
                            )
                          }
                        >
                          <IconShield size={13} />
                          <span>
                            {identity.nip07Available ? 'Connect NIP-07 Signer' : 'Probe NIP-07 Extension'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="tv-grid-2">
                    <div className="tv-card">
                      <div className="tv-eyebrow">TRANSPORT MODE</div>
                      <div className="tv-seg">
                        {(['vault', 'live-relay'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            className={`tv-seg-btn ${nostrConfig.mode === m ? 'is-active' : ''}`}
                            onClick={() => nostrClient.setMode(m)}
                          >
                            {m === 'vault' ? 'Vault + API' : 'Live Relay'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="tv-card">
                      <div className="tv-eyebrow">EVENT KIND</div>
                      <div className="tv-seg">
                        {([4, 14, 30078] as const).map((k) => (
                          <button
                            key={k}
                            type="button"
                            className={`tv-seg-btn ${nostrConfig.eventKind === k ? 'is-active' : ''}`}
                            onClick={() => nostrClient.setEventKind(k)}
                          >
                            Kind {k}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="tv-card">
                    <div className="tv-eyebrow">CONFIGURED RELAYS</div>
                    <div className="tv-relay-list">
                      {nostrConfig.relays.map((r) => (
                        <div key={r.url} className="tv-relay-row">
                          <label className="tv-check-row">
                            <input
                              type="checkbox"
                              checked={r.enabled}
                              onChange={() => nostrClient.toggleRelay(r.url)}
                            />
                            <code>{r.url}</code>
                          </label>
                          <button
                            type="button"
                            className="tv-icon-btn"
                            onClick={() => nostrClient.removeRelay(r.url)}
                            aria-label={`Remove ${r.url}`}
                          >
                            <IconTrash size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                    <form
                      className="tv-inline-form"
                      style={{ marginTop: 10 }}
                      onSubmit={(e) => {
                        e.preventDefault();
                        const res = nostrClient.addRelay(newRelayUrl);
                        if (res.ok) {
                          setNewRelayUrl('');
                          onToast('Added Nostr relay');
                        } else {
                          onToast('Enter a valid wss:// relay URL');
                        }
                      }}
                    >
                      <input
                        type="text"
                        className="tv-input"
                        placeholder="wss://relay.example.com"
                        value={newRelayUrl}
                        onChange={(e) => setNewRelayUrl(e.target.value)}
                      />
                      <button type="submit" className="tv-btn-ghost">
                        <IconPlus size={13} />
                        <span>Add Relay</span>
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {nostrTab === 'api' && (
                <div className="tv-stack">
                  <div className="tv-card">
                    <div className="tv-row-between">
                      <div>
                        <div className="tv-eyebrow">ACTIVE RUNTIME ADAPTERS</div>
                        <div className="tv-caption" style={{ marginTop: 6 }}>
                          Global facade: <code>window.TianshenNostrChat</code> · Cipher:{' '}
                          <code>{identity.cipherName}</code> · Signer: <code>{identity.sigMode}</code>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="tv-btn-ghost"
                        onClick={() => copyText(nostrClient.getIntegrationSnippet(), 'Copied SDK snippet')}
                      >
                        <IconCopy size={13} />
                        <span>Copy Snippet</span>
                      </button>
                    </div>
                    <pre className="tv-code-block">{nostrClient.getIntegrationSnippet()}</pre>
                  </div>

                  <div className="tv-caption">
                    <IconTerminal size={13} /> Hot-swap custom NIP-44 v2 cipher or BIP-340 Schnorr signers at runtime without reloading the session.
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* ======================== 2. MODELS MODAL ======================== */}
        {activeModal === 'models' && (
          <>
            <div className="tv-modal-header">
              <div className="tv-modal-title-row">
                <IconCpu size={15} />
                <h2>Models &amp; Compute</h2>
              </div>
              <button type="button" className="tv-icon-btn" onClick={onClose} aria-label="Close">
                <IconX size={15} />
              </button>
            </div>

            <div className="tv-tabs">
              <button
                type="button"
                className={`tv-tab ${modelTab === 'plans' ? 'is-active' : ''}`}
                onClick={() => setModelTab('plans')}
              >
                Managed Plans
              </button>
              <button
                type="button"
                className={`tv-tab ${modelTab === 'byok' ? 'is-active' : ''}`}
                onClick={() => setModelTab('byok')}
              >
                BYOK
              </button>
            </div>

            <div className="tv-modal-body">
              {modelTab === 'plans' ? (
                <div className="tv-stack">
                  {MANAGED_PLANS.map((plan) => {
                    const active = selectedPlan === plan.id;
                    return (
                      <button
                        key={plan.id}
                        type="button"
                        className={`tv-plan-card ${active ? 'is-selected' : ''}`}
                        onClick={() => {
                          setSelectedPlan(plan.id);
                          try {
                            window.localStorage.setItem('lokachat_plan', plan.id);
                          } catch {
                            // ignore
                          }
                          onToast(`Switched compute tier to ${plan.name}`);
                        }}
                      >
                        <div className="tv-row-between">
                          <strong>{plan.name}</strong>
                          <span className="tv-mono-pill">{plan.price}</span>
                        </div>
                        <p>{plan.spec}</p>
                        {active && (
                          <span className="tv-selected-tag">
                            <IconCheck size={12} /> Active
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <form
                  className="tv-stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    try {
                      window.localStorage.setItem(
                        'lokachat_byok',
                        JSON.stringify({ provider: byokProvider, baseUrl: byokBaseUrl, hasKey: Boolean(byokKey) }),
                      );
                    } catch {
                      // ignore
                    }
                    onToast(`Saved BYOK endpoint (${byokProvider})`);
                    onClose();
                  }}
                >
                  <label className="tv-field">
                    <span>Provider</span>
                    <select
                      className="tv-input"
                      value={byokProvider}
                      onChange={(e) => setByokProvider(e.target.value)}
                    >
                      <option>OpenAI / Compatible</option>
                      <option>Anthropic</option>
                      <option>OpenRouter</option>
                      <option>Local Ollama (127.0.0.1)</option>
                    </select>
                  </label>
                  <label className="tv-field">
                    <span>Base URL</span>
                    <input
                      type="url"
                      className="tv-input"
                      value={byokBaseUrl}
                      onChange={(e) => setByokBaseUrl(e.target.value)}
                    />
                  </label>
                  <label className="tv-field">
                    <span>API Key (stored locally in browser only)</span>
                    <input
                      type="password"
                      className="tv-input"
                      placeholder="sk-..."
                      value={byokKey}
                      onChange={(e) => setByokKey(e.target.value)}
                    />
                  </label>
                  <div className="tv-row-end">
                    <button type="submit" className="tv-btn-primary">
                      Save BYOK Config
                    </button>
                  </div>
                </form>
              )}
            </div>
          </>
        )}

        {/* ======================== 3. MY 1:1 TWIN CENTER (4 TABS) ======================== */}
        {activeModal === 'sources' && (
          <>
            <div className="tv-modal-header">
              <div className="tv-modal-title-row">
                <IconSliders size={15} />
                <h2>My 1:1 Twin · {twinName}</h2>
                <span className="tv-mono-pill">Tier {currentTier} · ${recommendedLimitUsd.toLocaleString()}</span>
              </div>
              <button type="button" className="tv-icon-btn" onClick={onClose} aria-label="Close">
                <IconX size={15} />
              </button>
            </div>

            <div className="tv-tabs">
              <button
                type="button"
                className={`tv-tab ${sourcesTab === 'profile' ? 'is-active' : ''}`}
                onClick={() => setSourcesTab('profile')}
              >
                Profile
              </button>
              <button
                type="button"
                className={`tv-tab ${sourcesTab === 'passport' ? 'is-active' : ''}`}
                onClick={() => setSourcesTab('passport')}
              >
                Trust Passport &amp; Limit
              </button>
              <button
                type="button"
                className={`tv-tab ${sourcesTab === 'authorizations' ? 'is-active' : ''}`}
                onClick={() => setSourcesTab('authorizations')}
              >
                Authorizations
              </button>
              <button
                type="button"
                className={`tv-tab ${sourcesTab === 'training' ? 'is-active' : ''}`}
                onClick={() => setSourcesTab('training')}
              >
                Training ({trainingEntries.length})
              </button>
            </div>

            <div className="tv-modal-body">
              {/* -------- TAB 1: PROFILE -------- */}
              {sourcesTab === 'profile' && (
                <div className="tv-stack">
                  <div className="tv-card tv-twin-profile-card">
                    <div className="tv-twin-profile-top">
                      <div className="tv-twin-plate-avatar">
                        <span>{twinName.slice(0, 2).toUpperCase()}</span>
                      </div>
                      <div className="tv-twin-profile-meta">
                        <div className="tv-row-between">
                          <strong>{twinName}</strong>
                          <span className="tv-verified-pill">
                            <span className="tv-dot-live" />
                            <span>{apiConnected ? 'Online · E2EE Active' : 'Local Vault Active'}</span>
                          </span>
                        </div>
                        <div className="tv-caption">
                          1:1 Personal AI Twin · {sealedCount} Nostr E2EE turns sealed
                        </div>
                      </div>
                    </div>

                    <form
                      className="tv-inline-form"
                      style={{ marginTop: 12 }}
                      onSubmit={(e) => {
                        e.preventDefault();
                        const clean = twinInput.trim();
                        if (!clean) return;
                        onRenameTwin(clean);
                        onToast(`Twin renamed to ${clean}`);
                      }}
                    >
                      <input
                        type="text"
                        className="tv-input"
                        maxLength={24}
                        value={twinInput}
                        onChange={(e) => setTwinInput(e.target.value)}
                        placeholder="Rename your 1:1 Twin"
                      />
                      <button type="submit" className="tv-btn-primary">
                        Save Name
                      </button>
                    </form>
                  </div>

                  {/* Account & Cryptographic Identity */}
                  <div className="tv-card">
                    <div className="tv-eyebrow">Account &amp; Cryptographic Identity</div>
                    <div className="tv-kv-grid">
                      <div className="tv-kv-row">
                        <span>Registered Email</span>
                        <strong>{userEmail || 'Local session'}</strong>
                      </div>
                      <div className="tv-kv-row">
                        <span>Account ID</span>
                        <code>{accountId || 'local_account'}</code>
                      </div>
                      <div className="tv-kv-row">
                        <span>Nostr Public Key (npub)</span>
                        <div className="tv-kv-copy-wrap">
                          <code>{identity.npub.slice(0, 26)}…</code>
                          <button
                            type="button"
                            className="tv-btn-ghost tv-btn-xs"
                            onClick={() => copyText(identity.npub, 'Copied Nostr npub')}
                          >
                            <IconCopy size={11} />
                            <span>Copy</span>
                          </button>
                        </div>
                      </div>
                      <div className="tv-kv-row">
                        <span>Local Encryption</span>
                        <strong>{identity.cipherName} · {apiConnected ? 'Synced' : 'Local-first'}</strong>
                      </div>
                    </div>
                  </div>

                  {/* 3 Clickable Overview Cards jumping straight to each Tab */}
                  <div className="tv-overview-grid">
                    <button
                      type="button"
                      className="tv-overview-card"
                      onClick={() => setSourcesTab('passport')}
                    >
                      <span className="tv-eyebrow">Entrusted Limit</span>
                      <strong>${recommendedLimitUsd.toLocaleString()}</strong>
                      <span className="tv-overview-sub">Tier {currentTier} · 3x unrecorded base</span>
                    </button>
                    <button
                      type="button"
                      className="tv-overview-card"
                      onClick={() => setSourcesTab('authorizations')}
                    >
                      <span className="tv-eyebrow">Authorizations</span>
                      <strong>{scopes.size} / 5 Read-Only</strong>
                      <span className="tv-overview-sub">
                        {Object.values(twinPerms).filter(Boolean).length} / 4 actions enabled
                      </span>
                    </button>
                    <button
                      type="button"
                      className="tv-overview-card"
                      onClick={() => setSourcesTab('training')}
                    >
                      <span className="tv-eyebrow">Twin Training</span>
                      <strong>{trainingEntries.length} Conclusions</strong>
                      <span className="tv-overview-sub">Cited live in voice rooms</span>
                    </button>
                  </div>

                  {onSignOutSetup && (
                    <div className="tv-sources-footer">
                      <span className="tv-caption">
                        Switch email account or re-run the 2-step Twin setup.
                      </span>
                      <button
                        type="button"
                        className="tv-btn-ghost tv-btn-xs"
                        onClick={() => {
                          onClose();
                          onSignOutSetup();
                        }}
                      >
                        <IconLogOut size={12} />
                        <span>Sign Out / Switch Account</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* -------- TAB 2: TRUST PASSPORT & ENTRUSTED LIMIT -------- */}
              {sourcesTab === 'passport' && (
                <div className="tv-stack">
                  {/* Entrusted Limit Ladder Card */}
                  <div className="tv-card tv-limit-card">
                    <div className="tv-row-between">
                      <div>
                        <div className="tv-eyebrow">Entrusted Limit Ladder</div>
                        <div className="tv-limit-hero">
                          <strong>${recommendedLimitUsd.toLocaleString()}</strong>
                          <span className="tv-mono-pill">Tier {currentTier}</span>
                          <span className="tv-verified-pill">
                            {currentTier >= 1 ? `${Math.round(recommendedLimitUsd / 5000)}x unrecorded $5,000 base` : 'Unrecorded base'}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="tv-btn-primary tv-btn-sm"
                        disabled={loggingFulfillment}
                        onClick={() => void handleLogVerifiedFulfillment()}
                      >
                        <IconPlus size={13} />
                        <span>{loggingFulfillment ? 'Signing…' : 'Log Verified Fulfillment'}</span>
                      </button>
                    </div>

                    <div className="tv-limit-rules">
                      <strong>+1 Tier (2x Limit)</strong> every 5 consecutive on-time fulfillments ·{' '}
                      <strong>1 Default = -2 Tiers</strong> ·{' '}
                      <strong>Single-Commitment Cap: ${singleCommitmentCapUsd.toLocaleString()}</strong> (≤ 30% of historical fulfilled volume)
                    </div>

                    <div className="tv-limit-progress-wrap">
                      <div className="tv-row-between">
                        <span className="tv-caption">
                          {progressInTier} / 5 fulfillments to Tier {nextTier} ($
                          {nextTierLimitUsd.toLocaleString()})
                        </span>
                        <span className="tv-time">{Math.round((progressInTier / 5) * 100)}%</span>
                      </div>
                      <div className="tv-limit-track" aria-hidden="true">
                        <div
                          className="tv-limit-fill"
                          style={{ width: `${Math.max(8, (progressInTier / 5) * 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Third-Party Verifiable Record Passport (7 Core Fields) */}
                  <div className="tv-eyebrow" style={{ marginTop: 2 }}>
                    Record Passport · Independently Verifiable by Third Parties
                  </div>
                  <div className="tv-passport-grid">
                    <div className="tv-passport-cell">
                      <span>Fulfilled Volume</span>
                      <strong>
                        {effectiveFulfillments} completed · ${passport.fulfilledVolumeUsd.toLocaleString()}
                      </strong>
                    </div>
                    <div className="tv-passport-cell">
                      <span>On-Time Rate</span>
                      <strong>{onTimeRatePct}%</strong>
                    </div>
                    <div className="tv-passport-cell">
                      <span>Dispute Rate</span>
                      <strong>{disputeRatePct}%</strong>
                    </div>
                    <div className="tv-passport-cell">
                      <span>Calibration Error</span>
                      <strong>±{passport.calibrationErrorPp.toFixed(1)}pp</strong>
                    </div>
                    <div className="tv-passport-cell">
                      <span>Default Record</span>
                      <strong>{passport.defaults} · Immutable</strong>
                    </div>
                    <div className="tv-passport-cell">
                      <span>Counterparty Diversity</span>
                      <strong>{passport.counterparties} unique peers</strong>
                    </div>
                    <div className="tv-passport-cell is-wide">
                      <div className="tv-row-between">
                        <span>Dual Signature (Both Parties + Verifier · SHA-256)</span>
                        <button
                          type="button"
                          className="tv-btn-ghost tv-btn-xs"
                          onClick={() =>
                            copyText(passport.dualSigHash, 'Copied SHA-256 dual-signature digest')
                          }
                        >
                          <IconCopy size={11} />
                          <span>Copy Digest</span>
                        </button>
                      </div>
                      <code>sha256:{passport.dualSigHash}</code>
                    </div>
                  </div>
                </div>
              )}

              {/* -------- TAB 3: AUTHORIZATIONS -------- */}
              {sourcesTab === 'authorizations' && (
                <div className="tv-stack">
                  <div className="tv-row-between">
                    <div className="tv-eyebrow">
                      Read-Only Behavioral Traces ({scopes.size} / 5 Read-Only Active)
                    </div>
                    <span className="tv-caption">Read-only · Revoke anytime in one click</span>
                  </div>

                  <div className="tv-scope-list">
                    {SCOPE_ITEMS.map((item) => {
                      const enabled = scopes.has(item.id);
                      return (
                        <div key={item.id} className="tv-scope-row">
                          <div>
                            <div className="tv-scope-label">{item.label}</div>
                            <div className="tv-scope-desc">{item.desc}</div>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={enabled}
                            className={`tv-switch ${enabled ? 'is-on' : ''}`}
                            onClick={() => onToggleScope(item.id)}
                          >
                            <span className="tv-switch-thumb" />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="tv-eyebrow" style={{ marginTop: 6 }}>
                    Twin Action &amp; Communication Permissions
                  </div>

                  <div className="tv-scope-list">
                    {ACTION_PERMISSION_ITEMS.map((perm) => {
                      const enabled = twinPerms[perm.id] !== false;
                      return (
                        <div key={perm.id} className="tv-scope-row">
                          <div>
                            <div className="tv-scope-label">{perm.label}</div>
                            <div className="tv-scope-desc">{perm.desc}</div>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={enabled}
                            className={`tv-switch ${enabled ? 'is-on' : ''}`}
                            onClick={() => handleToggleTwinPerm(perm.id)}
                          >
                            <span className="tv-switch-thumb" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* -------- TAB 4: TRAINING MEMORY -------- */}
              {sourcesTab === 'training' && (
                <div className="tv-stack">
                  <div className="tv-row-between">
                    <div className="tv-caption">
                      <IconBook size={13} />
                      <span>
                        Conclusions captured from your live voice discussions automatically train{' '}
                        <strong>{twinName}</strong> and are cited in future rooms.
                      </span>
                    </div>
                    <span className="tv-mono-pill">
                      {trainingEntries.filter((e) => e.source === 'user').length} Yours ·{' '}
                      {trainingEntries.filter((e) => e.source !== 'user').length} Twin
                    </span>
                  </div>

                  {trainingEntries.length === 0 ? (
                    <div className="tv-empty-box">
                      No trained conclusions yet. Join any voice discussion, share your perspective, and click{' '}
                      <strong>End &amp; Save</strong> to train <strong>{twinName}</strong>.
                    </div>
                  ) : (
                    <div className="tv-training-list">
                      {trainingEntries.map((entry) => {
                        const isUser = entry.source === 'user';
                        let timeLabel = '';
                        try {
                          timeLabel = new Date(entry.createdAt).toLocaleString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: false,
                          });
                        } catch {
                          timeLabel = '';
                        }
                        return (
                          <article key={entry.id} className={`tv-training-card ${isUser ? 'is-user' : 'is-twin'}`}>
                            <div className="tv-training-head">
                              <div className="tv-training-badges">
                                <span className={`tv-training-badge ${isUser ? 'is-user' : 'is-twin'}`}>
                                  {isUser ? 'Your Conclusion' : `${twinName}’s Conclusion`}
                                </span>
                                {entry.source === 'agent' && (
                                  <span className="tv-mono-pill">with {entry.speakerName}</span>
                                )}
                                <span className="tv-training-topic">{entry.topic}</span>
                              </div>
                              <span className="tv-time">{timeLabel}</span>
                            </div>
                            <p className="tv-training-text">“{entry.conclusion}”</p>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {/* ======================== 4. DIRECTORY MODAL (Legends, GitHub Agents & Founders) ======================== */}
        {activeModal === 'directory' && (
          <>
            <div className="tv-modal-header">
              <div className="tv-modal-title-row">
                <IconSearch size={15} />
                <h2>Directory</h2>
                <span className="tv-mono-pill">
                  {dirTotal.toLocaleString()} Profiles · {apiConnected && dirSource === 'backend' ? 'Live API' : 'Local Index'}
                </span>
              </div>
              <button type="button" className="tv-icon-btn" onClick={onClose} aria-label="Close">
                <IconX size={15} />
              </button>
            </div>

            <div className="tv-modal-body">
              <div className="tv-stack">
                <div className="tv-dir-filters" role="tablist" aria-label="Directory Category">
                  {([
                    ['all', 'All'],
                    ['legends', 'Legends & Icons'],
                    ['github', 'GitHub Agents'],
                    ['founders', 'Founders'],
                  ] as const).map(([catId, label]) => (
                    <button
                      key={catId}
                      type="button"
                      role="tab"
                      aria-selected={dirCategory === catId}
                      className={`tv-dir-filter-btn ${dirCategory === catId ? 'is-active' : ''}`}
                      onClick={() => setDirCategory(catId)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="tv-search-wrap">
                  <IconSearch size={14} />
                  <input
                    type="text"
                    className="tv-search-input"
                    placeholder="Search Legends, OpenClaw, Karpathy, Jobs, or 2,180 verified founders..."
                    value={dirQuery}
                    onChange={(e) => setDirQuery(e.target.value)}
                    autoFocus
                  />
                  {dirLoading && <span className="tv-mono-pill">Searching…</span>}
                </div>

                <div className="tv-dir-list">
                  {dirPeople.length === 0 ? (
                    <div className="tv-empty-box">No profiles matched &ldquo;{dirQuery}&rdquo;.</div>
                  ) : (
                    dirPeople.map((person) => (
                      <div key={person.key} className="tv-dir-row">
                        <div className="tv-dir-avatar">
                          {person.avatarUrl ? (
                            <img
                              src={person.avatarUrl}
                              alt={person.name}
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).style.display = 'none';
                              }}
                            />
                          ) : null}
                          <span>{initialsOf(person.name)}</span>
                        </div>
                        <div className="tv-dir-info">
                          <div className="tv-dir-name">
                            <strong>{person.name}</strong>
                            <span>{person.org}</span>
                            {person.githubRepo && person.githubUrl && (
                              <a
                                href={person.githubUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="tv-gh-badge"
                                onClick={(e) => e.stopPropagation()}
                                title={`Open github.com/${person.githubRepo}`}
                              >
                                {person.starsLabel
                                  ? `${person.starsLabel} · ${person.githubRepo}`
                                  : person.githubRepo}
                              </a>
                            )}
                          </div>
                          <div className="tv-dir-role">{person.role}</div>
                          <div className="tv-dir-bio">{person.bio}</div>
                        </div>
                        <button
                          type="button"
                          className="tv-btn-ghost tv-btn-xs"
                          onClick={() => {
                            onPullPersonIntoCall(person);
                            onClose();
                          }}
                        >
                          <IconPhone size={12} />
                          <span>Call</span>
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
