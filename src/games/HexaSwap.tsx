import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MiniGameProps } from '../types/arcade';
import { sound } from '../utils/sound';

const SIZE = 7;
const ROUND_SECONDS = 60;

interface GemType {
  id: number;
  name: string;
  bg: string;
  color: string;
  light: string;
  dark: string;
}

const GEMS: GemType[] = [
  { id: 0, name: 'Crimson Bauble', bg: '#3B111C', color: '#E11D48', light: '#FDA4AF', dark: '#881337' },
  { id: 1, name: 'Gold Star', bg: '#38220B', color: '#F59E0B', light: '#FEF08A', dark: '#92400E' },
  { id: 2, name: 'Holly Bell', bg: '#0B2E22', color: '#16A34A', light: '#86EFAC', dark: '#064E3B' },
  { id: 3, name: 'Ice Snowflake', bg: '#0F2247', color: '#0EA5E9', light: '#BAE6FD', dark: '#0369A1' },
  { id: 4, name: 'Sugarplum Ribbon', bg: '#261447', color: '#9333EA', light: '#E9D5FF', dark: '#581C87' },
  { id: 5, name: 'Peppermint Swirl', bg: '#3E1A0C', color: '#DC2626', light: '#FFFFFF', dark: '#7F1D1D' },
];

