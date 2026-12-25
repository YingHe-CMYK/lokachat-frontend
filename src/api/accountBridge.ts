/**
 * accountBridge.ts — Unified Bridge for Original :8780 Account Backend + Privy Email/Embedded Wallet
 * + loka-platform /api/v1/auth/privy-sync.
 *
 * Strictly zero 404 noise on static standalone hosts (github.io / pages.dev / vercel.app / netlify.app)
 * unless the user explicitly configures an Account Server URL or Privy App ID override.
 */

import type { Account, Companion } from '../contracts';
import { getPlatformBase, readServerUrl } from './platform';

export const ACCOUNT_SERVER_STORAGE_KEY = 'loka_account_server_url';
export const PRIVY_OVERRIDE_STORAGE_KEY = 'loka_privy_app_id';

export interface AccountServerConfig {
  appId: string;
  clientId: string;
  ready: boolean;
  source: 'override' | 'server' | 'proxy' | 'none';
}

export interface PrivyPlatformSyncPayload {
  privy_user_id: string;
  email?: string;
  wallet_address?: string;
  username?: string;
  twin_name?: string;
  nostr_npub?: string;
  access_token?: string;
}

export interface PrivyPlatformSyncResult {
  ok: boolean;
  sessionToken?: string;
  accountId?: string;
  twinId?: string;
  twinName?: string;
  error?: string;
}

let paramsHydrated = false;

export function isStaticStandaloneHost(): boolean {
  if (typeof window === 'undefined') return false;
  return /(github\.io|pages\.dev|netlify\.app|vercel\.app)$/i.test(window.location.hostname);
}

/** Read ?account_api=... and ?privy_app_id=... once on boot, persist cleanly, and strip from URL bar */
export function hydrateAccountParamsFromUrl(): void {
  if (paramsHydrated || typeof window === 'undefined') return;
  paramsHydrated = true;
  try {
    const params = new URLSearchParams(window.location.search);
    let mutated = false;
    const acctApi = params.get('account_api');
    if (acctApi && /^https?:\/\//i.test(acctApi.trim())) {
      writeAccountServerUrl(acctApi.trim());
      params.delete('account_api');
      mutated = true;
    }
    const privyOverride = params.get('privy_app_id');
    if (privyOverride && privyOverride.trim().length > 4) {
      writePrivyAppIdOverride(privyOverride.trim());
      params.delete('privy_app_id');
      mutated = true;
    }
    if (mutated) {
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
      window.history.replaceState({}, '', nextUrl);
    }
  } catch {
    // ignore malformed URL
  }
}

