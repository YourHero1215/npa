import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MiniGameProps } from '../types/arcade';
import { sound } from '../utils/sound';

type DirMask = [boolean, boolean, boolean, boolean];

interface WireTile {
  baseMask: DirMask;
  rot: number;
  isSource?: boolean;
  isBulb?: boolean;
  bulbColor?: string;
}

const SIZE = 5;
const DURATION = 150;
const BULB_COLORS = ['#EF4444', '#22C55E', '#FBBF24', '#38BDF8'];

function rotateMask(mask: DirMask, rot: number): DirMask {
  const res: DirMask = [false, false, false, false];
  for (let i = 0; i < 4; i++) {
    res[(i + rot) % 4] = mask[i];
  }
  return res;
}

function createSolvableBoard(): WireTile[][] {
  const masks: DirMask[][] = Array.from({ length: SIZE }, () =>
    Array.from({ length: SIZE }, () => [false, false, false, false]),
  );
  const visited = Array.from({ length: SIZE }, () => Array(SIZE).fill(false));
  const stack: [number, number][] = [[0, 0]];
  visited[0][0] = true;

  const dirs: [number, number, number, number][] = [
    [-1, 0, 0, 2],
    [0, 1, 1, 3],
    [1, 0, 2, 0],
    [0, -1, 3, 1],
  ];

  while (stack.length > 0) {
    const [r, c] = stack[stack.length - 1];
    const unvisited = dirs.filter(([dr, dc]) => {
      const nr = r + dr;
      const nc = c + dc;
      return nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && !visited[nr][nc];
    });
    if (unvisited.length === 0) {
      stack.pop();
    } else {
      const [dr, dc, dOut, dIn] = unvisited[Math.floor(Math.random() * unvisited.length)];
      const nr = r + dr;
      const nc = c + dc;
      masks[r][c][dOut] = true;
      masks[nr][nc][dIn] = true;
      visited[nr][nc] = true;
      stack.push([nr, nc]);
    }
  }

  return masks.map((row, r) =>
    row.map((baseMask, c) => {
      const isSource = r === 0 && c === 0;
      const deg = baseMask.filter(Boolean).length;
      const isBulb = !isSource && deg === 1;
      return {
        baseMask,
        rot: isSource ? 0 : Math.floor(Math.random() * 4),
        isSource,
        isBulb,
        bulbColor: BULB_COLORS[(r + c) % BULB_COLORS.length],
      };
    }),
  );
}

function computePowered(board: WireTile[][]): Set<string> {
  const powered = new Set<string>();
  const queue: [number, number][] = [[0, 0]];
  powered.add('0,0');

  const dirs: [number, number, number, number][] = [
    [-1, 0, 0, 2],
    [0, 1, 1, 3],
    [1, 0, 2, 0],
    [0, -1, 3, 1],
  ];

  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    const mask = rotateMask(board[r][c].baseMask, board[r][c].rot);
    for (const [dr, dc, dOut, dIn] of dirs) {
      if (!mask[dOut]) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE) {
        const key = `${nr},${nc}`;
        if (!powered.has(key)) {
          const nMask = rotateMask(board[nr][nc].baseMask, board[nr][nc].rot);
          if (nMask[dIn]) {
            powered.add(key);
            queue.push([nr, nc]);
          }
        }
      }
    }
  }
  return powered;
}

