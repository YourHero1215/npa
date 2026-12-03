import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { ArrowLeft, Crown, LogIn, RotateCcw, Shuffle, Trophy, Volume2, VolumeX } from 'lucide-react';
import { GAME_MAP } from '../data/games';
import { submitScoreToFirebase } from '../firebase';
import { CommunityRecord, GameId, GameStats } from '../types/arcade';
import { sound } from '../utils/sound';
import { OrbitDash } from '../games/OrbitDash';
import { ChromaFlood } from '../games/ChromaFlood';
import { StackTower } from '../games/StackTower';
import { HexaSwap } from '../games/HexaSwap';
import { NeonBreaker } from '../games/NeonBreaker';
import { SkyHopper } from '../games/SkyHopper';
import { MemoryMatrix } from '../games/MemoryMatrix';
import { ChimneyDrop } from '../games/ChimneyDrop';
import { AuroraGlider } from '../games/AuroraGlider';
import { TurboSleigh } from '../games/TurboSleigh';
import { ToyTurret } from '../games/ToyTurret';
import { StarlightDefender } from '../games/StarlightDefender';
import { PresentCatcher } from '../games/PresentCatcher';
import { Sleigh2048 } from '../games/Sleigh2048';
import { TreeLights } from '../games/TreeLights';
import { ToymakerSong } from '../games/ToymakerSong';
import { ReindeerFlappy } from '../games/ReindeerFlappy';
import { SnowmanBouncer } from '../games/SnowmanBouncer';
import { CandySlash } from '../games/CandySlash';
import { FrostLaser } from '../games/FrostLaser';
import { IcicleDodge } from '../games/IcicleDodge';
import { SleighSnake } from '../games/SleighSnake';
import { ToyBlockBlast } from '../games/ToyBlockBlast';
import { SleighTetris } from '../games/SleighTetris';
import { CarolTiles } from '../games/CarolTiles';
import { ToyMatch } from '../games/ToyMatch';
import { TinselBaublePop } from '../games/TinselBaublePop';
import { DashersSnowRun } from '../games/DashersSnowRun';
import { SnowglobeDrop } from '../games/SnowglobeDrop';
import { CandyPinball } from '../games/CandyPinball';
import { PolarIceHockey } from '../games/PolarIceHockey';
import { JinglePac } from '../games/JinglePac';
import { ElfJetpack } from '../games/ElfJetpack';

interface GameStageProps {
  gameId: GameId;
  stats: GameStats;
  communityRecord?: CommunityRecord;
  username?: string;
  user: User | null;
  authBusy: boolean;
  onSignIn: () => Promise<User | null>;
  onRecordScore: (gameId: GameId, score: number) => void;
  onPlayRandom: () => void;
  onExit: () => void;
}

type StagePhase = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';

const TROPHY_IMG = '/src/assets/images/santa_tracker_trophy_badge_1795728203020.jpg';