function renderChristmasOrnament(gem: GemType) {
  switch (gem.id) {
    case 0:
      // Classic Crimson Glass Bauble with gold hanger cap, snowy wave & specular gloss
      return (
        <>
          <circle cx="16" cy="4.2" r="2.1" fill="none" stroke="#FDE047" strokeWidth="1.5" />
          <rect x="13" y="5.5" width="6" height="3.2" rx="1" fill="#F59E0B" stroke="#78350F" strokeWidth="0.7" />
          <circle cx="16" cy="18.2" r="10.2" fill={gem.color} stroke={gem.dark} strokeWidth="1.1" />
          <path d="M7.2 18.2 Q11.5 14 16 18.2 T24.8 18.2" fill="none" stroke="#FDE047" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="11.5" cy="18.2" r="1.2" fill="#FFFFFF" />
          <circle cx="16" cy="21" r="1.2" fill="#FDE047" />
          <circle cx="20.5" cy="18.2" r="1.2" fill="#FFFFFF" />
          <ellipse cx="12.2" cy="13.5" rx="3.2" ry="1.8" fill="#FFFFFF" fillOpacity="0.48" transform="rotate(-28 12.2 13.5)" />
        </>
      );
    case 1:
      // Radiant Golden Bethlehem Star Tree Topper
      return (
        <>
          <circle cx="16" cy="3.5" r="1.8" fill="none" stroke="#FEF08A" strokeWidth="1.3" />
          <polygon
            points="16,4.5 19.6,12 27.8,13 21.6,18.6 23.3,26.8 16,22.6 8.7,26.8 10.4,18.6 4.2,13 12.4,12"
            fill={gem.color}
            stroke={gem.dark}
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <polygon
            points="16,8.5 18.1,13.4 23.2,14.1 19.4,17.6 20.5,22.7 16,20.1 11.5,22.7 12.6,17.6 8.8,14.1 13.9,13.4"
            fill={gem.light}
            fillOpacity="0.65"
          />
          <circle cx="16" cy="16" r="2.2" fill="#FFFFFF" fillOpacity="0.85" />
        </>
      );
    case 2:
      // Evergreen Pine & Holly Berry Bell Ornament
      return (
        <>
          <circle cx="16" cy="4.2" r="2" fill="none" stroke="#FDE047" strokeWidth="1.4" />
          <path
            d="M16 6.5 Q23 7.8 24.2 19 L27 23.5 H5 L7.8 19 Q9 7.8 16 6.5 Z"
            fill={gem.color}
            stroke={gem.dark}
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <path d="M9.5 19.5 H22.5" stroke="#FDE047" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="16" cy="25.5" r="2.4" fill="#FBBF24" stroke="#78350F" strokeWidth="0.8" />
          <circle cx="14.2" cy="9.2" r="1.8" fill="#DC2626" />
          <circle cx="17.8" cy="9.2" r="1.8" fill="#DC2626" />
          <ellipse cx="12.5" cy="13.8" rx="1.6" ry="3.8" fill="#FFFFFF" fillOpacity="0.35" transform="rotate(12 12.5 13.8)" />
        </>
      );
    case 3:
      // Frosted Sapphire Crystal Snowflake Bauble
      return (
        <>
          <circle cx="16" cy="4.2" r="2" fill="none" stroke="#BAE6FD" strokeWidth="1.4" />
          <rect x="13.2" y="5.6" width="5.6" height="3" rx="1" fill="#E2E8F0" stroke="#475569" strokeWidth="0.7" />
          <circle cx="16" cy="18.2" r="10.2" fill={gem.color} stroke={gem.dark} strokeWidth="1.1" />
          <g stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round">
            <line x1="16" y1="11.2" x2="16" y2="25.2" />
            <line x1="9.9" y1="14.7" x2="22.1" y2="21.7" />
            <line x1="22.1" y1="14.7" x2="9.9" y2="21.7" />
          </g>
          <circle cx="16" cy="18.2" r="2.2" fill="#BAE6FD" />
          <ellipse cx="12.2" cy="13.2" rx="3" ry="1.6" fill="#FFFFFF" fillOpacity="0.45" transform="rotate(-28 12.2 13.2)" />
        </>
      );
    case 4:
      // Royal Sugarplum Finial Ornament with Gold Garland Crown
      return (
        <>
          <circle cx="16" cy="4" r="1.9" fill="none" stroke="#FDE047" strokeWidth="1.4" />
          <rect x="13.2" y="5.4" width="5.6" height="3" rx="1" fill="#F59E0B" stroke="#78350F" strokeWidth="0.7" />
          <path
            d="M16 8.5 C23 9.5 26 16.5 22 22.5 C19.5 26.2 17.2 28.5 16 29.2 C14.8 28.5 12.5 26.2 10 22.5 C6 16.5 9 9.5 16 8.5 Z"
            fill={gem.color}
            stroke={gem.dark}
            strokeWidth="1.1"
          />
          <rect x="8.8" y="15.8" width="14.4" height="3" rx="1" fill="#FDE047" />
          <polygon points="16,13.5 18.2,17.3 16,21.1 13.8,17.3" fill="#FFFFFF" fillOpacity="0.85" />
          <ellipse cx="12.2" cy="12.8" rx="2.5" ry="1.5" fill="#FFFFFF" fillOpacity="0.42" transform="rotate(-25 12.2 12.8)" />
        </>
      );
    default:
      // Peppermint Candy Cane Swirl Ornament
      return (
        <>
          <circle cx="16" cy="4.2" r="2" fill="none" stroke="#FDE047" strokeWidth="1.4" />
          <rect x="13" y="5.6" width="6" height="3" rx="1" fill="#F59E0B" stroke="#78350F" strokeWidth="0.7" />
          <circle cx="16" cy="18.2" r="10.2" fill="#FFFDF9" stroke={gem.dark} strokeWidth="1.2" />
          <path d="M16 18.2 L16 8 A10.2 10.2 0 0 1 24.8 13.1 Z" fill="#DC2626" />
          <path d="M16 18.2 L24.8 23.3 A10.2 10.2 0 0 1 16 28.4 Z" fill="#DC2626" />
          <path d="M16 18.2 L7.2 23.3 A10.2 10.2 0 0 1 7.2 13.1 Z" fill="#DC2626" />
          <circle cx="16" cy="18.2" r="2.6" fill="#FDE047" stroke="#991B1B" strokeWidth="0.9" />
          <ellipse cx="12.4" cy="13.4" rx="2.8" ry="1.6" fill="#FFFFFF" fillOpacity="0.55" transform="rotate(-28 12.4 13.4)" />
        </>
      );
  }
}

