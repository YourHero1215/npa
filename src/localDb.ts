import type { CommunityScoresMap, GameId, GameStats, StatsMap } from './types/arcade';
import type { ArcadeUser } from './api';

const DB_NAME = 'north_pole_arcade_db';
const DB_VERSION = 1;

const USERNAME_MIN_LEN = 2;
const USERNAME_MAX_LEN = 24;
const PASSWORD_MIN_LEN = 6;
const PASSWORD_MAX_LEN = 128;
const MAX_SCORE = 10_000_000;
const MAX_PLAYS = 1_000_000;
const MAX_TOTAL_SCORE = 1_000_000_000;

interface StoredUser {
  id: string;
  username: string;
  usernameLower: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
}

interface StoredCommunityScore {
  gameId: string;
  bestScore: number;
  holderUserId: string;
  holderName: string;
  playerCount: number;
  updatedAt: string;
}

interface StoredPlayerScore {
  key: string; // `${userId}::${gameId}`
  userId: string;
  gameId: string;
  bestScore: number;
  plays: number;
  totalScore: number;
  updatedAt: string;
}

interface StoredSetting {
  key: string;
  value: string;
  updatedAt: string;
}

// In-memory fallback if IndexedDB is unavailable (e.g., restricted private mode)
const memoryFallback = {
  users: new Map<string, StoredUser>(),
  communityScores: new Map<string, StoredCommunityScore>(),
  playerScores: new Map<string, StoredPlayerScore>(),
  settings: new Map<string, StoredSetting>(),
};

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('users')) {
          const store = db.createObjectStore('users', { keyPath: 'id' });
          store.createIndex('usernameLower', 'usernameLower', { unique: true });
        }
        if (!db.objectStoreNames.contains('communityScores')) {
          db.createObjectStore('communityScores', { keyPath: 'gameId' });
        }
        if (!db.objectStoreNames.contains('playerScores')) {
          const store = db.createObjectStore('playerScores', { keyPath: 'key' });
          store.createIndex('userId', 'userId', { unique: false });
          store.createIndex('gameId', 'gameId', { unique: false });
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function idbRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB operation failed.'));
  });
}

function idbTxDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed.'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted.'));
  });
}

function sanitizeUsernameLocal(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[<>"'`\\/\x00-\x1F\x7F]/g, '')
    .slice(0, USERNAME_MAX_LEN);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function hashSecretLocal(secret: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const enc = new TextEncoder().encode(secret);
  if (!crypto.subtle) {
    throw new Error('Secure WebCrypto is required for password hashing.');
  }
  const keyMaterial = await crypto.subtle.importKey('raw', enc, 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100_000, hash: 'SHA-256' },
    keyMaterial,
    256,
  );
  return `${toHex(salt)}:${toHex(new Uint8Array(bits))}`;
}

async function verifySecretLocal(secret: string, stored: string): Promise<boolean> {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [saltHex, hashHex] = parts;
  if (!saltHex || !hashHex || !crypto.subtle) return false;
  try {
    const salt = fromHex(saltHex);
    const expected = fromHex(hashHex);
    const enc = new TextEncoder().encode(secret);
    const keyMaterial = await crypto.subtle.importKey('raw', enc, 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: salt.buffer as ArrayBuffer,
        iterations: 100_000,
        hash: 'SHA-256',
      },
      keyMaterial,
      256,
    );
    return timingSafeEqualBytes(expected, new Uint8Array(bits));
  } catch {
    return false;
  }
}

const activeSessions = new Map<string, string>(); // token -> userId

function createLocalToken(userId: string): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const token = `local_${toHex(bytes)}`;
  activeSessions.set(token, userId);
  return token;
}

async function getUserByToken(token: string | null): Promise<StoredUser | null> {
  if (!token) return null;
  const userId = activeSessions.get(token);
  if (!userId) return null;

  const db = await openDb();
  if (!db) {
    return memoryFallback.users.get(userId) ?? null;
  }
  const tx = db.transaction('users', 'readonly');
  const user = await idbRequest<StoredUser | undefined>(tx.objectStore('users').get(userId));
  return user ?? null;
}

async function getAllUsers(): Promise<StoredUser[]> {
  const db = await openDb();
  if (!db) return Array.from(memoryFallback.users.values());
  const tx = db.transaction('users', 'readonly');
  return idbRequest<StoredUser[]>(tx.objectStore('users').getAll());
}

