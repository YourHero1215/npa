import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'path';
import {
  authenticateUser,
  type AuthUser,
  claimAdminPasscodeTx,
  clearAllCommunityScoresTx,
  createSessionToken,
  getAdminStatus,
  getCommunityRecords,
  getPlayerScores,
  isValidUsername,
  MAX_SCORE,
  PASSWORD_MAX_LEN,
  PASSWORD_MIN_LEN,
  registerUserTx,
  resetUserScoresTx,
  sanitizeUsername,
  submitScoreTx,
  updateUsernameTx,
  VALID_GAME_IDS,
  verifyAdminPasscode,
  verifySessionToken,
} from './server/db.ts';

const PORT = Number(process.env.PORT) || 3000;
const SESSION_COOKIE_NAME = 'np_arcade_session';
const SESSION_MAX_AGE_SEC = 30 * 24 * 60 * 60;

interface AuthenticatedRequest extends Request {
  authUser?: AuthUser;
}

function getCookieValue(req: Request, name: string): string | null {
  const cookieHeader = req.headers.cookie;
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

function isHttpsRequest(req: Request): boolean {
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.split(',')[0].trim() === 'https') {
    return true;
  }
  return req.secure;
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const encoded = encodeURIComponent(token);
  if (isHttpsRequest(req)) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encoded}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${SESSION_MAX_AGE_SEC}`,
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encoded}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_MAX_AGE_SEC}`,
    );
  }
}

function clearSessionCookie(req: Request, res: Response): void {
  if (isHttpsRequest(req)) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`,
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`,
    );
  }
}

function passesCsrfCheck(req: Request): boolean {
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    return true;
  }
  const origin = req.headers.origin;
  const expectedHost =
    (typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0].trim()
      : '') || req.headers.host;
  if (typeof origin === 'string' && expectedHost) {
    try {
      return new URL(origin).host === expectedHost;
    } catch {
      return false;
    }
  }
  return false;
}

function extractAuthUser(req: Request): AuthUser | null {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice('Bearer '.length).trim();
    if (token) {
      const user = verifySessionToken(token);
      if (user) return user;
    }
  }

  const cookieToken = getCookieValue(req, SESSION_COOKIE_NAME);
  if (!cookieToken) return null;

  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase());
  if (isMutation && !passesCsrfCheck(req)) {
    return null;
  }
  return verifySessionToken(cookieToken);
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const user = extractAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  req.authUser = user;
  next();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, backend: 'sqlite' });
  });

  app.post('/api/auth/register', (req, res) => {
    const body = req.body as { username?: unknown; password?: unknown } | undefined;
    const username = sanitizeUsername(body?.username);
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!isValidUsername(username)) {
      res.status(400).json({ error: 'Username must be 2–24 characters.' });
      return;
    }
    if (password.length < PASSWORD_MIN_LEN || password.length > PASSWORD_MAX_LEN) {
      res.status(400).json({
        error: `Password must be ${PASSWORD_MIN_LEN}–${PASSWORD_MAX_LEN} characters.`,
      });
      return;
    }

    try {
      const result = registerUserTx(username, password);
      setSessionCookie(req, res, result.token);
      res.status(201).json(result);
    } catch (err) {
      const status = (err as { status?: number }).status || 400;
      const message = err instanceof Error ? err.message : 'Unable to create account.';
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    const body = req.body as { username?: unknown; password?: unknown } | undefined;
    const username = typeof body?.username === 'string' ? body.username : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    const result = authenticateUser(username, password);
    if (!result) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    setSessionCookie(req, res, result.token);
    res.json(result);
  });

  app.post('/api/auth/logout', (req, res) => {
    if (!passesCsrfCheck(req)) {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => {
    const user = extractAuthUser(req);
    if (!user) {
      res.json({ user: null });
      return;
    }
    setSessionCookie(req, res, createSessionToken(user.id));
    res.json({ user });
  });

  app.put('/api/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const body = req.body as { username?: unknown } | undefined;
    const username = sanitizeUsername(body?.username);
    if (!isValidUsername(username)) {
      res.status(400).json({ error: 'Username must be 2–24 characters.' });
      return;
    }
    try {
      const user = updateUsernameTx(req.authUser!.id, username);
      res.json({ user, records: getCommunityRecords(user.id) });
    } catch (err) {
      const status = (err as { status?: number }).status || 400;
      const message = err instanceof Error ? err.message : 'Failed to update username.';
      res.status(status).json({ error: message });
    }
  });

  app.get('/api/community-scores', (req, res) => {
    const user = extractAuthUser(req);
    res.json({ records: getCommunityRecords(user?.id ?? null) });
  });

  app.get('/api/me/scores', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ stats: getPlayerScores(req.authUser!.id) });
  });

  app.post('/api/scores', requireAuth, (req: AuthenticatedRequest, res) => {
    const body = req.body as
      | { gameId?: unknown; score?: unknown; incrementPlays?: unknown }
      | undefined;
    const gameId = body?.gameId;
    const rawScore = Number(body?.score);
    const incrementPlays = body?.incrementPlays !== false;

    if (
      typeof gameId !== 'string' ||
      !VALID_GAME_IDS.has(gameId) ||
      !Number.isFinite(rawScore) ||
      rawScore < 0 ||
      rawScore > MAX_SCORE
    ) {
      res.status(400).json({ error: 'Invalid score submission payload.' });
      return;
    }

    const result = submitScoreTx(req.authUser!, gameId, rawScore, incrementPlays);
    res.json({
      gameId,
      record: result.records[gameId],
      records: result.records,
      playerStat: result.playerStat,
    });
  });

  app.post('/api/scores/reset', requireAuth, (req: AuthenticatedRequest, res) => {
    const records = resetUserScoresTx(req.authUser!.id);
    res.json({ records });
  });

  app.get('/api/admin/status', (_req, res) => {
    res.json(getAdminStatus());
  });

  app.post('/api/admin/claim', (req, res) => {
    const body = req.body as { passcode?: unknown } | undefined;
    const passcode = typeof body?.passcode === 'string' ? body.passcode : '';
    try {
      claimAdminPasscodeTx(passcode);
      res.status(201).json({ claimed: true });
    } catch (err) {
      const status = (err as { status?: number }).status || 400;
      const message = err instanceof Error ? err.message : 'Failed to claim admin passcode.';
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/admin/clear-community', (req, res) => {
    const body = req.body as { passcode?: unknown } | undefined;
    const passcode = typeof body?.passcode === 'string' ? body.passcode : '';
    if (!verifyAdminPasscode(passcode)) {
      res.status(403).json({ error: 'Invalid admin passcode.' });
      return;
    }
    clearAllCommunityScoresTx();
    res.json({ cleared: true, records: {} });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`North Pole Arcade server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
