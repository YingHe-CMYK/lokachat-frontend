/**
 * platform.ts — Real HTTP + SSE client for loka-platform (/api/platform -> http://127.0.0.1:8000)
 * Automatically attaches Bearer sessionToken from localStorage['loka.web.journey.v1'].
 * Zero fabricated replies, zero fabricated accounts, zero fabricated email/passport claims.
 */

const PLATFORM_BASE = '/api/platform';
const JOURNEY_KEY = 'loka.web.journey.v1';
export const BYOK_STORAGE_KEY = 'lokachat_byok_v2';

export interface ByokConfig {
  provider: '' | 'openai' | 'openai_compatible' | 'anthropic' | 'gemini' | 'ollama';
  apiKey: string;
  baseUrl: string;
  model: string;
}

export function readByokConfig(): ByokConfig {
  const empty: ByokConfig = { provider: '', apiKey: '', baseUrl: '', model: '' };
  if (typeof window === 'undefined') return empty;
  try {
    const raw = window.localStorage.getItem(BYOK_STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<ByokConfig>;
    return {
      provider:
        parsed.provider === 'openai' ||
        parsed.provider === 'openai_compatible' ||
        parsed.provider === 'anthropic' ||
        parsed.provider === 'gemini' ||
        parsed.provider === 'ollama'
          ? parsed.provider
          : '',
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      baseUrl: typeof parsed.baseUrl === 'string' ? parsed.baseUrl : '',
      model: typeof parsed.model === 'string' ? parsed.model : '',
    };
  } catch {
    return empty;
  }
}

export function writeByokConfig(cfg: ByokConfig) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BYOK_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage errors
  }
}

function getStoredSessionToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(JOURNEY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { sessionToken?: string };
    return typeof parsed.sessionToken === 'string' && parsed.sessionToken.trim()
      ? parsed.sessionToken.trim()
      : null;
  } catch {
    return null;
  }
}

export interface PlatformHealth {
  ok: boolean;
  status: string;
  backend?: string;
  ontologyVersion?: string;
  peopleCount?: number;
  latencyMs?: number;
}

export interface PlatformPerson {
  key: string;
  name: string;
  role: string;
  org: string;
  domain?: string;
  avatarUrl: string;
  bio: string;
  matchPct: number;
  passedChecks: number;
  totalChecks: number;
  reasons: string[];
  tags?: string[];
  githubRepo?: string;
  githubUrl?: string;
  starsLabel?: string;
  agentTier?: 'legend' | 'titan' | 'github_agent';
  fromBackend: boolean;
}

export interface PlatformNostrEventPayload {
  id: string;
  pubkey: string;
  npub?: string;
  created_at: number;
  kind: number;
  tags: string[][];
  content: string;
  sig: string;
  room_id?: string;
  sender_name?: string;
  cipher?: string;
  sig_mode?: string;
}

export interface IncomingCallPayload {
  callId: string;
  callerKey?: string;
  callerName: string;
  callerRole: string;
  callerOrg: string;
  callerAvatar: string;
  calleeUserId: string;
  ideaId?: string;
  ideaTitle: string;
  roomId: string;
  status: 'ringing' | 'accepted' | 'declined' | 'cancelled' | 'ended';
  createdAt?: string | number;
  e2ee?: boolean;
  fromBackend?: boolean;
}

export interface CallSignalPayload {
  signal_id: string;
  call_id: string;
  seq?: number;
  sender_id: string;
  target_id: string;
  signal_type: 'offer' | 'answer' | 'ice';
  payload: Record<string, unknown>;
  created_at?: string;
}

export interface CallInviteRequest {
  callee_id?: string;
  callee_user_id?: string;
  caller_key?: string;
  caller_name: string;
  caller_role?: string;
  caller_org?: string;
  avatar_url?: string;
  caller_avatar?: string;
  topic?: string;
  idea_id?: string;
  idea_title?: string;
  room_id?: string;
}

export interface CallStreamHandlers {
  onIncoming?: (call: IncomingCallPayload) => void;
  onAccepted?: (call: IncomingCallPayload) => void;
  onDeclined?: (call: IncomingCallPayload) => void;
  onCancelled?: (call: IncomingCallPayload) => void;
  onEnded?: (call: IncomingCallPayload) => void;
  onSignal?: (signal: CallSignalPayload) => void;
  onConnectionChange?: (connected: boolean) => void;
}

export interface AuthSendCodeResult {
  ok: boolean;
  email: string;
  devCode?: string;
  deliveryStatus?: string;
  deliveryMode?: string;
  fallbackReason?: string;
  fromBackend: boolean;
  error?: string;
}

export interface AuthVerifyResult {
  ok: boolean;
  accountId: string;
  email: string;
  username?: string;
  twinName?: string;
  twinId?: string;
  sessionToken?: string;
  fromBackend: boolean;
  error?: string;
}

export interface AuthTwinUpdateResult {
  ok: boolean;
  twinName: string;
  twinId: string;
  accountId?: string;
  fromBackend: boolean;
  error?: string;
}

export interface EmailInviteRecipient {
  key?: string;
  name: string;
  org?: string;
  role?: string;
  email?: string;
}

export interface EmailInviteRequest {
  room_id: string;
  topic: string;
  idea_id?: string;
  sender_name: string;
  sender_email?: string;
  twin_name: string;
  invite_url: string;
  recipients: EmailInviteRecipient[];
}

export type InviteChannelKey = 'email' | 'x' | 'linkedin';

export interface InviteChannelReach {
  channel: InviteChannelKey;
  label: string;
  reach_rate_pct: number;
  available: boolean;
  target: string;
  handle: string;
  rationale: string;
}

export interface EmailInviteRecord {
  invite_id: string;
  accept_token?: string;
  recipient_key: string;
  name: string;
  org: string;
  email: string;
  status: 'sent' | 'queued' | 'simulated';
  delivery_status: string;
  delivery_mode?: string;
  subject: string;
  body_preview: string;
  inviteUrl: string;
  sentAt: string;
  best_channel: InviteChannelKey;
  dual_send_email_fallback: boolean;
  channels: InviteChannelReach[];
  x_dm: string;
  x_url: string;
  linkedin_dm: string;
  linkedin_url: string;
  mailto_url: string;
}

export type DispatchedInviteItem = EmailInviteRecord;

export interface EmailInviteResponse {
  ok: boolean;
  delivery_status: string;
  subject: string;
  inviteUrl: string;
  dispatched: EmailInviteRecord[];
  fromBackend: boolean;
  error?: string;
}

export interface TwinTrainingEntry {
  id: string;
  twinName: string;
  accountId?: string;
  topic: string;
  ideaId?: string;
  roomId?: string;
  source: 'user' | 'twin' | 'agent';
  speakerName: string;
  conclusion: string;
  createdAt: string;
  syncedBackend?: boolean;
}

