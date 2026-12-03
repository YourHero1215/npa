import React, { useCallback, useEffect, useState } from 'react';
import { MiniGameProps } from '../types/arcade';
import { sound } from '../utils/sound';

const GRID_SIZE = 12;
const MAX_MOVES = 22;

const PALETTE = [
  { name: 'Ruby', hex: '#E11D48', light: '#FB7185', border: '#9F1239' },
  { name: 'Amber', hex: '#D97706', light: '#FBBF24', border: '#92400E' },
  { name: 'Emerald', hex: '#059669', light: '#34D399', border: '#065F46' },
  { name: 'Sapphire', hex: '#2563EB', light: '#60A5FA', border: '#1E40AF' },
  { name: 'Amethyst', hex: '#7C3AED', light: '#A78BFA', border: '#5B21B6' },
  { name: 'Obsidian', hex: '#334155', light: '#64748B', border: '#0F172A' },
];

function createBoard(): number[][] {
  return Array.from({ length: GRID_SIZE }, () =>
    Array.from({ length: GRID_SIZE }, () => Math.floor(Math.random() * PALETTE.length)),
  );
}

function getConnectedRegion(board: number[][]): Set<string> {
  const startColor = board[0][0];
  const visited = new Set<string>();
  const queue: [number, number][] = [[0, 0]];
  visited.add('0,0');

  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    const neighbors: [number, number][] = [
      [r - 1, c],
      [r + 1, c],
      [r, c - 1],
      [r, c + 1],
    ];
    for (const [nr, nc] of neighbors) {
      if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) {
        const key = `${nr},${nc}`;
        if (!visited.has(key) && board[nr][nc] === startColor) {
          visited.add(key);
          queue.push([nr, nc]);
        }
      }
    }
  }
  return visited;
}

export const ChromaFlood: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
  const [board, setBoard] = useState<number[][]>(() => createBoard());
  const [moves, setMoves] = useState(0);
  const [score, setScore] = useState(0);
  const [region, setRegion] = useState<Set<string>>(() => new Set());
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    const initial = getConnectedRegion(board);
    setRegion(initial);
    onScoreChange(0, `Moves 0/${MAX_MOVES} · ${Math.round((initial.size / 144) * 100)}%`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pickColor = useCallback(
    (colorIdx: number) => {
      if (finished) return;
      const currentColor = board[0][0];
      if (colorIdx === currentColor) return;

      const nextBoard = board.map((row) => [...row]);
      const currentRegion = getConnectedRegion(nextBoard);
      for (const key of currentRegion) {
        const [r, c] = key.split(',').map(Number);
        nextBoard[r][c] = colorIdx;
      }

      const expandedRegion = getConnectedRegion(nextBoard);
      const gainedTiles = expandedRegion.size - currentRegion.size;
      const nextMoves = moves + 1;
      const percent = Math.round((expandedRegion.size / (GRID_SIZE * GRID_SIZE)) * 100);
      const isWon = expandedRegion.size === GRID_SIZE * GRID_SIZE;
      const isOutOfMoves = nextMoves >= MAX_MOVES && !isWon;

      let nextScore = score + Math.max(10, gainedTiles * 12);
      if (isWon) {
        nextScore += 450 + (MAX_MOVES - nextMoves) * 85;
        sound.playFanfare();
      } else if (gainedTiles >= 8) {
        sound.playCrush(0.9);
        sound.playGlassShatter(Math.min(10, Math.floor(gainedTiles / 2)));
      } else {
        sound.playGlassShatter(Math.min(10, gainedTiles));
      }

      setBoard(nextBoard);
      setRegion(expandedRegion);
      setMoves(nextMoves);
      setScore(nextScore);
      onScoreChange(nextScore, `Moves ${nextMoves}/${MAX_MOVES} · ${percent}%`);

      if (isWon || isOutOfMoves) {
        setFinished(true);
        setTimeout(() => {
          onGameOver(
            nextScore,
            isWon
              ? `Board flooded in ${nextMoves} moves (${MAX_MOVES - nextMoves} under par)`
              : `Flooded ${percent}% of the mosaic in ${MAX_MOVES} moves`,
          );
        }, 420);
      }
    },
    [board, finished, moves, onGameOver, onScoreChange, score],
  );

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < PALETTE.length) {
        e.preventDefault();
        pickColor(idx);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [pickColor]);

  const activeColor = board[0][0];
  const progressPct = Math.round((region.size / (GRID_SIZE * GRID_SIZE)) * 100);

  return (
    <div className="flex flex-col items-center gap-5 w-full max-w-[440px] mx-auto">
      <div className="w-full flex items-center justify-between text-xs font-medium text-[#476085]">
        <span>Gift wrap flooded</span>
        <span className="font-mono-num font-bold text-[#15294B]">
          {progressPct}% · {MAX_MOVES - moves} moves left
        </span>
      </div>



      <div
        className="grid gap-1 p-3.5 bg-gradient-to-b from-[#133824] to-[#0A2215] rounded-2xl border-2 border-[#C89B4B] shadow-[0_10px_24px_rgba(6,34,21,0.34)] w-full aspect-square"
        style={{ gridTemplateColumns: `repeat(${GRID_SIZE}, minmax(0, 1fr))` }}
      >
        {board.map((row, r) =>
          row.map((colorIdx, c) => {
            const inTerritory = region.has(`${r},${c}`);
            const swatch = PALETTE[colorIdx];
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                onClick={() => pickColor(colorIdx)}
                aria-label={`Select ${swatch.name}`}
                className="w-full h-full rounded-[3px] transition-transform duration-150 hover:scale-95 focus-visible:outline-2 focus-visible:outline-[#0B7AD1]"
                style={{
                  backgroundColor: swatch.hex,
                  boxShadow: inTerritory
                    ? `inset 0 0 0 1px ${swatch.light}`
                    : `inset 0 -2px 0 ${swatch.border}`,
                  opacity: inTerritory ? 1 : 0.9,
                }}
              />
            );
          }),
        )}
      </div>

      <div className="grid grid-cols-6 gap-2.5 w-full">
        {PALETTE.map((swatch, idx) => {
          const isCurrent = idx === activeColor;
          return (
            <button
              key={swatch.name}
              type="button"
              disabled={isCurrent || finished}
              onClick={() => pickColor(idx)}
              className={`relative h-12 rounded-xl font-mono-num text-xs font-bold text-white transition-all duration-150 flex items-center justify-center shadow-md ${
                isCurrent
                  ? 'ring-2 ring-[#0B7AD1] scale-95 opacity-55 cursor-not-allowed'
                  : 'hover:-translate-y-0.5 active:translate-y-0 cursor-pointer'
              }`}
              style={{
                background: `linear-gradient(180deg, ${swatch.light} 0%, ${swatch.hex} 100%)`,
                borderBottom: `4px solid ${swatch.border}`,
              }}
              aria-label={`Flood with ${swatch.name} (Key ${idx + 1})`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
};
