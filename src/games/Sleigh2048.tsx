import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import { MiniGameProps } from '../types/arcade';
import { sound } from '../utils/sound';

const TIERS: Record<number, { label: string; bg: string; fg: string; accent: string }> = {
  2: { label: 'Cane', bg: '#FEE2E2', fg: '#991B1B', accent: '#EF4444' },
  4: { label: 'Sock', bg: '#DCFCE7', fg: '#166534', accent: '#16A34A' },
  8: { label: 'Bell', bg: '#FEF3C7', fg: '#92400E', accent: '#F59E0B' },
  16: { label: 'Wreath', bg: '#128047', fg: '#FFFFFF', accent: '#FDE047' },
  32: { label: 'Cocoa', bg: '#D92B2B', fg: '#FFFFFF', accent: '#FDE68A' },
  64: { label: 'Star', bg: '#F59E0B', fg: '#FFFFFF', accent: '#FEF9C3' },
  128: { label: 'Tree', bg: '#0B7AD1', fg: '#FFFFFF', accent: '#BAE6FD' },
  256: { label: 'Elf', bg: '#7C3AED', fg: '#FFFFFF', accent: '#DDD6FE' },
  512: { label: 'Dasher', bg: '#0F766E', fg: '#FFFFFF', accent: '#99F6E4' },
  1024: { label: 'Santa', bg: '#B91C1C', fg: '#FDE047', accent: '#FFFFFF' },
  2048: { label: 'Sleigh', bg: '#F59E0B', fg: '#15294B', accent: '#FFFFFF' },
};

const TierIcon: React.FC<{ value: number; accent: string }> = ({ value, accent }) => {
  switch (value) {
    case 2:
      return (
        <svg viewBox="0 0 32 32" className="w-7 h-7">
          <path
            d="M12 10 Q12 5 17 5 Q22 5 22 10 V27"
            fill="none"
            stroke={accent}
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M12 10 Q12 5 17 5 Q22 5 22 10 V27"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="5"
            strokeDasharray="3 4"
            strokeLinecap="round"
          />
        </svg>
      );
    case 4:
      return (
        <svg viewBox="0 0 32 32" className="w-7 h-7">
          <path d="M12 7 H21 V20 Q21 26 16 28 Q11 30 7 27 Q5 24 9 20 L12 18 Z" fill={accent} />
          <rect x="10" y="5" width="13" height="5" rx="2" fill="#FFFFFF" />
        </svg>
      );
    case 8:
      return (
        <svg viewBox="0 0 32 32" className="w-7 h-7">
          <path d="M16 5 Q23 7 24 20 L27 24 H5 L8 20 Q9 7 16 5 Z" fill={accent} />
          <circle cx="16" cy="26" r="2.5" fill="#78350F" />
        </svg>
      );
    case 16:
      return (
        <svg viewBox="0 0 32 32" className="w-7 h-7">
          <circle cx="16" cy="16" r="9" fill="none" stroke={accent} strokeWidth="5" />
          <circle cx="16" cy="7" r="3" fill="#D92B2B" />
        </svg>
      );
    case 32:
      return (
        <svg viewBox="0 0 32 32" className="w-7 h-7">
          <rect x="8" y="10" width="14" height="15" rx="3" fill={accent} />
          <path d="M22 13 A4 4 0 0 1 22 21" fill="none" stroke={accent} strokeWidth="2.5" />
          <ellipse cx="15" cy="10" rx="6" ry="2" fill="#78350F" />
        </svg>
      );
    case 64:
      return (
        <svg viewBox="0 0 32 32" className="w-7 h-7">
          <polygon
            points="16,3 20,12 29,12 22,18 24,27 16,22 8,27 10,18 3,12 12,12"
            fill={accent}
          />
        </svg>
      );
    case 128:
      return (
        <svg viewBox="0 0 32 32" className="w-7 h-7">
          <polygon points="16,4 25,18 7,18" fill={accent} />
          <polygon points="16,11 27,24 5,24" fill={accent} />
          <rect x="14" y="24" width="4" height="5" fill="#FBBF24" />
        </svg>
      );
    case 256:
      return (
        <svg viewBox="0 0 32 32" className="w-7 h-7">
          <polygon points="9,15 16,4 23,15" fill={accent} />
          <circle cx="16" cy="21" r="6" fill="#FDE68A" />
        </svg>
      );
    case 512:
      return (
        <svg viewBox="0 0 32 32" className="w-7 h-7">
          <circle cx="16" cy="18" r="8" fill="#92400E" />
          <path d="M11 11 L8 5 M21 11 L24 5" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="16" cy="20" r="3" fill="#EF4444" />
        </svg>
      );
    case 1024:
      return (
        <svg viewBox="0 0 32 32" className="w-7 h-7">
          <circle cx="16" cy="18" r="7" fill="#FDE68A" />
          <path d="M10 19 Q16 28 22 19 Z" fill="#FFFFFF" />
          <polygon points="9,14 16,4 23,14" fill="#FFFFFF" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 32 32" className="w-7 h-7">
          <path d="M5 24 H25 Q29 24 28 19" fill="none" stroke={accent} strokeWidth="3" strokeLinecap="round" />
          <path d="M7 12 H24 L21 21 H9 Z" fill="#D92B2B" stroke="#FFFFFF" strokeWidth="1.5" />
        </svg>
      );
  }
};