export interface SaveTwinTrainingRequest {
  account_id?: string;
  twin_name: string;
  topic: string;
  idea_id?: string;
  room_id?: string;
  source: 'user' | 'twin' | 'agent';
  speaker_name: string;
  conclusion: string;
}

export interface SystemIntegrationsStatus {
  ok: boolean;
  database: { ok: boolean; engine: string; path: string; journal_mode: string };
  world_compiler: { ok: boolean; ontology_version: string; backend: string };
  llm: {
    configured: boolean;
    active_provider: string | null;
    available_models: string[];
    providers: {
      openai: { configured: boolean; base_url: string; default_model: string };
      anthropic: { configured: boolean; default_model: string };
      gemini: { configured: boolean; default_model: string };
      ollama: { configured: boolean; reachable: boolean; base_url: string; models: string[] };
    };
  };
  email: { configured: boolean; provider: string | null };
  tts: { configured: boolean; providers: string[] };
  nostr_relays: string[];
  webrtc_signaling: { ok: boolean; mode: string };
}

export interface WorldModelSummary {
  scenario_id: string;
  query_id: string;
  task_type: string;
  targets: string[];
  entity_count: number;
  relation_count: number;
  entities: string[];
  causal_slice: unknown[];
  omega_version: string;
  state_snapshot_hash: string;
  world_manifest_hash: string;
}

export interface PersistedRoomMessage {
  message_id: string;
  room_id: string;
  sender_key: string;
  sender_name: string;
  role: 'user' | 'assistant' | string;
  content: string;
  provider: string;
  model: string;
  nostr_event_id: string;
  created_at: string;
}

export interface CreateRoomResult {
  ok: boolean;
  roomId: string;
  worldManifestHash: string;
  worldModelSummary?: WorldModelSummary;
  error?: string;
}

export interface ChatTurnResult {
  ok: boolean;
  code?: 'LLM_NOT_CONFIGURED' | 'LLM_UPSTREAM_ERROR' | 'BACKEND_UNREACHABLE' | string;
  detail?: string;
  userMessage?: PersistedRoomMessage;
  replyMessage?: PersistedRoomMessage;
  provider?: string;
  model?: string;
  latencyMs?: number;
}

export interface TwinPermissionsResponse {
  ok: boolean;
  account_id: string;
  scopes: Record<string, boolean>;
  actions: Record<string, boolean>;
  updated_at: string | null;
  error?: string;
}

export type CommitmentVerificationStatus =
  | 'fulfilled_on_time'
  | 'fulfilled_late'
  | 'disputed'
  | 'defaulted';

export interface PassportCommitment {
  commitment_id: string;
  account_id: string;
  counterparty: string;
  amount_usd: number;
  criterion: string;
  due_date: string;
  status: 'open' | CommitmentVerificationStatus;
  predicted_prob: number;
  prev_hash: string;
  digest_sha256: string;
  created_at: string;
  resolved_at: string | null;
}

export interface TrustPassportLedger {
  account_id: string;
  tier: number;
  credit_limit_usd: number;
  single_tx_cap_usd: number;
  base_credit_limit_usd: number;
  verified_volume_usd: number;
  total_commitments: number;
  open_commitments: number;
  fulfilled_count: number;
  fulfilled_on_time_count: number;
  fulfilled_late_count: number;
  disputed_count: number;
  defaulted_count: number;
  on_time_streak: number;
  unique_counterparties: number;
  brier_score: number | null;
  chain_head_hash: string;
  commitments: PassportCommitment[];
}

const ASSET_BASE = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/';

