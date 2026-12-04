import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Crown,
  Lock,
  LogIn,
  LogOut,
  Music,
  Pencil,
  ShieldAlert,
  Shuffle,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  GAMES,
  createInitialStats,
  loadCachedCommunityScores,
  loadProgress,
  saveCachedCommunityScores,
  saveProgress,
} from './data/games';
import {
  ArcadeUser,
  claimAdminPasscode,
  clearAllCommunityScoresInDb,
  fetchAdminStatus,
  fetchCommunityScores,
  fetchUserScores,
  loginAccount,
  logoutAccount,
  PASSWORD_MAX_LEN,
  PASSWORD_MIN_LEN,
  registerAccount,
  resetUserScoresInDb,
  restoreSession,
  sanitizeCustomUsername,
  submitScoreToDb,
  updateUsernameInDb,
  USERNAME_MAX_LEN,
  USERNAME_MIN_LEN,
} from './api';
import {
  ArcadeProgress,
  CommunityScoresMap,
  GameId,
} from './types/arcade';
import { GameArtwork } from './components/GameArtwork';
import { GameStage } from './components/GameStage';
import { sound } from './utils/sound';

const HERO_IMAGE = '/src/assets/images/santa_tracker_village_hero_1795728202375.jpg';
const USERNAME_STORAGE_KEY = 'north_pole_username_v1';

function loadSavedUsername(): string {
  try {
    const raw = localStorage.getItem(USERNAME_STORAGE_KEY) || '';
    const clean = sanitizeCustomUsername(raw);
    return clean.length >= USERNAME_MIN_LEN ? clean : '';
  } catch {
    return '';
  }
}

function saveLocalUsername(name: string): void {
  try {
    if (name.length >= USERNAME_MIN_LEN) {
      localStorage.setItem(USERNAME_STORAGE_KEY, name);
    } else {
      localStorage.removeItem(USERNAME_STORAGE_KEY);
    }
  } catch {
    // ignore storage quota failures
  }
}

