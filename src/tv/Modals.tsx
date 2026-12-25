import React, { useCallback, useEffect, useState } from 'react';
import {
  DIRECT_PROVIDER_PRESETS,
  hasConfiguredDirectLlm,
  testDirectLlmConnection,
  type DirectLlmTestResult,
} from '../api/directLlm';
import {
  createPassportCommitment,
  fetchGitHubAgents,
  fetchSystemIntegrations,
  fetchTrustPassport,
  fetchTwinPermissions,
  listPeople,
  readByokConfig,
  readServerUrl,
  saveTwinPermissions,
  verifyPassportCommitment,
  writeByokConfig,
  writeServerUrl,
  type ByokConfig,
  type PlatformPerson,
  type SystemIntegrationsStatus,
  type TrustPassportLedger,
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
  IconZap,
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
  scopes: Record<string, boolean>;
  actions: Record<string, boolean>;
  onUpdatePermissions: (nextScopes: Record<string, boolean>, nextActions: Record<string, boolean>) => void;
  corpusCount: number;
  apiConnected: boolean;
  onPullPersonIntoCall: (person: PlatformPerson) => void;
  onByokUpdated?: (cfg: ByokConfig) => void;
  onToast: (msg: string) => void;
}

const READONLY_SCOPE_ITEMS = [
  { id: 'calendar_readonly', label: 'Calendar (Read-Only)', desc: 'Read-only schedule blocks and meeting availability' },
  { id: 'email_readonly', label: 'Email (Read-Only)', desc: 'Read-only research threads and project correspondence' },
  { id: 'notes_readonly', label: 'Notes & Docs (Read-Only)', desc: 'Read-only local drafts, lab notebooks, and papers' },
  { id: 'github_readonly', label: 'GitHub & Contacts (Read-Only)', desc: 'Read-only repositories, issues, and verified collaborators' },
  { id: 'social_readonly', label: 'Chats & Social (Read-Only)', desc: 'Read-only workspace threads and public social signals' },
] as const;

const ACTION_GRANT_ITEMS = [
  {
    id: 'auto_find_peers',
    label: 'Auto-Find Domain Peers',
    desc: 'Allow your 1:1 Twin to rank empirical matches across the verified founder index',
  },
  {
    id: 'auto_send_invites',
    label: 'Auto-Dispatch Outreach Invites',
    desc: 'Allow automated email / multi-channel peer invitations when builders are offline',
  },
  {
    id: 'auto_join_rooms',
    label: 'Auto-Join Scheduled Rooms',
    desc: 'Allow your Twin to enter encrypted voice rooms on your behalf when invited',
  },
  {
    id: 'auto_sign_commitments',
    label: 'Draft Verifiable Commitments',
    desc: 'Allow your Twin to prepare SHA-256 Trust Passport commitments for your approval',
  },
] as const;

const PROVIDER_DEFAULTS: Record<
  ByokConfig['provider'],
  { label: string; baseUrl: string; model: string; placeholder: string; needsKey: boolean }
> = {
  '': {
    label: 'Auto (Use Server Env / Local Ollama)',
    baseUrl: '',
    model: '',
    placeholder: '',
    needsKey: false,
  },
  openai: {
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    placeholder: 'sk-...',
    needsKey: true,
  },
  openai_compatible: {
    label: 'OpenAI-Compatible (OpenRouter / DeepSeek)',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'openai/gpt-4o-mini',
    placeholder: 'sk-or-...',
    needsKey: true,
  },
  anthropic: {
    label: 'Anthropic (Claude)',
    baseUrl: 'https://api.anthropic.com/v1',
    model: 'claude-3-5-sonnet-latest',
    placeholder: 'sk-ant-...',
    needsKey: true,
  },
  gemini: {
    label: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    model: 'gemini-2.5-flash',
    placeholder: 'AIza...',
    needsKey: true,
  },
  ollama: {
    label: 'Local Ollama (127.0.0.1:11434)',
    baseUrl: 'http://127.0.0.1:11434',
    model: 'llama3.2',
    placeholder: 'Not required for local Ollama',
    needsKey: false,
  },
};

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