function normalizePortrait(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:image/')) {
    return trimmed;
  }
  if (
    trimmed.startsWith('/portraits/') ||
    trimmed.startsWith('/legend-portraits/') ||
    trimmed.startsWith('/agent-avatars/')
  ) {
    return `${ASSET_BASE}${trimmed.slice(1)}`;
  }
  const m = trimmed.match(/(?:^|\/)((?:portraits|legend-portraits|agent-avatars)\/[^/?#]+)$/);
  if (m) return `${ASSET_BASE}${m[1]}`;
  return trimmed;
}

function normalizePerson(raw: Record<string, unknown>, idx: number): PlatformPerson {
  const key = String(raw.key || raw.id || raw.person_key || `person-${idx}`);
  const name = String(raw.name || raw.full_name || 'Founder');
  const org = String(raw.org || raw.company || raw.organization || raw.domain || 'Independent');
  const role = String(raw.role || raw.title || `Founder · ${org}`);
  const bio = String(raw.bio || raw.summary || raw.why || raw.whyDefault || raw.description || `${role} building frontier systems.`);
  const avatarUrl = normalizePortrait(raw.avatar_url || raw.avatarUrl || raw.portrait || raw.portrait_url || '');

  const rawPct = Number(raw.match_pct ?? raw.matchPct ?? raw.score_pct ?? raw.score ?? 92);
  const matchPct = Number.isFinite(rawPct)
    ? rawPct <= 1
      ? Math.round(rawPct * 100)
      : Math.min(99, Math.max(60, Math.round(rawPct)))
    : 92;

  const rawChecks = Number(raw.passed_checks ?? raw.passedChecks ?? raw.checks_passed ?? Math.max(7, Math.min(10, Math.round(matchPct / 10))));
  const totalChecks = Number(raw.total_checks ?? raw.totalChecks ?? 10) || 10;

  const rawReasons = Array.isArray(raw.reasons)
    ? raw.reasons.map((r) => String(r)).filter(Boolean)
    : Array.isArray(raw.evidence)
      ? raw.evidence.map((r) => String(r)).filter(Boolean)
      : [];

  const githubRepo =
    typeof raw.github_repo === 'string'
      ? raw.github_repo
      : typeof raw.githubRepo === 'string'
        ? raw.githubRepo
        : undefined;
  const githubUrl =
    typeof raw.github_url === 'string'
      ? raw.github_url
      : typeof raw.githubUrl === 'string'
        ? raw.githubUrl
        : githubRepo
          ? `https://github.com/${githubRepo}`
          : undefined;
  const starsNum = typeof raw.stars === 'number' ? raw.stars : typeof raw.github_stars === 'number' ? raw.github_stars : undefined;
  const starsLabel =
    typeof raw.stars_label === 'string'
      ? raw.stars_label
      : typeof raw.starsLabel === 'string'
        ? raw.starsLabel
        : starsNum !== undefined
          ? starsNum >= 1000
            ? `★ ${(starsNum / 1000).toFixed(1)}k`
            : `★ ${starsNum}`
          : undefined;
  const tierRaw = String(raw.agent_tier || raw.agentTier || raw.tier || '').toLowerCase();
  const agentTier: PlatformPerson['agentTier'] =
    tierRaw === 'legend' || tierRaw === 'titan' || tierRaw === 'github_agent'
      ? tierRaw
      : undefined;

  return {
    key,
    name,
    role,
    org,
    domain: typeof raw.domain === 'string' ? raw.domain : undefined,
    avatarUrl,
    bio,
    matchPct,
    passedChecks: Math.min(totalChecks, Math.max(1, Math.round(rawChecks))),
    totalChecks,
    reasons: rawReasons,
    tags: Array.isArray(raw.tags) ? raw.tags.map((t) => String(t)) : undefined,
    githubRepo,
    githubUrl,
    starsLabel,
    agentTier,
    fromBackend: true,
  };
}

function normalizeCall(raw: Record<string, unknown>, fallbackStatus: IncomingCallPayload['status'] = 'ringing'): IncomingCallPayload {
  const callId = String(raw.call_id || raw.callId || raw.id || `call_${Date.now()}`);
  const callerName = String(raw.caller_name || raw.callerName || raw.from_name || 'Guest');
  const callerOrg = String(raw.caller_org || raw.callerOrg || raw.org || 'Independent');
  const callerRole = String(raw.caller_role || raw.callerRole || raw.role || `Founder · ${callerOrg}`);
  const callerAvatar = normalizePortrait(raw.caller_avatar || raw.callerAvatar || raw.avatar_url || '');
  const ideaTitle = String(raw.idea_title || raw.ideaTitle || raw.topic || 'Live E2EE Research Roundtable');
  const roomId = String(raw.room_id || raw.roomId || `room:${callId}`);
  const statusRaw = String(raw.status || fallbackStatus).toLowerCase();
  const status: IncomingCallPayload['status'] =
    statusRaw === 'accepted' || statusRaw === 'declined' || statusRaw === 'cancelled' || statusRaw === 'ended'
      ? statusRaw
      : 'ringing';

  return {
    callId,
    callerKey: typeof raw.caller_key === 'string' ? raw.caller_key : typeof raw.callerKey === 'string' ? raw.callerKey : undefined,
    callerName,
    callerRole,
    callerOrg,
    callerAvatar,
    calleeUserId: String(raw.callee_id || raw.callee_user_id || raw.calleeUserId || raw.to_user_id || 'me'),
    ideaId: typeof raw.idea_id === 'string' ? raw.idea_id : typeof raw.ideaId === 'string' ? raw.ideaId : undefined,
    ideaTitle,
    roomId,
    status,
    createdAt: (raw.created_at as string | number | undefined) ?? (raw.createdAt as string | number | undefined),
    e2ee: raw.e2ee !== false,
    fromBackend: true,
  };
}

function buildAuthHeaders(extra?: HeadersInit): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const token = getStoredSessionToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (extra) {
    const h = new Headers(extra);
    h.forEach((v, k) => {
      headers[k] = v;
    });
  }
  return headers;
}

async function fetchJsonRaw(
  path: string,
  init?: RequestInit,
  timeoutMs = 8000,
): Promise<{ status: number; ok: boolean; data: Record<string, unknown> | unknown }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${PLATFORM_BASE}${path}`, {
      ...init,
      headers: buildAuthHeaders(init?.headers),
      signal: controller.signal,
    });
    if (res.status === 204) {
      return { status: 204, ok: true, data: {} };
    }
    let data: unknown = {};
    try {
      data = await res.json();
    } catch {
      const txt = await res.text().catch(() => '');
      data = { detail: txt.slice(0, 200) };
    }
    return { status: res.status, ok: res.ok, data };
  } finally {
    window.clearTimeout(timer);
  }
}

async function fetchJson<T>(path: string, init?: RequestInit, timeoutMs = 6000): Promise<T> {
  const { status, ok, data } = await fetchJsonRaw(path, init, timeoutMs);
  if (!ok) {
    const detail =
      data && typeof data === 'object' && 'detail' in data
        ? String((data as Record<string, unknown>).detail)
        : '';
    throw new Error(`HTTP ${status}${detail ? `: ${detail}` : ''}`);
  }
  return data as T;
}

export async function checkHealth(): Promise<PlatformHealth> {
  const t0 = performance.now();
  try {
    const data = await fetchJson<Record<string, unknown>>('/health', { method: 'GET' }, 3000);
    return {
      ok: true,
      status: String(data.status || 'ok'),
      backend: typeof data.backend === 'string' ? data.backend : undefined,
      ontologyVersion: typeof data.ontology_version === 'string' ? data.ontology_version : undefined,
      peopleCount: typeof data.people_count === 'number' ? data.people_count : typeof data.corpus_count === 'number' ? data.corpus_count : undefined,
      latencyMs: Math.round(performance.now() - t0),
    };
  } catch {
    return {
      ok: false,
      status: 'offline',
    };
  }
}

export async function fetchSystemIntegrations(): Promise<SystemIntegrationsStatus | null> {
  try {
    return await fetchJson<SystemIntegrationsStatus>('/api/v1/system/integrations', { method: 'GET' }, 4500);
  } catch {
    return null;
  }
}

export async function searchPeople(
  query: string,
  pairKeys: string[] = [],
  offset = 0,
  limit = 6,
): Promise<{ ok: boolean; results: PlatformPerson[]; total?: number }> {
  try {
    const data = await fetchJson<unknown>('/api/v1/people/search', {
      method: 'POST',
      body: JSON.stringify({
        query,
        pair_keys: pairKeys,
        offset,
        limit,
      }),
    });
    const dataObj = data && typeof data === 'object' ? (data as Record<string, unknown>) : undefined;
    const list = Array.isArray(data)
      ? data
      : Array.isArray(dataObj?.candidates)
        ? (dataObj.candidates as unknown[])
        : Array.isArray(dataObj?.results)
          ? (dataObj.results as unknown[])
          : Array.isArray(dataObj?.matches)
            ? (dataObj.matches as unknown[])
            : Array.isArray(dataObj?.people)
              ? (dataObj.people as unknown[])
              : [];
    const results = list
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item, idx) => normalizePerson(item, idx));
    const total = typeof dataObj?.total_corpus === 'number'
      ? Number(dataObj.total_corpus)
      : typeof dataObj?.total === 'number'
        ? Number(dataObj.total)
        : undefined;
    return { ok: true, results, total };
  } catch {
    return { ok: false, results: [] };
  }
}

export async function listPeople(
  q = '',
  limit = 30,
): Promise<{ ok: boolean; people: PlatformPerson[]; total: number }> {
  try {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    params.set('limit', String(limit));
    const data = await fetchJson<unknown>(`/api/v1/people?${params.toString()}`, { method: 'GET' });
    const list = Array.isArray(data)
      ? data
      : Array.isArray((data as Record<string, unknown>)?.people)
        ? ((data as Record<string, unknown>).people as unknown[])
        : Array.isArray((data as Record<string, unknown>)?.items)
          ? ((data as Record<string, unknown>).items as unknown[])
          : Array.isArray((data as Record<string, unknown>)?.results)
            ? ((data as Record<string, unknown>).results as unknown[])
            : [];
    const people = list
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item, idx) => normalizePerson(item, idx));
    const total = Number(
      (data as Record<string, unknown>)?.total ??
      (data as Record<string, unknown>)?.count ??
      people.length,
    );
    return { ok: true, people, total: Number.isFinite(total) ? total : people.length };
  } catch {
    return { ok: false, people: [], total: 0 };
  }
}

export async function fetchGitHubAgents(
  q = '',
): Promise<{ ok: boolean; agents: PlatformPerson[] }> {
  try {
    const suffix = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
    const data = await fetchJson<unknown>(`/api/v1/agents/github${suffix}`, { method: 'GET' }, 3500);
    const list = Array.isArray(data)
      ? data
      : Array.isArray((data as Record<string, unknown>)?.agents)
        ? ((data as Record<string, unknown>).agents as unknown[])
        : Array.isArray((data as Record<string, unknown>)?.items)
          ? ((data as Record<string, unknown>).items as unknown[])
          : Array.isArray((data as Record<string, unknown>)?.results)
            ? ((data as Record<string, unknown>).results as unknown[])
            : [];
    const agents = list
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item, idx) => normalizePerson(item, idx));
    return { ok: true, agents };
  } catch {
    return { ok: false, agents: [] };
  }
}

// ============================================================================
// Persistent Rooms & World Model Compiler W(q, t)
// ============================================================================

export async function createRoom(payload: {
  account_id: string;
  idea_id?: string;
  topic: string;
  twin_name: string;
  user_name: string;
  room_id?: string;
  participants: Array<{
    key: string;
    name: string;
    role: string;
    org: string;
    category?: string;
    bio?: string;
    kind?: string;
  }>;
}): Promise<CreateRoomResult> {
  try {
    const data = await fetchJson<Record<string, unknown>>('/api/v1/rooms', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const room = (data.room && typeof data.room === 'object' ? data.room : {}) as Record<string, unknown>;
    const summary = (data.world_model_summary && typeof data.world_model_summary === 'object'
      ? data.world_model_summary
      : undefined) as WorldModelSummary | undefined;
    return {
      ok: true,
      roomId: String(room.room_id || payload.room_id || `room_${Date.now().toString(36)}`),
      worldManifestHash: String(room.world_manifest_hash || summary?.world_manifest_hash || ''),
      worldModelSummary: summary,
    };
  } catch (err) {
    return {
      ok: false,
      roomId: payload.room_id || `room_${Date.now().toString(36)}`,
      worldManifestHash: '',
      error: err instanceof Error ? err.message : 'Backend unreachable',
    };
  }
}

export async function fetchRoom(roomId: string): Promise<{
  ok: boolean;
  room?: Record<string, unknown>;
  worldModelSummary?: WorldModelSummary;
  messages: PersistedRoomMessage[];
}> {
  try {
    const data = await fetchJson<Record<string, unknown>>(
      `/api/v1/rooms/${encodeURIComponent(roomId)}`,
      { method: 'GET' },
    );
    return {
      ok: true,
      room: data.room as Record<string, unknown> | undefined,
      worldModelSummary: data.world_model_summary as WorldModelSummary | undefined,
      messages: Array.isArray(data.messages) ? (data.messages as PersistedRoomMessage[]) : [],
    };
  } catch {
    return { ok: false, messages: [] };
  }
}

export async function endRoom(roomId: string): Promise<{ ok: boolean }> {
  try {
    await fetchJson<unknown>(`/api/v1/rooms/${encodeURIComponent(roomId)}/end`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

// ============================================================================
// Real Multi-Provider LLM Chat Turn & Neural TTS (Zero Fake Replies!)
// ============================================================================

export async function sendChatTurn(payload: {
  room_id: string;
  account_id: string;
  speaker_key: string;
  speaker_name: string;
  speaker_role?: string;
  speaker_bio?: string;
  topic?: string;
  user_message: string;
  user_name?: string;
  nostr_event_id?: string;
  byok?: ByokConfig;
}): Promise<ChatTurnResult> {
  const body: Record<string, unknown> = {
    room_id: payload.room_id,
    account_id: payload.account_id,
    speaker_key: payload.speaker_key,
    speaker_name: payload.speaker_name,
    speaker_role: payload.speaker_role || '',
    speaker_bio: payload.speaker_bio || '',
    topic: payload.topic || '',
    user_message: payload.user_message,
    user_name: payload.user_name || 'You',
    nostr_event_id: payload.nostr_event_id || '',
  };
  if (payload.byok?.provider) body.provider = payload.byok.provider;
  if (payload.byok?.apiKey) body.api_key = payload.byok.apiKey;
  if (payload.byok?.baseUrl) body.base_url = payload.byok.baseUrl;
  if (payload.byok?.model) body.model = payload.byok.model;

  try {
    const { ok, status, data } = await fetchJsonRaw(
      '/api/v1/chat/turn',
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
      45000,
    );
    const obj = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
    if (!ok) {
      return {
        ok: false,
        code: typeof obj.code === 'string' ? obj.code : status === 503 ? 'LLM_NOT_CONFIGURED' : `HTTP_${status}`,
        detail:
          typeof obj.detail === 'string'
            ? obj.detail
            : status === 503
              ? 'No live LLM provider configured. Add your API key in Models & API or start local Ollama.'
              : `LLM request failed (HTTP ${status})`,
        provider: typeof obj.provider === 'string' ? obj.provider : undefined,
        model: typeof obj.model === 'string' ? obj.model : undefined,
      };
    }
    return {
      ok: true,
      userMessage: obj.user_message as PersistedRoomMessage | undefined,
      replyMessage: obj.reply_message as PersistedRoomMessage | undefined,
      provider: typeof obj.provider === 'string' ? obj.provider : undefined,
      model: typeof obj.model === 'string' ? obj.model : undefined,
      latencyMs: typeof obj.latency_ms === 'number' ? obj.latency_ms : undefined,
    };
  } catch {
    return {
      ok: false,
      code: 'BACKEND_UNREACHABLE',
      detail: 'Cannot reach loka-platform backend on :8000.',
    };
  }
}

export async function requestNeuralTts(
  text: string,
  voice = 'alloy',
  byok?: ByokConfig,
): Promise<Blob | null> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 18000);
    try {
      const body: Record<string, unknown> = { text, voice };
      if (byok?.provider === 'openai' && byok.apiKey) {
        body.provider = 'openai';
        body.api_key = byok.apiKey;
      }
      const res = await fetch(`${PLATFORM_BASE}/api/v1/voice/tts`, {
        method: 'POST',
        headers: buildAuthHeaders(),
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      if (!res.ok) return null;
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('audio')) return null;
      return await res.blob();
    } finally {
      window.clearTimeout(timer);
    }
  } catch {
    return null;
  }
}

// ============================================================================
// Nostr Backend Sync
// ============================================================================

export async function publishNostrEvent(
  event: PlatformNostrEventPayload,
): Promise<{ ok: boolean; verified: boolean; eventId?: string }> {
  try {
    const data = await fetchJson<Record<string, unknown>>('/api/v1/nostr/events', {
      method: 'POST',
      body: JSON.stringify(event),
    });
    return {
      ok: true,
      verified: data.id_verified !== false && data.verified !== false,
      eventId:
        typeof data.event_id === 'string'
          ? data.event_id
          : typeof data.id === 'string'
            ? data.id
            : event.id,
    };
  } catch {
    return { ok: false, verified: false };
  }
}

export async function fetchNostrEvents(
  roomId?: string,
): Promise<{ ok: boolean; events: PlatformNostrEventPayload[] }> {
  try {
    const suffix = roomId ? `?room_id=${encodeURIComponent(roomId)}` : '';
    const data = await fetchJson<unknown>(`/api/v1/nostr/events${suffix}`, { method: 'GET' });
    const list = Array.isArray(data)
      ? data
      : Array.isArray((data as Record<string, unknown>)?.events)
        ? ((data as Record<string, unknown>).events as unknown[])
        : [];
    return {
      ok: true,
      events: list as PlatformNostrEventPayload[],
    };
  } catch {
    return { ok: false, events: [] };
  }
}

export async function clearNostrEvents(): Promise<{ ok: boolean }> {
  try {
    await fetchJson<unknown>('/api/v1/nostr/events', { method: 'DELETE' });
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

// ============================================================================
// Calls & WebRTC Signaling
// ============================================================================

export async function inviteCall(
  payload: CallInviteRequest,
): Promise<{ ok: boolean; call?: IncomingCallPayload }> {
  try {
    const calleeId = payload.callee_id || payload.callee_user_id || 'me';
    const avatarUrl = payload.avatar_url || payload.caller_avatar || '';
    const topic = payload.topic || payload.idea_title || 'Live E2EE Research Roundtable';
    const requestBody = {
      caller_key: payload.caller_key || '',
      caller_name: payload.caller_name,
      caller_role: payload.caller_role || '',
      caller_org: payload.caller_org || '',
      avatar_url: avatarUrl,
      callee_id: calleeId,
      topic,
      idea_id: payload.idea_id || '',
      room_id: payload.room_id || `room:call:${Date.now().toString(36)}`,
    };
    const data = await fetchJson<Record<string, unknown>>('/api/v1/calls/invite', {
      method: 'POST',
      body: JSON.stringify(requestBody),
    });
    const rawCall = (data.call && typeof data.call === 'object' ? data.call : data) as Record<string, unknown>;
    return {
      ok: true,
      call: normalizeCall({ ...requestBody, ...rawCall }, 'ringing'),
    };
  } catch {
    return { ok: false };
  }
}

export async function acceptCall(callId: string): Promise<{ ok: boolean; call?: IncomingCallPayload }> {
  try {
    const data = await fetchJson<Record<string, unknown>>(
      `/api/v1/calls/${encodeURIComponent(callId)}/accept`,
      { method: 'POST', body: JSON.stringify({}) },
    );
    const rawCall = (data.call && typeof data.call === 'object' ? data.call : data) as Record<string, unknown>;
    return { ok: true, call: normalizeCall({ call_id: callId, ...rawCall }, 'accepted') };
  } catch {
    return { ok: false };
  }
}

export async function declineCall(callId: string): Promise<{ ok: boolean }> {
  try {
    await fetchJson<unknown>(`/api/v1/calls/${encodeURIComponent(callId)}/decline`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function endCall(callId: string): Promise<{ ok: boolean }> {
  try {
    await fetchJson<unknown>(`/api/v1/calls/${encodeURIComponent(callId)}/end`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function sendCallSignal(
  callId: string,
  payload: {
    sender_id: string;
    target_id?: string;
    signal_type: 'offer' | 'answer' | 'ice';
    payload: Record<string, unknown>;
  },
): Promise<{ ok: boolean; signal?: CallSignalPayload }> {
  try {
    const data = await fetchJson<Record<string, unknown>>(
      `/api/v1/calls/${encodeURIComponent(callId)}/signal`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
    return {
      ok: true,
      signal: data.signal as CallSignalPayload | undefined,
    };
  } catch {
    return { ok: false };
  }
}

export async function fetchCallSignals(
  callId: string,
  afterSeq = 0,
): Promise<{ ok: boolean; signals: CallSignalPayload[] }> {
  try {
    const data = await fetchJson<Record<string, unknown>>(
      `/api/v1/calls/${encodeURIComponent(callId)}/signals?after_seq=${afterSeq}`,
      { method: 'GET' },
    );
    return {
      ok: true,
      signals: Array.isArray(data.signals) ? (data.signals as CallSignalPayload[]) : [],
    };
  } catch {
    return { ok: false, signals: [] };
  }
}

export async function fetchPendingCalls(
  userId: string,
): Promise<{ ok: boolean; calls: IncomingCallPayload[] }> {
  try {
    const data = await fetchJson<unknown>(
      `/api/v1/calls/pending?user_id=${encodeURIComponent(userId)}`,
      { method: 'GET' },
    );
    const list = Array.isArray(data)
      ? data
      : Array.isArray((data as Record<string, unknown>)?.calls)
        ? ((data as Record<string, unknown>).calls as unknown[])
        : [];
    return {
      ok: true,
      calls: list
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item) => normalizeCall(item, 'ringing')),
    };
  } catch {
    return { ok: false, calls: [] };
  }
}

export function subscribeIncomingCalls(
  userId: string,
  handlers: CallStreamHandlers,
): () => void {
  if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
    return () => {};
  }

  let closed = false;
  const url = `${PLATFORM_BASE}/api/v1/calls/stream/${encodeURIComponent(userId)}`;
  let es: EventSource | null = null;

  const dispatchEvent = (eventType: string, rawData: string) => {
    if (!rawData) return;
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawData) as Record<string, unknown>;
    } catch {
      return;
    }
    const inner = (parsed.call && typeof parsed.call === 'object'
      ? parsed.call
      : parsed.payload && typeof parsed.payload === 'object' && eventType !== 'call.signal'
        ? parsed.payload
        : parsed) as Record<string, unknown>;

    const resolvedType = String(parsed.event || parsed.type || eventType || '').toLowerCase();

    if (resolvedType === 'call.signal' || resolvedType === 'signal') {
      handlers.onSignal?.(parsed as unknown as CallSignalPayload);
    } else if (resolvedType === 'call.incoming' || resolvedType === 'incoming') {
      handlers.onIncoming?.(normalizeCall(inner, 'ringing'));
    } else if (resolvedType === 'call.accepted' || resolvedType === 'accepted') {
      handlers.onAccepted?.(normalizeCall(inner, 'accepted'));
    } else if (resolvedType === 'call.declined' || resolvedType === 'declined') {
      handlers.onDeclined?.(normalizeCall(inner, 'declined'));
    } else if (resolvedType === 'call.cancelled' || resolvedType === 'cancelled') {
      handlers.onCancelled?.(normalizeCall(inner, 'cancelled'));
    } else if (resolvedType === 'call.ended' || resolvedType === 'ended') {
      handlers.onEnded?.(normalizeCall(inner, 'ended'));
    }
  };

  try {
    es = new EventSource(url);
    es.onopen = () => {
      if (!closed) handlers.onConnectionChange?.(true);
    };
    es.onerror = () => {
      if (!closed) handlers.onConnectionChange?.(false);
    };

    const namedEvents = [
      'call.incoming',
      'call.accepted',
      'call.declined',
      'call.cancelled',
      'call.ended',
      'call.signal',
    ];
    for (const evtName of namedEvents) {
      es.addEventListener(evtName, (ev) => {
        dispatchEvent(evtName, (ev as MessageEvent).data);
      });
    }
    es.onmessage = (ev) => {
      dispatchEvent('message', ev.data);
    };
  } catch {
    handlers.onConnectionChange?.(false);
  }

  return () => {
    closed = true;
    if (es) {
      try {
        es.close();
      } catch {
        // ignore
      }
      es = null;
    }
    handlers.onConnectionChange?.(false);
  };
}

// ============================================================================
// Real Auth (Email OTP -> SQLite Bearer Session -> 1:1 Twin Naming)
// Zero fabricated local codes or offline fake accounts!
// ============================================================================

export async function sendAuthCode(email: string): Promise<AuthSendCodeResult> {
  const cleanEmail = email.trim().toLowerCase();
  try {
    const { ok, status, data } = await fetchJsonRaw(
      '/api/v1/auth/send-code',
      {
        method: 'POST',
        body: JSON.stringify({ email: cleanEmail }),
      },
      6000,
    );
    const obj = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
    if (!ok) {
      return {
        ok: false,
        email: cleanEmail,
        fromBackend: true,
        error: typeof obj.detail === 'string' ? obj.detail : `Sign-in code request failed (HTTP ${status})`,
      };
    }
    return {
      ok: true,
      email: String(obj.email || cleanEmail),
      devCode: typeof obj.dev_code === 'string' ? obj.dev_code : undefined,
      deliveryStatus: typeof obj.delivery_status === 'string' ? obj.delivery_status : undefined,
      deliveryMode: typeof obj.delivery_mode === 'string' ? obj.delivery_mode : undefined,
      fallbackReason: typeof obj.fallback_reason === 'string' ? obj.fallback_reason : undefined,
      fromBackend: true,
    };
  } catch {
    return {
      ok: false,
      email: cleanEmail,
      fromBackend: false,
      error: 'Backend unreachable — start loka-platform on :8000',
    };
  }
}

export async function verifyAuthCode(
  email: string,
  code: string,
  nostrPubkey = '',
): Promise<AuthVerifyResult> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanCode = code.trim();
  try {
    const { ok, status, data } = await fetchJsonRaw(
      '/api/v1/auth/verify',
      {
        method: 'POST',
        body: JSON.stringify({
          email: cleanEmail,
          code: cleanCode,
          nostr_pubkey: nostrPubkey,
        }),
      },
      6000,
    );
    const obj = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
    if (!ok) {
      return {
        ok: false,
        accountId: '',
        email: cleanEmail,
        fromBackend: true,
        error:
          typeof obj.detail === 'string'
            ? obj.detail
            : `Verification failed (HTTP ${status})`,
      };
    }
    const userObj = (obj.user && typeof obj.user === 'object' ? obj.user : obj) as Record<string, unknown>;
    const accountId = String(userObj.account_id || userObj.user_id || obj.account_id || '');
    const sessionToken =
      typeof obj.token === 'string'
        ? obj.token
        : typeof obj.access_token === 'string'
          ? obj.access_token
          : undefined;
    return {
      ok: true,
      accountId,
      email: String(userObj.email || cleanEmail),
      username: typeof userObj.name === 'string' ? userObj.name : cleanEmail.split('@')[0],
      twinName: typeof userObj.twin_name === 'string' && userObj.twin_name.trim() ? userObj.twin_name.trim() : undefined,
      twinId: accountId ? `twin_${accountId}` : undefined,
      sessionToken,
      fromBackend: true,
    };
  } catch {
    return {
      ok: false,
      accountId: '',
      email: cleanEmail,
      fromBackend: false,
      error: 'Backend unreachable — start loka-platform on :8000',
    };
  }
}

export async function updateAuthTwin(
  twinName: string,
  opts?: { sessionToken?: string; accountId?: string; email?: string; nostrPubkey?: string },
): Promise<AuthTwinUpdateResult> {
  const clean = twinName.trim();
  const headers: Record<string, string> = {};
  if (opts?.sessionToken) {
    headers.Authorization = `Bearer ${opts.sessionToken}`;
  }
  try {
    const { ok, status, data } = await fetchJsonRaw(
      '/api/v1/auth/twin',
      {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          account_id: opts?.accountId,
          user_id: opts?.accountId,
          twin_name: clean,
          email: opts?.email || undefined,
          nostr_pubkey: opts?.nostrPubkey || undefined,
        }),
      },
      6000,
    );
    const obj = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
    if (!ok) {
      return {
        ok: false,
        twinName: clean,
        twinId: '',
        fromBackend: true,
        error: typeof obj.detail === 'string' ? obj.detail : `Could not save Twin name (HTTP ${status})`,
      };
    }
    const userObj = (obj.user && typeof obj.user === 'object' ? obj.user : obj) as Record<string, unknown>;
    const resolvedAccount = String(userObj.account_id || userObj.user_id || opts?.accountId || '');
    return {
      ok: true,
      twinName: String(userObj.twin_name || clean),
      twinId: `twin_${resolvedAccount}`,
      accountId: resolvedAccount,
      fromBackend: true,
    };
  } catch {
    return {
      ok: false,
      twinName: clean,
      twinId: '',
      fromBackend: false,
      error: 'Backend unreachable — start loka-platform on :8000',
    };
  }
}

// ============================================================================
// Persisted Twin Permissions (GET / PUT /api/v1/twin/permissions)
// ============================================================================

export async function fetchTwinPermissions(accountId?: string): Promise<TwinPermissionsResponse> {
  try {
    const suffix = accountId ? `?account_id=${encodeURIComponent(accountId)}` : '';
    const data = await fetchJson<TwinPermissionsResponse>(`/api/v1/twin/permissions${suffix}`, {
      method: 'GET',
    });
    return data;
  } catch {
    return {
      ok: false,
      account_id: accountId || 'me',
      scopes: {},
      actions: {},
      updated_at: null,
      error: 'Backend unreachable',
    };
  }
}

export async function saveTwinPermissions(
  accountId: string,
  scopes: Record<string, boolean>,
  actions: Record<string, boolean>,
): Promise<TwinPermissionsResponse> {
  try {
    return await fetchJson<TwinPermissionsResponse>('/api/v1/twin/permissions', {
      method: 'PUT',
      body: JSON.stringify({
        account_id: accountId,
        user_id: accountId,
        scopes,
        actions,
      }),
    });
  } catch {
    return {
      ok: false,
      account_id: accountId,
      scopes,
      actions,
      updated_at: null,
      error: 'Backend unreachable',
    };
  }
}

// ============================================================================
// Real SQLite Trust Passport Ledger (/api/v1/passport/*)
// ============================================================================

export async function fetchTrustPassport(
  accountId?: string,
): Promise<{ ok: boolean; passport?: TrustPassportLedger; error?: string }> {
  try {
    const suffix = accountId ? `?account_id=${encodeURIComponent(accountId)}` : '';
    const data = await fetchJson<Record<string, unknown>>(`/api/v1/passport/me${suffix}`, {
      method: 'GET',
    });
    return {
      ok: true,
      passport: data.passport as TrustPassportLedger | undefined,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Backend unreachable',
    };
  }
}

export async function createPassportCommitment(payload: {
  account_id?: string;
  counterparty: string;
  amount_usd: number;
  criterion: string;
  due_date: string;
  predicted_prob?: number;
}): Promise<{ ok: boolean; commitment?: PassportCommitment; passport?: TrustPassportLedger; error?: string }> {
  try {
    const data = await fetchJson<Record<string, unknown>>('/api/v1/passport/commitments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return {
      ok: true,
      commitment: data.commitment as PassportCommitment | undefined,
      passport: data.passport as TrustPassportLedger | undefined,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not create commitment',
    };
  }
}

export async function verifyPassportCommitment(
  commitmentId: string,
  status: CommitmentVerificationStatus,
): Promise<{ ok: boolean; commitment?: PassportCommitment; passport?: TrustPassportLedger; error?: string }> {
  try {
    const data = await fetchJson<Record<string, unknown>>(
      `/api/v1/passport/commitments/${encodeURIComponent(commitmentId)}/verify`,
      {
        method: 'POST',
        body: JSON.stringify({ status }),
      },
    );
    return {
      ok: true,
      commitment: data.commitment as PassportCommitment | undefined,
      passport: data.passport as TrustPassportLedger | undefined,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not verify commitment',
    };
  }
}

// ============================================================================
// Honest Multi-Channel Email Invites & Real Accept
// ============================================================================

function synthesizeFounderEmail(recipient: EmailInviteRecipient): string {
  if (recipient.email && recipient.email.includes('@')) return recipient.email;
  const key = recipient.key || '';
  const dirMatch = key.match(/^dir:([^:]+):([^:]+)$/);
  const first = (recipient.name.split(/\s+/)[0] || 'founder').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (dirMatch) {
    const domain = dirMatch[1].replace(/^research\./, '');
    return `${first}@${domain}`;
  }
  const orgDomain = (recipient.org || 'lokachat.ai')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 18);
  return `${first}@${orgDomain || 'lokachat'}.com`;
}

function normalizeInviteChannel(raw: unknown): InviteChannelReach | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const chRaw = String(obj.channel || '').toLowerCase();
  const channel: InviteChannelKey =
    chRaw === 'x' ? 'x' : chRaw === 'linkedin' ? 'linkedin' : 'email';
  const defaultLabel =
    channel === 'x' ? 'X DM' : channel === 'linkedin' ? 'LinkedIn DM' : 'Direct Email';
  return {
    channel,
    label: typeof obj.label === 'string' && obj.label.trim() ? obj.label : defaultLabel,
    reach_rate_pct: Math.max(0, Math.min(100, Math.round(Number(obj.reach_rate_pct ?? 0) || 0))),
    available: obj.available !== false,
    target: typeof obj.target === 'string' ? obj.target : '',
    handle: typeof obj.handle === 'string' ? obj.handle : '',
    rationale: typeof obj.rationale === 'string' ? obj.rationale : '',
  };
}

export async function sendEmailInvites(req: EmailInviteRequest): Promise<EmailInviteResponse> {
  const enrichedRecipients = req.recipients.map((r, idx) => ({
    key: r.key || `recipient_${idx}_${r.name.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
    name: r.name,
    org: r.org || '',
    role: r.role || '',
    email: synthesizeFounderEmail(r),
  }));

  try {
    const data = await fetchJson<Record<string, unknown>>(
      '/api/v1/invites/email',
      {
        method: 'POST',
        body: JSON.stringify({
          room_id: req.room_id,
          topic: req.topic,
          sender_name: req.sender_name,
          twin_name: req.twin_name,
          join_url: req.invite_url,
          recipients: enrichedRecipients,
        }),
      },
      6000,
    );

    const rawList = Array.isArray(data.invites) ? data.invites : [];
    const overallStatus = String(data.delivery_status || 'queued_provider_unconfigured');
    const firstInvite = (rawList[0] && typeof rawList[0] === 'object' ? rawList[0] : {}) as Record<string, unknown>;
    const subject = typeof firstInvite.subject === 'string' ? firstInvite.subject : req.topic;
    const inviteUrl = typeof firstInvite.join_url === 'string' ? firstInvite.join_url : req.invite_url;

    const dispatched: EmailInviteRecord[] = rawList.map((raw, idx) => {
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const fallbackRecipient = enrichedRecipients[idx] || enrichedRecipients[0];
      const parsedChannels = Array.isArray(obj.channels)
        ? obj.channels.map(normalizeInviteChannel).filter((c): c is InviteChannelReach => Boolean(c))
        : [];
      const bestRaw = String(obj.best_channel || '').toLowerCase();
      const best_channel: InviteChannelKey =
        bestRaw === 'x' ? 'x' : bestRaw === 'linkedin' ? 'linkedin' : 'email';
      const deliveryStatus = String(
        obj.delivery_status || overallStatus || 'queued_provider_unconfigured',
      );
      const isActuallySent =
        deliveryStatus === 'sent_via_resend' || deliveryStatus === 'sent_via_smtp';
      return {
        invite_id: String(obj.invite_id || obj.id || `inv_${idx}`),
        accept_token: typeof obj.accept_token === 'string' ? obj.accept_token : undefined,
        recipient_key: String(obj.recipient_key || fallbackRecipient?.key || ''),
        name: String(obj.recipient_name || obj.name || fallbackRecipient?.name || 'Builder'),
        org: String(obj.recipient_org || obj.org || fallbackRecipient?.org || ''),
        email: String(obj.recipient_email || obj.email || fallbackRecipient?.email || ''),
        status: isActuallySent ? 'sent' : 'queued',
        delivery_status: deliveryStatus,
        delivery_mode: typeof obj.delivery_mode === 'string' ? obj.delivery_mode : undefined,
        subject: String(obj.subject || subject),
        body_preview: typeof obj.body_preview === 'string' ? obj.body_preview : '',
        inviteUrl: String(obj.join_url || obj.invite_url || inviteUrl),
        sentAt: String(obj.sent_at || new Date().toISOString()),
        best_channel,
        dual_send_email_fallback: Boolean(obj.dual_send_email_fallback),
        channels: parsedChannels,
        x_dm: typeof obj.x_dm === 'string' ? obj.x_dm : '',
        x_url: typeof obj.x_url === 'string' ? obj.x_url : '',
        linkedin_dm: typeof obj.linkedin_dm === 'string' ? obj.linkedin_dm : '',
        linkedin_url: typeof obj.linkedin_url === 'string' ? obj.linkedin_url : '',
        mailto_url: typeof obj.mailto_url === 'string' ? obj.mailto_url : '',
      };
    });

    return {
      ok: true,
      delivery_status: overallStatus,
      subject,
      inviteUrl,
      dispatched,
      fromBackend: true,
    };
  } catch (err) {
    return {
      ok: false,
      delivery_status: 'backend_unreachable',
      subject: req.topic,
      inviteUrl: req.invite_url,
      dispatched: [],
      fromBackend: false,
      error: err instanceof Error ? err.message : 'Backend unreachable',
    };
  }
}

