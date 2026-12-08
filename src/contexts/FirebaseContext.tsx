import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { OperationType, auth, db, googleProvider, handleFirestoreError } from '../firebase';
import {
  AudioSettings,
  BadgeDefinition,
  KeyStatsMap,
  LeaderboardEntry,
  SessionMode,
  SoundProfileId,
  ThemeId,
  TypingSession,
  UserProfile,
} from '../types/typing';
import { computeNextStreak, evaluateUnlockedBadges } from '../utils/drillGenerator';

const GUEST_PROFILE_KEY = 'keypulse_guest_profile_v1';
const GUEST_SESSIONS_KEY = 'keypulse_guest_sessions_v1';
const AUDIO_SETTINGS_KEY = 'keypulse_audio_settings_v1';

const DEFAULT_AUDIO: AudioSettings = {
  profileId: 'thock',
  volume: 0.72,
  pitchOffset: 0,
  errorSoundEnabled: true,
  stabilizerSoundEnabled: true,
};

const DEFAULT_GUEST_PROFILE: UserProfile = {
  uid: 'guest',
  displayName: 'Guest Typist',
  photoURL: '',
  email: '',
  currentStreak: 0,
  longestStreak: 0,
  lastPracticeDate: '',
  totalSessions: 0,
  totalWordsTyped: 0,
  bestWpm: 0,
  avgAccuracy: 0,
  unlockedBadges: [],
  keyStats: {},
  themeId: 'cyan',
  soundProfileId: 'thock',
};

export interface SessionSubmissionInput {
  mode: SessionMode;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  durationSec: number;
  charsTyped: number;
  correctChars: number;
  errorCount: number;
  errorKeys: Record<string, number>;
  keyDelta: KeyStatsMap;
}

export interface SessionSaveResult {
  session: TypingSession;
  newlyUnlockedBadges: BadgeDefinition[];
}

interface FirebaseContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfile;
  sessions: TypingSession[];
  leaderboard: LeaderboardEntry[];
  leaderboardLoading: boolean;
  leaderboardError: string | null;
  authError: string | null;
  themeId: ThemeId;
  audioSettings: AudioSettings;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  setThemeId: (theme: ThemeId) => Promise<void>;
  updateAudioSettings: (next: Partial<AudioSettings>) => Promise<void>;
  recordSession: (input: SessionSubmissionInput) => Promise<SessionSaveResult>;
  refreshLeaderboard: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

function loadStoredAudio(): AudioSettings {
  try {
    const raw = localStorage.getItem(AUDIO_SETTINGS_KEY);
    if (!raw) return DEFAULT_AUDIO;
    const parsed = JSON.parse(raw) as Partial<AudioSettings>;
    return {
      profileId: parsed.profileId || 'thock',
      volume: typeof parsed.volume === 'number' ? parsed.volume : 0.72,
      pitchOffset: typeof parsed.pitchOffset === 'number' ? parsed.pitchOffset : 0,
      errorSoundEnabled: parsed.errorSoundEnabled ?? true,
      stabilizerSoundEnabled: parsed.stabilizerSoundEnabled ?? true,
    };
  } catch {
    return DEFAULT_AUDIO;
  }
}

function loadGuestProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(GUEST_PROFILE_KEY);
    if (!raw) return DEFAULT_GUEST_PROFILE;
    return { ...DEFAULT_GUEST_PROFILE, ...(JSON.parse(raw) as Partial<UserProfile>) };
  } catch {
    return DEFAULT_GUEST_PROFILE;
  }
}

