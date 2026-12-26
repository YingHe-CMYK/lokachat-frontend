import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { PrivyProvider, useCreateWallet, usePrivy } from '@privy-io/react-auth';
import {
  fetchAccountCompanion,
  fetchAccountConfig,
  fetchAccountMe,
  hasAccountBackendConfigured,
  readAccountServerUrl,
  readPrivyAppIdOverride,
  syncPrivyIdentityToPlatform,
  writeAccountServerUrl,
  writePrivyAppIdOverride,
  type AccountServerConfig,
} from '../api/accountBridge';
import { nostrClient } from '../nostr/nostrClient';

export interface PrivyHydratedIdentity {
  accountId: string;
  privyUserId: string;
  email?: string;
  username?: string;
  walletAddress?: string;
  twinName?: string;
  twinId?: string;
  sessionToken?: string;
  nostrNpub?: string;
  syncedAt: number;
}

export interface PrivyBridgeValue {
  privyConfigured: boolean;
  privyReady: boolean;
  privyAuthenticated: boolean;
  privySyncing: boolean;
  privyUserEmail: string;
  privyWalletAddress: string;
  privyUserId: string;
  privyHydratedProfile: PrivyHydratedIdentity | null;
  loginWithPrivy: () => void;
  logoutPrivy: () => Promise<void>;
  getPrivyToken: () => Promise<string | null>;
  accountServerUrl: string;
  privyAppIdOverride: string;
  reconnectAccountServer: (url: string, overrideAppId?: string) => Promise<boolean>;
}

const DEFAULT_VALUE: PrivyBridgeValue = {
  privyConfigured: false,
  privyReady: false,
  privyAuthenticated: false,
  privySyncing: false,
  privyUserEmail: '',
  privyWalletAddress: '',
  privyUserId: '',
  privyHydratedProfile: null,
  loginWithPrivy: () => {},
  logoutPrivy: async () => {},
  getPrivyToken: async () => null,
  accountServerUrl: '',
  privyAppIdOverride: '',
  reconnectAccountServer: async () => false,
};

const PrivyBridgeContext = createContext<PrivyBridgeValue>(DEFAULT_VALUE);

export function usePrivyBridge(): PrivyBridgeValue {
  return useContext(PrivyBridgeContext);
}

interface PrivyLiveInnerProps {
  accountServerUrl: string;
  privyAppIdOverride: string;
  reconnectAccountServer: (url: string, overrideAppId?: string) => Promise<boolean>;
  children: React.ReactNode;
}

function extractWalletFromPrivyUser(user: ReturnType<typeof usePrivy>['user']): string {
  if (!user) return '';
  if (user.wallet?.address) return user.wallet.address;
  const linked = Array.isArray(user.linkedAccounts) ? user.linkedAccounts : [];
  for (const acct of linked) {
    if (
      acct &&
      typeof acct === 'object' &&
      'address' in acct &&
      typeof (acct as { address?: unknown }).address === 'string' &&
      (acct as { address: string }).address.startsWith('0x')
    ) {
      return (acct as { address: string }).address;
    }
  }
  return '';
}