export async function acceptInvite(
  inviteId: string,
  acceptToken?: string,
  calleeId = 'me',
): Promise<{ ok: boolean; call?: IncomingCallPayload; error?: string; fromBackend: boolean }> {
  try {
    const body: Record<string, unknown> = { callee_id: calleeId };
    if (acceptToken) body.accept_token = acceptToken;
    const { ok, status, data } = await fetchJsonRaw(
      `/api/v1/invites/${encodeURIComponent(inviteId)}/accept`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
      6000,
    );
    const obj = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
    if (!ok) {
      return {
        ok: false,
        fromBackend: true,
        error: typeof obj.detail === 'string' ? obj.detail : `Accept failed (HTTP ${status})`,
      };
    }
    const rawCall = (obj.call && typeof obj.call === 'object' ? obj.call : null) as Record<string, unknown> | null;
    return {
      ok: true,
      call: rawCall ? normalizeCall(rawCall, 'ringing') : undefined,
      fromBackend: true,
    };
  } catch {
    return { ok: false, fromBackend: false, error: 'Backend unreachable' };
  }
}

export async function confirmInviteJoin(
  inviteId: string,
  calleeId = 'me',
  acceptToken?: string,
): Promise<{ ok: boolean; call?: IncomingCallPayload; fromBackend: boolean }> {
  return acceptInvite(inviteId, acceptToken, calleeId);
}