function emptyGrid(): number[][] {
  return Array.from({ length: 4 }, () => [0, 0, 0, 0]);
}

function addRandomTile(grid: number[][]): number[][] {
  const empties: [number, number][] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (grid[r][c] === 0) empties.push([r, c]);
    }
  }
  if (empties.length === 0) return grid;
  const [r, c] = empties[Math.floor(Math.random() * empties.length)];
  const copy = grid.map((row) => [...row]);
  copy[r][c] = Math.random() < 0.85 ? 2 : 4;
  return copy;
}

function canMove(grid: number[][]): boolean {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (grid[r][c] === 0) return true;
      if (r < 3 && grid[r][c] === grid[r + 1][c]) return true;
      if (c < 3 && grid[r][c] === grid[r][c + 1]) return true;
    }
  }
  return false;
}

function slideLine(line: number[]): { next: number[]; gained: number } {
  const nonZero = line.filter((v) => v !== 0);
  const res: number[] = [];
  let gained = 0;
  for (let i = 0; i < nonZero.length; i++) {
    if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
      const merged = nonZero[i] * 2;
      res.push(merged);
      gained += merged;
      i += 1;
    } else {
      res.push(nonZero[i]);
    }
  }
  while (res.length < 4) res.push(0);
  return { next: res, gained };
}