function defaultDueDateStr(): string {
  const d = new Date(Date.now() + 7 * 86400 * 1000);
  return d.toISOString().slice(0, 10);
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
  actions,
  onUpdatePermissions,
  corpusCount,
  apiConnected,
  onPullPersonIntoCall,
  onByokUpdated,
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

  // ---------------- Models & Real System Integrations State ----------------
  const [integrations, setIntegrations] = useState<SystemIntegrationsStatus | null>(null);
  const [loadingIntegrations, setLoadingIntegrations] = useState(false);
  const [byok, setByok] = useState<ByokConfig>(() => readByokConfig());
  const [testingLlm, setTestingLlm] = useState(false);
  const [testResult, setTestResult] = useState<DirectLlmTestResult | null>(null);
  const [serverUrlInput, setServerUrlInput] = useState<string>(() => readServerUrl());
  const [serverPanelOpen, setServerPanelOpen] = useState(false);

  // ---------------- Personal Twin Center State (SQLite or Standalone SHA-256) ----------------
  const [sourcesTab, setSourcesTab] = useState<SourcesTab>(initialSourcesTab);
  const [twinInput, setTwinInput] = useState(twinName);

  const [passport, setPassport] = useState<TrustPassportLedger | null>(null);
  const [passportStorageMode, setPassportStorageMode] = useState<'sqlite' | 'standalone_local' | null>(null);
  const [passportLoading, setPassportLoading] = useState(false);
  const [passportError, setPassportError] = useState('');
  const [cmtCounterparty, setCmtCounterparty] = useState('');
  const [cmtAmount, setCmtAmount] = useState('2500');
  const [cmtCriterion, setCmtCriterion] = useState('');
  const [cmtDueDate, setCmtDueDate] = useState(() => defaultDueDateStr());
  const [cmtBusy, setCmtBusy] = useState(false);
  const [verifyingCmtId, setVerifyingCmtId] = useState<string | null>(null);

  const [permsSaving, setPermsSaving] = useState(false);
  const [permsUpdatedAt, setPermsUpdatedAt] = useState<string | null>(null);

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
    if (activeModal === 'sources') {
      setSourcesTab(initialSourcesTab);
    }
  }, [activeModal, initialSourcesTab]);

  // Load real backend integrations whenever Models modal opens
  const refreshIntegrations = useCallback(async () => {
    setLoadingIntegrations(true);
    try {
      const status = await fetchSystemIntegrations();
      setIntegrations(status);
    } finally {
      setLoadingIntegrations(false);
    }
  }, []);

  useEffect(() => {
    if (activeModal === 'models') {
      setByok(readByokConfig());
      setServerUrlInput(readServerUrl());
      setTestResult(null);
      void refreshIntegrations();
    }
  }, [activeModal, refreshIntegrations]);

  // Load real Trust Passport (SQLite when online, SHA-256 Local Ledger when standalone)
  const refreshPassport = useCallback(async () => {
    setPassportLoading(true);
    setPassportError('');
    try {
      const res = await fetchTrustPassport(accountId);
      if (res.ok && res.passport) {
        setPassport(res.passport);
        setPassportStorageMode(res.storageMode || (apiConnected ? 'sqlite' : 'standalone_local'));
      } else {
        setPassport(null);
        setPassportError(res.error || 'Could not load Trust Passport ledger.');
      }
    } finally {
      setPassportLoading(false);
    }
  }, [accountId, apiConnected]);

  useEffect(() => {
    if (activeModal !== 'sources') return;
    void refreshPassport();
    void fetchTwinPermissions(accountId).then((res) => {
      if (res.ok) {
        onUpdatePermissions(res.scopes, res.actions);
        setPermsUpdatedAt(res.updated_at);
      }
    });
  }, [activeModal, accountId, refreshPassport, onUpdatePermissions]);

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
      const parts: string[] = [];
      if (rec.backendPersisted) parts.push('SQLite persisted');
      if (rec.relayAckCount > 0) parts.push(`${rec.relayAckCount} Nostr relay ACK`);
      onToast(parts.length > 0 ? `Sealed · ${parts.join(' · ')}` : 'Sealed in local AES-256-GCM vault');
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

  const handleCreateCommitment = async (e: React.FormEvent) => {
    e.preventDefault();
    const counterparty = cmtCounterparty.trim();
    const criterion = cmtCriterion.trim();
    const amount = Number(cmtAmount);
    if (!counterparty || !criterion || !Number.isFinite(amount) || amount <= 0) {
      onToast('Enter counterparty, positive USD amount, and verifiable criterion.');
      return;
    }
    setCmtBusy(true);
    try {
      const res = await createPassportCommitment({
        account_id: accountId || 'me',
        counterparty,
        amount_usd: amount,
        criterion,
        due_date: cmtDueDate || defaultDueDateStr(),
        predicted_prob: 0.85,
      });
      if (res.ok && res.passport) {
        setPassport(res.passport);
        if (res.storageMode) setPassportStorageMode(res.storageMode);
        setCmtCounterparty('');
        setCmtCriterion('');
        onToast(
          res.storageMode === 'standalone_local'
            ? 'Commitment sealed in local SHA-256 ledger'
            : 'Commitment appended to SQLite SHA-256 ledger',
        );
      } else {
        onToast(res.error || 'Could not create commitment');
      }
    } finally {
      setCmtBusy(false);
    }
  };

  const handleVerifyCommitment = async (
    commitmentId: string,
    status: 'fulfilled_on_time' | 'defaulted',
  ) => {
    setVerifyingCmtId(commitmentId);
    try {
      const res = await verifyPassportCommitment(commitmentId, status);
      if (res.ok && res.passport) {
        setPassport(res.passport);
        if (res.storageMode) setPassportStorageMode(res.storageMode);
        onToast(
          status === 'fulfilled_on_time'
            ? `Verified on-time · Tier ${res.passport.tier} ($${res.passport.credit_limit_usd.toLocaleString()})`
            : `Default recorded · Tier ${res.passport.tier} ($${res.passport.credit_limit_usd.toLocaleString()})`,
        );
      } else {
        onToast(res.error || 'Verification failed');
      }
    } finally {
      setVerifyingCmtId(null);
    }
  };

  const handlePersistToggle = async (
    kind: 'scope' | 'action',
    key: string,
  ) => {
    const nextScopes = kind === 'scope' ? { ...scopes, [key]: !scopes[key] } : { ...scopes };
    const nextActions = kind === 'action' ? { ...actions, [key]: !actions[key] } : { ...actions };
    onUpdatePermissions(nextScopes, nextActions);
    setPermsSaving(true);
    try {
      const res = await saveTwinPermissions(accountId || 'me', nextScopes, nextActions);
      if (res.ok) {
        onUpdatePermissions(res.scopes, res.actions);
        setPermsUpdatedAt(res.updated_at);
      } else {
        onToast('Backend unreachable — permission change not saved to SQLite');
      }
    } finally {
      setPermsSaving(false);
    }
  };

  const enabledScopeCount = READONLY_SCOPE_ITEMS.filter((i) => Boolean(scopes[i.id])).length;
  const enabledActionCount = ACTION_GRANT_ITEMS.filter((i) => Boolean(actions[i.id])).length;

  const activeTier = passport?.tier ?? 0;
  const activeLimit = passport?.credit_limit_usd ?? 5000;
  const nextTier = activeTier + 1;
  const nextTierLimit = activeTier === 0 ? 15000 : 15000 * Math.pow(2, activeTier);
  const progressToNext = activeTier === 0 ? (passport?.fulfilled_count ?? 0) : (passport?.on_time_streak ?? 0) % 5;
  const targetForNext = activeTier === 0 ? 1 : 5;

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
                      Encrypted client-side (12-byte random IV), persisted to SQLite{' '}
                      <code>/api/v1/nostr/events</code>, and pushed to enabled WebSocket relays.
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
                      No sealed events yet. Send a message in a room or click <strong>Seal Note</strong> above to inspect live AES-256-GCM ciphertext and real relay OK receipts.
                    </div>
                  ) : (
                    <div className="tv-event-list">
                      {events.slice(0, 40).map((ev) => {
                        const plain = decryptedMap[ev.id];
                        const relayAcks = ev.relayAckCount ?? 0;
                        const persisted = ev.backendPersisted ?? ev.backendVerified;
                        return (
                          <div key={ev.id} className="tv-event-card">
                            <div className="tv-event-top">
                              <div className="tv-event-meta">
                                <strong>{ev.senderName}</strong>
                                <span className="tv-mono-pill">Kind {ev.kind}</span>
                                <span className="tv-mono-pill">{ev.roomId}</span>
                                {persisted ? (
                                  <span className="tv-verified-pill">
                                    <span className="tv-dot-live" />
                                    SQLite Persisted
                                  </span>
                                ) : (
                                  <span className="tv-mono-pill">Local Vault Only</span>
                                )}
                                <span className={relayAcks > 0 ? 'tv-verified-pill' : 'tv-mono-pill'}>
                                  {relayAcks > 0 ? `Relays: ${relayAcks} ACK` : 'Relays: 0 ACK'}
                                </span>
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
                        <div className="tv-eyebrow">Active Nostr Identity (NIP-19 Bech32)</div>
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
                      <div className="tv-eyebrow">Transport Mode</div>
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
                      <div className="tv-eyebrow">Event Kind</div>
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
                    <div className="tv-eyebrow">Configured WebSocket Relays</div>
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
                          <div className="tv-btn-group">
                            <span
                              className={r.lastStatus === 'ok' ? 'tv-verified-pill' : 'tv-mono-pill'}
                              title={r.lastMessage || r.lastStatus}
                            >
                              {r.lastStatus === 'ok'
                                ? 'OK'
                                : r.lastStatus === 'error'
                                  ? r.lastMessage?.slice(0, 24) || 'No ACK'
                                  : 'Idle'}
                            </span>
                            <button
                              type="button"
                              className="tv-icon-btn"
                              onClick={() => nostrClient.removeRelay(r.url)}
                              aria-label={`Remove ${r.url}`}
                            >
                              <IconTrash size={13} />
                            </button>
                          </div>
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
                        <div className="tv-eyebrow">Active Runtime Adapters</div>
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
                    <IconTerminal size={13} /> Hot-swap custom NIP-44 v2 cipher or BIP-340 Schnorr signers at runtime. Note: public Nostr relays verify BIP-340 Schnorr signatures, so connect NIP-07 or a Schnorr signer for public relay OK receipts.
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* ======================== 2. MODELS & DIRECT API MODAL ======================== */}
        {activeModal === 'models' && (
          <>
            <div className="tv-modal-header">
              <div className="tv-modal-title-row">
                <IconCpu size={15} />
                <h2>Models &amp; API</h2>
                {hasConfiguredDirectLlm(byok) ? (
                  <span className="tv-verified-pill">
                    <span className="tv-dot-live" />
                    <span>
                      {integrations?.ok
                        ? `Connected · ${byok.provider}`
                        : `Standalone Direct API · ${byok.provider}`}
                    </span>
                  </span>
                ) : integrations?.ok ? (
                  <span className="tv-verified-pill">
                    <span className="tv-dot-live" />
                    <span>
                      {integrations.llm.configured
                        ? `Connected to Loka Server · ${integrations.llm.active_provider}`
                        : 'Connected to Loka Server'}
                    </span>
                  </span>
                ) : (
                  <span className="tv-mono-pill">Add API Key to Start</span>
                )}
              </div>
              <button type="button" className="tv-icon-btn" onClick={onClose} aria-label="Close">
                <IconX size={15} />
              </button>
            </div>

            <div className="tv-modal-body">
              <div className="tv-stack">
                {/* 1-Click Direct API Provider Presets + Real Test & Save */}
                <form
                  className="tv-card tv-stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const cleaned: ByokConfig = {
                      provider: byok.provider,
                      apiKey: byok.apiKey.trim(),
                      baseUrl: byok.baseUrl.trim(),
                      model: byok.model.trim(),
                    };
                    writeByokConfig(cleaned);
                    onByokUpdated?.(cleaned);
                    onToast(
                      hasConfiguredDirectLlm(cleaned)
                        ? `Direct API saved (${cleaned.provider}${cleaned.model ? ` · ${cleaned.model}` : ''})`
                        : 'Saved model settings',
                    );
                    onClose();
                  }}
                >
                  <div className="tv-row-between">
                    <div className="tv-eyebrow">Direct LLM API (Runs 100% Standalone · Browser-Only Key)</div>
                    {hasConfiguredDirectLlm(byok) && (
                      <span className="tv-caption">No backend required</span>
                    )}
                  </div>

                  <div className="tv-preset-grid" role="group" aria-label="1-Click API Provider Presets">
                    {DIRECT_PROVIDER_PRESETS.map((preset) => {
                      const isActive =
                        byok.provider === preset.provider &&
                        (byok.baseUrl.trim() === preset.baseUrl ||
                          (preset.id === 'openai' && !byok.baseUrl.trim()) ||
                          (preset.id === 'anthropic' && !byok.baseUrl.trim()) ||
                          (preset.id === 'gemini' && !byok.baseUrl.trim()) ||
                          (preset.id === 'ollama' && !byok.baseUrl.trim()));
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          className={`tv-preset-card ${isActive ? 'is-active' : ''}`}
                          onClick={() => {
                            setByok((prev) => ({
                              ...prev,
                              provider: preset.provider,
                              baseUrl: preset.baseUrl,
                              model: preset.model,
                            }));
                            setTestResult(null);
                          }}
                        >
                          <strong>{preset.name}</strong>
                          <span>{preset.tagline}</span>
                        </button>
                      );
                    })}
                  </div>

                  {byok.provider !== '' && (
                    <>
                      {PROVIDER_DEFAULTS[byok.provider].needsKey && (
                        <label className="tv-field">
                          <span>API Key (stored only in your browser)</span>
                          <input
                            type="password"
                            className="tv-input"
                            autoComplete="off"
                            placeholder={PROVIDER_DEFAULTS[byok.provider].placeholder}
                            value={byok.apiKey}
                            onChange={(e) => {
                              setByok((p) => ({ ...p, apiKey: e.target.value }));
                              setTestResult(null);
                            }}
                          />
                        </label>
                      )}

                      <div className="tv-grid-2">
                        <label className="tv-field">
                          <span>Model</span>
                          <input
                            type="text"
                            className="tv-input"
                            placeholder={PROVIDER_DEFAULTS[byok.provider].model}
                            value={byok.model}
                            onChange={(e) => {
                              setByok((p) => ({ ...p, model: e.target.value }));
                              setTestResult(null);
                            }}
                          />
                        </label>
                        <label className="tv-field">
                          <span>Base URL</span>
                          <input
                            type="url"
                            className="tv-input"
                            placeholder={PROVIDER_DEFAULTS[byok.provider].baseUrl}
                            value={byok.baseUrl}
                            onChange={(e) => {
                              setByok((p) => ({ ...p, baseUrl: e.target.value }));
                              setTestResult(null);
                            }}
                          />
                        </label>
                      </div>
                    </>
                  )}

                  {testResult && (
                    <div
                      className={`tv-test-status ${testResult.ok ? 'is-ok' : 'is-err'}`}
                      role="status"
                    >
                      {testResult.ok ? <IconCheck size={13} /> : <IconZap size={13} />}
                      <span>
                        {testResult.ok ? `✓ ${testResult.detail}` : testResult.detail}
                      </span>
                    </div>
                  )}

                  <div className="tv-row-between">
                    <button
                      type="button"
                      className="tv-btn-ghost tv-btn-sm"
                      onClick={() => {
                        const cleared: ByokConfig = { provider: '', apiKey: '', baseUrl: '', model: '' };
                        setByok(cleared);
                        writeByokConfig(cleared);
                        setTestResult(null);
                        onByokUpdated?.(cleared);
                        onToast('Cleared browser API key');
                      }}
                    >
                      Clear
                    </button>

                    <div className="tv-row-actions">
                      <button
                        type="button"
                        className="tv-btn-ghost tv-btn-sm"
                        disabled={testingLlm || !hasConfiguredDirectLlm(byok)}
                        onClick={async () => {
                          const cleaned: ByokConfig = {
                            provider: byok.provider,
                            apiKey: byok.apiKey.trim(),
                            baseUrl: byok.baseUrl.trim(),
                            model: byok.model.trim(),
                          };
                          setTestingLlm(true);
                          setTestResult(null);
                          try {
                            const res = await testDirectLlmConnection(cleaned);
                            setTestResult(res);
                            if (res.ok) {
                              writeByokConfig(cleaned);
                              onByokUpdated?.(cleaned);
                              onToast(`✓ ${res.detail}`);
                            }
                          } finally {
                            setTestingLlm(false);
                          }
                        }}
                      >
                        <IconZap size={12} />
                        <span>{testingLlm ? 'Testing…' : 'Test & Save'}</span>
                      </button>
                      <button type="submit" className="tv-btn-primary">
                        Save &amp; Apply
                      </button>
                    </div>
                  </div>
                </form>

                {/* Collapsible Optional Loka Backend Server & Integrations Probe */}
                <div className="tv-card">
                  <div className="tv-row-between">
                    <div>
                      <div className="tv-eyebrow">Optional Loka Backend Server</div>
                      <div className="tv-caption" style={{ marginTop: 2 }}>
                        {integrations?.ok
                          ? `Connected (${serverUrlInput || '/api/platform'}) · SQLite WAL + W(q,t) active`
                          : 'Standalone Mode · Optional server not connected (app works without it)'}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="tv-btn-ghost tv-btn-xs"
                      onClick={() => setServerPanelOpen((o) => !o)}
                    >
                      <span>{serverPanelOpen ? 'Hide' : 'Configure'}</span>
                    </button>
                  </div>

                  {serverPanelOpen && (
                    <div className="tv-stack" style={{ marginTop: 12 }}>
                      <div className="tv-inline-form">
                        <input
                          type="text"
                          className="tv-input"
                          placeholder="/api/platform or https://api.yourdomain.com"
                          value={serverUrlInput}
                          onChange={(e) => setServerUrlInput(e.target.value)}
                        />
                        <button
                          type="button"
                          className="tv-btn-ghost tv-btn-sm"
                          disabled={loadingIntegrations}
                          onClick={() => {
                            writeServerUrl(serverUrlInput);
                            void refreshIntegrations();
                            onToast(
                              serverUrlInput.trim()
                                ? `Probing ${serverUrlInput.trim()}…`
                                : 'Reset to default /api/platform proxy',
                            );
                          }}
                        >
                          <IconRefresh size={12} />
                          <span>{loadingIntegrations ? 'Probing…' : 'Apply & Probe'}</span>
                        </button>
                      </div>

                      {integrations ? (
                        <div className="tv-integrations-grid">
                          <div className="tv-int-cell">
                            <span>SQLite WAL</span>
                            <strong className={integrations.database.ok ? 'is-ok' : 'is-off'}>
                              {integrations.database.ok
                                ? `Online · ${integrations.database.journal_mode.toUpperCase()}`
                                : 'Offline'}
                            </strong>
                          </div>
                          <div className="tv-int-cell">
                            <span>World Compiler W(q,t)</span>
                            <strong className={integrations.world_compiler.ok ? 'is-ok' : 'is-off'}>
                              {integrations.world_compiler.ok
                                ? `Ready · v${integrations.world_compiler.ontology_version}`
                                : 'Offline'}
                            </strong>
                          </div>
                          <div className="tv-int-cell">
                            <span>Server LLM Gateway</span>
                            <strong className={integrations.llm.configured ? 'is-ok' : 'is-off'}>
                              {integrations.llm.configured
                                ? `${integrations.llm.active_provider}`
                                : 'Unconfigured (using Direct API)'}
                            </strong>
                          </div>
                          <div className="tv-int-cell">
                            <span>Email Delivery</span>
                            <strong className={integrations.email.configured ? 'is-ok' : 'is-off'}>
                              {integrations.email.configured
                                ? `Live (${integrations.email.provider})`
                                : 'Unconfigured (dev queue)'}
                            </strong>
                          </div>
                          <div className="tv-int-cell">
                            <span>Neural TTS</span>
                            <strong
                              className={
                                integrations.tts.configured || (byok.provider === 'openai' && Boolean(byok.apiKey))
                                  ? 'is-ok'
                                  : 'is-off'
                              }
                            >
                              {integrations.tts.configured
                                ? integrations.tts.providers.join(' / ')
                                : byok.provider === 'openai' && byok.apiKey
                                  ? 'Direct OpenAI tts-1'
                                  : 'Browser Natural Voice'}
                            </strong>
                          </div>
                          <div className="tv-int-cell">
                            <span>WebRTC Signaling</span>
                            <strong className={integrations.webrtc_signaling.ok ? 'is-ok' : 'is-off'}>
                              {integrations.webrtc_signaling.ok
                                ? `Ready (${integrations.webrtc_signaling.mode})`
                                : 'Offline'}
                            </strong>
                          </div>
                        </div>
                      ) : (
                        <div className="tv-caption">
                          No Loka Server detected at <code>{serverUrlInput || '/api/platform'}</code>. Standalone Direct API, local SHA-256 Trust Passport, and WebSocket Nostr relays remain fully operational.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}

        {/* ======================== 3. MY 1:1 TWIN CENTER (4 TABS · 100% REAL SQLITE) ======================== */}
        {activeModal === 'sources' && (
          <>
            <div className="tv-modal-header">
              <div className="tv-modal-title-row">
                <IconSliders size={15} />
                <h2>My 1:1 Twin · {twinName}</h2>
                <span className="tv-mono-pill">
                  Tier {activeTier} · ${activeLimit.toLocaleString()}
                </span>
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
                          <span className={apiConnected || hasConfiguredDirectLlm(byok) ? 'tv-verified-pill' : 'tv-mono-pill'}>
                            <span className={apiConnected || hasConfiguredDirectLlm(byok) ? 'tv-dot-live' : 'tv-dot-muted'} />
                            <span>
                              {apiConnected
                                ? 'SQLite Live · E2EE Active'
                                : hasConfiguredDirectLlm(byok)
                                  ? 'Standalone Direct API · E2EE Active'
                                  : 'Standalone Local · Add API Key'}
                            </span>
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

                  <div className="tv-card">
                    <div className="tv-eyebrow">Account &amp; Cryptographic Identity</div>
                    <div className="tv-kv-grid">
                      <div className="tv-kv-row">
                        <span>Registered Email</span>
                        <strong>{userEmail || 'Not set'}</strong>
                      </div>
                      <div className="tv-kv-row">
                        <span>Account ID</span>
                        <code>{accountId || 'unassigned'}</code>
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
                        <strong>{identity.cipherName}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="tv-overview-grid">
                    <button
                      type="button"
                      className="tv-overview-card"
                      onClick={() => setSourcesTab('passport')}
                    >
                      <span className="tv-eyebrow">Entrusted Limit</span>
                      <strong>${activeLimit.toLocaleString()}</strong>
                      <span className="tv-overview-sub">
                        Tier {activeTier} · {passport?.fulfilled_count ?? 0} verified
                      </span>
                    </button>
                    <button
                      type="button"
                      className="tv-overview-card"
                      onClick={() => setSourcesTab('authorizations')}
                    >
                      <span className="tv-eyebrow">Authorizations</span>
                      <strong>{enabledScopeCount} / 5 Read-Only</strong>
                      <span className="tv-overview-sub">{enabledActionCount} / 4 actions enabled</span>
                    </button>
                    <button
                      type="button"
                      className="tv-overview-card"
                      onClick={() => setSourcesTab('training')}
                    >
                      <span className="tv-eyebrow">Twin Training</span>
                      <strong>{trainingEntries.length} Conclusions</strong>
                      <span className="tv-overview-sub">Grounded in SQLite</span>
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

              {/* -------- TAB 2: REAL SQLITE TRUST PASSPORT & ENTRUSTED LIMIT -------- */}
              {sourcesTab === 'passport' && (
                <div className="tv-stack">
                  {passportError && (
                    <div className="tv-onboard-error">
                      <div className="tv-row-between">
                        <span>{passportError}</span>
                        <button
                          type="button"
                          className="tv-btn-ghost tv-btn-xs"
                          onClick={() => void refreshPassport()}
                        >
                          <IconRefresh size={11} />
                          <span>Retry</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Entrusted Limit Ladder Card (Strictly Derived From SQLite Ledger) */}
                  <div className="tv-card tv-limit-card">
                    <div className="tv-row-between">
                      <div>
                        <div className="tv-eyebrow">
                        {passportStorageMode === 'standalone_local'
                          ? 'Standalone Trust Passport Ledger (Local WebCrypto SHA-256)'
                          : 'SQLite Trust Passport Ledger'}
                      </div>
                        <div className="tv-limit-hero">
                          <strong>${activeLimit.toLocaleString()}</strong>
                          <span className="tv-mono-pill">Tier {activeTier}</span>
                          <span className={activeTier >= 1 ? 'tv-verified-pill' : 'tv-mono-pill'}>
                            {activeTier === 0
                              ? '$5,000 unrecorded base'
                              : `${Math.round(activeLimit / 5000)}x unrecorded $5,000 base`}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="tv-btn-ghost tv-btn-xs"
                        disabled={passportLoading}
                        onClick={() => void refreshPassport()}
                      >
                        <IconRefresh size={11} />
                        <span>{passportLoading ? 'Syncing…' : 'Sync'}</span>
                      </button>
                    </div>

                    <div className="tv-limit-rules">
                      <strong>Tier 1 ($15,000)</strong> unlocks on first verified fulfillment ·{' '}
                      <strong>+1 Tier (2x Limit)</strong> every 5 consecutive on-time fulfillments ·{' '}
                      <strong>1 Default = -2 Tiers</strong> ·{' '}
                      <strong>Single-Commitment Cap: ${(passport?.single_tx_cap_usd ?? 0).toLocaleString()}</strong> (≤ 30% verified volume)
                    </div>

                    <div className="tv-limit-progress-wrap">
                      <div className="tv-row-between">
                        <span className="tv-caption">
                          {progressToNext} / {targetForNext} on-time fulfillment
                          {targetForNext > 1 ? 's' : ''} to Tier {nextTier} ($
                          {nextTierLimit.toLocaleString()})
                        </span>
                        <span className="tv-time">
                          {Math.min(100, Math.round((progressToNext / targetForNext) * 100))}%
                        </span>
                      </div>
                      <div className="tv-limit-track" aria-hidden="true">
                        <div
                          className="tv-limit-fill"
                          style={{
                            width: `${Math.min(100, Math.round((progressToNext / targetForNext) * 100))}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Honest 7-Field Record Passport Grid */}
                  <div className="tv-passport-grid">
                    <div className="tv-passport-cell">
                      <span>Fulfilled Volume</span>
                      <strong>
                        {passport?.fulfilled_count ?? 0} completed · $
                        {(passport?.verified_volume_usd ?? 0).toLocaleString()}
                      </strong>
                    </div>
                    <div className="tv-passport-cell">
                      <span>On-Time Streak</span>
                      <strong>
                        {passport?.fulfilled_on_time_count ?? 0} on-time · streak{' '}
                        {passport?.on_time_streak ?? 0}
                      </strong>
                    </div>
                    <div className="tv-passport-cell">
                      <span>Disputes &amp; Defaults</span>
                      <strong>
                        {passport?.disputed_count ?? 0} disputed · {passport?.defaulted_count ?? 0}{' '}
                        defaulted
                      </strong>
                    </div>
                    <div className="tv-passport-cell">
                      <span>Calibration (Brier Score)</span>
                      <strong>
                        {passport?.brier_score !== null && passport?.brier_score !== undefined
                          ? passport.brier_score.toFixed(4)
                          : 'No resolved records yet'}
                      </strong>
                    </div>
                    <div className="tv-passport-cell">
                      <span>Counterparty Diversity</span>
                      <strong>{passport?.unique_counterparties ?? 0} unique peers</strong>
                    </div>
                    <div className="tv-passport-cell">
                      <span>Open Commitments</span>
                      <strong>{passport?.open_commitments ?? 0} pending verification</strong>
                    </div>
                    <div className="tv-passport-cell is-wide">
                      <div className="tv-row-between">
                        <span>Chained SHA-256 Ledger Head</span>
                        <button
                          type="button"
                          className="tv-btn-ghost tv-btn-xs"
                          onClick={() =>
                            copyText(
                              passport?.chain_head_hash || '',
                              'Copied SHA-256 chain head digest',
                            )
                          }
                        >
                          <IconCopy size={11} />
                          <span>Copy Digest</span>
                        </button>
                      </div>
                      <code>sha256:{passport?.chain_head_hash || '0'.repeat(64)}</code>
                    </div>
                  </div>

                  {/* Real Form: New Verifiable Commitment -> POST /api/v1/passport/commitments */}
                  <form className="tv-card tv-commitment-form" onSubmit={(e) => void handleCreateCommitment(e)}>
                    <div className="tv-eyebrow">
                      {passportStorageMode === 'standalone_local'
                        ? 'New Verifiable Commitment (SHA-256 Chained on Device)'
                        : 'New Verifiable Commitment (Persisted in SQLite)'}
                    </div>
                    <div className="tv-grid-2">
                      <label className="tv-field">
                        <span>Counterparty</span>
                        <input
                          type="text"
                          className="tv-input"
                          required
                          placeholder="e.g. Shayan / Repovive"
                          value={cmtCounterparty}
                          onChange={(e) => setCmtCounterparty(e.target.value)}
                        />
                      </label>
                      <label className="tv-field">
                        <span>Amount (USD)</span>
                        <input
                          type="number"
                          className="tv-input"
                          required
                          min={1}
                          step="1"
                          value={cmtAmount}
                          onChange={(e) => setCmtAmount(e.target.value)}
                        />
                      </label>
                    </div>
                    <div className="tv-grid-2">
                      <label className="tv-field">
                        <span>Verifiable Criterion</span>
                        <input
                          type="text"
                          className="tv-input"
                          required
                          placeholder="e.g. Deliver Lean 4 bound proof repo"
                          value={cmtCriterion}
                          onChange={(e) => setCmtCriterion(e.target.value)}
                        />
                      </label>
                      <label className="tv-field">
                        <span>Due Date</span>
                        <input
                          type="date"
                          className="tv-input"
                          required
                          value={cmtDueDate}
                          onChange={(e) => setCmtDueDate(e.target.value)}
                        />
                      </label>
                    </div>
                    <div className="tv-row-end">
                      <button type="submit" className="tv-btn-primary tv-btn-sm" disabled={cmtBusy}>
                        <IconPlus size={13} />
                        <span>{cmtBusy ? 'Appending…' : 'Create Verifiable Commitment'}</span>
                      </button>
                    </div>
                  </form>

                  {/* Real Ledger Commitments List with Verify On-Time / Mark Default */}
                  <div className="tv-commitment-list">
                    {!passport || passport.commitments.length === 0 ? (
                      <div className="tv-empty-box">
                        0 commitments recorded in SQLite yet. Create a verifiable commitment above to begin building your cryptographic Trust Passport.
                      </div>
                    ) : (
                      passport.commitments.map((c) => (
                        <div key={c.commitment_id} className="tv-commitment-row">
                          <div className="tv-row-between">
                            <div className="tv-commitment-title">
                              <strong>{c.counterparty}</strong>
                              <span className="tv-mono-pill">${c.amount_usd.toLocaleString()}</span>
                              <span
                                className={
                                  c.status === 'fulfilled_on_time'
                                    ? 'tv-verified-pill'
                                    : c.status === 'defaulted'
                                      ? 'tv-danger-pill'
                                      : 'tv-mono-pill'
                                }
                              >
                                {c.status}
                              </span>
                            </div>
                            <span className="tv-time">Due {c.due_date}</span>
                          </div>
                          <div className="tv-commitment-crit">{c.criterion}</div>
                          <div className="tv-row-between">
                            <code className="tv-commitment-hash">
                              sha256:{c.digest_sha256.slice(0, 22)}…
                            </code>
                            {c.status === 'open' && (
                              <div className="tv-btn-group">
                                <button
                                  type="button"
                                  className="tv-btn-ghost tv-btn-xs"
                                  disabled={verifyingCmtId === c.commitment_id}
                                  onClick={() =>
                                    void handleVerifyCommitment(c.commitment_id, 'fulfilled_on_time')
                                  }
                                >
                                  <IconCheck size={11} />
                                  <span>Verify On-Time</span>
                                </button>
                                <button
                                  type="button"
                                  className="tv-btn-danger-ghost tv-btn-xs"
                                  disabled={verifyingCmtId === c.commitment_id}
                                  onClick={() =>
                                    void handleVerifyCommitment(c.commitment_id, 'defaulted')
                                  }
                                >
                                  <span>Mark Default</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* -------- TAB 3: REAL SQLITE PERSISTED AUTHORIZATIONS -------- */}
              {sourcesTab === 'authorizations' && (
                <div className="tv-stack">
                  <div className="tv-row-between">
                    <div className="tv-eyebrow">
                      Read-Only Data Scopes ({enabledScopeCount} / 5 Active · SQLite Persisted)
                    </div>
                    <span className="tv-caption">
                      {permsSaving
                        ? 'Saving…'
                        : permsUpdatedAt
                          ? `Synced · ${new Date(permsUpdatedAt).toLocaleTimeString('en-US', { hour12: false })}`
                          : 'Synced with /api/v1/twin/permissions'}
                    </span>
                  </div>

                  <div className="tv-scope-list">
                    {READONLY_SCOPE_ITEMS.map((item) => {
                      const enabled = Boolean(scopes[item.id]);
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
                            onClick={() => void handlePersistToggle('scope', item.id)}
                          >
                            <span className="tv-switch-thumb" />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="tv-eyebrow" style={{ marginTop: 6 }}>
                    Twin Action Grants ({enabledActionCount} / 4 Enabled)
                  </div>

                  <div className="tv-scope-list">
                    {ACTION_GRANT_ITEMS.map((perm) => {
                      const enabled = Boolean(actions[perm.id]);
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
                            onClick={() => void handlePersistToggle('action', perm.id)}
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
                        Conclusions captured from your live discussions are persisted in SQLite and injected into{' '}
                        <strong>{twinName}</strong>&apos;s real LLM system prompt.
                      </span>
                    </div>
                    <span className="tv-mono-pill">
                      {trainingEntries.filter((e) => e.source === 'user').length} Yours ·{' '}
                      {trainingEntries.filter((e) => e.source !== 'user').length} Twin
                    </span>
                  </div>

                  {trainingEntries.length === 0 ? (
                    <div className="tv-empty-box">
                      No trained conclusions yet. Join any room, send real thoughts, and click{' '}
                      <strong>End &amp; Save</strong> to persist conclusions into SQLite.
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
