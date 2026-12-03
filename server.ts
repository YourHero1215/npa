import express from 'express';
import fs from 'fs';
import path from 'path';

interface GameCommunityData {
  bestScore: number;
  bestPlayerId: string;
  userBests: Record<string, number>;
}

type CommunityStore = Record<string, GameCommunityData>;

export interface CommunityRecordDTO {
  bestScore: number;
  playerCount: number;
  isRecordHolder: boolean;
}

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'community-scores.json');

function loadStore(): CommunityStore {
  try {
    if (!fs.existsSync(STORE_PATH)) return {};
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as CommunityStore;
  } catch {
    return {};
  }
}

function saveStore(store: CommunityStore): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to persist community scores:', err);
  }
}

let store: CommunityStore = loadStore();

function formatRecords(playerId: string): Record<string, CommunityRecordDTO> {
  const out: Record<string, CommunityRecordDTO> = {};
  for (const [gameId, entry] of Object.entries(store)) {
    const playerCount = Object.keys(entry.userBests || {}).length;
    const playerScore = playerId ? (entry.userBests?.[playerId] ?? 0) : 0;
    out[gameId] = {
      bestScore: entry.bestScore || 0,
      playerCount,
      isRecordHolder: entry.bestScore > 0 && playerScore >= entry.bestScore,
    };
  }
  return out;
}

function isValidId(value: unknown, maxLen: number): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= maxLen &&
    /^[a-zA-Z0-9_-]+$/.test(value)
  );
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/community-scores', (req, res) => {
    const rawPid = req.query.playerId;
    const playerId = isValidId(rawPid, 80) ? rawPid : '';
    res.json({ records: formatRecords(playerId) });
  });

  app.post('/api/community-scores', (req, res) => {
    const body = req.body as { gameId?: unknown; playerId?: unknown; score?: unknown } | undefined;
    const gameId = body?.gameId;
    const playerId = body?.playerId;
    const rawScore = Number(body?.score);

    if (!isValidId(gameId, 64) || !isValidId(playerId, 80) || !Number.isFinite(rawScore) || rawScore < 0) {
      res.status(400).json({ error: 'Invalid score submission payload.' });
      return;
    }

    const cleanScore = Math.min(10_000_000, Math.floor(rawScore));
    if (!store[gameId]) {
      store[gameId] = {
        bestScore: 0,
        bestPlayerId: '',
        userBests: {},
      };
    }

    const entry = store[gameId];
    const prevUserBest = entry.userBests[playerId] ?? 0;
    if (cleanScore > prevUserBest) {
      entry.userBests[playerId] = cleanScore;
    }

    // Recompute the all-time community best across all users' best scores
    let topScore = 0;
    let topPlayer = '';
    for (const [pid, uScore] of Object.entries(entry.userBests)) {
      if (uScore > topScore) {
        topScore = uScore;
        topPlayer = pid;
      }
    }
    entry.bestScore = topScore;
    entry.bestPlayerId = topPlayer;

    saveStore(store);

    const records = formatRecords(playerId);
    res.json({
      gameId,
      record: records[gameId],
      records,
    });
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
