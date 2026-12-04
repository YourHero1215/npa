import Database from 'better-sqlite3';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export const VALID_GAME_IDS = new Set<string>([
  'orbit-dash',
  'chroma-flood',
  'stack-tower',
  'hexa-swap',
  'neon-breaker',
  'sky-hopper',
  'memory-matrix',
  'chimney-drop',
  'aurora-glider',
  'turbo-sleigh',
  'toy-turret',
  'starlight-defender',
  'present-catcher',
  'sleigh-2048',
  'tree-lights',
  'toymaker-song',
  'reindeer-flappy',
  'snowman-bouncer',
  'candy-slash',
  'frost-laser',
  'icicle-dodge',
  'sleigh-snake',
  'toy-block-blast',
  'sleigh-tetris',
  'carol-tiles',
  'toy-match',
  'bauble-pop',
  'reindeer-dash',
  'snowglobe-drop',
  'candy-pinball',
  'polar-hockey',
  'jingle-pac',
  'elf-jetpack',
]);

export const USERNAME_MIN_LEN = 2;
export const USERNAME_MAX_LEN = 24;
export const PASSWORD_MIN_LEN = 6;
export const PASSWORD_MAX_LEN = 128;
export const MAX_SCORE = 10_000_000;
export const MAX_PLAYS = 1_000_000;
export const MAX_TOTAL_SCORE = 1_000_000_000;

const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
const DB_PATH = path.join(DATA_DIR, 'north_pole_arcade.db');

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL,
    username_lower TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS community_scores (
    game_id TEXT PRIMARY KEY,
    best_score INTEGER NOT NULL DEFAULT 0,
    holder_user_id TEXT NOT NULL DEFAULT '',
    holder_name TEXT NOT NULL DEFAULT '',
    player_count INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS player_scores (
    user_id TEXT NOT NULL,
    game_id TEXT NOT NULL,
    best_score INTEGER NOT NULL DEFAULT 0,
    plays INTEGER NOT NULL DEFAULT 0,
    total_score INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, game_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

function loadOrCreateSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length > 0) {
    return envSecret;
  }
  const existing = db
    .prepare<[string], { value: string }>('SELECT value FROM app_settings WHERE key = ?')
    .get('session_signing_key');
  if (existing?.value) {
    return existing.value;
  }
  const generated = crypto.randomBytes(32).toString('hex');
  db.prepare(
    'INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)',
  ).run('session_signing_key', generated, new Date().toISOString());
  const stored = db
    .prepare<[string], { value: string }>('SELECT value FROM app_settings WHERE key = ?')
    .get('session_signing_key');
  return stored?.value || generated;
}

const SESSION_SECRET = loadOrCreateSessionSecret();

export interface AuthUser {
  id: string;
  username: string;
}

export interface CommunityRecordDTO {
  bestScore: number;
  playerCount: number;
  isRecordHolder: boolean;
  holderName?: string;
}

export interface PlayerScoreDTO {
  bestScore: number;
  plays: number;
  totalScore: number;
  lastPlayedAt: string | null;
}

