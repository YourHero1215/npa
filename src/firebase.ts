import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  browserPopupRedirectResolver,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  DocumentData,
  DocumentReference,
  DocumentSnapshot,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Transaction,
  Unsubscribe,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { CommunityScoresMap, GameId, StatsMap } from './types/arcade';
import { GAMES } from './data/games';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

function createFirestoreDb() {
  if (typeof window === 'undefined') {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
      },
      firebaseConfig.firestoreDatabaseId,
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreDb();
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Synchronized validation constants from firebase-blueprint.json
const GAME_ID_PATTERN = /^[a-z0-9-]+$/;
const USER_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
const GAME_ID_MIN_LEN = 2;
const GAME_ID_MAX_LEN = 64;
const USER_ID_MAX_LEN = 128;
const HOLDER_NAME_MAX_LEN = 60;
export const USERNAME_MIN_LEN = 2;
export const USERNAME_MAX_LEN = 24;
const MAX_SCORE = 10_000_000;
const MAX_PLAYS = 1_000_000;
const MAX_TOTAL_SCORE = 1_000_000_000;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

async function ensureFreshAuthToken(user: User): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Browser is offline; deferring Firestore write until back online.');
  }
  try {
    await user.getIdToken();
  } catch (error) {
    const code = (error as { code?: string })?.code || '';
    if (code.startsWith('auth/')) {
      throw new Error(`Authentication token unavailable (${code}).`);
    }
    throw error instanceof Error ? error : new Error(String(error));
  }
}

async function safeTxGet<T extends DocumentData>(
  tx: Transaction,
  ref: DocumentReference<T>,
): Promise<DocumentSnapshot<T>> {
  try {
    return await tx.get(ref);
  } catch (error) {
    const code = (error as { code?: string })?.code || '';
    // Prevent non-Firestore FirebaseError codes (e.g. auth/network-request-failed)
    // from reaching Firestore's TransactionRunner.isPermanentError assertion (ID: 3c6b).
    if (code.startsWith('auth/')) {
      throw new Error(`Authentication token unavailable during transaction (${code}).`);
    }
    throw error;
  }
}

export function sanitizeCustomUsername(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, USERNAME_MAX_LEN);
}