export const GameStage: React.FC<GameStageProps> = ({
  gameId,
  stats,
  communityRecord,
  username,
  user,
  authBusy,
  onSignIn,
  onRecordScore,
  onPlayRandom,
  onExit,
}) => {
  const game = GAME_MAP[gameId];
  const [phase, setPhase] = useState<StagePhase>('TITLE_MENU');
  const [runKey, setRunKey] = useState(0);
  const [liveScore, setLiveScore] = useState(0);
  const [hudDetail, setHudDetail] = useState('');
  const [finalScore, setFinalScore] = useState(0);
  const [summaryText, setSummaryText] = useState('');
  const [isNewBest, setIsNewBest] = useState(false);
  const [isNewCommunityBest, setIsNewCommunityBest] = useState(false);
  const [muted, setMuted] = useState(() => sound.isMuted());
  const [trophyImgFailed, setTrophyImgFailed] = useState(false);
  const [postedAfterSignIn, setPostedAfterSignIn] = useState(false);

  const communityBest = communityRecord ? communityRecord.bestScore : (user ? 0 : stats.bestScore);
  const startCommunityBestRef = useRef(communityBest);
  const stageViewportRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    if (phase !== 'PLAYING') return;
    const container = stageViewportRef.current;
    if (!container) return;

    const fitCanvas = () => {
      const canvas = container.querySelector('canvas');
      if (!canvas) return;

      let ratio = 0;
      const computedAspect = getComputedStyle(canvas).aspectRatio;
      if (computedAspect && computedAspect !== 'auto') {
        const parts = computedAspect.split('/');
        if (parts.length === 2) {
          const a = parseFloat(parts[0]);
          const b = parseFloat(parts[1]);
          if (a > 0 && b > 0) ratio = a / b;
        } else {
          const single = parseFloat(computedAspect);
          if (single > 0) ratio = single;
        }
      }
      if (!ratio && canvas.width > 0 && canvas.height > 0) {
        ratio = canvas.width / canvas.height;
      }
      if (!ratio || !Number.isFinite(ratio)) ratio = 1.25;

      const style = getComputedStyle(container);
      const padX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
      const padY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      const availW = Math.max(260, container.clientWidth - padX);

      const wrapper = canvas.parentElement;
      let extraH = 0;
      if (wrapper && wrapper !== container) {
        for (const child of Array.from(wrapper.children)) {
          if (child !== canvas) {
            extraH += (child as HTMLElement).offsetHeight + 12;
          }
        }
      }

      const maxStageH = Math.max(
        380,
        window.innerHeight * 0.86 - 68 - padY,
      );
      const availH = Math.max(260, maxStageH - extraH);

      let w = availW;
      let h = w / ratio;
      if (h > availH) {
        h = availH;
        w = h * ratio;
      }

      const targetW = `${Math.floor(w)}px`;
      const targetH = `${Math.floor(h)}px`;
      if (canvas.style.width !== targetW) canvas.style.width = targetW;
      if (canvas.style.height !== targetH) canvas.style.height = targetH;
    };

    fitCanvas();
    const raf = requestAnimationFrame(fitCanvas);
    const observer = new ResizeObserver(fitCanvas);
    observer.observe(container);
    window.addEventListener('resize', fitCanvas);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('resize', fitCanvas);
    };
  }, [phase, gameId, runKey]);

  const handleToggleMute = () => {
    setMuted(sound.toggleMute());
  };

  const handleStart = () => {
    sound.playTick();
    sound.startBgm();
    startCommunityBestRef.current = Math.max(communityRecord?.bestScore ?? 0, stats.bestScore);
    setPostedAfterSignIn(false);
    setLiveScore(0);
    setHudDetail('');
    setRunKey((k) => k + 1);
    setPhase('PLAYING');
  };

  const handleScoreChange = useCallback((score: number, detail?: string) => {
    setLiveScore(score);
    if (detail !== undefined) setHudDetail(detail);
  }, []);

  const handleGameOver = useCallback(
    (score: number, summary?: string) => {
      setFinalScore(score);
      setSummaryText(summary || '');
      const beatBest = score > stats.bestScore && score > 0;
      const beatCommunity = score > startCommunityBestRef.current && score > 0;
      setIsNewBest(beatBest);
      setIsNewCommunityBest(beatCommunity);
      onRecordScore(gameId, score);
      setPhase('GAME_OVER');
    },
    [gameId, onRecordScore, stats.bestScore],
  );

  const renderGame = () => {
    const props = {
      onScoreChange: handleScoreChange,
      onGameOver: handleGameOver,
    };
    switch (gameId) {
      case 'chimney-drop':
        return <ChimneyDrop key={runKey} {...props} />;
      case 'aurora-glider':
        return <AuroraGlider key={runKey} {...props} />;
      case 'turbo-sleigh':
        return <TurboSleigh key={runKey} {...props} />;
      case 'orbit-dash':
        return <OrbitDash key={runKey} {...props} />;
      case 'sky-hopper':
        return <SkyHopper key={runKey} {...props} />;
      case 'toy-turret':
        return <ToyTurret key={runKey} {...props} />;
      case 'starlight-defender':
        return <StarlightDefender key={runKey} {...props} />;
      case 'neon-breaker':
        return <NeonBreaker key={runKey} {...props} />;
      case 'present-catcher':
        return <PresentCatcher key={runKey} {...props} />;
      case 'chroma-flood':
        return <ChromaFlood key={runKey} {...props} />;
      case 'stack-tower':
        return <StackTower key={runKey} {...props} />;
      case 'hexa-swap':
        return <HexaSwap key={runKey} {...props} />;
      case 'memory-matrix':
        return <MemoryMatrix key={runKey} {...props} />;
      case 'sleigh-2048':
        return <Sleigh2048 key={runKey} {...props} />;
      case 'tree-lights':
        return <TreeLights key={runKey} {...props} />;
      case 'toymaker-song':
        return <ToymakerSong key={runKey} {...props} />;
      case 'reindeer-flappy':
        return <ReindeerFlappy key={runKey} {...props} />;
      case 'snowman-bouncer':
        return <SnowmanBouncer key={runKey} {...props} />;
      case 'candy-slash':
        return <CandySlash key={runKey} {...props} />;
      case 'frost-laser':
        return <FrostLaser key={runKey} {...props} />;
      case 'icicle-dodge':
        return <IcicleDodge key={runKey} {...props} />;
      case 'sleigh-snake':
        return <SleighSnake key={runKey} {...props} />;
      case 'toy-block-blast':
        return <ToyBlockBlast key={runKey} {...props} />;
      case 'sleigh-tetris':
        return <SleighTetris key={runKey} {...props} />;
      case 'carol-tiles':
        return <CarolTiles key={runKey} {...props} />;
      case 'toy-match':
        return <ToyMatch key={runKey} {...props} />;
      case 'bauble-pop':
        return <TinselBaublePop key={runKey} {...props} />;
      case 'reindeer-dash':
        return <DashersSnowRun key={runKey} {...props} />;
      case 'snowglobe-drop':
        return <SnowglobeDrop key={runKey} {...props} />;
      case 'candy-pinball':
        return <CandyPinball key={runKey} {...props} />;
      case 'polar-hockey':
        return <PolarIceHockey key={runKey} {...props} />;
      case 'jingle-pac':
        return <JinglePac key={runKey} {...props} />;
      case 'elf-jetpack':
        return <ElfJetpack key={runKey} {...props} />;
    }
  };

  const displayedCommunityBest = Math.max(communityBest, finalScore);
  const displayedPersonalBest = Math.max(stats.bestScore, finalScore);
  const playerCount = communityRecord?.playerCount ?? (stats.bestScore > 0 ? 1 : 0);
  const titleHolder =
    communityBest > 0
      ? communityRecord?.isRecordHolder
        ? username || communityRecord.holderName || 'You'
        : communityRecord?.holderName ||
          (!communityRecord && !user && stats.bestScore > 0 ? username || 'You' : 'North Pole Player')
      : null;
  const gameOverHolder =
    displayedCommunityBest > 0
      ? isNewCommunityBest && user
        ? username || communityRecord?.holderName
        : (communityRecord?.bestScore ?? 0) > displayedPersonalBest
          ? communityRecord?.holderName || 'North Pole Player'
          : communityRecord?.isRecordHolder
            ? username || communityRecord.holderName || 'You'
            : displayedPersonalBest > 0
              ? username || 'You'
              : communityRecord?.holderName || null
      : null;

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b-2 border-[#CFE6F5]">
        <div className="h-1.5 w-full candy-stripe" />
        <div className="max-w-[min(1320px,96vw)] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B7AD1] hover:text-[#15294B] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Village</span>
            </button>
            <span className="text-[#B3DCF5]" aria-hidden="true">
              /
            </span>
            <h1 className="font-display text-lg font-bold text-[#15294B] truncate">
              {game.title}
            </h1>
          </div>

          <div className="flex items-center gap-3 sm:gap-5 shrink-0">
            {phase === 'PLAYING' && (
              <div className="flex items-center gap-3 text-right">
                {hudDetail && (
                  <span className="hidden md:inline text-xs font-medium text-[#476085] font-mono-num">
                    {hudDetail}
                  </span>
                )}
                <div className="text-sm font-mono-num font-bold text-[#0B7AD1]">
                  Score {liveScore.toLocaleString()}
                </div>
              </div>
            )}

            <div className="flex items-center gap-1.5">
              {phase === 'PLAYING' && (
                <button
                  type="button"
                  onClick={handleStart}
                  aria-label="Restart game"
                  className="p-2 rounded-xl text-[#476085] hover:text-[#15294B] hover:bg-[#EAF5FC] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="p-2 rounded-xl text-[#476085] hover:text-[#15294B] hover:bg-[#EAF5FC] transition-colors cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-2 sm:p-3 lg:p-4">
        {phase === 'TITLE_MENU' && (
          <div className="w-full max-w-2xl santa-card rounded-3xl overflow-hidden shadow-xl">
            <div className="h-2 w-full candy-stripe" />
            <div className="p-6 sm:p-8">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0B7AD1] mb-2">
                <span>{game.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">Best {stats.bestScore.toLocaleString()}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">{stats.plays} plays</span>
              </div>

              <h2 className="font-display text-3xl font-bold text-[#15294B] tracking-tight mb-2">
                {game.title}
              </h2>
              <p className="text-[#476085] text-base leading-relaxed mb-6">{game.rules}</p>

              <div className="grid grid-cols-2 gap-4 py-4 border-y border-[#CFE6F5] mb-6 text-sm">
                <div>
                  <div className="text-xs font-semibold text-[#0B7AD1] mb-0.5">Controls</div>
                  <div className="font-semibold text-[#15294B]">{game.controls}</div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-[#0B7AD1] mb-0.5">All-Time Community Best</div>
                  <div className="font-mono-num text-sm font-bold text-[#15294B] inline-flex items-center gap-1.5">
                    {communityBest > 0 ? (
                      <>
                        <Crown className="w-3.5 h-3.5 text-[#F59E0B]" />
                        <span>{communityBest.toLocaleString()}</span>
                        {playerCount > 0 && (
                          <span className="text-xs font-medium text-[#476085]">
                            · {playerCount} {playerCount === 1 ? 'player' : 'players'}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="text-xs font-semibold text-[#476085]">No scores yet — set the record!</span>
                    )}
                  </div>
                  {titleHolder && (
                    <div className="text-xs font-medium text-[#476085] mt-0.5">
                      by <span className="font-bold text-[#15294B]">{titleHolder}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleStart}
                  className="flex-1 h-12 rounded-xl bg-[#128047] text-white font-bold text-sm hover:brightness-110 transition-all hover:-translate-y-0.5 active:translate-y-0 cursor-pointer whitespace-nowrap shadow-md"
                >
                  Start Game
                </button>
                <button
                  type="button"
                  onClick={onExit}
                  className="h-12 px-5 rounded-xl border-2 border-[#CFE6F5] text-[#15294B] font-semibold text-sm hover:bg-[#EAF5FC] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {phase === 'PLAYING' && (
          <div className="w-full max-w-[min(1320px,96vw)] santa-card rounded-3xl overflow-hidden shadow-2xl">
            <div className="h-2 w-full candy-stripe" />
            <div
              ref={stageViewportRef}
              className="arcade-stage-viewport p-2 sm:p-4 lg:p-5 flex flex-col items-center justify-center min-h-[calc(100vh-8rem)]"
            >
              {renderGame()}
            </div>
          </div>
        )}

        {phase === 'GAME_OVER' && (
          <div className="w-full max-w-xl santa-card rounded-3xl overflow-hidden text-center shadow-xl">
            <div className="h-2 w-full candy-stripe" />
            <div className="p-6 sm:p-8">
              <div className="w-20 h-20 mx-auto rounded-2xl overflow-hidden border-2 border-[#CFE6F5] mb-4 bg-[#EAF5FC] flex items-center justify-center shadow-sm">
                {!trophyImgFailed ? (
                  <img
                    src={TROPHY_IMG}
                    alt="North Pole Golden Sleigh Bell Trophy"
                    referrerPolicy="no-referrer"
                    onError={() => setTrophyImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Trophy className="w-8 h-8 text-[#F59E0B]" />
                )}
              </div>

              <div className="text-xs font-semibold text-[#0B7AD1] mb-1">
                {isNewCommunityBest
                  ? 'New All-Time Community Record!'
                  : isNewBest
                    ? 'New Personal Best'
                    : 'Round Complete'}
              </div>

              <h2 className="font-display text-4xl font-bold font-mono-num text-[#15294B] tracking-tight mb-2">
                {finalScore.toLocaleString()}
              </h2>

              {summaryText && <p className="text-sm text-[#476085] mb-6">{summaryText}</p>}

              <div className="flex items-center justify-center gap-8 py-4 border-y border-[#CFE6F5] mb-6 text-sm">
                <div>
                  <div className="text-xs font-semibold text-[#0B7AD1]">Your Best</div>
                  <div className="font-mono-num font-bold text-[#15294B]">
                    {displayedPersonalBest.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-[#0B7AD1]">Community Best</div>
                  <div className="font-mono-num font-bold text-[#D92B2B] inline-flex items-center gap-1">
                    <Crown className="w-3.5 h-3.5 text-[#F59E0B]" />
                    <span>{displayedCommunityBest.toLocaleString()}</span>
                  </div>
                  {gameOverHolder && (
                    <div className="text-[11px] font-medium text-[#476085] mt-0.5">
                      by <span className="font-bold text-[#15294B]">{gameOverHolder}</span>
                    </div>
                  )}
                </div>
              </div>

              {!user && !postedAfterSignIn && (
                <div className="mb-5 p-3 rounded-2xl bg-[#EAF5FC] border border-[#CFE6F5] flex items-center justify-between gap-3 text-left">
                  <span className="text-xs font-medium text-[#15294B]">
                    Sign in with Google to save your score to the global Firebase leaderboard.
                  </span>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => {
                      void onSignIn().then((signedUser) => {
                        if (signedUser && signedUser.emailVerified && finalScore > 0) {
                          setPostedAfterSignIn(true);
                          void submitScoreToFirebase(gameId, signedUser, finalScore, {
                            username,
                          }).catch((err) => {
                            console.error('Failed to submit score after sign in:', err);
                          });
                        }
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0B7AD1] text-white text-xs font-bold hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Sign In</span>
                  </button>
                </div>
              )}

              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleStart}
                  className="flex-1 h-12 px-5 rounded-xl bg-[#128047] text-white font-bold text-sm hover:brightness-110 transition-all hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shadow-md"
                >
                  Play Again
                </button>
                <button
                  type="button"
                  onClick={onPlayRandom}
                  className="inline-flex items-center justify-center gap-1.5 h-12 px-4 rounded-xl border-2 border-[#CFE6F5] text-[#15294B] font-semibold text-sm hover:bg-[#EAF5FC] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>Play a Random Game</span>
                </button>
                <button
                  type="button"
                  onClick={onExit}
                  className="h-12 px-4 rounded-xl border-2 border-[#CFE6F5] text-[#15294B] font-semibold text-sm hover:bg-[#EAF5FC] transition-colors cursor-pointer whitespace-nowrap"
                >
                  All Games
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