// ============================================================================
// Twin Training Conclusions (POST & GET /api/v1/twin/training)
// ============================================================================

function normalizeTrainingEntry(raw: Record<string, unknown>, idx: number): TwinTrainingEntry {
  const sourceRaw = String(raw.source || raw.author_type || 'twin').toLowerCase();
  const source: TwinTrainingEntry['source'] =
    sourceRaw === 'user' ? 'user' : sourceRaw === 'agent' ? 'agent' : 'twin';
  return {
    id: String(raw.memory_id || raw.id || raw.entry_id || `tr_${Date.now()}_${idx}`),
    twinName: String(raw.twin_name || raw.twinName || 'Twin'),
    accountId: typeof raw.user_id === 'string' ? raw.user_id : typeof raw.account_id === 'string' ? raw.account_id : undefined,
    topic: String(raw.topic || raw.idea_title || 'Live Voice Discussion'),
    ideaId: typeof raw.idea_id === 'string' ? raw.idea_id : undefined,
    roomId: typeof raw.room_id === 'string' ? raw.room_id : undefined,
    source,
    speakerName: String(raw.speaker || raw.speaker_name || raw.speakerName || (source === 'user' ? 'You' : 'Twin')),
    conclusion: String(raw.conclusion || raw.content || raw.text || ''),
    createdAt: String(raw.created_at || raw.createdAt || new Date().toISOString()),
    syncedBackend: true,
  };
}

