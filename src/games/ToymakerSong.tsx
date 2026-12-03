import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MiniGameProps } from '../types/arcade';
import { sound } from '../utils/sound';

const BELLS = [
  { id: 0, name: 'Crimson Bell', bg: '#D92B2B', active: '#FCA5A5', border: '#991B1B' },
  { id: 1, name: 'Pine Bell', bg: '#128047', active: '#6EE7B7', border: '#065F46' },
  { id: 2, name: 'Gold Bell', bg: '#F59E0B', active: '#FDE68A', border: '#B45309' },
  { id: 3, name: 'Sky Bell', bg: '#0B7AD1', active: '#93C5FD', border: '#1E40AF' },
];

const BellPlaqueSvg: React.FC<{ active: boolean }> = ({ active }) => (
  <svg viewBox="0 0 64 64" className={`w-14 h-14 transition-transform ${active ? 'scale-110 -rotate-6' : ''}`}>
    <circle cx="32" cy="51" r="5" fill="#78350F" />
    <path
      d="M32 14 Q47 16 48 39 L53 47 H11 L16 39 Q17 16 32 14 Z"
      fill={active ? '#FEF08A' : '#FFFFFF'}
      stroke="#15294B"
      strokeOpacity="0.15"
      strokeWidth="2"
    />
    <ellipse cx="25" cy="29" rx="3" ry="8" fill="#FDE68A" opacity="0.7" />
    <circle cx="27" cy="12" r="4.5" fill="#128047" />
    <circle cx="37" cy="12" r="4.5" fill="#128047" />
    <circle cx="32" cy="14" r="4" fill="#D92B2B" />
  </svg>
);

export const ToymakerSong: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
  const [sequence, setSequence] = useState<number[]>([]);
  const [playerStep, setPlayerStep] = useState(0);
  const [litBell, setLitBell] = useState<number | null>(null);
  const [phase, setPhase] = useState<'WATCH' | 'REPEAT' | 'DONE'>('WATCH');
  const [score, setScore] = useState(0);
  const timersRef = useRef<number[]>([]);
  const endedRef = useRef(false);

  const playSequence = useCallback(
    (seq: number[], currentScore: number) => {
      setPhase('WATCH');
      setPlayerStep(0);
      onScoreChange(currentScore, `Melody length ${seq.length}`);

      seq.forEach((bellId, idx) => {
        const t1 = window.setTimeout(() => {
          if (endedRef.current) return;
          setLitBell(bellId);
          sound.playBellNote(bellId * 2);
          const t2 = window.setTimeout(() => {
            setLitBell(null);
          }, 260);
          timersRef.current.push(t2);
        }, 420 + idx * 460);
        timersRef.current.push(t1);
      });

      const tDone = window.setTimeout(() => {
        if (!endedRef.current) setPhase('REPEAT');
      }, 460 + seq.length * 460);
      timersRef.current.push(tDone);
    },
    [onScoreChange],
  );

  useEffect(() => {
    const first = [Math.floor(Math.random() * 4), Math.floor(Math.random() * 4)];
    setSequence(first);
    playSequence(first, 0);
    return () => {
      timersRef.current.forEach((t) => clearTimeout(t));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pressBell = useCallback(
    (bellId: number) => {
      if (phase !== 'REPEAT' || endedRef.current) return;
      setLitBell(bellId);
      setTimeout(() => setLitBell(null), 180);

      if (bellId === sequence[playerStep]) {
        sound.playBellNote(bellId * 2);
        const nextStep = playerStep + 1;
        const nextScore = score + 40;
        setScore(nextScore);
        setPlayerStep(nextStep);
        onScoreChange(nextScore, `Melody length ${sequence.length}`);

        if (nextStep === sequence.length) {
          sound.playFanfare();
          const bonusScore = nextScore + sequence.length * 35;
          setScore(bonusScore);
          const nextSeq = [...sequence, Math.floor(Math.random() * 4)];
          setSequence(nextSeq);
          setPhase('WATCH');
          const t = window.setTimeout(() => {
            playSequence(nextSeq, bonusScore);
          }, 420);
          timersRef.current.push(t);
        }
      } else {
        endedRef.current = true;
        setPhase('DONE');
        sound.playHit();
        setTimeout(() => {
          onGameOver(score, `Repeated ${sequence.length - 1} workshop bell melodies`);
        }, 450);
      }
    },
    [onGameOver, onScoreChange, phase, playSequence, playerStep, score, sequence],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < 4) {
        e.preventDefault();
        pressBell(idx);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pressBell]);

  return (
    <div className="flex flex-col items-center gap-6 w-full max-w-[400px] mx-auto py-3">
      <div className="text-sm font-semibold text-[#15294B]">
        {phase === 'WATCH'
          ? 'Listen & watch the North Pole bells…'
          : phase === 'REPEAT'
            ? `Your turn (${playerStep}/${sequence.length})`
            : 'Song complete'}
      </div>

      <div className="grid grid-cols-2 gap-4 w-full aspect-square p-4 rounded-2xl bg-gradient-to-b from-[#133824] to-[#0A2215] border-2 border-[#C89B4B] shadow-[0_10px_24px_rgba(6,34,21,0.34)]">
        {BELLS.map((bell, idx) => {
          const active = litBell === bell.id;
          return (
            <button
              key={bell.id}
              type="button"
              disabled={phase !== 'REPEAT'}
              onClick={() => pressBell(bell.id)}
              className={`relative rounded-xl border-2 border-b-[5px] font-display font-bold text-base transition-all duration-100 flex flex-col items-center justify-center gap-1 cursor-pointer select-none overflow-hidden ${
                active ? 'translate-y-0.5 brightness-110 ring-2 ring-[#FDE047]' : 'hover:brightness-105'
              }`}
              style={{
                background: active
                  ? `linear-gradient(180deg, ${bell.active} 0%, ${bell.bg} 100%)`
                  : `linear-gradient(180deg, ${bell.bg} 0%, ${bell.border} 100%)`,
                borderColor: bell.border,
                color: active ? '#15294B' : '#FFFFFF',
                boxShadow: active
                  ? 'inset 0 2px 5px rgba(255,255,255,0.45)'
                  : '0 4px 10px rgba(0,0,0,0.3)',
              }}
            >
              <span className="absolute top-2.5 left-3.5 text-xs font-mono-num opacity-85">{idx + 1}</span>
              <BellPlaqueSvg active={active} />
              <span>{bell.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
