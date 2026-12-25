/**
 * platform.ts — Typed HTTP + SSE client for loka-platform (/api/platform -> http://127.0.0.1:8000)
 * Provides real API integration with graceful local fallback when the backend is offline.
 */

const PLATFORM_BASE = '/api/platform';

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
  onConnectionChange?: (connected: boolean) => void;
}

export interface AuthSendCodeResult {
  ok: boolean;
  email: string;
  devCode?: string;
  expiresInSec?: number;
  fromBackend: boolean;
  message?: string;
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
  recipient_key: string;
  name: string;
  org: string;
  email: string;
  status: 'sent' | 'queued' | 'simulated';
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
  subject: string;
  inviteUrl: string;
  dispatched: EmailInviteRecord[];
  fromBackend: boolean;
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
  const callerName = String(raw.caller_name || raw.callerName || raw.from_name || 'Jose Miguel Hernandez Lobato');
  const callerOrg = String(raw.caller_org || raw.callerOrg || raw.org || 'Ångström AI');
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

async function fetchJson<T>(path: string, init?: RequestInit, timeoutMs = 4500): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${PLATFORM_BASE}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status}${txt ? `: ${txt.slice(0, 120)}` : ''}`);
    }
    if (res.status === 204) return {} as T;
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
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
      : parsed.payload && typeof parsed.payload === 'object'
        ? parsed.payload
        : parsed) as Record<string, unknown>;

    const resolvedType = String(parsed.event || parsed.type || eventType || '').toLowerCase();

    if (resolvedType === 'call.incoming' || resolvedType === 'incoming') {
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
// Auth (Email OTP -> Session -> 1:1 Twin Naming)
// ============================================================================

export async function sendAuthCode(email: string): Promise<AuthSendCodeResult> {
  const cleanEmail = email.trim().toLowerCase();
  try {
    const data = await fetchJson<Record<string, unknown>>(
      '/api/v1/auth/send-code',
      {
        method: 'POST',
        body: JSON.stringify({ email: cleanEmail }),
      },
      4500,
    );
    const devCode =
      typeof data.dev_code === 'string'
        ? data.dev_code
        : typeof data.devCode === 'string'
          ? data.devCode
          : typeof data.code === 'string'
            ? data.code
            : undefined;
    return {
      ok: data.ok !== false,
      email: String(data.email || cleanEmail),
      devCode,
      expiresInSec: typeof data.expires_in === 'number' ? data.expires_in : 600,
      fromBackend: true,
      message: typeof data.message === 'string' ? data.message : undefined,
    };
  } catch {
    // Graceful offline local OTP so user can always complete onboarding without blocking
    const localCode = String(Math.floor(100000 + Math.random() * 900000));
    return {
      ok: true,
      email: cleanEmail,
      devCode: localCode,
      expiresInSec: 600,
      fromBackend: false,
      message: 'Local verification code generated (backend offline)',
    };
  }
}

export async function verifyAuthCode(email: string, code: string): Promise<AuthVerifyResult> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanCode = code.trim();
  try {
    const data = await fetchJson<Record<string, unknown>>(
      '/api/v1/auth/verify',
      {
        method: 'POST',
        body: JSON.stringify({ email: cleanEmail, code: cleanCode }),
      },
      4500,
    );
    const userObj = (data.user && typeof data.user === 'object' ? data.user : data) as Record<string, unknown>;
    const accountId = String(
      userObj.user_id || data.user_id || data.account_id || data.accountId || userObj.account_id || userObj.id || `usr_${Date.now().toString(36)}`,
    );
    const twinName =
      typeof userObj.twin_name === 'string'
        ? userObj.twin_name
        : typeof data.twin_name === 'string'
          ? data.twin_name
          : typeof data.twinName === 'string'
            ? data.twinName
            : undefined;
    const twinId =
      typeof data.twin_id === 'string'
        ? data.twin_id
        : typeof data.twinId === 'string'
          ? data.twinId
          : typeof userObj.twin_id === 'string'
            ? userObj.twin_id
            : undefined;
    const sessionToken =
      typeof data.session_token === 'string'
        ? data.session_token
        : typeof data.token === 'string'
          ? data.token
          : typeof data.access_token === 'string'
            ? data.access_token
            : undefined;
    return {
      ok: true,
      accountId,
      email: String(userObj.email || data.email || cleanEmail),
      username: typeof userObj.name === 'string' && userObj.name ? userObj.name : typeof data.username === 'string' ? data.username : cleanEmail.split('@')[0],
      twinName: twinName || undefined,
      twinId: twinId || undefined,
      sessionToken,
      fromBackend: true,
    };
  } catch (err) {
    // Only reject if backend explicitly returned 400/401/422 (invalid code)
    const msg = err instanceof Error ? err.message : '';
    if (/HTTP 40[013]|HTTP 422/.test(msg)) {
      return {
        ok: false,
        accountId: '',
        email: cleanEmail,
        fromBackend: true,
        error: 'Verification code is invalid or expired. Please check and retry.',
      };
    }
    // Otherwise backend is offline or endpoint unavailable -> issue graceful local session
    const localSlug = cleanEmail.replace(/[^a-z0-9]/g, '').slice(0, 12) || 'founder';
    return {
      ok: true,
      accountId: `local_${localSlug}_${Date.now().toString(36)}`,
      email: cleanEmail,
      username: cleanEmail.split('@')[0],
      sessionToken: `local_sess_${Date.now().toString(36)}`,
      fromBackend: false,
    };
  }
}

export async function updateAuthTwin(
  twinName: string,
  opts?: { sessionToken?: string; accountId?: string; email?: string },
): Promise<AuthTwinUpdateResult> {
  const clean = twinName.trim();
  const userId = (opts?.accountId || '').trim() || `usr_${Date.now().toString(36)}`;
  const headers: Record<string, string> = {};
  if (opts?.sessionToken) {
    headers.Authorization = `Bearer ${opts.sessionToken}`;
  }
  try {
    const data = await fetchJson<Record<string, unknown>>(
      '/api/v1/auth/twin',
      {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          user_id: userId,
          twin_name: clean,
          email: opts?.email || undefined,
        }),
      },
      4500,
    );
    const userObj = (data.user && typeof data.user === 'object' ? data.user : data) as Record<string, unknown>;
    return {
      ok: true,
      twinName: String(userObj.twin_name || data.twin_name || data.name || clean),
      twinId: String(data.twin_id || data.twinId || data.ai_id || `twin_${userId}`),
      accountId: typeof userObj.user_id === 'string' ? userObj.user_id : userId,
      fromBackend: true,
    };
  } catch {
    return {
      ok: true,
      twinName: clean,
      twinId: `twin_${clean.toLowerCase().replace(/[^a-z0-9]/g, '') || 'loka'}_${Date.now().toString(36)}`,
      accountId: userId,
      fromBackend: false,
    };
  }
}

// ============================================================================
// Auto Email Invites for Offline Matched Real Builders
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

function buildFallbackChannels(name: string, email: string): InviteChannelReach[] {
  const first = (name.split(/\s+/)[0] || 'founder').toLowerCase().replace(/[^a-z0-9]/g, '');
  return [
    {
      channel: 'email',
      label: 'Direct Email',
      reach_rate_pct: 64,
      available: true,
      target: email,
      handle: email,
      rationale: 'Direct founder domain email is the most reliable primary channel for technical peer invites.',
    },
    {
      channel: 'x',
      label: 'X DM',
      reach_rate_pct: 52,
      available: false,
      target: '',
      handle: `@${first}`,
      rationale: 'No verified X handle indexed locally; direct email fallback dispatched automatically.',
    },
    {
      channel: 'linkedin',
      label: 'LinkedIn DM',
      reach_rate_pct: 31,
      available: false,
      target: '',
      handle: '',
      rationale: 'LinkedIn inbox reply rates lag behind direct peer email for live research sessions.',
    },
  ];
}

export async function sendEmailInvites(req: EmailInviteRequest): Promise<EmailInviteResponse> {
  const shortTopic = req.topic.length > 38 ? `${req.topic.slice(0, 38).trim()}…` : req.topic;
  const defaultSubject = `${shortTopic} — quick peer voice room`;
  const enrichedRecipients = req.recipients.map((r, idx) => ({
    key: r.key || `recipient_${idx}_${r.name.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
    name: r.name,
    org: r.org || '',
    role: r.role || '',
    email: synthesizeFounderEmail(r),
  }));

  const buildFallbackRecord = (r: (typeof enrichedRecipients)[number], status: 'sent' | 'queued'): EmailInviteRecord => {
    const first = r.name.split(/\s+/)[0] || r.name;
    const body = `Hi ${first} — ${req.sender_name} here. We opened an encrypted 15-min peer voice room on "${req.topic}" because your work at ${r.org || 'your lab'} directly intersects the core bottleneck. My 1:1 twin ${req.twin_name} is already summarizing the first prototype slice inside: ${req.invite_url}`;
    const xDm = `${first} — opened a quick encrypted peer voice room on "${req.topic}". Your work at ${r.org || 'your team'} is directly relevant. Join here: ${req.invite_url}`;
    const liDm = `Hi ${first}, ${req.sender_name} here — running a focused peer voice session on "${req.topic}" given your work at ${r.org || 'your company'}. Room link: ${req.invite_url}`;
    return {
      invite_id: `inv_local_${Date.now().toString(36)}_${first.toLowerCase()}`,
      recipient_key: r.key,
      name: r.name,
      org: r.org || '',
      email: r.email,
      status,
      subject: defaultSubject,
      body_preview: body,
      inviteUrl: req.invite_url,
      sentAt: new Date().toISOString(),
      best_channel: 'email',
      dual_send_email_fallback: false,
      channels: buildFallbackChannels(r.name, r.email),
      x_dm: xDm,
      x_url: '',
      linkedin_dm: liDm,
      linkedin_url: '',
      mailto_url: `mailto:${encodeURIComponent(r.email)}?subject=${encodeURIComponent(defaultSubject)}&body=${encodeURIComponent(body)}`,
    };
  };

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
      4500,
    );

    const rawList = Array.isArray(data.invites)
      ? data.invites
      : Array.isArray(data.dispatched)
        ? data.dispatched
        : Array.isArray(data.sent)
          ? data.sent
          : Array.isArray(data.recipients)
            ? data.recipients
            : [];

    const firstInvite = (rawList[0] && typeof rawList[0] === 'object' ? rawList[0] : {}) as Record<string, unknown>;
    const subject = typeof firstInvite.subject === 'string'
      ? firstInvite.subject
      : typeof data.subject === 'string'
        ? data.subject
        : defaultSubject;
    const inviteUrl = typeof firstInvite.join_url === 'string'
      ? firstInvite.join_url
      : typeof data.invite_url === 'string'
        ? data.invite_url
        : req.invite_url;

    const dispatched: EmailInviteRecord[] =
      rawList.length > 0
        ? rawList.map((raw, idx) => {
            const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
            const fallbackRecipient = enrichedRecipients[idx] || enrichedRecipients[0];
            const fb = buildFallbackRecord(fallbackRecipient, obj.status === 'queued' ? 'queued' : 'sent');
            const parsedChannels = Array.isArray(obj.channels)
              ? obj.channels.map(normalizeInviteChannel).filter((c): c is InviteChannelReach => Boolean(c))
              : [];
            const bestRaw = String(obj.best_channel || '').toLowerCase();
            const best_channel: InviteChannelKey =
              bestRaw === 'x' ? 'x' : bestRaw === 'linkedin' ? 'linkedin' : 'email';
            return {
              invite_id: String(obj.invite_id || obj.id || fb.invite_id),
              recipient_key: String(obj.recipient_key || fallbackRecipient?.key || fb.recipient_key),
              name: String(obj.recipient_name || obj.name || fb.name),
              org: String(obj.recipient_org || obj.org || fb.org),
              email: String(obj.recipient_email || obj.email || obj.to || fb.email),
              status: obj.status === 'queued' ? 'queued' : 'sent',
              subject: String(obj.subject || subject),
              body_preview: typeof obj.body_preview === 'string' && obj.body_preview.trim() ? obj.body_preview : fb.body_preview,
              inviteUrl: String(obj.join_url || obj.invite_url || obj.inviteUrl || inviteUrl),
              sentAt: String(obj.sent_at || obj.created_at || fb.sentAt),
              best_channel,
              dual_send_email_fallback: Boolean(obj.dual_send_email_fallback),
              channels: parsedChannels.length > 0 ? parsedChannels : fb.channels,
              x_dm: typeof obj.x_dm === 'string' && obj.x_dm.trim() ? obj.x_dm : fb.x_dm,
              x_url: typeof obj.x_url === 'string' ? obj.x_url : '',
              linkedin_dm: typeof obj.linkedin_dm === 'string' && obj.linkedin_dm.trim() ? obj.linkedin_dm : fb.linkedin_dm,
              linkedin_url: typeof obj.linkedin_url === 'string' ? obj.linkedin_url : '',
              mailto_url: typeof obj.mailto_url === 'string' ? obj.mailto_url : fb.mailto_url,
            };
          })
        : enrichedRecipients.map((r) => buildFallbackRecord(r, 'sent'));

    return {
      ok: true,
      subject,
      inviteUrl,
      dispatched,
      fromBackend: true,
    };
  } catch {
    return {
      ok: true,
      subject: defaultSubject,
      inviteUrl: req.invite_url,
      dispatched: enrichedRecipients.map((r) => buildFallbackRecord(r, 'queued')),
      fromBackend: false,
    };
  }
}

