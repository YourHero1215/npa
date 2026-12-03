import React, { useEffect, useRef, useState } from 'react';
import { HolidayToySvg, ToyKind } from '../components/HolidayVectors';
import { MiniGameProps } from '../types/arcade';
import { sound } from '../utils/sound';

const TOY_KINDS: ToyKind[] = [
  'santa',
  'reindeer',
  'sleigh',
  'bell',
  'gift',
  'tree',
  'snowman',
  'cookie',
  'star',
  'stocking',
];

interface CardItem {
  id: number;
  icon: ToyKind;
  flipped: boolean;
  matched: boolean;
}

function makeDeck(pairs: number): CardItem[] {
  const icons = TOY_KINDS.slice(0, pairs);
  const pool = [...icons, ...icons];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.map((icon, id) => ({ id, icon, flipped: false, matched: false }));
}

const GAME_DURATION = 150;

export const ToyMatch: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
  const [deck, setDeck] = useState<CardItem[]>(() => makeDeck(6));
  const [boardNum, setBoardNum] = useState(1);
  const [timeLeft, setTimeLeft] = useState(GAME_DURATION);
  const [streak, setStreak] = useState(0);

  const callbacksRef = useRef({ onScoreChange, onGameOver });
  callbacksRef.current = { onScoreChange, onGameOver };

  const deckRef = useRef(deck);
  deckRef.current = deck;
  const openIdsRef = useRef<number[]>([]);
  const lockedRef = useRef(false);
  const scoreRef = useRef(0);
  const streakRef = useRef(0);
  const boardNumRef = useRef(1);
  const timeRef = useRef(GAME_DURATION);
  const endedRef = useRef(false);
  const pendingTimersRef = useRef<number[]>([]);

  useEffect(() => {
    callbacksRef.current.onScoreChange(0, `Chest 1 · ${GAME_DURATION}s`);
    const timer = window.setInterval(() => {
      if (endedRef.current) return;
      timeRef.current -= 1;
      setTimeLeft(timeRef.current);
      if (timeRef.current <= 0) {
        endedRef.current = true;
        window.clearInterval(timer);
        sound.playFanfare();
        callbacksRef.current.onGameOver(
          scoreRef.current,
          `Matched ${boardNumRef.current - 1} full toy chests!`,
        );
      } else {
        callbacksRef.current.onScoreChange(
          scoreRef.current,
          `Chest ${boardNumRef.current} · ${timeRef.current}s`,
        );
      }
    }, 1000);
    return () => {
      window.clearInterval(timer);
      pendingTimersRef.current.forEach((id) => window.clearTimeout(id));
      pendingTimersRef.current = [];
    };
  }, []);

  const flipCard = (idx: number) => {
    if (endedRef.current || lockedRef.current) return;
    const cur = deckRef.current;
    if (cur[idx].flipped || cur[idx].matched) return;

    sound.playTick();
    const next = cur.map((c, i) => (i === idx ? { ...c, flipped: true } : c));
    setDeck(next);

    const open = [...openIdsRef.current, idx];
    openIdsRef.current = open;

    if (open.length === 2) {
      lockedRef.current = true;
      const [a, b] = open;
      if (next[a].icon === next[b].icon) {
        streakRef.current += 1;
        setStreak(streakRef.current);
        const pts = 80 + Math.min(100, (streakRef.current - 1) * 25);
        scoreRef.current += pts;
        sound.playChime(streakRef.current % 8);
        const matchedDeck = next.map((c, i) =>
          i === a || i === b ? { ...c, matched: true } : c,
        );
        setDeck(matchedDeck);
        openIdsRef.current = [];
        lockedRef.current = false;

        if (matchedDeck.every((c) => c.matched)) {
          const nb = boardNumRef.current + 1;
          boardNumRef.current = nb;
          setBoardNum(nb);
          scoreRef.current += 150;
          sound.playFanfare();
          const tId = window.setTimeout(() => {
            if (!endedRef.current) {
              setDeck(makeDeck(nb >= 3 ? 8 : 6));
            }
          }, 320);
          pendingTimersRef.current.push(tId);
        }
        callbacksRef.current.onScoreChange(
          scoreRef.current,
          `Chest ${boardNumRef.current} · ${timeRef.current}s`,
        );
      } else {
        streakRef.current = 0;
        setStreak(0);
        const tId = window.setTimeout(() => {
          if (endedRef.current) return;
          setDeck((prev) =>
            prev.map((c, i) => (i === a || i === b ? { ...c, flipped: false } : c)),
          );
          openIdsRef.current = [];
          lockedRef.current = false;
        }, 380);
        pendingTimersRef.current.push(tId);
      }
    }
  };

  return (
    <div className="flex flex-col items-center gap-3.5 w-full max-w-[430px] select-none">
      <div className="flex items-center justify-between w-full text-xs font-semibold text-[#476085]">
        <span>
          Chest <span className="font-mono-num font-bold text-[#15294B]">{boardNum}</span> · Streak{' '}
          <span className="font-mono-num font-bold text-[#128047]">{streak}×</span>
        </span>
        <span className={`font-mono-num font-bold ${timeLeft <= 10 ? 'text-[#D92B2B]' : 'text-[#15294B]'}`}>
          {timeLeft}s left
        </span>
      </div>

      {/* Evergreen & Brass Toy Chest Tray */}
      <div className="grid grid-cols-4 gap-2.5 p-3.5 rounded-2xl bg-gradient-to-b from-[#133824] to-[#0A2215] border-2 border-[#C89B4B] shadow-lg w-full">
        {deck.map((card, idx) => {
          const shown = card.flipped || card.matched;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => flipCard(idx)}
              aria-label={shown ? card.icon : 'Wrapped gift card'}
              className={`relative aspect-square rounded-xl flex items-center justify-center transition-all duration-150 cursor-pointer overflow-hidden ${
                card.matched
                  ? 'bg-[#DCFCE7] border-2 border-[#15803D] scale-95 shadow-inner'
                  : shown
                    ? 'bg-[#FFFDF7] border-2 border-[#D97706] shadow-md'
                    : 'bg-[#B91C1C] border-b-4 border-[#7F1D1D] hover:brightness-110 active:translate-y-0.5 shadow-md'
              }`}
            >
              {shown ? (
                <HolidayToySvg kind={card.icon} className="w-10 h-10 sm:w-12 sm:h-12 drop-shadow-sm" />
              ) : (
                <div className="relative w-full h-full flex items-center justify-center">
                  <div className="absolute inset-y-0 w-2.5 bg-[#FDE047]/90" />
                  <div className="absolute inset-x-0 h-2.5 bg-[#FDE047]/90" />
                  <span className="relative z-10 w-5 h-5 rounded-full bg-[#FEF08A] border-2 border-[#B45309] shadow-sm" />
                </div>
              )}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-[#476085]">
        Flip wrapped gift cards to match workshop toys and build streak bonuses
      </p>
    </div>
  );
};
