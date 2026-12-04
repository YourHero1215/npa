import { CommunityScoresMap, GameId, GameStats, StatsMap } from './types/arcade';

export const USERNAME_MIN_LEN = 2;
export const USERNAME_MAX_LEN = 24;
export const PASSWORD_MIN_LEN = 6;
export const PASSWORD_MAX_LEN = 128;

export interface ArcadeUser {
  id: string;
  username: string;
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
  const { token, headers, ...rest } = options;
  const reqHeaders = new Headers(headers);
  reqHeaders.set('X-Requested-With', 'XMLHttpRequest');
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
      credentials: 'same-origin',
      headers: reqHeaders,
    });
  } catch {
    throw new Error('Unable to reach the North Pole server. Please check your connection.');
  }

  const contentType = res.headers.get('content-type') || '';
  if (
    res.status === 405 ||
    res.status === 501 ||
    !contentType.toLowerCase().includes('application/json')
  ) {
    throw new Error(
      'Shared account database is not active on this host (/api/* is serving static files). Deploy worker.ts via npx wrangler deploy with your matching Worker name in wrangler.jsonc.',
    );
  }

  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid response from North Pole database server.');
  }
  return data;
}

export async function restoreSession(): Promise<ArcadeUser | null> {
  try {
    const res = await fetch('/api/auth/me', {
      credentials: 'same-origin',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.toLowerCase().includes('application/json')) {
      return null;
    }
    const data = (await res.json().catch(() => null)) as { user?: ArcadeUser } | null;
    return data?.user ?? null;
  } catch {
    return null;
  }
}

export async function registerAccount(
  username: string,
  password: string,
): Promise<{ user: ArcadeUser; token: string }> {
  const res = await apiFetch<{ user?: ArcadeUser; token?: string }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ username: sanitizeCustomUsername(username), password }),
  });
  if (!res.user || !res.token) {
    throw new Error('Server returned an incomplete account response.');
  }
  return { user: res.user, token: res.token };
}

export async function loginAccount(
  username: string,
  password: string,
): Promise<{ user: ArcadeUser; token: string }> {
  const res = await apiFetch<{ user?: ArcadeUser; token?: string }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username: sanitizeCustomUsername(username), password }),
  });
  if (!res.user || !res.token) {
    throw new Error('Server returned an incomplete sign-in response.');
  }
  return { user: res.user, token: res.token };
}

export async function logoutAccount(token: string | null): Promise<void> {
  try {
    await apiFetch('/api/auth/logout', { method: 'POST', token });
  } catch {
    // Ignore logout errors if server is unavailable
  }
}

export async function fetchCommunityScores(
  token: string | null,
): Promise<CommunityScoresMap> {
  const data = await apiFetch<{ records: CommunityScoresMap }>('/api/community-scores', {
    token,
  });
  return data.records || {};
}

export async function fetchUserScores(token: string | null): Promise<Partial<StatsMap>> {
  const data = await apiFetch<{ stats: Partial<StatsMap> }>('/api/me/scores', {
    token,
  });
  return data.stats || {};
}

export async function updateUsernameInDb(
  token: string | null,
  username: string,
): Promise<{ user: ArcadeUser; records: CommunityScoresMap }> {
  return apiFetch<{ user: ArcadeUser; records: CommunityScoresMap }>('/api/profile', {
    method: 'PUT',
    token,
    body: JSON.stringify({ username: sanitizeCustomUsername(username) }),
  });
}

export async function submitScoreToDb(
  token: string | null,
  gameId: GameId,
  score: number,
  incrementPlays = true,
): Promise<{ records: CommunityScoresMap; playerStat: GameStats }> {
  return apiFetch<{ records: CommunityScoresMap; playerStat: GameStats }>('/api/scores', {
    method: 'POST',
    token,
    body: JSON.stringify({ gameId, score, incrementPlays }),
  });
}

export async function resetUserScoresInDb(token: string | null): Promise<CommunityScoresMap> {
  const data = await apiFetch<{ records: CommunityScoresMap }>('/api/scores/reset', {
    method: 'POST',
    token,
  });
  return data.records || {};
}

export async function fetchAdminStatus(): Promise<{
  configuredViaEnv: boolean;
  claimed: boolean;
}> {
  return apiFetch<{ configuredViaEnv: boolean; claimed: boolean }>('/api/admin/status');
}

export async function claimAdminPasscode(passcode: string): Promise<void> {
  await apiFetch('/api/admin/claim', {
    method: 'POST',
    body: JSON.stringify({ passcode }),
  });
}

export async function clearAllCommunityScoresInDb(
  passcode: string,
): Promise<CommunityScoresMap> {
  const data = await apiFetch<{ records: CommunityScoresMap }>('/api/admin/clear-community', {
    method: 'POST',
    body: JSON.stringify({ passcode }),
  });
  return data.records || {};
}
