import { DurableObject } from 'cloudflare:workers';

export interface Env {
  ASSETS: Fetcher;
  ARCADE_DB: DurableObjectNamespace;
  SESSION_SECRET?: string;
  ADMIN_PASSCODE?: string;
}

const VALID_GAME_IDS = new Set<string>([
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

const USERNAME_MIN_LEN = 2;
const USERNAME_MAX_LEN = 24;
const PASSWORD_MIN_LEN = 6;
const PASSWORD_MAX_LEN = 128;
const MAX_SCORE = 10_000_000;
const MAX_PLAYS = 1_000_000;
const MAX_TOTAL_SCORE = 1_000_000_000;
const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SESSION_MAX_AGE_SEC = 30 * 24 * 60 * 60;
const SESSION_COOKIE_NAME = 'np_arcade_session';
const MAX_BODY_BYTES = 64 * 1024;

interface AuthUser {
  id: string;
  username: string;
}

interface CommunityRecordDTO {
  bestScore: number;
  playerCount: number;
  isRecordHolder: boolean;
  holderName?: string;
}

interface PlayerScoreDTO {
  bestScore: number;
  plays: number;
  totalScore: number;
  lastPlayedAt: string | null;
}

function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

function isHttpsRequest(request: Request): boolean {
  const proto = request.headers.get('x-forwarded-proto');
  if (proto && proto.split(',')[0].trim() === 'https') return true;
  return request.url.startsWith('https://');
}

function buildSessionSetCookie(request: Request, token: string, maxAgeSec: number): string {
  const encoded = encodeURIComponent(token);
  if (isHttpsRequest(request)) {
    return `${SESSION_COOKIE_NAME}=${encoded}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${maxAgeSec}`;
  }
  return `${SESSION_COOKIE_NAME}=${encoded}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}`;
}

function getCookieValue(request: Request, name: string): string | null {
  const cookieHeader = request.headers.get('Cookie');
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(eqIdx + 1).trim());
    }
  }
  return null;
}

function passesCsrfCheck(request: Request): boolean {
  if (request.headers.get('X-Requested-With') === 'XMLHttpRequest') {
    return true;
  }
  const origin = request.headers.get('Origin');
  const expectedHost =
    request.headers.get('X-Forwarded-Host')?.split(',')[0].trim() ||
    request.headers.get('Host');
  if (origin && expectedHost) {
    try {
      return new URL(origin).host === expectedHost;
    } catch {
      return false;
    }
  }
  return false;
}