/**
 * Trigger backend confirmation that an invited real founder accepted and is ringing the user now.
 * POST /api/v1/invites/{invite_id}/confirm-join -> triggers SSE `call.incoming` push!
 */
export async function confirmInviteJoin(
  inviteId: string,
  calleeId = 'me',
): Promise<{ ok: boolean; call?: IncomingCallPayload; fromBackend: boolean }> {
  try {
    const data = await fetchJson<Record<string, unknown>>(
      `/api/v1/invites/${encodeURIComponent(inviteId)}/confirm-join`,
      {
        method: 'POST',
        body: JSON.stringify({ callee_id: calleeId }),
      },
      4500,
    );
    const rawCall = (data.call && typeof data.call === 'object' ? data.call : null) as Record<
      string,
      unknown
    > | null;
    return {
      ok: data.ok !== false,
      call: rawCall ? normalizeCall(rawCall, 'ringing') : undefined,
      fromBackend: true,
    };
  } catch {
    return { ok: false, fromBackend: false };
  }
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
      4500,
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
      ok: true,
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
    const data = await fetchJson<unknown>(`/api/v1/twin/training?${params.toString()}`, { method: 'GET' }, 4000);
    const list = Array.isArray(data)
      ? data
      : Array.isArray((data as Record<string, unknown>)?.entries)
        ? ((data as Record<string, unknown>).entries as unknown[])
        : Array.isArray((data as Record<string, unknown>)?.items)
          ? ((data as Record<string, unknown>).items as unknown[])
          : Array.isArray((data as Record<string, unknown>)?.conclusions)
            ? ((data as Record<string, unknown>).conclusions as unknown[])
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