export function sanitizeUsername(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[<>"'`\\/\x00-\x1F\x7F]/g, '')
    .slice(0, USERNAME_MAX_LEN);
}

export function isValidUsername(name: string): boolean {
  return name.length >= USERNAME_MIN_LEN && name.length <= USERNAME_MAX_LEN;
}

export function hashSecret(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifySecret(secret: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const expected = Buffer.from(keyHex, 'hex');
    const derived = crypto.scryptSync(secret, salt, 64);
    if (expected.length !== derived.length) return false;
    return crypto.timingSafeEqual(expected, derived);
  } catch {
    return false;
  }
}

export function createSessionToken(userId: string): string {
  const now = Date.now();
  const payload = {
    sub: userId,
    iat: now,
    exp: now + TOKEN_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

const getUserByIdStmt = db.prepare<[string], { id: string; username: string }>(
  'SELECT id, username FROM users WHERE id = ?',
);

export function verifySessionToken(token: string): AuthUser | null {
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const payloadB64 = token.slice(0, dotIdx);
  const sigB64 = token.slice(dotIdx + 1);
  if (!payloadB64 || !sigB64) return null;

  try {
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(payloadB64)
      .digest('base64url');
    const a = Buffer.from(sigB64, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }

    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8'),
    ) as { sub?: unknown; exp?: unknown };
    if (typeof parsed.sub !== 'string' || typeof parsed.exp !== 'number') {
      return null;
    }
    if (Date.now() > parsed.exp) {
      return null;
    }

    const row = getUserByIdStmt.get(parsed.sub);
    return row ? { id: row.id, username: row.username } : null;
  } catch {
    return null;
  }
}

export function getCommunityRecords(currentUserId: string | null): Record<string, CommunityRecordDTO> {
  const rows = db
    .prepare<
      [],
      {
        game_id: string;
        best_score: number;
        holder_user_id: string;
        holder_name: string;
        player_count: number;
      }
    >('SELECT game_id, best_score, holder_user_id, holder_name, player_count FROM community_scores')
    .all();

  const out: Record<string, CommunityRecordDTO> = {};
  for (const row of rows) {
    if (!VALID_GAME_IDS.has(row.game_id)) continue;
    const bestScore = Number(row.best_score) || 0;
    const playerCount = Math.max(0, Number(row.player_count) || 0);
    out[row.game_id] = {
      bestScore,
      playerCount,
      isRecordHolder: Boolean(
        currentUserId && row.holder_user_id === currentUserId && bestScore > 0,
      ),
      holderName: row.holder_name || undefined,
    };
  }
  return out;
}

export function getPlayerScores(userId: string): Record<string, PlayerScoreDTO> {
  const rows = db
    .prepare<
      [string],
      {
        game_id: string;
        best_score: number;
        plays: number;
        total_score: number;
        updated_at: string;
      }
    >(
      'SELECT game_id, best_score, plays, total_score, updated_at FROM player_scores WHERE user_id = ?',
    )
    .all(userId);

  const out: Record<string, PlayerScoreDTO> = {};
  for (const row of rows) {
    if (!VALID_GAME_IDS.has(row.game_id)) continue;
    out[row.game_id] = {
      bestScore: Number(row.best_score) || 0,
      plays: Number(row.plays) || 0,
      totalScore: Number(row.total_score) || 0,
      lastPlayedAt: row.updated_at || null,
    };
  }
  return out;
}

export const registerUserTx = db.transaction(
  (username: string, password: string): { user: AuthUser; token: string } => {
    const cleanName = sanitizeUsername(username);
    if (!isValidUsername(cleanName)) {
      throw new Error(`Username must be ${USERNAME_MIN_LEN}-${USERNAME_MAX_LEN} characters.`);
    }
    if (
      typeof password !== 'string' ||
      password.length < PASSWORD_MIN_LEN ||
      password.length > PASSWORD_MAX_LEN
    ) {
      throw new Error(`Password must be ${PASSWORD_MIN_LEN}-${PASSWORD_MAX_LEN} characters.`);
    }

    const lower = cleanName.toLowerCase();
    const existing = db
      .prepare<[string], { id: string }>('SELECT id FROM users WHERE username_lower = ?')
      .get(lower);
    if (existing) {
      const err = new Error('Username is already taken. Sign in or choose another username.');
      (err as Error & { status?: number }).status = 409;
      throw err;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const passwordHash = hashSecret(password);

    db.prepare(
      'INSERT INTO users (id, username, username_lower, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    ).run(id, cleanName, lower, passwordHash, now, now);

    return {
      user: { id, username: cleanName },
      token: createSessionToken(id),
    };
  },
);

export function authenticateUser(
  username: string,
  password: string,
): { user: AuthUser; token: string } | null {
  const cleanName = sanitizeUsername(username);
  if (!isValidUsername(cleanName) || typeof password !== 'string' || password.length === 0) {
    return null;
  }
  const row = db
    .prepare<[string], { id: string; username: string; password_hash: string }>(
      'SELECT id, username, password_hash FROM users WHERE username_lower = ?',
    )
    .get(cleanName.toLowerCase());

  if (!row) {
    // Perform a dummy verification to keep timing uniform
    verifySecret(password, '0000000000000000:0000000000000000000000000000000000000000000000000000000000000000');
    return null;
  }

  if (!verifySecret(password, row.password_hash)) {
    return null;
  }

  return {
    user: { id: row.id, username: row.username },
    token: createSessionToken(row.id),
  };
}

export const updateUsernameTx = db.transaction((userId: string, rawUsername: string): AuthUser => {
  const cleanName = sanitizeUsername(rawUsername);
  if (!isValidUsername(cleanName)) {
    const err = new Error(`Username must be ${USERNAME_MIN_LEN}-${USERNAME_MAX_LEN} characters.`);
    (err as Error & { status?: number }).status = 400;
    throw err;
  }

  const lower = cleanName.toLowerCase();
  const conflict = db
    .prepare<[string, string], { id: string }>(
      'SELECT id FROM users WHERE username_lower = ? AND id != ?',
    )
    .get(lower, userId);
  if (conflict) {
    const err = new Error('That username is already claimed by another North Pole player.');
    (err as Error & { status?: number }).status = 409;
    throw err;
  }

  const now = new Date().toISOString();
  db.prepare('UPDATE users SET username = ?, username_lower = ?, updated_at = ? WHERE id = ?').run(
    cleanName,
    lower,
    now,
    userId,
  );
  db.prepare(
    'UPDATE community_scores SET holder_name = ?, updated_at = ? WHERE holder_user_id = ?',
  ).run(cleanName, now, userId);

  return { id: userId, username: cleanName };
});

export const submitScoreTx = db.transaction(
  (
    user: AuthUser,
    gameId: string,
    rawScore: number,
    incrementPlays: boolean,
  ): {
    playerStat: PlayerScoreDTO;
    records: Record<string, CommunityRecordDTO>;
  } => {
    const cleanScore = Math.max(0, Math.min(MAX_SCORE, Math.floor(rawScore)));
    const now = new Date().toISOString();

    const existingPlayer = db
      .prepare<
        [string, string],
        { best_score: number; plays: number; total_score: number; updated_at: string }
      >(
        'SELECT best_score, plays, total_score, updated_at FROM player_scores WHERE user_id = ? AND game_id = ?',
      )
      .get(user.id, gameId);

    let nextBest = cleanScore;
    let nextPlays = 1;
    let nextTotal = cleanScore;

    if (!existingPlayer) {
      db.prepare(
        'INSERT INTO player_scores (user_id, game_id, best_score, plays, total_score, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      ).run(user.id, gameId, cleanScore, 1, cleanScore, now);
    } else {
      const prevBest = Number(existingPlayer.best_score) || 0;
      const prevPlays = Number(existingPlayer.plays) || 1;
      const prevTotal = Number(existingPlayer.total_score) || 0;
      nextBest = Math.max(prevBest, cleanScore);

      if (incrementPlays || nextBest > prevBest) {
        nextPlays = Math.min(MAX_PLAYS, prevPlays + 1);
        nextTotal = Math.min(MAX_TOTAL_SCORE, prevTotal + cleanScore);
        db.prepare(
          'UPDATE player_scores SET best_score = ?, plays = ?, total_score = ?, updated_at = ? WHERE user_id = ? AND game_id = ?',
        ).run(nextBest, nextPlays, nextTotal, now, user.id, gameId);
      } else {
        nextPlays = prevPlays;
        nextTotal = prevTotal;
      }
    }

    const countRow = db
      .prepare<[string], { cnt: number }>(
        'SELECT COUNT(*) AS cnt FROM player_scores WHERE game_id = ?',
      )
      .get(gameId);
    const playerCount = Number(countRow?.cnt) || 1;

    const existingComm = db
      .prepare<[string], { best_score: number; holder_user_id: string; holder_name: string }>(
        'SELECT best_score, holder_user_id, holder_name FROM community_scores WHERE game_id = ?',
      )
      .get(gameId);

    if (!existingComm) {
      db.prepare(
        'INSERT INTO community_scores (game_id, best_score, holder_user_id, holder_name, player_count, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      ).run(gameId, cleanScore, user.id, user.username, playerCount, now);
    } else if (cleanScore > Number(existingComm.best_score)) {
      db.prepare(
        'UPDATE community_scores SET best_score = ?, holder_user_id = ?, holder_name = ?, player_count = ?, updated_at = ? WHERE game_id = ?',
      ).run(cleanScore, user.id, user.username, playerCount, now, gameId);
    } else {
      db.prepare(
        'UPDATE community_scores SET player_count = ?, updated_at = ? WHERE game_id = ?',
      ).run(playerCount, now, gameId);
    }

    return {
      playerStat: {
        bestScore: nextBest,
        plays: nextPlays,
        totalScore: nextTotal,
        lastPlayedAt: now,
      },
      records: getCommunityRecords(user.id),
    };
  },
);

export const resetUserScoresTx = db.transaction(
  (userId: string): Record<string, CommunityRecordDTO> => {
    const affectedRows = db
      .prepare<[string, string], { game_id: string }>(
        `SELECT game_id FROM player_scores WHERE user_id = ?
         UNION
         SELECT game_id FROM community_scores WHERE holder_user_id = ?`,
      )
      .all(userId, userId);

    db.prepare('DELETE FROM player_scores WHERE user_id = ?').run(userId);

    const now = new Date().toISOString();
    for (const row of affectedRows) {
      const gameId = row.game_id;
      const countRow = db
        .prepare<[string], { cnt: number }>(
          'SELECT COUNT(*) AS cnt FROM player_scores WHERE game_id = ?',
        )
        .get(gameId);
      const playerCount = Number(countRow?.cnt) || 0;

      const topRemaining = db
        .prepare<[string], { user_id: string; best_score: number; username: string }>(
          `SELECT ps.user_id, ps.best_score, u.username
           FROM player_scores ps
           JOIN users u ON u.id = ps.user_id
           WHERE ps.game_id = ?
           ORDER BY ps.best_score DESC, ps.updated_at ASC
           LIMIT 1`,
        )
        .get(gameId);

      if (!topRemaining || playerCount === 0) {
        db.prepare(
          'UPDATE community_scores SET best_score = 0, holder_user_id = ?, holder_name = ?, player_count = 0, updated_at = ? WHERE game_id = ?',
        ).run('', '', now, gameId);
      } else {
        db.prepare(
          'UPDATE community_scores SET best_score = ?, holder_user_id = ?, holder_name = ?, player_count = ?, updated_at = ? WHERE game_id = ?',
        ).run(
          topRemaining.best_score,
          topRemaining.user_id,
          topRemaining.username,
          playerCount,
          now,
          gameId,
        );
      }
    }

    return getCommunityRecords(userId);
  },
);

export function getAdminStatus(): { configuredViaEnv: boolean; claimed: boolean } {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass && envPass.length > 0) {
    return { configuredViaEnv: true, claimed: true };
  }
  const row = db
    .prepare<[string], { value: string }>('SELECT value FROM app_settings WHERE key = ?')
    .get('admin_passcode_hash');
  return {
    configuredViaEnv: false,
    claimed: Boolean(row?.value),
  };
}

export const claimAdminPasscodeTx = db.transaction((passcode: string): void => {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass && envPass.length > 0) {
    const err = new Error('Admin passcode is already configured on the server.');
    (err as Error & { status?: number }).status = 409;
    throw err;
  }
  if (
    typeof passcode !== 'string' ||
    passcode.length < PASSWORD_MIN_LEN ||
    passcode.length > PASSWORD_MAX_LEN
  ) {
    const err = new Error(`Passcode must be ${PASSWORD_MIN_LEN}-${PASSWORD_MAX_LEN} characters.`);
    (err as Error & { status?: number }).status = 400;
    throw err;
  }
  const hash = hashSecret(passcode);
  const now = new Date().toISOString();
  const res = db
    .prepare('INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)')
    .run('admin_passcode_hash', hash, now);
  if (res.changes !== 1) {
    const err = new Error('Admin passcode has already been claimed.');
    (err as Error & { status?: number }).status = 409;
    throw err;
  }
});

export function verifyAdminPasscode(passcode: string): boolean {
  if (typeof passcode !== 'string' || passcode.length === 0) return false;
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass && envPass.length > 0) {
    const a = crypto.createHash('sha256').update(passcode).digest();
    const b = crypto.createHash('sha256').update(envPass).digest();
    return crypto.timingSafeEqual(a, b);
  }
  const row = db
    .prepare<[string], { value: string }>('SELECT value FROM app_settings WHERE key = ?')
    .get('admin_passcode_hash');
  if (!row?.value) return false;
  return verifySecret(passcode, row.value);
}

export const clearAllCommunityScoresTx = db.transaction((): void => {
  db.prepare('DELETE FROM player_scores').run();
  db.prepare('DELETE FROM community_scores').run();
});