function loadGuestSessions(): TypingSession[] {
  try {
    const raw = localStorage.getItem(GUEST_SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as TypingSession[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mergeKeyStats(existing: KeyStatsMap, delta: KeyStatsMap): KeyStatsMap {
  const merged: KeyStatsMap = {};
  for (const [k, v] of Object.entries(existing)) {
    merged[k] = { hits: Number(v.hits) || 0, misses: Number(v.misses) || 0 };
  }
  for (const [k, v] of Object.entries(delta)) {
    const prev = merged[k] || { hits: 0, misses: 0 };
    merged[k] = {
      hits: prev.hits + (Number(v.hits) || 0),
      misses: prev.misses + (Number(v.misses) || 0),
    };
  }
  // Keep within Firestore 80-key schema cap
  const entries = Object.entries(merged);
  if (entries.length <= 78) return merged;
  entries.sort((a, b) => b[1].hits + b[1].misses - (a[1].hits + a[1].misses));
  return Object.fromEntries(entries.slice(0, 78));
}

function clampErrorKeys(errorKeys: Record<string, number>): Record<string, number> {
  const entries = Object.entries(errorKeys)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 58);
  return Object.fromEntries(entries);
}

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile>(() => loadGuestProfile());
  const [sessions, setSessions] = useState<TypingSession[]>(() => loadGuestSessions());
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardError, setLeaderboardError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() => loadStoredAudio());

  const themeId = profile.themeId;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', themeId);
  }, [themeId]);

  const refreshLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    setLeaderboardError(null);
    const path = 'leaderboard';
    try {
      const q = query(
        collection(db, path),
        where('bestWpm', '>=', 0),
        orderBy('bestWpm', 'desc'),
        limit(100)
      );
      const snap = await getDocs(q);
      const rows: LeaderboardEntry[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        const updatedAt = d.updatedAt instanceof Timestamp ? d.updatedAt.toMillis() : Date.now();
        return {
          uid: String(d.uid || docSnap.id),
          displayName: String(d.displayName || 'Pilot'),
          photoURL: String(d.photoURL || ''),
          bestWpm: Number(d.bestWpm || 0),
          bestAccuracy: Number(d.bestAccuracy || 0),
          sprint30Wpm: Number(d.sprint30Wpm || 0),
          sprint60Wpm: Number(d.sprint60Wpm || 0),
          drillWpm: Number(d.drillWpm || 0),
          currentStreak: Number(d.currentStreak || 0),
          badgeCount: Number(d.badgeCount || 0),
          totalSessions: Number(d.totalSessions || 0),
          isPublic: Boolean(d.isPublic),
          updatedAtMs: updatedAt,
        };
      });
      setLeaderboard(rows);
    } catch (err) {
      setLeaderboardError('Unable to load leaderboard rankings right now.');
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch {
        // Already logged cleanly via handleFirestoreError
      }
    } finally {
      setLeaderboardLoading(false);
    }
  }, []);

  const loadUserCloudData = useCallback(async (firebaseUser: User) => {
    const userPath = `users/${firebaseUser.uid}`;
    try {
      const userRef = doc(db, 'users', firebaseUser.uid);
      const userSnap = await getDoc(userRef);

      if (userSnap.exists()) {
        const d = userSnap.data();
        const loadedProfile: UserProfile = {
          uid: firebaseUser.uid,
          displayName: String(d.displayName || firebaseUser.displayName || 'Pilot').slice(0, 40),
          photoURL: String(d.photoURL || firebaseUser.photoURL || '').slice(0, 500),
          email: String(d.email || firebaseUser.email || '').slice(0, 120),
          currentStreak: Number(d.currentStreak || 0),
          longestStreak: Number(d.longestStreak || 0),
          lastPracticeDate: String(d.lastPracticeDate || ''),
          totalSessions: Number(d.totalSessions || 0),
          totalWordsTyped: Number(d.totalWordsTyped || 0),
          bestWpm: Number(d.bestWpm || 0),
          avgAccuracy: Number(d.avgAccuracy || 0),
          unlockedBadges: Array.isArray(d.unlockedBadges) ? d.unlockedBadges.map(String) : [],
          keyStats: (d.keyStats as KeyStatsMap) || {},
          themeId: (d.themeId as ThemeId) || 'cyan',
          soundProfileId: (d.soundProfileId as SoundProfileId) || 'thock',
        };
        setProfile(loadedProfile);
        setAudioSettings((prev) => {
          const updated = { ...prev, profileId: loadedProfile.soundProfileId };
          localStorage.setItem(AUDIO_SETTINGS_KEY, JSON.stringify(updated));
          return updated;
        });
      } else {
        const guest = loadGuestProfile();
        const initialProfile: UserProfile = {
          uid: firebaseUser.uid,
          displayName: (firebaseUser.displayName || 'Pilot').trim().slice(0, 40) || 'Pilot',
          photoURL: (firebaseUser.photoURL || '').slice(0, 500),
          email: (firebaseUser.email || '').slice(0, 120),
          currentStreak: 0,
          longestStreak: 0,
          lastPracticeDate: '',
          totalSessions: 0,
          totalWordsTyped: 0,
          bestWpm: 0,
          avgAccuracy: 0,
          unlockedBadges: [],
          keyStats: {},
          themeId: guest.themeId || 'cyan',
          soundProfileId: audioSettings.profileId || 'thock',
        };
        await setDoc(userRef, {
          ...initialProfile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setProfile(initialProfile);
      }

      const sessionsPath = `users/${firebaseUser.uid}/sessions`;
      const sessionsQuery = query(
        collection(db, 'users', firebaseUser.uid, 'sessions'),
        where('createdAt', '>', new Date(0)),
        orderBy('createdAt', 'desc'),
        limit(50)
      );
      const sessSnap = await getDocs(sessionsQuery);
      const loadedSessions: TypingSession[] = sessSnap.docs.map((docSnap) => {
        const d = docSnap.data();
        const ms = d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : Date.now();
        return {
          id: docSnap.id,
          userId: String(d.userId || firebaseUser.uid),
          mode: d.mode as SessionMode,
          wpm: Number(d.wpm || 0),
          rawWpm: Number(d.rawWpm || 0),
          accuracy: Number(d.accuracy || 0),
          durationSec: Number(d.durationSec || 0),
          charsTyped: Number(d.charsTyped || 0),
          correctChars: Number(d.correctChars || 0),
          errorCount: Number(d.errorCount || 0),
          errorKeys: (d.errorKeys as Record<string, number>) || {},
          createdAtMs: ms,
        };
      });
      setSessions(loadedSessions);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, userPath);
    }
  }, [audioSettings.profileId]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void loadUserCloudData(nextUser);
      } else {
        setProfile(loadGuestProfile());
        setSessions(loadGuestSessions());
      }
    });
    void refreshLeaderboard();
    return unsub;
  }, [loadUserCloudData, refreshLeaderboard]);

  const signIn = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';
      setAuthError(msg);
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthError(null);
    await firebaseSignOut(auth);
  }, []);

  const setThemeId = useCallback(
    async (nextTheme: ThemeId) => {
      setProfile((prev) => {
        const updated = { ...prev, themeId: nextTheme };
        if (!user) {
          localStorage.setItem(GUEST_PROFILE_KEY, JSON.stringify(updated));
        }
        return updated;
      });

      if (user) {
        const path = `users/${user.uid}`;
        try {
          await updateDoc(doc(db, 'users', user.uid), {
            themeId: nextTheme,
            soundProfileId: audioSettings.profileId,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      }
    },
    [user, audioSettings.profileId]
  );

  const updateAudioSettings = useCallback(
    async (next: Partial<AudioSettings>) => {
      let resolvedProfileId = audioSettings.profileId;
      setAudioSettings((prev) => {
        const merged = { ...prev, ...next };
        resolvedProfileId = merged.profileId;
        localStorage.setItem(AUDIO_SETTINGS_KEY, JSON.stringify(merged));
        return merged;
      });

      if (next.profileId) {
        setProfile((prev) => {
          const updated = { ...prev, soundProfileId: resolvedProfileId };
          if (!user) {
            localStorage.setItem(GUEST_PROFILE_KEY, JSON.stringify(updated));
          }
          return updated;
        });

        if (user) {
          const path = `users/${user.uid}`;
          try {
            await updateDoc(doc(db, 'users', user.uid), {
              themeId: profile.themeId,
              soundProfileId: resolvedProfileId,
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, path);
          }
        }
      }
    },
    [audioSettings.profileId, profile.themeId, user]
  );

  const recordSession = useCallback(
    async (input: SessionSubmissionInput): Promise<SessionSaveResult> => {
      const safeWpm = Math.min(400, Math.max(0, Math.round(input.wpm * 10) / 10));
      const safeRawWpm = Math.min(500, Math.max(0, Math.round(input.rawWpm * 10) / 10));
      const safeAcc = Math.min(100, Math.max(0, Math.round(input.accuracy * 10) / 10));
      const safeDuration = Math.min(3600, Math.max(1, Math.round(input.durationSec * 10) / 10));
      const safeCharsTyped = Math.min(50000, Math.max(1, Math.round(input.charsTyped)));
      const safeCorrectChars = Math.min(50000, Math.max(0, Math.round(input.correctChars)));
      const safeErrorCount = Math.min(50000, Math.max(0, Math.round(input.errorCount)));
      const safeErrorKeys = clampErrorKeys(input.errorKeys);

      const sessionId = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const newSession: TypingSession = {
        id: sessionId,
        userId: user ? user.uid : 'guest',
        mode: input.mode,
        wpm: safeWpm,
        rawWpm: safeRawWpm,
        accuracy: safeAcc,
        durationSec: safeDuration,
        charsTyped: safeCharsTyped,
        correctChars: safeCorrectChars,
        errorCount: safeErrorCount,
        errorKeys: safeErrorKeys,
        createdAtMs: Date.now(),
      };

      const wordsInRun = Math.max(1, Math.round(safeCharsTyped / 5));
      const streakNext = computeNextStreak(
        profile.lastPracticeDate,
        profile.currentStreak,
        profile.longestStreak
      );
      const nextTotalSessions = profile.totalSessions + 1;
      const nextTotalWords = profile.totalWordsTyped + wordsInRun;
      const nextBestWpm = Math.max(profile.bestWpm, safeWpm);
      const nextAvgAccuracy =
        profile.totalSessions === 0
          ? safeAcc
          : Math.round(
              ((profile.avgAccuracy * profile.totalSessions + safeAcc) / nextTotalSessions) * 10
            ) / 10;

      const nextKeyStats = mergeKeyStats(profile.keyStats, input.keyDelta);
      const drillCount =
        sessions.filter((s) => s.mode === 'adaptive-drill').length +
        (input.mode === 'adaptive-drill' ? 1 : 0);

      const badgeEval = evaluateUnlockedBadges({
        existingBadges: profile.unlockedBadges,
        latestSession: newSession,
        totalSessions: nextTotalSessions,
        totalWordsTyped: nextTotalWords,
        currentStreak: streakNext.currentStreak,
        drillSessionsCount: drillCount,
      });

      const updatedProfile: UserProfile = {
        ...profile,
        displayName: user
          ? (user.displayName || profile.displayName || 'Pilot').slice(0, 40)
          : profile.displayName,
        photoURL: user ? (user.photoURL || profile.photoURL || '').slice(0, 500) : '',
        currentStreak: streakNext.currentStreak,
        longestStreak: streakNext.longestStreak,
        lastPracticeDate: streakNext.lastPracticeDate,
        totalSessions: nextTotalSessions,
        totalWordsTyped: nextTotalWords,
        bestWpm: nextBestWpm,
        avgAccuracy: nextAvgAccuracy,
        unlockedBadges: badgeEval.allBadges,
        keyStats: nextKeyStats,
      };

      const updatedSessions = [newSession, ...sessions].slice(0, 50);
      setProfile(updatedProfile);
      setSessions(updatedSessions);

      if (!user) {
        localStorage.setItem(GUEST_PROFILE_KEY, JSON.stringify(updatedProfile));
        localStorage.setItem(GUEST_SESSIONS_KEY, JSON.stringify(updatedSessions));
        return { session: newSession, newlyUnlockedBadges: badgeEval.newlyUnlocked };
      }

      // Persist to Firestore cleanly
      const userPath = `users/${user.uid}`;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          displayName: updatedProfile.displayName,
          photoURL: updatedProfile.photoURL,
          currentStreak: updatedProfile.currentStreak,
          longestStreak: updatedProfile.longestStreak,
          lastPracticeDate: updatedProfile.lastPracticeDate,
          totalSessions: updatedProfile.totalSessions,
          totalWordsTyped: updatedProfile.totalWordsTyped,
          bestWpm: updatedProfile.bestWpm,
          avgAccuracy: updatedProfile.avgAccuracy,
          unlockedBadges: updatedProfile.unlockedBadges,
          keyStats: updatedProfile.keyStats,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, userPath);
      }

      const sessionPath = `users/${user.uid}/sessions/${sessionId}`;
      try {
        await setDoc(doc(db, 'users', user.uid, 'sessions', sessionId), {
          userId: user.uid,
          mode: newSession.mode,
          wpm: newSession.wpm,
          rawWpm: newSession.rawWpm,
          accuracy: newSession.accuracy,
          durationSec: newSession.durationSec,
          charsTyped: newSession.charsTyped,
          correctChars: newSession.correctChars,
          errorCount: newSession.errorCount,
          errorKeys: newSession.errorKeys,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, sessionPath);
      }

      // Update competitive public leaderboard entry
      const lbPath = `leaderboard/${user.uid}`;
      try {
        const lbRef = doc(db, 'leaderboard', user.uid);
        const existingLb = await getDoc(lbRef);
        const prevData = existingLb.exists() ? existingLb.data() : null;
        const prevSprint30 = Number(prevData?.sprint30Wpm || 0);
        const prevSprint60 = Number(prevData?.sprint60Wpm || 0);
        const prevDrill = Number(prevData?.drillWpm || 0);
        const prevBestAcc = Number(prevData?.bestAccuracy || 0);

        const nextSprint30 =
          input.mode === 'timed-30' ? Math.max(prevSprint30, safeWpm) : prevSprint30;
        const nextSprint60 =
          input.mode === 'timed-60' ? Math.max(prevSprint60, safeWpm) : prevSprint60;
        const nextDrill =
          input.mode === 'adaptive-drill' ? Math.max(prevDrill, safeWpm) : prevDrill;
        const nextBestAcc = Math.max(prevBestAcc, safeAcc);

        if (existingLb.exists()) {
          await updateDoc(lbRef, {
            displayName: updatedProfile.displayName,
            photoURL: updatedProfile.photoURL,
            bestWpm: updatedProfile.bestWpm,
            bestAccuracy: nextBestAcc,
            sprint30Wpm: nextSprint30,
            sprint60Wpm: nextSprint60,
            drillWpm: nextDrill,
            currentStreak: updatedProfile.currentStreak,
            badgeCount: updatedProfile.unlockedBadges.length,
            totalSessions: updatedProfile.totalSessions,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(lbRef, {
            uid: user.uid,
            displayName: updatedProfile.displayName,
            photoURL: updatedProfile.photoURL,
            bestWpm: updatedProfile.bestWpm,
            bestAccuracy: nextBestAcc,
            sprint30Wpm: nextSprint30,
            sprint60Wpm: nextSprint60,
            drillWpm: nextDrill,
            currentStreak: updatedProfile.currentStreak,
            badgeCount: updatedProfile.unlockedBadges.length,
            totalSessions: updatedProfile.totalSessions,
            isPublic: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        void refreshLeaderboard();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, lbPath);
      }

      return { session: newSession, newlyUnlockedBadges: badgeEval.newlyUnlocked };
    },
    [profile, refreshLeaderboard, sessions, user]
  );

  return (
    <FirebaseContext.Provider
      value={{
        authReady,
        user,
        profile,
        sessions,
        leaderboard,
        leaderboardLoading,
        leaderboardError,
        authError,
        themeId,
        audioSettings,
        signIn,
        signOut,
        setThemeId,
        updateAudioSettings,
        recordSession,
        refreshLeaderboard,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) throw new Error('useFirebase must be used inside FirebaseProvider');
  return ctx;
}