function sanitizeUsername(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[<>"'`\\/\x00-\x1F\x7F]/g, '')
    .slice(0, USERNAME_MAX_LEN);
}

function isValidUsername(name: string): boolean {
  return name.length >= USERNAME_MIN_LEN && name.length <= USERNAME_MAX_LEN;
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

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(input: string): Uint8Array {
  const b64 = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function hashSecret(secret: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const enc = new TextEncoder().encode(secret);
  const keyMaterial = await crypto.subtle.importKey('raw', enc, 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100_000, hash: 'SHA-256' },
    keyMaterial,
    256,
  );
  return `${toHex(salt)}:${toHex(new Uint8Array(bits))}`;
}

async function verifySecret(secret: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [saltHex, keyHex] = parts;
  if (!saltHex || !keyHex || saltHex.length % 2 !== 0 || keyHex.length % 2 !== 0) {
    return false;
  }
  try {
    const salt = fromHex(saltHex);
    const expected = fromHex(keyHex);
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
    return timingSafeEqual(expected, new Uint8Array(bits));
  } catch {
    return false;
  }
}

async function signHmac(message: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return toBase64Url(new Uint8Array(sig));
}

async function sha256Bytes(value: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return new Uint8Array(digest);
}

async function parseJsonBody<T>(request: Request): Promise<T | null> {
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) {
    return null;
  }
  if (!text) return {} as T;
  try {
    const parsed = JSON.parse(text) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as T;
  } catch {
    return null;
  }
}

export class ArcadeDatabase extends DurableObject<Env> {
  private sessionSecret = '';

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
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

      const envSecret = this.env.SESSION_SECRET?.trim();
      if (envSecret && envSecret.length > 0) {
        this.sessionSecret = envSecret;
      } else {
        const existing = this.ctx.storage.sql
          .exec<{ value: string }>('SELECT value FROM app_settings WHERE key = ?1', 'session_signing_key')
          .toArray();
        if (existing.length > 0 && existing[0].value) {
          this.sessionSecret = existing[0].value;
        } else {
          const bytes = new Uint8Array(32);
          crypto.getRandomValues(bytes);
          const generated = toHex(bytes);
          this.ctx.storage.sql.exec(
            'INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?1, ?2, ?3)',
            'session_signing_key',
            generated,
            new Date().toISOString(),
          );
          const stored = this.ctx.storage.sql
            .exec<{ value: string }>('SELECT value FROM app_settings WHERE key = ?1', 'session_signing_key')
            .toArray();
          this.sessionSecret = stored[0]?.value || generated;
        }
      }
    });
  }

  private async createSessionToken(userId: string): Promise<string> {
    const now = Date.now();
    const payload = { sub: userId, iat: now, exp: now + TOKEN_TTL_MS };
    const payloadB64 = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
    const sig = await signHmac(payloadB64, this.sessionSecret);
    return `${payloadB64}.${sig}`;
  }

  private async verifyRawToken(token: string): Promise<AuthUser | null> {
    const dotIdx = token.indexOf('.');
    if (dotIdx <= 0) return null;

    const payloadB64 = token.slice(0, dotIdx);
    const sigB64 = token.slice(dotIdx + 1);
    if (!payloadB64 || !sigB64) return null;

    try {
      const expectedSig = await signHmac(payloadB64, this.sessionSecret);
      const enc = new TextEncoder();
      if (!timingSafeEqual(enc.encode(sigB64), enc.encode(expectedSig))) {
        return null;
      }
      const parsed = JSON.parse(
        new TextDecoder().decode(fromBase64Url(payloadB64)),
      ) as { sub?: unknown; exp?: unknown };
      if (typeof parsed.sub !== 'string' || typeof parsed.exp !== 'number') {
        return null;
      }
      if (Date.now() > parsed.exp) {
        return null;
      }

      const rows = this.ctx.storage.sql
        .exec<{ id: string; username: string }>(
          'SELECT id, username FROM users WHERE id = ?1',
          parsed.sub,
        )
        .toArray();
      return rows[0] ? { id: rows[0].id, username: rows[0].username } : null;
    } catch {
      return null;
    }
  }

  private async verifySessionRequest(request: Request): Promise<AuthUser | null> {
    const authHeader = request.headers.get('Authorization') || '';
    if (authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice('Bearer '.length).trim();
      if (token) {
        const user = await this.verifyRawToken(token);
        if (user) return user;
      }
    }

    const cookieToken = getCookieValue(request, SESSION_COOKIE_NAME);
    if (!cookieToken) return null;

    const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(
      request.method.toUpperCase(),
    );
    if (isMutation && !passesCsrfCheck(request)) {
      return null;
    }
    return this.verifyRawToken(cookieToken);
  }

  private getCommunityRecords(currentUserId: string | null): Record<string, CommunityRecordDTO> {
    const rows = this.ctx.storage.sql
      .exec<{
        game_id: string;
        best_score: number;
        holder_user_id: string;
        holder_name: string;
        player_count: number;
      }>('SELECT game_id, best_score, holder_user_id, holder_name, player_count FROM community_scores')
      .toArray();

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

  private getPlayerScores(userId: string): Record<string, PlayerScoreDTO> {
    const rows = this.ctx.storage.sql
      .exec<{
        game_id: string;
        best_score: number;
        plays: number;
        total_score: number;
        updated_at: string;
      }>(
        'SELECT game_id, best_score, plays, total_score, updated_at FROM player_scores WHERE user_id = ?1',
        userId,
      )
      .toArray();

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

  private getAdminStatus(): { configuredViaEnv: boolean; claimed: boolean } {
    const envPass = this.env.ADMIN_PASSCODE?.trim();
    if (envPass && envPass.length > 0) {
      return { configuredViaEnv: true, claimed: true };
    }
    const rows = this.ctx.storage.sql
      .exec<{ value: string }>('SELECT value FROM app_settings WHERE key = ?1', 'admin_passcode_hash')
      .toArray();
    return {
      configuredViaEnv: false,
      claimed: Boolean(rows[0]?.value),
    };
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method.toUpperCase();

    if (path === '/api/health' && method === 'GET') {
      return jsonResponse({ ok: true, backend: 'cloudflare-do-sqlite' });
    }

    if (path === '/api/auth/register' && method === 'POST') {
      const body = await parseJsonBody<{ username?: unknown; password?: unknown }>(request);
      if (!body) return jsonResponse({ error: 'Invalid request body.' }, 400);

      const username = sanitizeUsername(body.username);
      const password = typeof body.password === 'string' ? body.password : '';
      if (!isValidUsername(username)) {
        return jsonResponse({ error: 'Username must be 2–24 characters.' }, 400);
      }
      if (password.length < PASSWORD_MIN_LEN || password.length > PASSWORD_MAX_LEN) {
        return jsonResponse(
          { error: `Password must be ${PASSWORD_MIN_LEN}–${PASSWORD_MAX_LEN} characters.` },
          400,
        );
      }

      const passwordHash = await hashSecret(password);
      const id = crypto.randomUUID();
      const lower = username.toLowerCase();
      const now = new Date().toISOString();

      let conflict = false;
      this.ctx.storage.transactionSync(() => {
        const existing = this.ctx.storage.sql
          .exec<{ id: string }>('SELECT id FROM users WHERE username_lower = ?1', lower)
          .toArray();
        if (existing.length > 0) {
          conflict = true;
          return;
        }
        this.ctx.storage.sql.exec(
          'INSERT INTO users (id, username, username_lower, password_hash, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)',
          id,
          username,
          lower,
          passwordHash,
          now,
          now,
        );
      });

      if (conflict) {
        return jsonResponse(
          { error: 'Username is already taken. Sign in or choose another username.' },
          409,
        );
      }

      const token = await this.createSessionToken(id);
      return jsonResponse({ user: { id, username }, token }, 201, {
        'Set-Cookie': buildSessionSetCookie(request, token, SESSION_MAX_AGE_SEC),
      });
    }

    if (path === '/api/auth/login' && method === 'POST') {
      const body = await parseJsonBody<{ username?: unknown; password?: unknown }>(request);
      if (!body) return jsonResponse({ error: 'Invalid request body.' }, 400);

      const username = sanitizeUsername(body.username);
      const password = typeof body.password === 'string' ? body.password : '';
      if (!isValidUsername(username) || !password) {
        return jsonResponse({ error: 'Invalid username or password.' }, 401);
      }

      const rows = this.ctx.storage.sql
        .exec<{ id: string; username: string; password_hash: string }>(
          'SELECT id, username, password_hash FROM users WHERE username_lower = ?1',
          username.toLowerCase(),
        )
        .toArray();

      const row = rows[0];
      if (!row) {
        await verifySecret(
          password,
          '0000000000000000:0000000000000000000000000000000000000000000000000000000000000000',
        );
        return jsonResponse({ error: 'Invalid username or password.' }, 401);
      }

      const valid = await verifySecret(password, row.password_hash);
      if (!valid) {
        return jsonResponse({ error: 'Invalid username or password.' }, 401);
      }

      const token = await this.createSessionToken(row.id);
      return jsonResponse({ user: { id: row.id, username: row.username }, token }, 200, {
        'Set-Cookie': buildSessionSetCookie(request, token, SESSION_MAX_AGE_SEC),
      });
    }

    if (path === '/api/auth/logout' && method === 'POST') {
      if (!passesCsrfCheck(request)) {
        return jsonResponse({ error: 'Invalid request origin.' }, 403);
      }
      return jsonResponse({ ok: true }, 200, {
        'Set-Cookie': buildSessionSetCookie(request, '', 0),
      });
    }

    if (path === '/api/auth/me' && method === 'GET') {
      const user = await this.verifySessionRequest(request);
      if (!user) {
        return jsonResponse({ user: null });
      }
      const refreshedToken = await this.createSessionToken(user.id);
      return jsonResponse({ user }, 200, {
        'Set-Cookie': buildSessionSetCookie(request, refreshedToken, SESSION_MAX_AGE_SEC),
      });
    }

    if (path === '/api/profile' && method === 'PUT') {
      const user = await this.verifySessionRequest(request);
      if (!user) return jsonResponse({ error: 'Authentication required. Please sign in.' }, 401);

      const body = await parseJsonBody<{ username?: unknown }>(request);
      if (!body) return jsonResponse({ error: 'Invalid request body.' }, 400);

      const username = sanitizeUsername(body.username);
      if (!isValidUsername(username)) {
        return jsonResponse({ error: 'Username must be 2–24 characters.' }, 400);
      }

      const lower = username.toLowerCase();
      const now = new Date().toISOString();
      let conflict = false;

      this.ctx.storage.transactionSync(() => {
        const existing = this.ctx.storage.sql
          .exec<{ id: string }>(
            'SELECT id FROM users WHERE username_lower = ?1 AND id != ?2',
            lower,
            user.id,
          )
          .toArray();
        if (existing.length > 0) {
          conflict = true;
          return;
        }
        this.ctx.storage.sql.exec(
          'UPDATE users SET username = ?1, username_lower = ?2, updated_at = ?3 WHERE id = ?4',
          username,
          lower,
          now,
          user.id,
        );
        this.ctx.storage.sql.exec(
          'UPDATE community_scores SET holder_name = ?1, updated_at = ?2 WHERE holder_user_id = ?3',
          username,
          now,
          user.id,
        );
      });

      if (conflict) {
        return jsonResponse(
          { error: 'That username is already claimed by another North Pole player.' },
          409,
        );
      }

      return jsonResponse({
        user: { id: user.id, username },
        records: this.getCommunityRecords(user.id),
      });
    }

    if (path === '/api/community-scores' && method === 'GET') {
      const user = await this.verifySessionRequest(request);
      return jsonResponse({ records: this.getCommunityRecords(user?.id ?? null) });
    }

    if (path === '/api/me/scores' && method === 'GET') {
      const user = await this.verifySessionRequest(request);
      if (!user) return jsonResponse({ error: 'Authentication required. Please sign in.' }, 401);
      return jsonResponse({ stats: this.getPlayerScores(user.id) });
    }

    if (path === '/api/scores' && method === 'POST') {
      const user = await this.verifySessionRequest(request);
      if (!user) return jsonResponse({ error: 'Authentication required. Please sign in.' }, 401);

      const body = await parseJsonBody<{
        gameId?: unknown;
        score?: unknown;
        incrementPlays?: unknown;
      }>(request);
      if (!body) return jsonResponse({ error: 'Invalid request body.' }, 400);

      const gameId = body.gameId;
      const rawScore = Number(body.score);
      const incrementPlays = body.incrementPlays !== false;

      if (
        typeof gameId !== 'string' ||
        !VALID_GAME_IDS.has(gameId) ||
        !Number.isFinite(rawScore) ||
        rawScore < 0 ||
        rawScore > MAX_SCORE
      ) {
        return jsonResponse({ error: 'Invalid score submission payload.' }, 400);
      }

      const cleanScore = Math.max(0, Math.min(MAX_SCORE, Math.floor(rawScore)));
      const now = new Date().toISOString();

      let playerStat: PlayerScoreDTO = {
        bestScore: cleanScore,
        plays: 1,
        totalScore: cleanScore,
        lastPlayedAt: now,
      };
      let records: Record<string, CommunityRecordDTO> = {};

      this.ctx.storage.transactionSync(() => {
        const existingRows = this.ctx.storage.sql
          .exec<{ best_score: number; plays: number; total_score: number }>(
            'SELECT best_score, plays, total_score FROM player_scores WHERE user_id = ?1 AND game_id = ?2',
            user.id,
            gameId,
          )
          .toArray();

        let nextBest = cleanScore;
        let nextPlays = 1;
        let nextTotal = cleanScore;

        if (existingRows.length === 0) {
          this.ctx.storage.sql.exec(
            'INSERT INTO player_scores (user_id, game_id, best_score, plays, total_score, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)',
            user.id,
            gameId,
            cleanScore,
            1,
            cleanScore,
            now,
          );
        } else {
          const prevBest = Number(existingRows[0].best_score) || 0;
          const prevPlays = Number(existingRows[0].plays) || 1;
          const prevTotal = Number(existingRows[0].total_score) || 0;
          nextBest = Math.max(prevBest, cleanScore);

          if (incrementPlays || nextBest > prevBest) {
            nextPlays = Math.min(MAX_PLAYS, prevPlays + 1);
            nextTotal = Math.min(MAX_TOTAL_SCORE, prevTotal + cleanScore);
            this.ctx.storage.sql.exec(
              'UPDATE player_scores SET best_score = ?1, plays = ?2, total_score = ?3, updated_at = ?4 WHERE user_id = ?5 AND game_id = ?6',
              nextBest,
              nextPlays,
              nextTotal,
              now,
              user.id,
              gameId,
            );
          } else {
            nextPlays = prevPlays;
            nextTotal = prevTotal;
          }
        }

        const countRows = this.ctx.storage.sql
          .exec<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM player_scores WHERE game_id = ?1', gameId)
          .toArray();
        const playerCount = Number(countRows[0]?.cnt) || 1;

        const commRows = this.ctx.storage.sql
          .exec<{ best_score: number }>(
            'SELECT best_score FROM community_scores WHERE game_id = ?1',
            gameId,
          )
          .toArray();

        if (commRows.length === 0) {
          this.ctx.storage.sql.exec(
            'INSERT INTO community_scores (game_id, best_score, holder_user_id, holder_name, player_count, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)',
            gameId,
            cleanScore,
            user.id,
            user.username,
            playerCount,
            now,
          );
        } else if (cleanScore > Number(commRows[0].best_score)) {
          this.ctx.storage.sql.exec(
            'UPDATE community_scores SET best_score = ?1, holder_user_id = ?2, holder_name = ?3, player_count = ?4, updated_at = ?5 WHERE game_id = ?6',
            cleanScore,
            user.id,
            user.username,
            playerCount,
            now,
            gameId,
          );
        } else {
          this.ctx.storage.sql.exec(
            'UPDATE community_scores SET player_count = ?1, updated_at = ?2 WHERE game_id = ?3',
            playerCount,
            now,
            gameId,
          );
        }

        playerStat = {
          bestScore: nextBest,
          plays: nextPlays,
          totalScore: nextTotal,
          lastPlayedAt: now,
        };
        records = this.getCommunityRecords(user.id);
      });

      return jsonResponse({
        gameId,
        record: records[gameId],
        records,
        playerStat,
      });
    }

    if (path === '/api/scores/reset' && method === 'POST') {
      const user = await this.verifySessionRequest(request);
      if (!user) return jsonResponse({ error: 'Authentication required. Please sign in.' }, 401);

      let records: Record<string, CommunityRecordDTO> = {};
      const now = new Date().toISOString();

      this.ctx.storage.transactionSync(() => {
        const affected = this.ctx.storage.sql
          .exec<{ game_id: string }>(
            `SELECT game_id FROM player_scores WHERE user_id = ?1
             UNION
             SELECT game_id FROM community_scores WHERE holder_user_id = ?1`,
            user.id,
          )
          .toArray();

        this.ctx.storage.sql.exec('DELETE FROM player_scores WHERE user_id = ?1', user.id);

        for (const row of affected) {
          const gameId = row.game_id;
          const countRows = this.ctx.storage.sql
            .exec<{ cnt: number }>(
              'SELECT COUNT(*) AS cnt FROM player_scores WHERE game_id = ?1',
              gameId,
            )
            .toArray();
          const playerCount = Number(countRows[0]?.cnt) || 0;

          const topRows = this.ctx.storage.sql
            .exec<{ user_id: string; best_score: number; username: string }>(
              `SELECT ps.user_id, ps.best_score, u.username
               FROM player_scores ps
               JOIN users u ON u.id = ps.user_id
               WHERE ps.game_id = ?1
               ORDER BY ps.best_score DESC, ps.updated_at ASC
               LIMIT 1`,
              gameId,
            )
            .toArray();

          if (topRows.length === 0 || playerCount === 0) {
            this.ctx.storage.sql.exec(
              'UPDATE community_scores SET best_score = 0, holder_user_id = ?1, holder_name = ?2, player_count = 0, updated_at = ?3 WHERE game_id = ?4',
              '',
              '',
              now,
              gameId,
            );
          } else {
            const top = topRows[0];
            this.ctx.storage.sql.exec(
              'UPDATE community_scores SET best_score = ?1, holder_user_id = ?2, holder_name = ?3, player_count = ?4, updated_at = ?5 WHERE game_id = ?6',
              top.best_score,
              top.user_id,
              top.username,
              playerCount,
              now,
              gameId,
            );
          }
        }

        records = this.getCommunityRecords(user.id);
      });

      return jsonResponse({ records });
    }

    if (path === '/api/admin/status' && method === 'GET') {
      return jsonResponse(this.getAdminStatus());
    }

    if (path === '/api/admin/claim' && method === 'POST') {
      const body = await parseJsonBody<{ passcode?: unknown }>(request);
      if (!body) return jsonResponse({ error: 'Invalid request body.' }, 400);

      const passcode = typeof body.passcode === 'string' ? body.passcode : '';
      const envPass = this.env.ADMIN_PASSCODE?.trim();
      if (envPass && envPass.length > 0) {
        return jsonResponse({ error: 'Admin passcode is already configured on the server.' }, 409);
      }
      if (passcode.length < PASSWORD_MIN_LEN || passcode.length > PASSWORD_MAX_LEN) {
        return jsonResponse(
          { error: `Passcode must be ${PASSWORD_MIN_LEN}–${PASSWORD_MAX_LEN} characters.` },
          400,
        );
      }

      const hash = await hashSecret(passcode);
      const now = new Date().toISOString();
      let alreadyClaimed = false;

      this.ctx.storage.transactionSync(() => {
        const existing = this.ctx.storage.sql
          .exec<{ value: string }>(
            'SELECT value FROM app_settings WHERE key = ?1',
            'admin_passcode_hash',
          )
          .toArray();
        if (existing.length > 0) {
          alreadyClaimed = true;
          return;
        }
        this.ctx.storage.sql.exec(
          'INSERT INTO app_settings (key, value, updated_at) VALUES (?1, ?2, ?3)',
          'admin_passcode_hash',
          hash,
          now,
        );
      });

      if (alreadyClaimed) {
        return jsonResponse({ error: 'Admin passcode has already been claimed.' }, 409);
      }
      return jsonResponse({ claimed: true }, 201);
    }

    if (path === '/api/admin/clear-community' && method === 'POST') {
      const body = await parseJsonBody<{ passcode?: unknown }>(request);
      if (!body) return jsonResponse({ error: 'Invalid request body.' }, 400);

      const passcode = typeof body.passcode === 'string' ? body.passcode : '';
      if (!passcode) return jsonResponse({ error: 'Invalid admin passcode.' }, 403);

      let authorized = false;
      const envPass = this.env.ADMIN_PASSCODE?.trim();
      if (envPass && envPass.length > 0) {
        const a = await sha256Bytes(passcode);
        const b = await sha256Bytes(envPass);
        authorized = timingSafeEqual(a, b);
      } else {
        const rows = this.ctx.storage.sql
          .exec<{ value: string }>(
            'SELECT value FROM app_settings WHERE key = ?1',
            'admin_passcode_hash',
          )
          .toArray();
        if (rows[0]?.value) {
          authorized = await verifySecret(passcode, rows[0].value);
        }
      }

      if (!authorized) {
        return jsonResponse({ error: 'Invalid admin passcode.' }, 403);
      }

      this.ctx.storage.transactionSync(() => {
        this.ctx.storage.sql.exec('DELETE FROM player_scores');
        this.ctx.storage.sql.exec('DELETE FROM community_scores');
      });

      return jsonResponse({ cleared: true, records: {} });
    }

    return jsonResponse({ error: 'Not found.' }, 404);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      const id = env.ARCADE_DB.idFromName('global-north-pole-arcade');
      const stub = env.ARCADE_DB.get(id);
      return stub.fetch(request);
    }
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