function findMatches(grid: number[][]): Set<string> {
  const matched = new Set<string>();
  for (let r = 0; r < SIZE; r++) {
    let run = 1;
    for (let c = 1; c <= SIZE; c++) {
      if (c < SIZE && grid[r][c] === grid[r][c - 1] && grid[r][c] !== -1) {
        run++;
      } else {
        if (run >= 3) {
          for (let k = c - run; k < c; k++) matched.add(`${r},${k}`);
        }
        run = 1;
      }
    }
  }
  for (let c = 0; c < SIZE; c++) {
    let run = 1;
    for (let r = 1; r <= SIZE; r++) {
      if (r < SIZE && grid[r][c] === grid[r - 1][c] && grid[r][c] !== -1) {
        run++;
      } else {
        if (run >= 3) {
          for (let k = r - run; k < r; k++) matched.add(`${k},${c}`);
        }
        run = 1;
      }
    }
  }
  return matched;
}

function hasValidMove(grid: number[][]): boolean {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const dirs = [
        [0, 1],
        [1, 0],
      ];
      for (const [dr, dc] of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < SIZE && nc < SIZE) {
          const copy = grid.map((row) => [...row]);
          const tmp = copy[r][c];
          copy[r][c] = copy[nr][nc];
          copy[nr][nc] = tmp;
          if (findMatches(copy).size > 0) return true;
        }
      }
    }
  }
  return false;
}

function createCleanBoard(): number[][] {
  let grid: number[][] = [];
  do {
    grid = Array.from({ length: SIZE }, () =>
      Array.from({ length: SIZE }, () => Math.floor(Math.random() * GEMS.length)),
    );
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        while (
          (c >= 2 && grid[r][c] === grid[r][c - 1] && grid[r][c] === grid[r][c - 2]) ||
          (r >= 2 && grid[r][c] === grid[r - 1][c] && grid[r][c] === grid[r - 2][c])
        ) {
          grid[r][c] = (grid[r][c] + 1) % GEMS.length;
        }
      }
    }
  } while (!hasValidMove(grid));
  return grid;
}

