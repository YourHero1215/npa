import {
  localClaimAdminPasscode,
  localClearAllCommunityScores,
  localFetchAdminStatus,
  localFetchCommunityScores,
  localFetchUserScores,
  localLoginAccount,
  localRegisterAccount,
  localResetUserScores,
  localSubmitScore,
  localUpdateUsername,
} from './localDb';
import { CommunityScoresMap, GameId, GameStats, StatsMap } from './types/arcade';

export const USERNAME_MIN_LEN = 2;
export const USERNAME_MAX_LEN = 24;
export const PASSWORD_MIN_LEN = 6;
export const PASSWORD_MAX_LEN = 128;

export interface ArcadeUser {
  id: string;
  username: string;
}

type BackendMode = 'unknown' | 'server' | 'local';
let backendMode: BackendMode = 'unknown';

class StaticBackendUnavailableError extends Error {
  constructor() {
    super('Backend API unavailable on static deployment.');
  }
}

export function sanitizeCustomUsername(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[<>"'`\\/\x00-\x1F\x7F]/g, '')
    .slice(0, USERNAME_MAX_LEN);
}

async function apiFetch<T>(
  url: string,
  options: RequestInit & { token?: string | null } = {},
): Promise<T> {
  if (backendMode === 'local') {
    throw new StaticBackendUnavailableError();
  }

  const { token, headers, ...rest } = options;
  const reqHeaders = new Headers(headers);
  if (!reqHeaders.has('Content-Type') && rest.body) {
    reqHeaders.set('Content-Type', 'application/json');
  }
  if (token) {
    reqHeaders.set('Authorization', `Bearer ${token}`);
  }

  let res: Response;
  try {
    res = await fetch(url, {
      ...rest,
      headers: reqHeaders,
    });
  } catch {
    backendMode = 'local';
    throw new StaticBackendUnavailableError();
  }

  const contentType = res.headers.get('content-type') || '';
  if (
    res.status === 404 ||
    res.status === 405 ||
    res.status === 501 ||
    !contentType.toLowerCase().includes('application/json')
  ) {
    backendMode = 'local';
    throw new StaticBackendUnavailableError();
  }

  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok) {
    backendMode = 'server';
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  if (!data || typeof data !== 'object') {
    backendMode = 'local';
    throw new StaticBackendUnavailableError();
  }

  backendMode = 'server';
  return data;
}

async function withLocalFallback<T>(
  serverFn: () => Promise<T>,
  localFn: () => Promise<T>,
): Promise<T> {
  if (backendMode === 'local') {
    return localFn();
  }
  try {
    return await serverFn();
  } catch (err) {
    if (err instanceof StaticBackendUnavailableError) {
      return localFn();
    }
    throw err;
  }
}

export async function registerAccount(
  username: string,
  password: string,
): Promise<{ user: ArcadeUser; token: string }> {
  return withLocalFallback(
    async () => {
      const res = await apiFetch<{ user?: ArcadeUser; token?: string }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ username: sanitizeCustomUsername(username), password }),
      });
      if (!res.user || !res.token) {
        throw new StaticBackendUnavailableError();
      }
      return { user: res.user, token: res.token };
    },
    () => localRegisterAccount(username, password),
  );
}

export async function loginAccount(
  username: string,
  password: string,
): Promise<{ user: ArcadeUser; token: string }> {
  return withLocalFallback(
    async () => {
      const res = await apiFetch<{ user?: ArcadeUser; token?: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: sanitizeCustomUsername(username), password }),
      });
      if (!res.user || !res.token) {
        throw new StaticBackendUnavailableError();
      }
      return { user: res.user, token: res.token };
    },
    () => localLoginAccount(username, password),
  );
}

export async function fetchCommunityScores(
  token: string | null,
): Promise<CommunityScoresMap> {
  return withLocalFallback(
    async () => {
      const data = await apiFetch<{ records: CommunityScoresMap }>('/api/community-scores', {
        token,
      });
      return data.records || {};
    },
    () => localFetchCommunityScores(token),
  );
}

export async function fetchUserScores(token: string): Promise<Partial<StatsMap>> {
  return withLocalFallback(
    async () => {
      const data = await apiFetch<{ stats: Partial<StatsMap> }>('/api/me/scores', {
        token,
      });
      return data.stats || {};
    },
    () => localFetchUserScores(token),
  );
}

export async function updateUsernameInDb(
  token: string,
  username: string,
): Promise<{ user: ArcadeUser; records: CommunityScoresMap }> {
  return withLocalFallback(
    () =>
      apiFetch<{ user: ArcadeUser; records: CommunityScoresMap }>('/api/profile', {
        method: 'PUT',
        token,
        body: JSON.stringify({ username: sanitizeCustomUsername(username) }),
      }),
    () => localUpdateUsername(token, username),
  );
}

export async function submitScoreToDb(
  token: string,
  gameId: GameId,
  score: number,
  incrementPlays = true,
): Promise<{ records: CommunityScoresMap; playerStat: GameStats }> {
  return withLocalFallback(
    () =>
      apiFetch<{ records: CommunityScoresMap; playerStat: GameStats }>('/api/scores', {
        method: 'POST',
        token,
        body: JSON.stringify({ gameId, score, incrementPlays }),
      }),
    () => localSubmitScore(token, gameId, score, incrementPlays),
  );
}

export async function resetUserScoresInDb(token: string): Promise<CommunityScoresMap> {
  return withLocalFallback(
    async () => {
      const data = await apiFetch<{ records: CommunityScoresMap }>('/api/scores/reset', {
        method: 'POST',
        token,
      });
      return data.records || {};
    },
    () => localResetUserScores(token),
  );
}

export async function fetchAdminStatus(): Promise<{
  configuredViaEnv: boolean;
  claimed: boolean;
}> {
  return withLocalFallback(
    () => apiFetch<{ configuredViaEnv: boolean; claimed: boolean }>('/api/admin/status'),
    () => localFetchAdminStatus(),
  );
}

export async function claimAdminPasscode(passcode: string): Promise<void> {
  return withLocalFallback(
    async () => {
      await apiFetch('/api/admin/claim', {
        method: 'POST',
        body: JSON.stringify({ passcode }),
      });
    },
    () => localClaimAdminPasscode(passcode),
  );
}

export async function clearAllCommunityScoresInDb(
  passcode: string,
): Promise<CommunityScoresMap> {
  return withLocalFallback(
    async () => {
      const data = await apiFetch<{ records: CommunityScoresMap }>('/api/admin/clear-community', {
        method: 'POST',
        body: JSON.stringify({ passcode }),
      });
      return data.records || {};
    },
    () => localClearAllCommunityScores(passcode),
  );
}