export const Sleigh2048: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
  const [grid, setGrid] = useState<number[][]>(() => addRandomTile(addRandomTile(emptyGrid())));
  const [score, setScore] = useState(0);
  const endedRef = useRef(false);

  useEffect(() => {
    onScoreChange(0, 'Slide & merge tiles');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const move = useCallback(
    (dir: 'left' | 'right' | 'up' | 'down') => {
      if (endedRef.current) return;
      let nextGrid = grid.map((r) => [...r]);
      let totalGained = 0;
      let moved = false;

      if (dir === 'left' || dir === 'right') {
        for (let r = 0; r < 4; r++) {
          const row = dir === 'left' ? nextGrid[r] : [...nextGrid[r]].reverse();
          const { next, gained } = slideLine(row);
          const finalRow = dir === 'left' ? next : [...next].reverse();
          if (finalRow.some((v, idx) => v !== nextGrid[r][idx])) moved = true;
          nextGrid[r] = finalRow;
          totalGained += gained;
        }
      } else {
        for (let c = 0; c < 4; c++) {
          const col = [nextGrid[0][c], nextGrid[1][c], nextGrid[2][c], nextGrid[3][c]];
          const ordered = dir === 'up' ? col : [...col].reverse();
          const { next, gained } = slideLine(ordered);
          const finalCol = dir === 'up' ? next : [...next].reverse();
          for (let r = 0; r < 4; r++) {
            if (finalCol[r] !== nextGrid[r][c]) moved = true;
            nextGrid[r][c] = finalCol[r];
          }
          totalGained += gained;
        }
      }

      if (!moved) return;

      nextGrid = addRandomTile(nextGrid);
      const nextScore = score + totalGained;
      setGrid(nextGrid);
      setScore(nextScore);

      if (totalGained > 0) {
        sound.playPop(Math.min(10, Math.floor(Math.log2(totalGained))));
      } else {
        sound.playTick();
      }

      const maxTile = Math.max(...nextGrid.flat());
      onScoreChange(nextScore, `Top Tile ${TIERS[maxTile]?.label ?? maxTile}`);

      if (!canMove(nextGrid)) {
        endedRef.current = true;
        sound.playHit();
        setTimeout(() => {
          onGameOver(nextScore, `Highest gift merged: ${TIERS[maxTile]?.label ?? maxTile} (${maxTile})`);
        }, 400);
      }
    },
    [grid, onGameOver, onScoreChange, score],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        move('left');
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        move('right');
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        move('up');
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        move('down');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [move]);

  return (
    <div className="flex flex-col items-center gap-4 w-full max-w-[400px] mx-auto">
      <div className="relative grid grid-cols-4 gap-2.5 p-3.5 bg-gradient-to-b from-[#133824] to-[#0A2215] rounded-2xl border-2 border-[#C89B4B] w-full aspect-square shadow-[0_10px_24px_rgba(6,34,21,0.32)]">
        {grid.flat().map((val, idx) => {
          const tier = TIERS[val];
          return (
            <div
              key={idx}
              className="relative rounded-xl flex flex-col items-center justify-center transition-all duration-100 select-none overflow-hidden"
              style={{
                background: tier
                  ? tier.bg
                  : '#0E2D24',
                color: tier ? tier.fg : '#94A3B8',
                boxShadow: tier
                  ? 'inset 0 -3px 0 rgba(0,0,0,0.22), 0 3px 6px rgba(0,0,0,0.25)'
                  : 'inset 0 2px 5px rgba(5,20,13,0.6)',
                border: tier ? `1.5px solid ${tier.accent}` : '1px solid rgba(134,239,172,0.2)',
              }}
            >
              {val > 0 && (
                <>
                  <TierIcon value={val} accent={tier?.accent ?? '#FFFFFF'} />
                  <span className="font-display text-xs font-bold leading-none mt-0.5">
                    {tier?.label ?? val}
                  </span>
                  <span className="font-mono-num text-[10px] opacity-85 leading-tight">{val}</span>
                </>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => move('left')}
          aria-label="Slide left"
          className="w-11 h-11 rounded-xl bg-gradient-to-b from-[#14532D] to-[#0A2E1A] border border-[#C89B4B]/60 border-b-[3px] border-b-[#052E16] flex items-center justify-center text-[#FEF3C7] hover:brightness-110 active:translate-y-0.5 cursor-pointer shadow-md"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => move('up')}
          aria-label="Slide up"
          className="w-11 h-11 rounded-xl bg-gradient-to-b from-[#14532D] to-[#0A2E1A] border border-[#C89B4B]/60 border-b-[3px] border-b-[#052E16] flex items-center justify-center text-[#FEF3C7] hover:brightness-110 active:translate-y-0.5 cursor-pointer shadow-md"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => move('down')}
          aria-label="Slide down"
          className="w-11 h-11 rounded-xl bg-gradient-to-b from-[#14532D] to-[#0A2E1A] border border-[#C89B4B]/60 border-b-[3px] border-b-[#052E16] flex items-center justify-center text-[#FEF3C7] hover:brightness-110 active:translate-y-0.5 cursor-pointer shadow-md"
        >
          <ArrowDown className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => move('right')}
          aria-label="Slide right"
          className="w-11 h-11 rounded-xl bg-gradient-to-b from-[#14532D] to-[#0A2E1A] border border-[#C89B4B]/60 border-b-[3px] border-b-[#052E16] flex items-center justify-center text-[#FEF3C7] hover:brightness-110 active:translate-y-0.5 cursor-pointer shadow-md"
        >
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