function shuffleGames<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function App() {
  const [user, setUser] = useState<ArcadeUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authUsername, setAuthUsername] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authFormError, setAuthFormError] = useState<string | null>(null);

  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminStatus, setAdminStatus] = useState<{
    configuredViaEnv: boolean;
    claimed: boolean;
  } | null>(null);
  const [adminPasscode, setAdminPasscode] = useState('');
  const [adminBusy, setAdminBusy] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);

  const [customUsername, setCustomUsername] = useState<string>(() => loadSavedUsername());
  const [editingUsername, setEditingUsername] = useState(false);
  const [usernameDraft, setUsernameDraft] = useState('');
  const [savingUsername, setSavingUsername] = useState(false);

  const [progress, setProgress] = useState<ArcadeProgress>(() => loadProgress());
  const [communityScores, setCommunityScores] = useState<CommunityScoresMap>(() =>
    loadCachedCommunityScores(),
  );
  const [shuffledGames] = useState(() => shuffleGames(GAMES));
  const [activeGameId, setActiveGameId] = useState<GameId | null>(null);
  const [muted, setMuted] = useState(() => sound.isMuted());
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  const syncedUsersRef = useRef<Set<string>>(new Set());
  const resettingScoresRef = useRef(false);
  const bannerTimerRef = useRef<number | undefined>(undefined);
  const progressRef = useRef(progress);
  progressRef.current = progress;
  const authTokenRef = useRef(authToken);
  authTokenRef.current = authToken;
  const userRef = useRef(user);
  userRef.current = user;

  const showBanner = useCallback((message: string) => {
    if (bannerTimerRef.current) {
      window.clearTimeout(bannerTimerRef.current);
    }
    setBannerMessage(message);
    bannerTimerRef.current = window.setTimeout(() => {
      setBannerMessage(null);
    }, 4500);
  }, []);

  const effectiveUsername = useMemo(() => {
    if (user?.username) return user.username;
    if (customUsername.length >= USERNAME_MIN_LEN) return customUsername;
    return '';
  }, [customUsername, user]);

  useEffect(() => {
    sound.startBgm();
  }, []);

  const refreshCommunityScores = useCallback(async (tokenOverride?: string | null) => {
    try {
      const tokenToUse = tokenOverride !== undefined ? tokenOverride : authTokenRef.current;
      const records = await fetchCommunityScores(tokenToUse);
      if (resettingScoresRef.current) return;
      saveCachedCommunityScores(records);
      setCommunityScores(records);
    } catch (err) {
      console.error('Failed to load community scores:', err);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void restoreSession().then((restored) => {
      if (cancelled || !restored) return;
      setUser((prev) => prev ?? restored);
      setCustomUsername(restored.username);
      saveLocalUsername(restored.username);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    void refreshCommunityScores(authToken);
    const intervalId = window.setInterval(() => {
      void refreshCommunityScores(authToken);
    }, 10000);
    const handleFocus = () => {
      void refreshCommunityScores(authToken);
    };
    const handleVisibility = () => {
      if (!document.hidden) {
        void refreshCommunityScores(authToken);
      }
    };
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [authToken, user?.id, refreshCommunityScores]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    void fetchUserScores(authToken)
      .then((cloudStats) => {
        if (cancelled || resettingScoresRef.current) return;

        setProgress((prev) => {
          const merged = { ...prev.stats };
          for (const g of GAMES) {
            const c = cloudStats[g.id];
            if (c) {
              const local = merged[g.id];
              merged[g.id] = {
                bestScore: Math.max(local.bestScore, c.bestScore),
                plays: Math.max(local.plays, c.plays),
                totalScore: Math.max(local.totalScore, c.totalScore),
                lastPlayedAt: c.lastPlayedAt || local.lastPlayedAt,
              };
            }
          }
          const next: ArcadeProgress = { stats: merged };
          saveProgress(next);
          return next;
        });

        if (!syncedUsersRef.current.has(user.id)) {
          syncedUsersRef.current.add(user.id);
          const localStats = progressRef.current.stats;
          const uploads: Promise<void>[] = [];
          for (const g of GAMES) {
            const localBest = localStats[g.id]?.bestScore ?? 0;
            const cloudBest = cloudStats[g.id]?.bestScore ?? 0;
            if (localBest > cloudBest && localBest > 0) {
              uploads.push(
                submitScoreToDb(authToken, g.id, localBest, false)
                  .then((res) => {
                    saveCachedCommunityScores(res.records);
                    setCommunityScores(res.records);
                  })
                  .catch((err) => {
                    console.error('Failed to sync local score:', g.id, err);
                  }),
              );
            }
          }
          if (uploads.length > 0) {
            void Promise.all(uploads);
          }
        }
      })
      .catch((err) => {
        console.error('Failed to load user scores:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [user, authToken]);

  useEffect(() => {
    const prefix = ['up', 'up', 'down', 'down', 'left', 'right', 'left', 'right', 'b'];
    let inputBuffer: string[] = [];

    const advancePrefixBuffer = (possibleKeys: string[]) => {
      for (const k of possibleKeys) {
        const candidate = [...inputBuffer, k];
        while (candidate.length > 0) {
          const isPrefix = candidate.every((token, idx) => prefix[idx] === token);
          if (isPrefix) {
            inputBuffer = candidate;
            return;
          }
          candidate.shift();
        }
      }
      inputBuffer = [];
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;

      const keyLower = typeof e.key === 'string' ? e.key.toLowerCase() : '';
      let possibleKeys: string[] = [];
      if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.key === 'ArrowUp' || keyLower === 'w') {
        possibleKeys = ['up'];
      } else if (e.code === 'ArrowDown' || e.key === 'ArrowDown') {
        possibleKeys = ['down'];
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.key === 'ArrowLeft' || keyLower === 'a') {
        possibleKeys = ['left'];
      } else if (e.code === 'ArrowRight' || e.key === 'ArrowRight') {
        possibleKeys = ['right'];
      } else if (e.code === 'KeyD' || keyLower === 'd') {
        possibleKeys = ['right', 'd'];
      } else if (e.code === 'KeyB' || keyLower === 'b') {
        possibleKeys = ['b'];
      } else if (e.code === 'KeyS' || keyLower === 's') {
        possibleKeys = ['down', 's'];
      } else {
        return;
      }

      if (inputBuffer.length === prefix.length) {
        if (possibleKeys.includes('s')) {
          inputBuffer = [];
          sound.playFanfare();
          const resetStats = createInitialStats();
          const nextProg: ArcadeProgress = { stats: resetStats };
          setProgress(nextProg);
          saveProgress(nextProg);

          if (userRef.current) {
            resettingScoresRef.current = true;
            void resetUserScoresInDb(authTokenRef.current)
              .then((records) => {
                saveCachedCommunityScores(records);
                setCommunityScores(records);
              })
              .catch((err) => {
                console.error('Failed to reset scores in SQLite:', err);
              })
              .finally(() => {
                resettingScoresRef.current = false;
              });
          } else {
            setCommunityScores((prev) => {
              const next: CommunityScoresMap = { ...prev };
              for (const g of GAMES) {
                const cur = next[g.id];
                if (cur && cur.isRecordHolder) {
                  next[g.id] = {
                    bestScore: 0,
                    playerCount: Math.max(0, cur.playerCount - 1),
                    isRecordHolder: false,
                    holderName: undefined,
                  };
                }
              }
              saveCachedCommunityScores(next);
              return next;
            });
          }

          showBanner('All your personal best scores and held community records have been cleared.');
          return;
        }

        if (possibleKeys.includes('d')) {
          inputBuffer = [];
          sound.playFanfare();
          setAdminPasscode('');
          setAdminError(null);
          setAdminModalOpen(true);
          void fetchAdminStatus()
            .then((status) => setAdminStatus(status))
            .catch(() => setAdminStatus({ configuredViaEnv: false, claimed: false }));
          return;
        }
      }

      advancePrefixBuffer(possibleKeys);
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      if (bannerTimerRef.current) {
        window.clearTimeout(bannerTimerRef.current);
      }
    };
  }, [showBanner]);

  const summaryMetrics = useMemo(() => {
    let totalPlays = 0;
    let crownsHeld = 0;
    let allTimeTopScore = 0;
    for (const g of GAMES) {
      const s = progress.stats[g.id];
      totalPlays += s.plays;
      const comm = communityScores[g.id];
      const commBest = comm ? comm.bestScore : (user ? 0 : s.bestScore);
      if (commBest > allTimeTopScore) {
        allTimeTopScore = commBest;
      }
      if (comm?.isRecordHolder || (!comm && !user && s.bestScore > 0)) {
        crownsHeld += 1;
      }
    }
    return {
      totalPlays,
      crownsHeld,
      allTimeTopScore,
    };
  }, [progress, communityScores, user]);

  const handleRecordScore = useCallback(
    (gameId: GameId, score: number) => {
      setProgress((prev) => {
        const cur = prev.stats[gameId];
        const next: ArcadeProgress = {
          ...prev,
          stats: {
            ...prev.stats,
            [gameId]: {
              bestScore: Math.max(cur.bestScore, score),
              plays: cur.plays + 1,
              totalScore: cur.totalScore + score,
              lastPlayedAt: new Date().toISOString(),
            },
          },
        };
        saveProgress(next);
        return next;
      });

      if (user) {
        setCommunityScores((prev) => {
          const cur = prev[gameId];
          const prevBest = cur?.bestScore ?? 0;
          const beats = score > prevBest;
          const optimistic: CommunityScoresMap = {
            ...prev,
            [gameId]: {
              bestScore: Math.max(prevBest, score),
              playerCount: Math.max(1, cur?.playerCount ?? 0),
              isRecordHolder: beats ? true : (cur?.isRecordHolder ?? false),
              holderName: beats ? user.username : cur?.holderName,
            },
          };
          saveCachedCommunityScores(optimistic);
          return optimistic;
        });

        void submitScoreToDb(authToken, gameId, score, true)
          .then((res) => {
            saveCachedCommunityScores(res.records);
            setCommunityScores(res.records);
          })
          .catch((err) => {
            console.error('Failed to submit score to database:', err);
          });
      }
    },
    [user, authToken],
  );

  const handleSubmitPendingScore = useCallback(
    (gameId: GameId, score: number) => {
      if (!user || score <= 0) return;
      void submitScoreToDb(authToken, gameId, score, true)
        .then((res) => {
          saveCachedCommunityScores(res.records);
          setCommunityScores(res.records);
          showBanner('Score saved to the North Pole SQLite leaderboard!');
        })
        .catch((err) => {
          console.error('Failed to submit score after sign in:', err);
        });
    },
    [user, authToken, showBanner],
  );

  const handleSaveUsername = useCallback(
    async (e?: FormEvent) => {
      if (e) e.preventDefault();
      const clean = sanitizeCustomUsername(usernameDraft);
      if (clean.length < USERNAME_MIN_LEN) return;

      sound.playTick();

      if (user) {
        setSavingUsername(true);
        try {
          const res = await updateUsernameInDb(authToken, clean);
          setUser(res.user);
          setCustomUsername(res.user.username);
          saveLocalUsername(res.user.username);
          saveCachedCommunityScores(res.records);
          setCommunityScores(res.records);
          setEditingUsername(false);
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Unable to update username.';
          showBanner(msg);
        } finally {
          setSavingUsername(false);
        }
      } else {
        setCustomUsername(clean);
        saveLocalUsername(clean);
        setEditingUsername(false);
      }
    },
    [user, authToken, usernameDraft, showBanner],
  );

  const openAuthModal = useCallback(
    (mode: 'login' | 'register' = 'login') => {
      sound.playTick();
      setAuthMode(mode);
      setAuthFormError(null);
      setAuthPassword('');
      if (!authUsername && customUsername) {
        setAuthUsername(customUsername);
      }
      setAuthModalOpen(true);
    },
    [authUsername, customUsername],
  );

  const handleAuthSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      setAuthFormError(null);
      const cleanName = sanitizeCustomUsername(authUsername);
      if (cleanName.length < USERNAME_MIN_LEN) {
        setAuthFormError(`Username must be at least ${USERNAME_MIN_LEN} characters.`);
        return;
      }
      if (authPassword.length < PASSWORD_MIN_LEN) {
        setAuthFormError(`Password must be at least ${PASSWORD_MIN_LEN} characters.`);
        return;
      }

      setAuthBusy(true);
      try {
        sound.playTick();
        const result =
          authMode === 'register'
            ? await registerAccount(cleanName, authPassword)
            : await loginAccount(cleanName, authPassword);
        setUser(result.user);
        setAuthToken(result.token);
        setCustomUsername(result.user.username);
        saveLocalUsername(result.user.username);
        setAuthPassword('');
        setAuthModalOpen(false);
      } catch (err) {
        setAuthFormError(err instanceof Error ? err.message : 'Authentication failed.');
      } finally {
        setAuthBusy(false);
      }
    },
    [authMode, authUsername, authPassword],
  );

  const handleSignOut = useCallback(() => {
    sound.playTick();
    void logoutAccount(authTokenRef.current).finally(() => {
      void refreshCommunityScores(null);
    });
    syncedUsersRef.current.clear();
    const emptyProg: ArcadeProgress = { stats: createInitialStats() };
    setProgress(emptyProg);
    saveProgress(emptyProg);
    setCustomUsername('');
    saveLocalUsername('');
    setUser(null);
    setAuthToken(null);
    setEditingUsername(false);
  }, [refreshCommunityScores]);

  const handleAdminSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      setAdminError(null);
      if (adminPasscode.length < PASSWORD_MIN_LEN) {
        setAdminError(`Passcode must be at least ${PASSWORD_MIN_LEN} characters.`);
        return;
      }

      setAdminBusy(true);
      try {
        if (adminStatus && !adminStatus.configuredViaEnv && !adminStatus.claimed) {
          await claimAdminPasscode(adminPasscode);
          setAdminStatus({ configuredViaEnv: false, claimed: true });
        }
        const clearedRecords = await clearAllCommunityScoresInDb(adminPasscode);
        saveCachedCommunityScores(clearedRecords);
        setCommunityScores(clearedRecords);
        setAdminModalOpen(false);
        setAdminPasscode('');
        showBanner('Every single community high score has been cleared.');
      } catch (err) {
        setAdminError(err instanceof Error ? err.message : 'Unable to clear community scores.');
      } finally {
        setAdminBusy(false);
      }
    },
    [adminPasscode, adminStatus, showBanner],
  );

  const handleLaunchGame = (id: GameId) => {
    sound.playTick();
    sound.startBgm();
    setActiveGameId(id);
  };

  const handlePlayRandom = () => {
    const basePool = shuffledGames.length > 0 ? shuffledGames : GAMES;
    const pool =
      activeGameId && basePool.length > 1
        ? basePool.filter((g) => g.id !== activeGameId)
        : basePool;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    handleLaunchGame(pick.id);
  };

  const handleExitStage = () => {
    setActiveGameId(null);
    void refreshCommunityScores();
  };

  const handleToggleMute = () => {
    setMuted(sound.toggleMute());
  };

  const authModal = authModalOpen && (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1E38]/60 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-md santa-card rounded-3xl overflow-hidden shadow-2xl bg-white">
        <div className="h-2 w-full candy-stripe" />
        <div className="p-6">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="inline-flex items-center gap-2 text-[#0B7AD1]">
              {authMode === 'register' ? (
                <UserPlus className="w-5 h-5 shrink-0" />
              ) : (
                <LogIn className="w-5 h-5 shrink-0" />
              )}
              <h2 id="auth-modal-title" className="font-display text-xl font-bold text-[#15294B]">
                {authMode === 'register' ? 'Create Arcade Account' : 'Sign In to North Pole'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setAuthModalOpen(false)}
              aria-label="Close sign-in dialog"
              className="p-1.5 rounded-lg text-[#476085] hover:text-[#15294B] hover:bg-[#EAF5FC] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#EAF5FC] border border-[#CFE6F5] mb-5">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthFormError(null);
              }}
              className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                authMode === 'login'
                  ? 'bg-white text-[#15294B] shadow-xs'
                  : 'text-[#476085] hover:text-[#15294B]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setAuthFormError(null);
              }}
              className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                authMode === 'register'
                  ? 'bg-white text-[#15294B] shadow-xs'
                  : 'text-[#476085] hover:text-[#15294B]'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={(e) => void handleAuthSubmit(e)} className="space-y-4">
            <div>
              <label
                htmlFor="arcade-auth-username"
                className="block text-xs font-bold text-[#15294B] mb-1.5"
              >
                Username
              </label>
              <input
                id="arcade-auth-username"
                type="text"
                value={authUsername}
                onChange={(e) => setAuthUsername(e.target.value)}
                minLength={USERNAME_MIN_LEN}
                maxLength={USERNAME_MAX_LEN}
                required
                autoFocus
                placeholder="e.g. Dasher99"
                className="w-full h-11 px-3.5 rounded-xl border-2 border-[#CFE6F5] bg-white text-sm font-semibold text-[#15294B] focus:border-[#0B7AD1] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="arcade-auth-password"
                className="block text-xs font-bold text-[#15294B] mb-1.5"
              >
                Password
              </label>
              <input
                id="arcade-auth-password"
                type="password"
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                minLength={PASSWORD_MIN_LEN}
                maxLength={PASSWORD_MAX_LEN}
                required
                placeholder="At least 6 characters"
                className="w-full h-11 px-3.5 rounded-xl border-2 border-[#CFE6F5] bg-white text-sm font-semibold text-[#15294B] focus:border-[#0B7AD1] focus:outline-none"
              />
            </div>

            {authFormError && (
              <div className="flex items-start gap-2 rounded-xl bg-[#D92B2B]/10 border border-[#D92B2B]/30 px-3 py-2.5 text-xs font-semibold text-[#D92B2B]">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authFormError}</span>
              </div>
            )}

            <p className="text-xs text-[#476085] leading-relaxed">
              Your scores and custom leaderboard name are saved directly in the North Pole
              database.
            </p>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="h-10 px-4 rounded-xl border border-[#CFE6F5] text-[#15294B] text-xs font-semibold hover:bg-[#EAF5FC] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={authBusy}
                className="h-10 px-5 rounded-xl bg-[#128047] text-white text-xs font-bold hover:brightness-110 disabled:opacity-50 transition-all cursor-pointer"
              >
                {authBusy
                  ? 'Please wait...'
                  : authMode === 'register'
                    ? 'Create Account'
                    : 'Sign In'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );

  const isFirstRunAdminClaim = Boolean(
    adminStatus && !adminStatus.configuredViaEnv && !adminStatus.claimed,
  );

  const adminModal = adminModalOpen && (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1E38]/60 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-md santa-card rounded-3xl overflow-hidden shadow-2xl bg-white">
        <div className="h-2 w-full candy-stripe" />
        <div className="p-6">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="inline-flex items-center gap-2 text-[#D92B2B]">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <h2 id="admin-modal-title" className="font-display text-lg font-bold text-[#15294B]">
                {isFirstRunAdminClaim
                  ? 'Set Admin Passcode'
                  : 'Clear All Community Records'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setAdminModalOpen(false)}
              aria-label="Close admin dialog"
              className="p-1.5 rounded-lg text-[#476085] hover:text-[#15294B] hover:bg-[#EAF5FC] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-sm text-[#476085] leading-relaxed mb-4">
            {isFirstRunAdminClaim
              ? 'No admin passcode is set yet. Choose an admin passcode (at least 6 characters) to lock admin controls and clear all community records.'
              : 'Enter the server admin passcode to wipe all community high scores from the SQLite database.'}
          </p>

          <form onSubmit={(e) => void handleAdminSubmit(e)} className="space-y-4">
            <div>
              <label
                htmlFor="admin-passcode-input"
                className="block text-xs font-bold text-[#15294B] mb-1.5"
              >
                Admin Passcode
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#476085] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-passcode-input"
                  type="password"
                  value={adminPasscode}
                  onChange={(e) => setAdminPasscode(e.target.value)}
                  minLength={PASSWORD_MIN_LEN}
                  maxLength={PASSWORD_MAX_LEN}
                  required
                  autoFocus
                  placeholder="Enter admin passcode..."
                  className="w-full h-11 pl-10 pr-3.5 rounded-xl border-2 border-[#CFE6F5] bg-white text-sm font-semibold text-[#15294B] focus:border-[#0B7AD1] focus:outline-none"
                />
              </div>
            </div>

            {adminError && (
              <div className="flex items-start gap-2 rounded-xl bg-[#D92B2B]/10 border border-[#D92B2B]/30 px-3 py-2.5 text-xs font-semibold text-[#D92B2B]">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{adminError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setAdminModalOpen(false)}
                className="h-10 px-4 rounded-xl border border-[#CFE6F5] text-[#15294B] text-xs font-semibold hover:bg-[#EAF5FC] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={adminBusy}
                className="h-10 px-4 rounded-xl bg-[#D92B2B] text-white text-xs font-bold hover:brightness-110 disabled:opacity-50 transition-all cursor-pointer"
              >
                {adminBusy
                  ? 'Clearing...'
                  : isFirstRunAdminClaim
                    ? 'Claim & Clear All'
                    : 'Clear All Records'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );

  if (activeGameId) {
    return (
      <>
        {bannerMessage && (
          <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,28rem)] rounded-2xl border-2 border-[#C89B4B] bg-[#15294B] px-4 py-3 text-center text-xs font-semibold text-white shadow-2xl">
            {bannerMessage}
          </div>
        )}
        <GameStage
          key={activeGameId}
          gameId={activeGameId}
          stats={progress.stats[activeGameId]}
          communityRecord={communityScores[activeGameId]}
          username={effectiveUsername}
          user={user}
          authBusy={authBusy}
          onOpenSignIn={() => openAuthModal('login')}
          onSubmitPendingScore={handleSubmitPendingScore}
          onRecordScore={handleRecordScore}
          onPlayRandom={handlePlayRandom}
          onExit={handleExitStage}
        />
        {authModal}
        {adminModal}
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Three-Zone Santa Tracker Top Bar */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b-2 border-[#CFE6F5]">
        <div className="h-1.5 w-full candy-stripe" />
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-xl font-bold tracking-tight text-[#D92B2B] whitespace-nowrap shrink-0"
          >
            North Pole Arcade
          </a>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleMute}
              title={muted ? 'Unmute Christmas Music & Audio' : 'Mute Audio'}
              aria-label={muted ? 'Unmute Christmas music' : 'Mute audio'}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                muted
                  ? 'border-[#CFE6F5] bg-[#EAF5FC] text-[#476085] hover:text-[#15294B]'
                  : 'border-[#B3DCF5] bg-[#EAF5FC] text-[#0B7AD1] hover:bg-[#D8EEFC]'
              }`}
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Music className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{muted ? 'Muted' : 'Music On'}</span>
            </button>

            {editingUsername ? (
              <form
                onSubmit={(e) => void handleSaveUsername(e)}
                className="inline-flex items-center gap-1 shrink-0"
              >
                <input
                  type="text"
                  value={usernameDraft}
                  onChange={(e) => setUsernameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setEditingUsername(false);
                    }
                  }}
                  maxLength={USERNAME_MAX_LEN}
                  minLength={USERNAME_MIN_LEN}
                  placeholder="Username..."
                  aria-label="Edit your leaderboard username"
                  autoFocus
                  className="w-28 sm:w-32 px-2.5 py-1.5 rounded-xl border-2 border-[#0B7AD1] bg-white text-xs font-bold text-[#15294B] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={
                    savingUsername ||
                    sanitizeCustomUsername(usernameDraft).length < USERNAME_MIN_LEN
                  }
                  title="Save username"
                  aria-label="Save username"
                  className="p-2 rounded-xl bg-[#128047] text-white hover:brightness-110 disabled:opacity-40 cursor-pointer transition-all"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingUsername(false)}
                  title="Cancel username edit"
                  aria-label="Cancel username edit"
                  className="p-2 rounded-xl border border-[#CFE6F5] bg-white text-[#476085] hover:text-[#15294B] cursor-pointer transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  sound.playTick();
                  setUsernameDraft(effectiveUsername);
                  setEditingUsername(true);
                }}
                disabled={savingUsername}
                title="Change your leaderboard username"
                aria-label="Change username"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl border border-[#CFE6F5] bg-[#EAF5FC] text-[#15294B] text-xs font-bold hover:border-[#0B7AD1] hover:bg-[#D8EEFC] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Pencil className="w-3 h-3 text-[#0B7AD1]" />
                <span className="max-w-[84px] sm:max-w-[110px] truncate">
                  {effectiveUsername || 'Username'}
                </span>
              </button>
            )}

            {user ? (
              <button
                type="button"
                onClick={handleSignOut}
                disabled={authBusy}
                title={`Signed in as ${user.username} (Click to sign out)`}
                aria-label="Sign out"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl border border-[#CFE6F5] bg-white text-[#15294B] text-xs font-bold hover:bg-[#EAF5FC] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5 text-[#476085]" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                disabled={authBusy}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl border border-[#0B7AD1] bg-white text-[#0B7AD1] text-xs font-bold hover:bg-[#EAF5FC] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            )}

            <button
              type="button"
              onClick={handlePlayRandom}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-[#D92B2B] text-white text-xs font-bold hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Play Random</span>
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-8 sm:py-10">
        {/* Hero Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch mb-8">
          <div className="lg:col-span-6 flex flex-col justify-center py-2">
            <p className="text-xs font-bold text-[#0B7AD1] uppercase tracking-wider mb-2.5">
              Santa’s Village · Holiday Arcade
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#15294B] leading-[1.08] text-balance mb-4">
              Explore festive games across the North Pole.
            </h1>
            <p className="text-[#476085] text-base leading-relaxed max-w-xl mb-7">
              Soar across snowy rooftops, battle snowman raiders, catch falling presents, and solve
              bustling workshop puzzles while chasing all-time community records.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handlePlayRandom}
                className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-[#128047] text-white text-sm font-bold hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-md"
              >
                <Shuffle className="w-4 h-4" />
                <span>Play Random Game</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="w-full h-full min-h-[250px] rounded-3xl overflow-hidden border-4 border-white shadow-lg bg-[#0B7AD1]">
              {!heroImgFailed ? (
                <img
                  src={HERO_IMAGE}
                  alt="Colorful snowy North Pole Christmas village with Santa sleigh, reindeer, and toy workshops"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full min-h-[260px] flex flex-col items-center justify-center p-8 bg-gradient-to-br from-[#0B7AD1] to-[#3BA4EA] text-center text-white">
                  <span className="font-display text-2xl font-bold">North Pole Arcade</span>
                  <span className="text-sm text-white/90 mt-1">Festive Holiday Mini-Games</span>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Full-Width 3-Column Telemetry Strip */}
        <section
          aria-label="Player records"
          className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-5 px-6 santa-card rounded-2xl mb-9"
        >
          <div>
            <div className="text-xs font-semibold text-[#0B7AD1]">Total Rounds Played</div>
            <div className="font-display text-2xl font-bold font-mono-num text-[#15294B] mt-0.5">
              {summaryMetrics.totalPlays.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold text-[#0B7AD1]">Community #1 Records</div>
            <div className="font-display text-2xl font-bold font-mono-num text-[#128047] mt-0.5">
              {summaryMetrics.crownsHeld}
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold text-[#0B7AD1]">All-Time Top Score</div>
            <div className="font-display text-2xl font-bold font-mono-num text-[#D92B2B] mt-0.5">
              {summaryMetrics.allTimeTopScore > 0
                ? summaryMetrics.allTimeTopScore.toLocaleString()
                : '—'}
            </div>
          </div>
        </section>

        {/* Section Header */}
        <div className="flex items-baseline justify-between mb-6">
          <h2 className="font-display text-2xl font-bold text-[#15294B] tracking-tight">
            All Village Mini-Games
          </h2>
        </div>

        {/* Mini-Game Grid */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {shuffledGames.map((game) => {
            const stat = progress.stats[game.id];
            const comm = communityScores[game.id];
            const communityBest = comm ? comm.bestScore : (user ? 0 : stat.bestScore);
            const holdsCrown = Boolean(
              comm?.isRecordHolder || (!comm && !user && stat.bestScore > 0),
            );
            const bestHolder =
              communityBest > 0
                ? comm?.isRecordHolder
                  ? effectiveUsername || comm.holderName || 'You'
                  : comm?.holderName ||
                    (!comm && !user && stat.bestScore > 0 ? effectiveUsername || 'You' : 'North Pole Player')
                : null;
            return (
              <button
                key={game.id}
                type="button"
                onClick={() => handleLaunchGame(game.id)}
                className="group text-left santa-card rounded-2xl overflow-hidden transition-all duration-150 hover:-translate-y-0.5 hover:border-[#0B7AD1] focus-visible:outline-2 focus-visible:outline-[#0B7AD1] cursor-pointer flex flex-col"
              >
                <div className="w-full aspect-[12/7] overflow-hidden border-b-2 border-[#CFE6F5] bg-[#0B3B6D]">
                  <div className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]">
                    <GameArtwork gameId={game.id} />
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold text-[#0B7AD1] mb-1">
                      <span>{game.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num text-[#476085]">
                        You {stat.bestScore.toLocaleString()}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num text-[#D92B2B] inline-flex items-center gap-1">
                        {holdsCrown && <Crown className="w-3 h-3 text-[#F59E0B]" />}
                        <span>All-Time {communityBest > 0 ? communityBest.toLocaleString() : '—'}</span>
                      </span>
                    </div>

                    {bestHolder && (
                      <div className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#476085] max-w-full">
                        <Crown className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                        <span className="truncate">
                          Best by <span className="text-[#15294B] font-bold">{bestHolder}</span>
                        </span>
                      </div>
                    )}

                    <h3 className="font-display text-xl font-bold text-[#15294B] group-hover:text-[#0B7AD1] transition-colors mb-1">
                      {game.title}
                    </h3>
                    <p className="text-sm text-[#476085] leading-snug">{game.tagline}</p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#EAF5FC] flex items-center justify-between text-xs font-semibold text-[#476085]">
                    <span className="truncate">{game.controls}</span>
                    <span className="text-[#D92B2B] font-bold group-hover:translate-x-0.5 transition-transform whitespace-nowrap ml-3">
                      Play →
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t-2 border-[#CFE6F5] bg-white mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6 flex flex-wrap items-center justify-between gap-4 text-xs font-medium text-[#476085]">
          <span>North Pole Arcade · All-time community best scores saved to the North Pole database</span>
          <button
            type="button"
            onClick={handleToggleMute}
            className="inline-flex items-center gap-1.5 text-[#15294B] hover:text-[#0B7AD1] transition-colors cursor-pointer font-semibold"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span>{muted ? 'Audio Muted' : 'Audio On'}</span>
          </button>
        </div>
      </footer>
      {bannerMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,28rem)] rounded-2xl border-2 border-[#C89B4B] bg-[#15294B] px-4 py-3 text-center text-xs font-semibold text-white shadow-2xl">
          {bannerMessage}
        </div>
      )}
      {authModal}
      {adminModal}
    </div>
  );
}