export const TreeLights: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
  const [board, setBoard] = useState<WireTile[][]>(() => createSolvableBoard());
  const [score, setScore] = useState(0);
  const [boardsCleared, setBoardsCleared] = useState(0);
  const [timeLeft, setTimeLeft] = useState(DURATION);
  const [celebrating, setCelebrating] = useState(false);
  const [lastBonus, setLastBonus] = useState(0);
  const timeLeftRef = useRef(DURATION);
  const scoreRef = useRef(0);
  const clearedRef = useRef(0);
  const endedRef = useRef(false);
  const celebratingRef = useRef(false);
  const celebrateTimeoutRef = useRef<number | null>(null);

  const powered = computePowered(board);

  useEffect(() => {
    onScoreChange(0, `${DURATION}s · 0 trees lit`);
    const timer = window.setInterval(() => {
      if (celebratingRef.current || endedRef.current) return;
      const next = Math.max(0, timeLeftRef.current - 1);
      timeLeftRef.current = next;
      setTimeLeft(next);
      if (next <= 0) {
        clearInterval(timer);
        if (!endedRef.current) {
          endedRef.current = true;
          sound.playFanfare();
          onGameOver(scoreRef.current, `Lit ${clearedRef.current} holiday circuits`);
        }
      } else {
        onScoreChange(scoreRef.current, `${next}s · ${clearedRef.current} trees lit`);
      }
    }, 1000);
    return () => {
      clearInterval(timer);
      if (celebrateTimeoutRef.current !== null) {
        clearTimeout(celebrateTimeoutRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rotateCell = useCallback(
    (r: number, c: number) => {
      if (endedRef.current || celebratingRef.current || board[r][c].isSource) return;
      const nextBoard = board.map((row) => row.map((cell) => ({ ...cell })));
      nextBoard[r][c].rot = (nextBoard[r][c].rot + 1) % 4;
      sound.playTick();

      const nextPowered = computePowered(nextBoard);
      const totalBulbs = nextBoard.flat().filter((t) => t.isBulb).length;
      const litBulbs = nextBoard
        .flatMap((row, rr) => row.map((t, cc) => (t.isBulb && nextPowered.has(`${rr},${cc}`) ? 1 : 0)))
        .reduce<number>((a, b) => a + b, 0);

      setBoard(nextBoard);

      if (litBulbs === totalBulbs && totalBulbs > 0) {
        const nextCleared = clearedRef.current + 1;
        const pointsEarned = 350 + nextCleared * 100;
        const nextScore = scoreRef.current + pointsEarned;
        scoreRef.current = nextScore;
        clearedRef.current = nextCleared;
        setScore(nextScore);
        setBoardsCleared(nextCleared);
        setLastBonus(pointsEarned);
        celebratingRef.current = true;
        setCelebrating(true);
        sound.playGlassShatter(nextCleared);
        onScoreChange(nextScore, `${timeLeftRef.current}s · ${nextCleared} trees lit`);

        if (celebrateTimeoutRef.current !== null) {
          clearTimeout(celebrateTimeoutRef.current);
        }
        celebrateTimeoutRef.current = window.setTimeout(() => {
          celebrateTimeoutRef.current = null;
          if (endedRef.current) return;
          celebratingRef.current = false;
          setCelebrating(false);
          setBoard(createSolvableBoard());
        }, 2200);
      }
    },
    [board, onScoreChange],
  );

  return (
    <div className="flex flex-col items-center gap-4 w-full max-w-[420px] mx-auto">
      <div className="w-full flex items-center justify-between text-xs font-medium text-[#476085]">
        <span>
          Trees Lit <span className="font-mono-num font-bold text-[#128047]">{boardsCleared}</span>
        </span>
        <span className="font-mono-num font-bold text-[#15294B]">{timeLeft}s left</span>
      </div>

      <div
        className={`grid grid-cols-5 gap-1.5 p-3.5 bg-gradient-to-b from-[#133824] to-[#0A2215] rounded-2xl border-2 w-full aspect-square transition-all duration-300 ${
          celebrating
            ? 'border-[#FDE047] ring-4 ring-[#FDE047]/40 shadow-[0_0_32px_rgba(253,224,71,0.45)]'
            : 'border-[#C89B4B] shadow-[0_10px_24px_rgba(10,34,21,0.35)]'
        }`}
      >
        {board.map((row, r) =>
          row.map((tile, c) => {
            const mask = rotateMask(tile.baseMask, tile.rot);
            const isLit = powered.has(`${r},${c}`);
            const wireColor = isLit ? (celebrating ? '#FDE047' : '#FBBF24') : '#475569';
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                disabled={celebrating || tile.isSource}
                onClick={() => rotateCell(r, c)}
                aria-label={`Rotate wire tile ${r + 1},${c + 1}`}
                className={`relative w-full h-full rounded-xl border transition-all flex items-center justify-center ${
                  celebrating ? 'cursor-default' : tile.isSource ? 'cursor-default' : 'cursor-pointer'
                } ${
                  isLit
                    ? celebrating
                      ? 'bg-[#1D5C39] border-[#FDE047]/90'
                      : 'bg-[#174A2E] border-[#D4A34F]/70'
                    : 'bg-[#0D2A1A] border-[#264D36] hover:border-[#C89B4B]/60'
                }`}
              >
                <svg viewBox="0 0 40 40" className="w-full h-full">
                  {mask[0] && (
                    <line x1="20" y1="20" x2="20" y2="0" stroke={wireColor} strokeWidth="5" strokeLinecap="round" />
                  )}
                  {mask[1] && (
                    <line x1="20" y1="20" x2="40" y2="20" stroke={wireColor} strokeWidth="5" strokeLinecap="round" />
                  )}
                  {mask[2] && (
                    <line x1="20" y1="20" x2="20" y2="40" stroke={wireColor} strokeWidth="5" strokeLinecap="round" />
                  )}
                  {mask[3] && (
                    <line x1="20" y1="20" x2="0" y2="20" stroke={wireColor} strokeWidth="5" strokeLinecap="round" />
                  )}
                  {tile.isSource ? (
                    <g>
                      <circle cx="20" cy="20" r={celebrating ? 16 : 14} fill="rgba(253, 224, 71, 0.42)" />
                      <polygon
                        points="20,7 23,15 32,16 25,22 27,31 20,26 13,31 15,22 8,16 17,15"
                        fill="#FDE047"
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                      />
                    </g>
                  ) : tile.isBulb ? (
                    <g>
                      {isLit && (
                        <circle
                          cx="20"
                          cy="21"
                          r={celebrating ? 18 : 15}
                          fill={tile.bulbColor}
                          opacity={celebrating ? 0.55 : 0.34}
                        />
                      )}
                      <rect x="16" y="8" width="8" height="5" rx="1.5" fill="#FBBF24" />
                      <circle
                        cx="20"
                        cy="21"
                        r="8.5"
                        fill={isLit ? tile.bulbColor : '#334155'}
                        stroke={isLit ? '#FFFFFF' : '#64748B'}
                        strokeWidth="1.8"
                      />
                      <circle cx="17" cy="18" r="2.2" fill="#FFFFFF" opacity={isLit ? 0.88 : 0.22} />
                    </g>
                  ) : (
                    <circle cx="20" cy="20" r="4" fill={wireColor} stroke={isLit ? '#FFFFFF' : 'none'} strokeWidth="1" />
                  )}
                </svg>
              </button>
            );
          }),
        )}
      </div>
      <div className="min-h-[24px] flex items-center justify-center text-center">
        {celebrating ? (
          <p className="text-sm font-bold text-[#128047]" role="status">
            All Lights Lit! +{lastBonus} pts
          </p>
        ) : (
          <p className="text-xs text-[#476085]">Tap wire tiles to light every bulb from the North Star</p>
        )}
      </div>
    </div>
  );
};