export function sanitizeHolderName(user: User, preferredUsername?: string): string {
  const custom = preferredUsername ? sanitizeCustomUsername(preferredUsername) : '';
  if (custom.length >= USERNAME_MIN_LEN) {
    return custom.slice(0, HOLDER_NAME_MAX_LEN);
  }
  const raw = (user.displayName || '').trim();
  if (raw.length >= 1) {
    return raw.slice(0, HOLDER_NAME_MAX_LEN);
  }
  const emailPrefix = (user.email || '').split('@')[0]?.trim();
  if (emailPrefix && emailPrefix.length >= 1) {
    return emailPrefix.slice(0, HOLDER_NAME_MAX_LEN);
  }
  return 'North Pole Player';
}

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_AUTH_SETTINGS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`;

export async function signInWithGoogle(): Promise<User | null> {
  try {
    const result = await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
    return result.user;
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code;
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return null;
    }
    throw error;
  }
}

export async function signInWithGoogleRedirect(): Promise<void> {
  await signInWithRedirect(auth, googleProvider, browserPopupRedirectResolver);
}

export async function checkGoogleRedirectResult(): Promise<User | null> {
  const result = await getRedirectResult(auth, browserPopupRedirectResolver);
  return result?.user ?? null;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuth(callback: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

export function subscribeToCommunityScores(
  currentUid: string | null,
  onData: (records: CommunityScoresMap) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'communityScores';
  const q = query(collection(db, path), where('bestScore', '>=', 0));
  return onSnapshot(
    q,
    (snapshot) => {
      const records: CommunityScoresMap = {};
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const bestScore = Number(data.bestScore) || 0;
        const playerCount = Math.max(0, Number(data.playerCount) || 0);
        const holderUid = typeof data.holderUid === 'string' ? data.holderUid : '';
        const holderName =
          typeof data.holderName === 'string' && data.holderName.length > 0
            ? data.holderName
            : undefined;
        records[docSnap.id] = {
          bestScore,
          playerCount,
          isRecordHolder: Boolean(currentUid && holderUid === currentUid && bestScore > 0),
          holderName,
        };
      });
      onData(records);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    },
  );
}

export function subscribeToUserScores(
  userId: string,
  onData: (partialStats: Partial<StatsMap>) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  if (!USER_ID_PATTERN.test(userId) || userId.length > USER_ID_MAX_LEN) {
    return () => {};
  }
  const q = query(collectionGroup(db, 'playerScores'), where('userId', '==', userId));
  return onSnapshot(
    q,
    (snapshot) => {
      const partial: Partial<StatsMap> = {};
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const gameId = data.gameId as GameId;
        if (typeof gameId === 'string' && GAME_ID_PATTERN.test(gameId)) {
          partial[gameId] = {
            bestScore: Number(data.bestScore) || 0,
            plays: Number(data.plays) || 0,
            totalScore: Number(data.totalScore) || 0,
            lastPlayedAt: data.updatedAt?.toDate ? data.updatedAt.toDate().toISOString() : null,
          };
        }
      });
      onData(partial);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, `playerScores(userId=${userId})`);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    },
  );
}

export function subscribeToUserProfile(
  userId: string,
  onData: (username: string | null) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  if (!USER_ID_PATTERN.test(userId) || userId.length > USER_ID_MAX_LEN) {
    return () => {};
  }
  const path = `profiles/${userId}`;
  return onSnapshot(
    doc(db, 'profiles', userId),
    (docSnap) => {
      if (!docSnap.exists()) {
        onData(null);
        return;
      }
      const data = docSnap.data();
      const rawName = typeof data.username === 'string' ? sanitizeCustomUsername(data.username) : '';
      onData(rawName.length >= USERNAME_MIN_LEN ? rawName : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    },
  );
}

export async function saveUsernameToFirebase(
  user: User,
  rawUsername: string,
  heldGameIds: GameId[],
): Promise<string> {
  if (
    typeof user.uid !== 'string' ||
    user.uid.length < 1 ||
    user.uid.length > USER_ID_MAX_LEN ||
    !USER_ID_PATTERN.test(user.uid)
  ) {
    throw new Error('Invalid user UID for profile update.');
  }
  if (!user.emailVerified) {
    throw new Error('Verified Google account required to save username.');
  }

  const username = sanitizeCustomUsername(rawUsername);
  if (username.length < USERNAME_MIN_LEN) {
    throw new Error(`Username must be at least ${USERNAME_MIN_LEN} characters.`);
  }

  const profilePath = `profiles/${user.uid}`;
  const profileRef = doc(db, 'profiles', user.uid);
  const validHeldIds = heldGameIds.filter(
    (id) =>
      typeof id === 'string' &&
      id.length >= GAME_ID_MIN_LEN &&
      id.length <= GAME_ID_MAX_LEN &&
      GAME_ID_PATTERN.test(id),
  );

  try {
    await ensureFreshAuthToken(user);
    if (validHeldIds.length === 0) {
      await setDoc(profileRef, {
        userId: user.uid,
        username,
        updatedAt: serverTimestamp(),
      });
    } else {
      await runTransaction(db, async (tx) => {
        const commRefs = validHeldIds.map((id) => doc(db, 'communityScores', id));
        const [profileSnap, ...commSnaps] = await Promise.all([
          safeTxGet(tx, profileRef),
          ...commRefs.map((ref) => safeTxGet(tx, ref)),
        ]);

        if (!profileSnap.exists()) {
          tx.set(profileRef, {
            userId: user.uid,
            username,
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.update(profileRef, {
            username,
            updatedAt: serverTimestamp(),
          });
        }

        commSnaps.forEach((snap, idx) => {
          if (snap.exists()) {
            const data = snap.data();
            if (data.holderUid === user.uid && data.holderName !== username) {
              tx.update(commRefs[idx], {
                holderName: username,
                updatedAt: serverTimestamp(),
              });
            }
          }
        });
      });
    }
    return username;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }
}

export async function submitScoreToFirebase(
  gameId: GameId,
  user: User,
  rawScore: number,
  options?: { incrementPlays?: boolean; username?: string },
): Promise<void> {
  const incrementPlays = options?.incrementPlays ?? true;

  if (
    typeof gameId !== 'string' ||
    gameId.length < GAME_ID_MIN_LEN ||
    gameId.length > GAME_ID_MAX_LEN ||
    !GAME_ID_PATTERN.test(gameId)
  ) {
    throw new Error('Invalid gameId for score submission.');
  }
  if (
    typeof user.uid !== 'string' ||
    user.uid.length < 1 ||
    user.uid.length > USER_ID_MAX_LEN ||
    !USER_ID_PATTERN.test(user.uid)
  ) {
    throw new Error('Invalid user UID for score submission.');
  }
  if (!user.emailVerified) {
    throw new Error('Verified Google account required to post community scores.');
  }

  const cleanScore = Math.max(0, Math.min(MAX_SCORE, Math.floor(Number(rawScore) || 0)));
  const holderName = sanitizeHolderName(user, options?.username);
  const communityPath = `communityScores/${gameId}`;
  const communityRef = doc(db, 'communityScores', gameId);
  const playerRef = doc(db, 'communityScores', gameId, 'playerScores', user.uid);

  try {
    await ensureFreshAuthToken(user);
    await runTransaction(db, async (tx) => {
      const [commSnap, playerSnap] = await Promise.all([
        safeTxGet(tx, communityRef),
        safeTxGet(tx, playerRef),
      ]);
      const isNewPlayer = !playerSnap.exists();

      if (isNewPlayer) {
        tx.set(playerRef, {
          userId: user.uid,
          gameId,
          bestScore: cleanScore,
          plays: 1,
          totalScore: cleanScore,
          updatedAt: serverTimestamp(),
        });
      } else {
        const pData = playerSnap.data();
        const prevBest = Number(pData.bestScore) || 0;
        const prevPlays = Number(pData.plays) || 1;
        const prevTotal = Number(pData.totalScore) || 0;
        const nextBest = Math.max(prevBest, cleanScore);
        const nextPlays = incrementPlays ? Math.min(MAX_PLAYS, prevPlays + 1) : prevPlays;
        const nextTotal = incrementPlays
          ? Math.min(MAX_TOTAL_SCORE, prevTotal + cleanScore)
          : prevTotal;

        // Only update playerRef if plays increments or personal best improves (keeps plays strictly +1 per rule)
        if (incrementPlays) {
          tx.update(playerRef, {
            bestScore: nextBest,
            plays: nextPlays,
            totalScore: nextTotal,
            updatedAt: serverTimestamp(),
          });
        } else if (nextBest > prevBest) {
          tx.update(playerRef, {
            bestScore: nextBest,
            plays: Math.min(MAX_PLAYS, prevPlays + 1),
            totalScore: Math.min(MAX_TOTAL_SCORE, prevTotal + cleanScore),
            updatedAt: serverTimestamp(),
          });
        }
      }

      if (!commSnap.exists()) {
        tx.set(communityRef, {
          gameId,
          bestScore: cleanScore,
          holderUid: user.uid,
          holderName,
          playerCount: 1,
          updatedAt: serverTimestamp(),
        });
      } else {
        const cData = commSnap.data();
        const prevCommBest = Number(cData.bestScore) || 0;
        const prevPlayerCount = Math.max(0, Number(cData.playerCount) || 0);

        if (cleanScore > prevCommBest) {
          if (isNewPlayer) {
            tx.update(communityRef, {
              bestScore: cleanScore,
              holderUid: user.uid,
              holderName,
              playerCount: prevPlayerCount + 1,
              updatedAt: serverTimestamp(),
            });
          } else {
            tx.update(communityRef, {
              bestScore: cleanScore,
              holderUid: user.uid,
              holderName,
              updatedAt: serverTimestamp(),
            });
          }
        } else if (isNewPlayer) {
          tx.update(communityRef, {
            playerCount: prevPlayerCount + 1,
            updatedAt: serverTimestamp(),
          });
        }
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, communityPath);
  }
}

export async function resetUserScoresInFirebase(user: User): Promise<void> {
  if (!user || !user.emailVerified) return;
  await ensureFreshAuthToken(user);

  const validGameIds = new Set<string>(GAMES.map((g) => g.id));
  const targetGameIds = new Set<GameId>();

  try {
    const [playerSnaps, commSnaps] = await Promise.all([
      getDocs(query(collectionGroup(db, 'playerScores'), where('userId', '==', user.uid))),
      getDocs(query(collection(db, 'communityScores'), where('bestScore', '>=', 0))),
    ]);

    playerSnaps.forEach((snap) => {
      const gid = snap.data().gameId;
      if (typeof gid === 'string' && validGameIds.has(gid)) {
        targetGameIds.add(gid as GameId);
      }
    });

    commSnaps.forEach((snap) => {
      const data = snap.data();
      const gid = snap.id;
      if (
        validGameIds.has(gid) &&
        (data.holderUid === user.uid ||
          (data.holderUid === '' && data.holderName === 'Anonymous Elf'))
      ) {
        targetGameIds.add(gid as GameId);
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'communityScores');
  }

  for (const gameId of targetGameIds) {
    const communityRef = doc(db, 'communityScores', gameId);
    const playerRef = doc(db, 'communityScores', gameId, 'playerScores', user.uid);

    try {
      await runTransaction(db, async (tx) => {
        const [commSnap, playerSnap] = await Promise.all([
          safeTxGet(tx, communityRef),
          safeTxGet(tx, playerRef),
        ]);

        if (playerSnap.exists()) {
          tx.delete(playerRef);
        }

        if (commSnap.exists()) {
          const cData = commSnap.data();
          const prevPlayerCount = Math.max(0, Number(cData.playerCount) || 0);
          const nextPlayerCount = Math.max(0, prevPlayerCount - (playerSnap.exists() ? 1 : 0));

          if (
            cData.holderUid === user.uid ||
            (cData.holderUid === '' && cData.holderName === 'Anonymous Elf')
          ) {
            tx.update(communityRef, {
              bestScore: 0,
              holderUid: '',
              holderName: '',
              playerCount: nextPlayerCount,
              updatedAt: serverTimestamp(),
            });
          } else if (playerSnap.exists()) {
            tx.update(communityRef, {
              playerCount: nextPlayerCount,
              updatedAt: serverTimestamp(),
            });
          }
        }
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `communityScores/${gameId}`);
    }
  }
}

export async function clearAllCommunityScoresInFirebase(user: User): Promise<number> {
  if (!user || !user.emailVerified) {
    throw new Error('Verified Google admin account required to clear all community records.');
  }
  await ensureFreshAuthToken(user);

  const validGameIds = new Set<string>(GAMES.map((g) => g.id));
  const docMap = new Map<string, DocumentSnapshot>();

  try {
    const [commSnaps, activeSnaps] = await Promise.all([
      getDocs(query(collection(db, 'communityScores'), where('bestScore', '>=', 0))),
      Promise.all(GAMES.map((g) => getDoc(doc(db, 'communityScores', g.id)))),
    ]);
    commSnaps.forEach((snap) => {
      docMap.set(snap.id, snap);
    });
    activeSnaps.forEach((snap) => {
      if (snap.exists()) {
        docMap.set(snap.id, snap);
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'communityScores');
  }

  const docsToClear = Array.from(docMap.values()).filter((snap) => {
    const data = snap.data();
    if (!data) return false;
    if (!validGameIds.has(snap.id)) {
      return true;
    }
    return (
      Number(data.bestScore) !== 0 ||
      (typeof data.holderUid === 'string' && data.holderUid !== '') ||
      (typeof data.holderName === 'string' && data.holderName !== '') ||
      Number(data.playerCount) !== 0 ||
      data.gameId !== snap.id
    );
  });

  if (docsToClear.length === 0) {
    return 0;
  }

  const results = await Promise.allSettled(
    docsToClear.map(async (snap) => {
      if (validGameIds.has(snap.id)) {
        await setDoc(snap.ref, {
          gameId: snap.id,
          bestScore: 0,
          holderUid: '',
          holderName: '',
          playerCount: 0,
          updatedAt: serverTimestamp(),
        });
      } else {
        await deleteDoc(snap.ref);
      }
    }),
  );

  const failures = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
  if (failures.length === results.length && failures.length > 0) {
    handleFirestoreError(failures[0].reason, OperationType.WRITE, 'communityScores');
  }

  return results.length - failures.length;
}


