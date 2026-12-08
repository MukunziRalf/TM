export type ThemeId = 'cyan' | 'amber' | 'emerald' | 'violet';

export type SoundProfileId = 'thock' | 'cherry-blue' | 'typewriter' | 'cyber-synth' | 'silent';

export type SessionMode =
  | 'timed-15'
  | 'timed-30'
  | 'timed-60'
  | 'words-25'
  | 'words-50'
  | 'adaptive-drill';

export type PromptCategory = 'prose' | 'code' | 'quotes' | 'symbols';

export interface KeyStat {
  hits: number;
  misses: number;
}

export type KeyStatsMap = Record<string, KeyStat>;

export interface AudioSettings {
  profileId: SoundProfileId;
  volume: number; // 0 to 1
  pitchOffset: number; // -6 to +6 semitones
  errorSoundEnabled: boolean;
  stabilizerSoundEnabled: boolean;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL: string;
  email: string;
  currentStreak: number;
  longestStreak: number;
  lastPracticeDate: string; // YYYY-MM-DD or ''
  totalSessions: number;
  totalWordsTyped: number;
  bestWpm: number;
  avgAccuracy: number;
  unlockedBadges: string[];
  keyStats: KeyStatsMap;
  themeId: ThemeId;
  soundProfileId: SoundProfileId;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TypingSession {
  id: string;
  userId: string;
  mode: SessionMode;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  durationSec: number;
  charsTyped: number;
  correctChars: number;
  errorCount: number;
  errorKeys: Record<string, number>;
  createdAtMs: number;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  photoURL: string;
  bestWpm: number;
  bestAccuracy: number;
  sprint30Wpm: number;
  sprint60Wpm: number;
  drillWpm: number;
  currentStreak: number;
  badgeCount: number;
  totalSessions: number;
  isPublic: boolean;
  updatedAtMs: number;
}

export interface BadgeDefinition {
  id: string;
  title: string;
  description: string;
  category: 'speed' | 'accuracy' | 'streak' | 'mastery';
  requirementLabel: string;
}

export interface RunTelemetryPoint {
  second: number;
  wpm: number;
  rawWpm: number;
  errors: number;
}