const PrivyLiveInner: React.FC<PrivyLiveInnerProps> = ({
  accountServerUrl,
  privyAppIdOverride,
  reconnectAccountServer,
  children,
}) => {
  const { ready, authenticated, user, login, logout, getAccessToken } = usePrivy();
  const { createWallet } = useCreateWallet();
  const [privySyncing, setPrivySyncing] = useState(false);
  const [resolvedWallet, setResolvedWallet] = useState('');
  const [hydratedProfile, setHydratedProfile] = useState<PrivyHydratedIdentity | null>(null);
  const syncedUserIdRef = useRef<string | null>(null);
  const walletAttemptedRef = useRef<boolean>(false);

  const privyUserId = user?.id || '';
  const privyUserEmail = user?.email?.address || '';
  const detectedWallet = extractWalletFromPrivyUser(user) || resolvedWallet;

  const getPrivyToken = useCallback(async (): Promise<string | null> => {
    try {
      const token = await getAccessToken();
      return token || null;
    } catch {
      return null;
    }
  }, [getAccessToken]);

  const logoutPrivy = useCallback(async () => {
    syncedUserIdRef.current = null;
    walletAttemptedRef.current = false;
    setHydratedProfile(null);
    setResolvedWallet('');
    try {
      await logout();
    } catch {
      // ignore logout error
    }
  }, [logout]);

  // Auto-hydrate Account Backend (:8780) + Embedded Wallet + loka-platform privy-sync upon Privy sign-in
  useEffect(() => {
    if (!ready) return;
    if (!authenticated || !privyUserId) {
      syncedUserIdRef.current = null;
      setHydratedProfile(null);
      return;
    }
    if (syncedUserIdRef.current === privyUserId) return;
    syncedUserIdRef.current = privyUserId;

    let alive = true;
    const runSync = async () => {
      setPrivySyncing(true);
      try {
        // 1. Ensure embedded Ethereum wallet exists
        let walletAddr = extractWalletFromPrivyUser(user);
        if (!walletAddr && !walletAttemptedRef.current) {
          walletAttemptedRef.current = true;
          try {
            const created = await createWallet();
            if (created && typeof created.address === 'string') {
              walletAddr = created.address;
            }
          } catch {
            // wallet may already exist or user creation skipped
          }
        }
        if (alive && walletAddr) {
          setResolvedWallet(walletAddr);
        }

        // 2. Get Privy JWT access token
        const token = await getPrivyToken();

        // 3. Query :8780 Account Backend (/api/me & /api/companion) when available
        let accountId = privyUserId;
        let email = privyUserEmail;
        let username = privyUserEmail ? privyUserEmail.split('@')[0] : undefined;
        let twinName: string | undefined;
        let twinId: string | undefined;

        if (token && hasAccountBackendConfigured()) {
          try {
            const acct = await fetchAccountMe(token);
            if (acct.id) accountId = acct.id;
            if (acct.email) email = acct.email;
            if (acct.profile?.username) username = acct.profile.username;
            if (!walletAddr && acct.wallets?.[0]?.address) {
              walletAddr = acct.wallets[0].address;
              if (alive) setResolvedWallet(walletAddr);
            }
            try {
              const comp = await fetchAccountCompanion(token);
              if (comp.companion?.name) {
                twinName = comp.companion.name;
                twinId = comp.companion.ai_id;
              }
            } catch {
              // companion may not be created yet
            }
          } catch {
            // :8780 account backend optional if using direct Privy App ID override
          }
        }

        // 4. Sync unified Privy identity to loka-platform (POST /api/v1/auth/privy-sync)
        await nostrClient.ensureReady();
        const nostrNpub = nostrClient.getIdentity().npub;

        let sessionToken: string | undefined;
        const platformRes = await syncPrivyIdentityToPlatform({
          privy_user_id: privyUserId,
          email: email || undefined,
          wallet_address: walletAddr || undefined,
          username,
          twin_name: twinName,
          nostr_npub: nostrNpub,
          access_token: token || undefined,
        });
        if (platformRes.ok) {
          if (platformRes.sessionToken) sessionToken = platformRes.sessionToken;
          if (platformRes.accountId) accountId = platformRes.accountId;
          if (platformRes.twinId && !twinId) twinId = platformRes.twinId;
          if (platformRes.twinName && !twinName) twinName = platformRes.twinName;
        }

        if (!alive) return;
        setHydratedProfile({
          accountId,
          privyUserId,
          email: email || undefined,
          username,
          walletAddress: walletAddr || undefined,
          twinName,
          twinId,
          sessionToken,
          nostrNpub,
          syncedAt: Date.now(),
        });
      } finally {
        if (alive) setPrivySyncing(false);
      }
    };

    void runSync();
    return () => {
      alive = false;
    };
  }, [authenticated, createWallet, getPrivyToken, privyUserEmail, privyUserId, ready, user]);

  const value = useMemo<PrivyBridgeValue>(
    () => ({
      privyConfigured: true,
      privyReady: ready,
      privyAuthenticated: authenticated,
      privySyncing,
      privyUserEmail,
      privyWalletAddress: detectedWallet,
      privyUserId,
      privyHydratedProfile: hydratedProfile,
      loginWithPrivy: () => {
        login();
      },
      logoutPrivy,
      getPrivyToken,
      accountServerUrl,
      privyAppIdOverride,
      reconnectAccountServer,
    }),
    [
      accountServerUrl,
      authenticated,
      detectedWallet,
      getPrivyToken,
      hydratedProfile,
      login,
      logoutPrivy,
      privyAppIdOverride,
      privySyncing,
      privyUserEmail,
      privyUserId,
      ready,
      reconnectAccountServer,
    ],
  );

  return <PrivyBridgeContext.Provider value={value}>{children}</PrivyBridgeContext.Provider>;
};

export const PrivyStudioBridge: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [accountServerUrl, setAccountServerUrl] = useState<string>(() => readAccountServerUrl());
  const [privyAppIdOverride, setPrivyAppIdOverride] = useState<string>(() => readPrivyAppIdOverride());
  const [config, setConfig] = useState<AccountServerConfig>({
    appId: '',
    clientId: '',
    ready: false,
    source: 'none',
  });

  const loadConfig = useCallback(async (): Promise<boolean> => {
    const cfg = await fetchAccountConfig();
    setConfig(cfg);
    return Boolean(cfg.ready && cfg.appId);
  }, []);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const reconnectAccountServer = useCallback(
    async (url: string, overrideAppId?: string): Promise<boolean> => {
      writeAccountServerUrl(url);
      if (overrideAppId !== undefined) {
        writePrivyAppIdOverride(overrideAppId);
      }
      setAccountServerUrl(readAccountServerUrl());
      setPrivyAppIdOverride(readPrivyAppIdOverride());
      return loadConfig();
    },
    [loadConfig],
  );

  const standaloneValue = useMemo<PrivyBridgeValue>(
    () => ({
      ...DEFAULT_VALUE,
      accountServerUrl,
      privyAppIdOverride,
      reconnectAccountServer,
    }),
    [accountServerUrl, privyAppIdOverride, reconnectAccountServer],
  );

  // Mount PrivyProvider ONLY when config.ready && config.appId is genuinely available (zero init errors in standalone mode!)
  if (config.ready && config.appId) {
    return (
      <PrivyProvider
        key={`${config.appId}:${config.clientId}`}
        appId={config.appId}
        clientId={config.clientId || undefined}
        config={{
          loginMethods: ['email'],
          appearance: { theme: 'light', accentColor: '#0A0A0B' },
          embeddedWallets: { ethereum: { createOnLogin: 'all-users' } },
        }}
      >
        <PrivyLiveInner
          accountServerUrl={accountServerUrl}
          privyAppIdOverride={privyAppIdOverride}
          reconnectAccountServer={reconnectAccountServer}
        >
          {children}
        </PrivyLiveInner>
      </PrivyProvider>
    );
  }

  return (
    <PrivyBridgeContext.Provider value={standaloneValue}>
      {children}
    </PrivyBridgeContext.Provider>
  );
};