export function readAccountServerUrl(): string {
  hydrateAccountParamsFromUrl();
  if (typeof window === 'undefined') return '';
  try {
    return (window.localStorage.getItem(ACCOUNT_SERVER_STORAGE_KEY) || '').trim().replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function writeAccountServerUrl(url: string): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = url.trim().replace(/\/+$/, '');
    if (clean) {
      window.localStorage.setItem(ACCOUNT_SERVER_STORAGE_KEY, clean);
    } else {
      window.localStorage.removeItem(ACCOUNT_SERVER_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function readPrivyAppIdOverride(): string {
  hydrateAccountParamsFromUrl();
  if (typeof window === 'undefined') return '';
  try {
    return (window.localStorage.getItem(PRIVY_OVERRIDE_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function writePrivyAppIdOverride(appId: string): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = appId.trim();
    if (clean) {
      window.localStorage.setItem(PRIVY_OVERRIDE_STORAGE_KEY, clean);
    } else {
      window.localStorage.removeItem(PRIVY_OVERRIDE_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

/** Resolve base URL for :8780 Account Backend calls ('' = relative /api/* proxy on localhost) */
export function getAccountApiBase(): string {
  return readAccountServerUrl();
}

export function hasAccountBackendConfigured(): boolean {
  return Boolean(readAccountServerUrl()) || !isStaticStandaloneHost();
}

async function fetchJsonWithTimeout<T>(
  url: string,
  init: RequestInit,
  timeoutMs = 5000,
): Promise<{ ok: boolean; status: number; data: T | null }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    let data: T | null = null;
    try {
      data = (await res.json()) as T;
    } catch {
      data = null;
    }
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fetchAccountConfig(): Promise<AccountServerConfig> {
  hydrateAccountParamsFromUrl();

  const overrideAppId = readPrivyAppIdOverride();
  if (overrideAppId) {
    return {
      appId: overrideAppId,
      clientId: '',
      ready: true,
      source: 'override',
    };
  }

  const customServer = readAccountServerUrl();
  if (customServer) {
    const res = await fetchJsonWithTimeout<{ appId?: string; clientId?: string; ready?: boolean }>(
      `${customServer}/api/config`,
      { method: 'GET' },
      4000,
    );
    const appId = typeof res.data?.appId === 'string' ? res.data.appId.trim() : '';
    const clientId = typeof res.data?.clientId === 'string' ? res.data.clientId.trim() : '';
    const ready = Boolean(res.ok && res.data?.ready && appId);
    return { appId, clientId, ready, source: ready ? 'server' : 'none' };
  }

  // Strictly zero console 404 on static standalone origins without configured server
  if (isStaticStandaloneHost()) {
    return { appId: '', clientId: '', ready: false, source: 'none' };
  }

  // On localhost, probe Vite proxy /api/config (-> :8780 account backend or loka-platform)
  const res = await fetchJsonWithTimeout<{ appId?: string; clientId?: string; ready?: boolean }>(
    '/api/config',
    { method: 'GET' },
    3500,
  );
  const appId = typeof res.data?.appId === 'string' ? res.data.appId.trim() : '';
  const clientId = typeof res.data?.clientId === 'string' ? res.data.clientId.trim() : '';
  const ready = Boolean(res.ok && res.data?.ready && appId);
  return { appId, clientId, ready, source: ready ? 'proxy' : 'none' };
}

async function callAccountApi<T>(
  path: string,
  token: string,
  method: 'GET' | 'PUT' = 'GET',
  body?: unknown,
): Promise<T> {
  if (!hasAccountBackendConfigured()) {
    throw new Error('ACCOUNT_SERVER_UNCONFIGURED');
  }
  const base = getAccountApiBase();
  const res = await fetchJsonWithTimeout<T & { error?: string }>(
    `${base}${path}`,
    {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    },
    6000,
  );
  if (!res.ok || !res.data) {
    const errMsg =
      res.data && typeof res.data === 'object' && 'error' in res.data
        ? String((res.data as { error?: string }).error)
        : `Account API HTTP ${res.status}`;
    throw new Error(errMsg);
  }
  return res.data;
}

export async function fetchAccountMe(token: string): Promise<Account> {
  return callAccountApi<Account>('/api/me', token, 'GET');
}

export async function saveAccountUsername(token: string, username: string): Promise<Account> {
  return callAccountApi<Account>('/api/me', token, 'PUT', { username });
}

export async function fetchAccountCompanion(token: string): Promise<{ companion: Companion | null }> {
  return callAccountApi<{ companion: Companion | null }>('/api/companion', token, 'GET');
}

export async function saveAccountCompanion(
  token: string,
  name: string,
): Promise<{ companion: Companion }> {
  return callAccountApi<{ companion: Companion }>('/api/companion', token, 'PUT', { name });
}

export async function syncPrivyIdentityToPlatform(
  payload: PrivyPlatformSyncPayload,
): Promise<PrivyPlatformSyncResult> {
  // Avoid 404 spam on static hosts without a configured Loka backend URL
  if (isStaticStandaloneHost() && !readServerUrl()) {
    return { ok: false, error: 'Standalone static mode (no loka-platform URL)' };
  }

  const base = getPlatformBase();
  const res = await fetchJsonWithTimeout<Record<string, unknown>>(
    `${base}/api/v1/auth/privy-sync`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    6000,
  );
  if (!res.ok || !res.data) {
    return {
      ok: false,
      error:
        res.data && typeof res.data.detail === 'string'
          ? res.data.detail
          : `Privy platform sync HTTP ${res.status}`,
    };
  }
  const obj = res.data;
  const userObj = (obj.user && typeof obj.user === 'object' ? obj.user : obj) as Record<string, unknown>;
  const accountId = String(userObj.account_id || userObj.user_id || obj.account_id || '');
  const sessionToken =
    typeof obj.token === 'string'
      ? obj.token
      : typeof obj.access_token === 'string'
        ? obj.access_token
        : typeof obj.session_token === 'string'
          ? obj.session_token
          : undefined;
  const twinName =
    typeof userObj.twin_name === 'string' && userObj.twin_name.trim()
      ? userObj.twin_name.trim()
      : typeof obj.twin_name === 'string' && obj.twin_name.trim()
        ? obj.twin_name.trim()
        : undefined;
  const twinId =
    typeof obj.twin_id === 'string'
      ? obj.twin_id
      : accountId
        ? `twin_${accountId}`
        : undefined;

  return {
    ok: true,
    sessionToken,
    accountId: accountId || undefined,
    twinId,
    twinName,
  };
}