export const HexaSwap: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
  const [board, setBoard] = useState<number[][]>(() => createCleanBoard());
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [popping, setPopping] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const timeLeftRef = useRef(ROUND_SECONDS);
  const scoreRef = useRef(0);
  const endedRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    onScoreChange(0, `${ROUND_SECONDS}s left`);
    const interval = window.setInterval(() => {
      const next = Math.max(0, timeLeftRef.current - 1);
      timeLeftRef.current = next;
      setTimeLeft(next);

      if (next <= 0) {
        clearInterval(interval);
        if (!endedRef.current) {
          endedRef.current = true;
          sound.playFanfare();
          onGameOver(scoreRef.current, '60-second gem cascade complete');
        }
      } else {
        onScoreChange(scoreRef.current, `${next}s left`);
      }
    }, 1000);

    return () => {
      clearInterval(interval);
      timersRef.current.forEach((t) => clearTimeout(t));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resolveCascades = useCallback(
    (startGrid: number[][], cascadeStep: number) => {
      if (endedRef.current) return;
      const matches = findMatches(startGrid);
      if (matches.size === 0) {
        if (!hasValidMove(startGrid)) {
          const fresh = createCleanBoard();
          setBoard(fresh);
        }
        setBusy(false);
        return;
      }

      setPopping(matches);
      const pts = matches.size * 25 * cascadeStep;
      scoreRef.current += pts;
      sound.playCrush(0.75 + cascadeStep * 0.15);
      sound.playGlassShatter(cascadeStep - 1);
      onScoreChange(scoreRef.current, `${timeLeftRef.current}s · ${cascadeStep}× cascade`);

      const t1 = window.setTimeout(() => {
        if (endedRef.current) return;
        const nextGrid = startGrid.map((row) => [...row]);
        for (const key of matches) {
          const [r, c] = key.split(',').map(Number);
          nextGrid[r][c] = -1;
        }
        for (let c = 0; c < SIZE; c++) {
          let writeRow = SIZE - 1;
          for (let r = SIZE - 1; r >= 0; r--) {
            if (nextGrid[r][c] !== -1) {
              nextGrid[writeRow][c] = nextGrid[r][c];
              writeRow--;
            }
          }
          for (let r = writeRow; r >= 0; r--) {
            nextGrid[r][c] = Math.floor(Math.random() * GEMS.length);
          }
        }
        setPopping(new Set());
        setBoard(nextGrid);

        const t2 = window.setTimeout(() => {
          resolveCascades(nextGrid, cascadeStep + 1);
        }, 170);
        timersRef.current.push(t2);
      }, 170);
      timersRef.current.push(t1);
    },
    [onScoreChange],
  );

  const handleTileClick = (r: number, c: number) => {
    if (busy || endedRef.current) return;
    if (!selected) {
      sound.playTick();
      setSelected([r, c]);
      return;
    }

    const [sr, sc] = selected;
    if (sr === r && sc === c) {
      setSelected(null);
      return;
    }

    const isAdjacent = Math.abs(sr - r) + Math.abs(sc - c) === 1;
    if (!isAdjacent) {
      sound.playTick();
      setSelected([r, c]);
      return;
    }

    const swapped = board.map((row) => [...row]);
    const tmp = swapped[sr][sc];
    swapped[sr][sc] = swapped[r][c];
    swapped[r][c] = tmp;

    if (findMatches(swapped).size === 0) {
      sound.playHit();
      setSelected(null);
      return;
    }

    setSelected(null);
    setBusy(true);
    setBoard(swapped);
    resolveCascades(swapped, 1);
  };

  return (
    <div className="flex flex-col items-center gap-4 w-full max-w-[440px] mx-auto">
      <div className="w-full flex items-center justify-between text-xs font-medium text-[#476085]">
        <span>Swap adjacent ornaments to match 3+</span>
        <span className={`font-mono-num font-bold ${timeLeft <= 10 ? 'text-[#D92B2B]' : 'text-[#15294B]'}`}>
          {timeLeft}s remaining
        </span>
      </div>



      <div
        className="grid gap-1.5 p-3.5 bg-gradient-to-b from-[#133824] to-[#0A2215] rounded-2xl border-2 border-[#C89B4B] shadow-[0_10px_24px_rgba(6,34,21,0.34)] w-full aspect-square"
        style={{ gridTemplateColumns: `repeat(${SIZE}, minmax(0, 1fr))` }}
      >
        {board.map((row, r) =>
          row.map((typeId, c) => {
            const gem = GEMS[typeId] ?? GEMS[0];
            const isSelected = selected?.[0] === r && selected?.[1] === c;
            const isPop = popping.has(`${r},${c}`);
            const isAlt = (r + c) % 2 === 0;
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                onClick={() => handleTileClick(r, c)}
                aria-label={`${gem.name} ornament at row ${r + 1} column ${c + 1}`}
                className={`w-full h-full rounded-xl flex items-center justify-center transition-all duration-150 cursor-pointer select-none border ${
                  isSelected
                    ? 'ring-2 ring-[#FDE047] border-[#FDE047] scale-95 bg-[#194D33]'
                    : `border-[#86EFAC]/20 ${isAlt ? 'bg-[#0E2D24]' : 'bg-[#0A221B]'} hover:border-[#FDE047]/80 hover:scale-105 active:scale-95 shadow-inner`
                } ${isPop ? 'scale-50 opacity-15' : 'scale-100 opacity-100'}`}
              >
                <svg viewBox="0 0 32 32" className="w-[86%] h-[86%] drop-shadow-[0_2px_3px_rgba(0,0,0,0.45)]">
                  {renderChristmasOrnament(gem)}
                </svg>
              </button>
            );
          }),
        )}
      </div>
    </div>
  );
};