async function getAllCommunityRows(): Promise<StoredCommunityScore[]> {
  const db = await openDb();
  if (!db) return Array.from(memoryFallback.communityScores.values());
  const tx = db.transaction('communityScores', 'readonly');
  return idbRequest<StoredCommunityScore[]>(tx.objectStore('communityScores').getAll());
}

async function getAllPlayerScoreRows(): Promise<StoredPlayerScore[]> {
  const db = await openDb();
  if (!db) return Array.from(memoryFallback.playerScores.values());
  const tx = db.transaction('playerScores', 'readonly');
  return idbRequest<StoredPlayerScore[]>(tx.objectStore('playerScores').getAll());
}

function formatCommunityMap(
  rows: StoredCommunityScore[],
  currentUserId: string | null,
): CommunityScoresMap {
  const out: CommunityScoresMap = {};
  for (const row of rows) {
    out[row.gameId] = {
      bestScore: row.bestScore || 0,
      playerCount: Math.max(0, row.playerCount || 0),
      isRecordHolder: Boolean(
        currentUserId && row.holderUserId === currentUserId && row.bestScore > 0,
      ),
      holderName: row.holderName || undefined,
    };
  }
  return out;
}

export async function localRegisterAccount(
  rawUsername: string,
  password: string,
): Promise<{ user: ArcadeUser; token: string }> {
  const username = sanitizeUsernameLocal(rawUsername);
  if (username.length < USERNAME_MIN_LEN || username.length > USERNAME_MAX_LEN) {
    throw new Error(`Username must be ${USERNAME_MIN_LEN}–${USERNAME_MAX_LEN} characters.`);
  }
  if (password.length < PASSWORD_MIN_LEN || password.length > PASSWORD_MAX_LEN) {
    throw new Error(`Password must be ${PASSWORD_MIN_LEN}–${PASSWORD_MAX_LEN} characters.`);
  }

  const lower = username.toLowerCase();
  const users = await getAllUsers();
  if (users.some((u) => u.usernameLower === lower)) {
    throw new Error('Username is already taken. Sign in or choose another username.');
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const passwordHash = await hashSecretLocal(password);
  const record: StoredUser = {
    id,
    username,
    usernameLower: lower,
    passwordHash,
    createdAt: now,
    updatedAt: now,
  };

  const db = await openDb();
  if (!db) {
    memoryFallback.users.set(id, record);
  } else {
    const tx = db.transaction('users', 'readwrite');
    tx.objectStore('users').add(record);
    await idbTxDone(tx);
  }

  return {
    user: { id, username },
    token: createLocalToken(id),
  };
}

export async function localLoginAccount(
  rawUsername: string,
  password: string,
): Promise<{ user: ArcadeUser; token: string }> {
  const username = sanitizeUsernameLocal(rawUsername);
  if (username.length < USERNAME_MIN_LEN || !password) {
    throw new Error('Invalid username or password.');
  }
  const lower = username.toLowerCase();
  const users = await getAllUsers();
  const match = users.find((u) => u.usernameLower === lower);
  if (!match || !(await verifySecretLocal(password, match.passwordHash))) {
    throw new Error('Invalid username or password.');
  }

  return {
    user: { id: match.id, username: match.username },
    token: createLocalToken(match.id),
  };
}

export async function localFetchCommunityScores(
  token: string | null,
): Promise<CommunityScoresMap> {
  const user = await getUserByToken(token);
  const rows = await getAllCommunityRows();
  return formatCommunityMap(rows, user?.id ?? null);
}

export async function localFetchUserScores(token: string): Promise<Partial<StatsMap>> {
  const user = await getUserByToken(token);
  if (!user) throw new Error('Authentication required. Please sign in.');
  const all = await getAllPlayerScoreRows();
  const out: Partial<StatsMap> = {};
  for (const row of all) {
    if (row.userId !== user.id) continue;
    out[row.gameId as GameId] = {
      bestScore: row.bestScore || 0,
      plays: row.plays || 0,
      totalScore: row.totalScore || 0,
      lastPlayedAt: row.updatedAt || null,
    };
  }
  return out;
}

export async function localUpdateUsername(
  token: string,
  rawUsername: string,
): Promise<{ user: ArcadeUser; records: CommunityScoresMap }> {
  const user = await getUserByToken(token);
  if (!user) throw new Error('Authentication required. Please sign in.');
  const username = sanitizeUsernameLocal(rawUsername);
  if (username.length < USERNAME_MIN_LEN || username.length > USERNAME_MAX_LEN) {
    throw new Error(`Username must be ${USERNAME_MIN_LEN}–${USERNAME_MAX_LEN} characters.`);
  }

  const lower = username.toLowerCase();
  const users = await getAllUsers();
  if (users.some((u) => u.usernameLower === lower && u.id !== user.id)) {
    throw new Error('That username is already claimed by another North Pole player.');
  }

  const now = new Date().toISOString();
  const updatedUser: StoredUser = {
    ...user,
    username,
    usernameLower: lower,
    updatedAt: now,
  };
  const commRows = await getAllCommunityRows();
  const updatedComm = commRows.map((c) =>
    c.holderUserId === user.id ? { ...c, holderName: username, updatedAt: now } : c,
  );

  const db = await openDb();
  if (!db) {
    memoryFallback.users.set(user.id, updatedUser);
    updatedComm.forEach((c) => memoryFallback.communityScores.set(c.gameId, c));
  } else {
    const tx = db.transaction(['users', 'communityScores'], 'readwrite');
    tx.objectStore('users').put(updatedUser);
    const commStore = tx.objectStore('communityScores');
    updatedComm.forEach((c) => commStore.put(c));
    await idbTxDone(tx);
  }

  return {
    user: { id: user.id, username },
    records: formatCommunityMap(updatedComm, user.id),
  };
}

export async function localSubmitScore(
  token: string,
  gameId: GameId,
  rawScore: number,
  incrementPlays = true,
): Promise<{ records: CommunityScoresMap; playerStat: GameStats }> {
  const user = await getUserByToken(token);
  if (!user) throw new Error('Authentication required. Please sign in.');

  const cleanScore = Math.max(0, Math.min(MAX_SCORE, Math.floor(Number(rawScore) || 0)));
  const now = new Date().toISOString();
  const key = `${user.id}::${gameId}`;

  const allPlayerRows = await getAllPlayerScoreRows();
  const existingPlayer = allPlayerRows.find((r) => r.key === key);

  let nextBest = cleanScore;
  let nextPlays = 1;
  let nextTotal = cleanScore;

  if (existingPlayer) {
    nextBest = Math.max(existingPlayer.bestScore, cleanScore);
    if (incrementPlays || nextBest > existingPlayer.bestScore) {
      nextPlays = Math.min(MAX_PLAYS, existingPlayer.plays + 1);
      nextTotal = Math.min(MAX_TOTAL_SCORE, existingPlayer.totalScore + cleanScore);
    } else {
      nextPlays = existingPlayer.plays;
      nextTotal = existingPlayer.totalScore;
    }
  }

  const nextPlayerRow: StoredPlayerScore = {
    key,
    userId: user.id,
    gameId,
    bestScore: nextBest,
    plays: nextPlays,
    totalScore: nextTotal,
    updatedAt: now,
  };

  const gamePlayers = allPlayerRows.filter((r) => r.gameId === gameId && r.userId !== user.id);
  const playerCount = gamePlayers.length + 1;

  const commRows = await getAllCommunityRows();
  const existingComm = commRows.find((c) => c.gameId === gameId);

  const nextCommRow: StoredCommunityScore =
    !existingComm || cleanScore > existingComm.bestScore
      ? {
          gameId,
          bestScore: existingComm ? Math.max(existingComm.bestScore, cleanScore) : cleanScore,
          holderUserId: user.id,
          holderName: user.username,
          playerCount,
          updatedAt: now,
        }
      : {
          ...existingComm,
          playerCount,
          updatedAt: now,
        };

  const db = await openDb();
  if (!db) {
    memoryFallback.playerScores.set(key, nextPlayerRow);
    memoryFallback.communityScores.set(gameId, nextCommRow);
  } else {
    const tx = db.transaction(['playerScores', 'communityScores'], 'readwrite');
    tx.objectStore('playerScores').put(nextPlayerRow);
    tx.objectStore('communityScores').put(nextCommRow);
    await idbTxDone(tx);
  }

  const finalComm = await getAllCommunityRows();
  return {
    playerStat: {
      bestScore: nextBest,
      plays: nextPlays,
      totalScore: nextTotal,
      lastPlayedAt: now,
    },
    records: formatCommunityMap(finalComm, user.id),
  };
}

export async function localResetUserScores(token: string): Promise<CommunityScoresMap> {
  const user = await getUserByToken(token);
  if (!user) throw new Error('Authentication required. Please sign in.');

  const now = new Date().toISOString();
  const allPlayerRows = await getAllPlayerScoreRows();
  const remainingPlayers = allPlayerRows.filter((r) => r.userId !== user.id);
  const users = await getAllUsers();
  const userMap = new Map(users.map((u) => [u.id, u.username]));

  const commRows = await getAllCommunityRows();
  const updatedComm: StoredCommunityScore[] = commRows.map((c) => {
    const forGame = remainingPlayers
      .filter((r) => r.gameId === c.gameId)
      .sort((a, b) => b.bestScore - a.bestScore);
    if (forGame.length === 0) {
      return {
        gameId: c.gameId,
        bestScore: 0,
        holderUserId: '',
        holderName: '',
        playerCount: 0,
        updatedAt: now,
      };
    }
    const top = forGame[0];
    return {
      gameId: c.gameId,
      bestScore: top.bestScore,
      holderUserId: top.userId,
      holderName: userMap.get(top.userId) || 'North Pole Player',
      playerCount: forGame.length,
      updatedAt: now,
    };
  });

  const db = await openDb();
  if (!db) {
    for (const r of allPlayerRows) {
      if (r.userId === user.id) memoryFallback.playerScores.delete(r.key);
    }
    updatedComm.forEach((c) => memoryFallback.communityScores.set(c.gameId, c));
  } else {
    const tx = db.transaction(['playerScores', 'communityScores'], 'readwrite');
    const pStore = tx.objectStore('playerScores');
    for (const r of allPlayerRows) {
      if (r.userId === user.id) pStore.delete(r.key);
    }
    const cStore = tx.objectStore('communityScores');
    updatedComm.forEach((c) => cStore.put(c));
    await idbTxDone(tx);
  }

  return formatCommunityMap(updatedComm, user.id);
}

export async function localFetchAdminStatus(): Promise<{
  configuredViaEnv: boolean;
  claimed: boolean;
}> {
  const db = await openDb();
  let setting: StoredSetting | undefined;
  if (!db) {
    setting = memoryFallback.settings.get('admin_passcode_hash');
  } else {
    const tx = db.transaction('settings', 'readonly');
    setting = await idbRequest<StoredSetting | undefined>(
      tx.objectStore('settings').get('admin_passcode_hash'),
    );
  }
  return {
    configuredViaEnv: false,
    claimed: Boolean(setting?.value),
  };
}

export async function localClaimAdminPasscode(passcode: string): Promise<void> {
  if (passcode.length < PASSWORD_MIN_LEN || passcode.length > PASSWORD_MAX_LEN) {
    throw new Error(`Passcode must be ${PASSWORD_MIN_LEN}–${PASSWORD_MAX_LEN} characters.`);
  }
  const status = await localFetchAdminStatus();
  if (status.claimed) {
    throw new Error('Admin passcode has already been claimed.');
  }
  const hash = await hashSecretLocal(passcode);
  const record: StoredSetting = {
    key: 'admin_passcode_hash',
    value: hash,
    updatedAt: new Date().toISOString(),
  };
  const db = await openDb();
  if (!db) {
    memoryFallback.settings.set('admin_passcode_hash', record);
  } else {
    const tx = db.transaction('settings', 'readwrite');
    tx.objectStore('settings').put(record);
    await idbTxDone(tx);
  }
}

export async function localClearAllCommunityScores(
  passcode: string,
): Promise<CommunityScoresMap> {
  const db = await openDb();
  let setting: StoredSetting | undefined;
  if (!db) {
    setting = memoryFallback.settings.get('admin_passcode_hash');
  } else {
    const tx = db.transaction('settings', 'readonly');
    setting = await idbRequest<StoredSetting | undefined>(
      tx.objectStore('settings').get('admin_passcode_hash'),
    );
  }
  if (!setting?.value || !(await verifySecretLocal(passcode, setting.value))) {
    throw new Error('Invalid admin passcode.');
  }

  if (!db) {
    memoryFallback.playerScores.clear();
    memoryFallback.communityScores.clear();
  } else {
    const tx = db.transaction(['playerScores', 'communityScores'], 'readwrite');
    tx.objectStore('playerScores').clear();
    tx.objectStore('communityScores').clear();
    await idbTxDone(tx);
  }
  return {};
}
