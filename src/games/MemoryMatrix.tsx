import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MiniGameProps } from '../types/arcade';
import { sound } from '../utils/sound';

interface RoundSpec {
  level: number;
  gridSize: number;
  targets: Set<number>;
}

function generateRound(level: number): RoundSpec {
  const gridSize = level <= 2 ? 3 : level <= 5 ? 4 : level <= 9 ? 5 : 6;
  const totalCells = gridSize * gridSize;
  const targetCount = Math.min(totalCells - 3, 3 + Math.floor(level * 0.85));
  const indices = Array.from({ length: totalCells }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return {
    level,
    gridSize,
    targets: new Set(indices.slice(0, targetCount)),
  };
}

export const MemoryMatrix: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
  const [round, setRound] = useState<RoundSpec>(() => generateRound(1));
  const [phase, setPhase] = useState<'PREVIEW' | 'RECALL' | 'TRANSITION'>('PREVIEW');
  const [found, setFound] = useState<Set<number>>(new Set());
  const [wrong, setWrong] = useState<Set<number>>(new Set());
  const [lives, setLives] = useState(3);
  const [score, setScore] = useState(0);
  const timersRef = useRef<number[]>([]);
  const endedRef = useRef(false);

  const startRound = useCallback(
    (lvl: number, curScore: number, curLives: number) => {
      const next = generateRound(lvl);
      setRound(next);
      setFound(new Set());
      setWrong(new Set());
      setPhase('PREVIEW');
      onScoreChange(curScore, `Level ${lvl} · Lives ${curLives}`);

      const previewMs = Math.max(900, 1450 - lvl * 35);
      const t = window.setTimeout(() => {
        setPhase('RECALL');
        sound.playTick();
      }, previewMs);
      timersRef.current.push(t);
    },
    [onScoreChange],
  );

  useEffect(() => {
    startRound(1, 0, 3);
    return () => {
      timersRef.current.forEach((t) => clearTimeout(t));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCellClick = (idx: number) => {
    if (phase !== 'RECALL' || endedRef.current) return;
    if (found.has(idx) || wrong.has(idx)) return;

    if (round.targets.has(idx)) {
      const nextFound = new Set(found);
      nextFound.add(idx);
      setFound(nextFound);
      const pts = 25 + round.level * 5;
      const nextScore = score + pts;
      setScore(nextScore);
      sound.playChime(nextFound.size - 1);
      onScoreChange(nextScore, `Level ${round.level} · Lives ${lives}`);

      if (nextFound.size === round.targets.size) {
        const bonus = 50 * round.level;
        const totalScore = nextScore + bonus;
        setScore(totalScore);
        setPhase('TRANSITION');
        sound.playGlassShatter(round.level);
        sound.playFanfare();
        onScoreChange(totalScore, `Level ${round.level} Clear!`);

        const t = window.setTimeout(() => {
          startRound(round.level + 1, totalScore, lives);
        }, 650);
        timersRef.current.push(t);
      }
    } else {
      const nextWrong = new Set(wrong);
      nextWrong.add(idx);
      setWrong(nextWrong);
      const nextLives = lives - 1;
      setLives(nextLives);
      sound.playHit();
      onScoreChange(score, `Level ${round.level} · Lives ${nextLives}`);

      if (nextLives <= 0) {
        endedRef.current = true;
        setPhase('TRANSITION');
        const t = window.setTimeout(() => {
          onGameOver(score, `Reached Level ${round.level} (${round.gridSize}×${round.gridSize} grid)`);
        }, 650);
        timersRef.current.push(t);
      }
    }
  };

  const totalCells = round.gridSize * round.gridSize;

  return (
    <div className="flex flex-col items-center gap-5 w-full max-w-[420px] mx-auto">
      <div className="w-full flex items-center justify-between text-xs font-medium text-[#476085]">
        <span>
          {phase === 'PREVIEW'
            ? 'Memorize the lit workshop lanterns…'
            : phase === 'RECALL'
              ? `Tap ${round.targets.size - found.size} remaining tiles`
              : 'Shelf unlocked'}
        </span>
        <span className="font-mono-num font-bold text-[#15294B]">
          Level {round.level} · {lives} {lives === 1 ? 'life' : 'lives'}
        </span>
      </div>

      <div
        className="grid gap-2.5 p-4 bg-gradient-to-b from-[#133824] to-[#0A2215] rounded-2xl border-2 border-[#C89B4B] shadow-lg w-full aspect-square"
        style={{
          gridTemplateColumns: `repeat(${round.gridSize}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${round.gridSize}, minmax(0, 1fr))`,
        }}
      >
        {Array.from({ length: totalCells }, (_, idx) => {
          const isTarget = round.targets.has(idx);
          const isRevealed =
            (phase === 'PREVIEW' && isTarget) ||
            found.has(idx) ||
            (endedRef.current && isTarget);
          const isWrong = wrong.has(idx);

          return (
            <button
              key={idx}
              type="button"
              disabled={phase !== 'RECALL'}
              onClick={() => handleCellClick(idx)}
              aria-label={`Grid cell ${idx + 1}`}
              className={`relative w-full h-full min-w-0 min-h-0 overflow-hidden rounded-xl transition-colors duration-150 cursor-pointer select-none ${
                isWrong
                  ? 'bg-[#B91C1C] border-b-[3px] border-[#7F1D1D]'
                  : isRevealed
                    ? 'bg-[#15803D] border-b-[3px] border-[#064E3B] ring-1 ring-[#86EFAC]/50'
                    : 'bg-[#0E2D24] border border-[#86EFAC]/20 border-b-[3px] border-b-[#071913] hover:bg-[#144033]'
              }`}
            >
              {isRevealed && !isWrong && (
                <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <svg viewBox="0 0 24 24" className="w-6 h-6 drop-shadow-sm" aria-hidden="true">
                    <polygon
                      points="12,2 14.9,8.5 22,9.3 16.8,14 18.2,21 12,17.4 5.8,21 7.2,14 2,9.3 9.1,8.5"
                      fill="#FDE047"
                      stroke="#FFFFFF"
                      strokeWidth="1.2"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
              )}
              {isWrong && (
                <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-white font-extrabold text-base">
                  ×
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
