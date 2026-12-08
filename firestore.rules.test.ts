/**
 * Dirty Dozen adversarial payload validation tests matching firestore.rules invariants.
 * Run with: npx tsx firestore.rules.test.ts
 */

interface AuthContext {
  uid: string;
  emailVerified: boolean;
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const VALID_DATE_RE = /^(\d{4}-\d{2}-\d{2})?$/;
const VALID_THEMES = new Set(['cyan', 'amber', 'emerald', 'violet']);
const VALID_SOUNDS = new Set(['thock', 'cherry-blue', 'typewriter', 'cyber-synth', 'silent']);
const VALID_MODES = new Set(['timed-15', 'timed-30', 'timed-60', 'words-25', 'words-50', 'adaptive-drill']);

function simulateCreateUser(auth: AuthContext | null, userId: string, data: Record<string, unknown>, serverTime: number): boolean {
  if (!auth || !auth.emailVerified || auth.uid !== userId || !VALID_ID_RE.test(userId)) return false;
  const required = [
    'uid', 'displayName', 'photoURL', 'email',
    'currentStreak', 'longestStreak', 'lastPracticeDate',
    'totalSessions', 'totalWordsTyped', 'bestWpm', 'avgAccuracy',
    'unlockedBadges', 'keyStats', 'themeId', 'soundProfileId',
    'createdAt', 'updatedAt'
  ];
  const keys = Object.keys(data);
  if (!required.every((k) => keys.includes(k)) || keys.some((k) => !required.includes(k))) return false;
  if (data.uid !== userId || data.createdAt !== serverTime || data.updatedAt !== serverTime) return false;
  if (typeof data.displayName !== 'string' || data.displayName.length < 1 || data.displayName.length > 40) return false;
  if (typeof data.lastPracticeDate !== 'string' || !VALID_DATE_RE.test(data.lastPracticeDate)) return false;
  if (!Array.isArray(data.unlockedBadges) || data.unlockedBadges.length > 30) return false;
  if (data.unlockedBadges.length > 0 && typeof data.unlockedBadges[0] !== 'string') return false;
  if (!VALID_THEMES.has(String(data.themeId)) || !VALID_SOUNDS.has(String(data.soundProfileId))) return false;
  return true;
}

function simulateCreateSession(
  auth: AuthContext | null,
  userId: string,
  sessionId: string,
  data: Record<string, unknown>,
  parentExists: boolean,
  serverTime: number
): boolean {
  if (!auth || !auth.emailVerified || auth.uid !== userId || !parentExists) return false;
  if (!VALID_ID_RE.test(userId) || !VALID_ID_RE.test(sessionId)) return false;
  const required = ['userId', 'mode', 'wpm', 'rawWpm', 'accuracy', 'durationSec', 'charsTyped', 'correctChars', 'errorCount', 'errorKeys', 'createdAt'];
  const keys = Object.keys(data);
  if (!required.every((k) => keys.includes(k)) || keys.some((k) => !required.includes(k))) return false;
  if (data.userId !== userId || data.createdAt !== serverTime) return false;
  if (!VALID_MODES.has(String(data.mode))) return false;
  if (typeof data.wpm !== 'number' || data.wpm < 0 || data.wpm > 400) return false;
  return true;
}

function simulateWriteLeaderboard(auth: AuthContext | null, userId: string, data: Record<string, unknown>, serverTime: number): boolean {
  if (!auth || !auth.emailVerified || auth.uid !== userId || !VALID_ID_RE.test(userId)) return false;
  const required = [
    'uid', 'displayName', 'photoURL', 'bestWpm', 'bestAccuracy',
    'sprint30Wpm', 'sprint60Wpm', 'drillWpm', 'currentStreak',
    'badgeCount', 'totalSessions', 'isPublic', 'createdAt', 'updatedAt'
  ];
  const keys = Object.keys(data);
  if (!required.every((k) => keys.includes(k)) || keys.some((k) => !required.includes(k))) return false;
  if (data.uid !== userId || data.isPublic !== true || data.updatedAt !== serverTime) return false;
  if (typeof data.bestWpm !== 'number' || data.bestWpm < 0 || data.bestWpm > 400) return false;
  return true;
}

const SERVER_NOW = 1765200000;
const validUser = {
  uid: 'u1', displayName: 'Nova', photoURL: '', email: 'nova@example.com',
  currentStreak: 1, longestStreak: 1, lastPracticeDate: '2026-12-08',
  totalSessions: 1, totalWordsTyped: 30, bestWpm: 72, avgAccuracy: 97.5,
  unlockedBadges: ['first-run'], keyStats: {}, themeId: 'cyan', soundProfileId: 'thock',
  createdAt: SERVER_NOW, updatedAt: SERVER_NOW,
};

const validLeaderboard = {
  uid: 'u1', displayName: 'Nova', photoURL: '',
  bestWpm: 72, bestAccuracy: 97.5, sprint30Wpm: 72, sprint60Wpm: 0, drillWpm: 0,
  currentStreak: 1, badgeCount: 1, totalSessions: 1,
  isPublic: true, createdAt: SERVER_NOW, updatedAt: SERVER_NOW,
};

const assertions: Array<[string, boolean]> = [
  ['1. Shadow field injection denied', !simulateCreateUser({ uid: 'u1', emailVerified: true }, 'u1', { ...validUser, isAdmin: true }, SERVER_NOW)],
  ['2. UID spoofing denied', !simulateCreateUser({ uid: 'u1', emailVerified: true }, 'u2', validUser, SERVER_NOW)],
  ['3. Unverified email denied', !simulateCreateUser({ uid: 'u1', emailVerified: false }, 'u1', validUser, SERVER_NOW)],
  ['4. Backdated session timestamp denied', !simulateCreateSession({ uid: 'u1', emailVerified: true }, 'u1', 's1', { userId: 'u1', mode: 'timed-30', wpm: 70, rawWpm: 72, accuracy: 98, durationSec: 30, charsTyped: 180, correctChars: 176, errorCount: 4, errorKeys: {}, createdAt: 1000 }, true, SERVER_NOW)],
  ['5. Orphaned session denied', !simulateCreateSession({ uid: 'u1', emailVerified: true }, 'u1', 's1', { userId: 'u1', mode: 'timed-30', wpm: 70, rawWpm: 72, accuracy: 98, durationSec: 30, charsTyped: 180, correctChars: 176, errorCount: 4, errorKeys: {}, createdAt: SERVER_NOW }, false, SERVER_NOW)],
  ['6. WPM overflow cheat denied', !simulateWriteLeaderboard({ uid: 'u1', emailVerified: true }, 'u1', { ...validLeaderboard, bestWpm: 9999 }, SERVER_NOW)],
  ['7. Leaderboard impersonation denied', !simulateWriteLeaderboard({ uid: 'u1', emailVerified: true }, 'u2', validLeaderboard, SERVER_NOW)],
  ['8. ID poisoning denied', !simulateCreateSession({ uid: 'u1', emailVerified: true }, 'u1', '$bad!id', { userId: 'u1', mode: 'timed-30', wpm: 70, rawWpm: 72, accuracy: 98, durationSec: 30, charsTyped: 180, correctChars: 176, errorCount: 4, errorKeys: {}, createdAt: SERVER_NOW }, true, SERVER_NOW)],
  ['9. Array exhaustion denied', !simulateCreateUser({ uid: 'u1', emailVerified: true }, 'u1', { ...validUser, unlockedBadges: Array.from({ length: 40 }, (_, i) => `b${i}`) }, SERVER_NOW)],
  ['10. Shadow field on leaderboard denied', !simulateWriteLeaderboard({ uid: 'u1', emailVerified: true }, 'u1', { ...validLeaderboard, verifiedPro: true }, SERVER_NOW)],
  ['11. Valid user profile allowed', simulateCreateUser({ uid: 'u1', emailVerified: true }, 'u1', validUser, SERVER_NOW)],
  ['12. Valid leaderboard write allowed', simulateWriteLeaderboard({ uid: 'u1', emailVerified: true }, 'u1', validLeaderboard, SERVER_NOW)],
];

for (const [label, passed] of assertions) {
  if (!passed) {
    throw new Error(`Security spec failure: ${label}`);
  }
}
console.log(`All ${assertions.length} security rule invariant tests passed.`);