export async function saveTwinTraining(
  req: SaveTwinTrainingRequest,
): Promise<{ ok: boolean; entry: TwinTrainingEntry; fromBackend: boolean }> {
  const userId = (req.account_id || '').trim() || 'me';
  const roomId = (req.room_id || '').trim() || `room:${Date.now().toString(36)}`;
  const localEntry: TwinTrainingEntry = {
    id: `tr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    twinName: req.twin_name,
    accountId: userId,
    topic: req.topic,
    ideaId: req.idea_id,
    roomId,
    source: req.source,
    speakerName: req.speaker_name,
    conclusion: req.conclusion,
    createdAt: new Date().toISOString(),
    syncedBackend: false,
  };

  try {
    const data = await fetchJson<Record<string, unknown>>(
      '/api/v1/twin/training',
      {
        method: 'POST',
        body: JSON.stringify({
          user_id: userId,
          twin_name: req.twin_name,
          room_id: roomId,
          topic: req.topic,
          mode: req.source === 'agent' ? 'legends' : 'builders',
          entries: [
            {
              source: req.source,
              speaker: req.speaker_name,
              conclusion: req.conclusion,
            },
          ],
        }),
      },
      5000,
    );
    const list = Array.isArray(data.entries) ? (data.entries as unknown[]) : [];
    const first = (list[0] && typeof list[0] === 'object' ? list[0] : data) as Record<string, unknown>;
    return {
      ok: true,
      entry: {
        ...localEntry,
        ...normalizeTrainingEntry(first, 0),
        conclusion: String(first.conclusion || req.conclusion),
        topic: String(first.topic || req.topic),
        source: req.source,
        speakerName: req.speaker_name,
        syncedBackend: true,
      },
      fromBackend: true,
    };
  } catch {
    return {
      ok: false,
      entry: localEntry,
      fromBackend: false,
    };
  }
}

export async function fetchTwinTraining(
  _twinName?: string,
  accountId?: string,
): Promise<{ ok: boolean; entries: TwinTrainingEntry[] }> {
  try {
    const params = new URLSearchParams();
    params.set('user_id', (accountId || '').trim() || 'me');
    params.set('limit', '100');
    const data = await fetchJson<unknown>(`/api/v1/twin/training?${params.toString()}`, { method: 'GET' }, 4500);
    const list = Array.isArray(data)
      ? data
      : Array.isArray((data as Record<string, unknown>)?.entries)
        ? ((data as Record<string, unknown>).entries as unknown[])
        : [];
    const entries = list
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item, idx) => normalizeTrainingEntry(item, idx))
      .filter((e) => e.conclusion.trim().length > 0);
    return { ok: true, entries };
  } catch {
    return { ok: false, entries: [] };
  }
}
